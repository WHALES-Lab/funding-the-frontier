import json
import os

from google.cloud import bigquery

from config.database_config import DATA_FOLDER
from function.grant_selection import GrantSelection
from function.read_dataset_from_big_query import read_from_sql

# SciBERT is only needed when `field_coords.json` lacks some field names, so it is loaded on first use
# (not at import time) to keep backend startup fast.
_scibert = None


def _get_scibert():
    """Return the SciBERT tokenizer and model, loading them on first use.

    Returns:
      tuple: (tokenizer, model).
    """
    global _scibert
    if _scibert is None:
        from transformers import AutoTokenizer, AutoModel

        _scibert = (
            AutoTokenizer.from_pretrained("allenai/scibert_scivocab_uncased"),
            AutoModel.from_pretrained("allenai/scibert_scivocab_uncased"),
        )
    return _scibert


def get_grant_view_scatterplot_data(
    grant_ref: str,
    grant_to_field_ln_ref: str,
    field_ln_dict: dict,
    grants: GrantSelection,
    client=None,
) -> list:
    """Return the grant view scatterplot data.

    Filtering, JOIN and group-by aggregation are done in SQL; field name mapping and
    dimensionality reduction are done locally.

    Args:
        grant_ref: Grants table name.
        grant_to_field_ln_ref: Grant-to-field mapping table name.
        field_ln_dict: Field code -> field name mapping dict.
        grants: List of grant_id values to aggregate.
        client: BigQuery client.

    Returns:
        list: Dicts with xValue, yValue, grantFieldCode, grantField, fundingAmount and
        paperPerDollar.
    """
    if not grants:
        return []

    # Build the grant_id list string for SQL
    job_config = bigquery.QueryJobConfig()

    # Set query parameters
    query_parameters = []
    job_config.query_parameters = query_parameters

    # Build the SQL query
    sql = f"""
    SELECT
      m.code AS grantFieldCode,
      SUM(g.funding_usd) AS funding_amount
    FROM `{grant_ref}` AS g
    INNER JOIN `{grant_to_field_ln_ref}` AS m
      ON g.grant_id = m.grant_id
    WHERE g.grant_id IN ({grants.sql})
    GROUP BY m.code
    """

    # Run the query
    df_agg = read_from_sql(sql, client, job_config=job_config)

    # Map field code to field name locally
    df_agg["grantFieldCode"] = df_agg["grantFieldCode"].astype(str)
    df_agg["grantField"] = df_agg["grantFieldCode"].map(field_ln_dict)

    # Prepare the dimensionality reduction input
    field_names = df_agg["grantField"].tolist()

    # Run encoding and dimensionality reduction
    x_vals, y_vals = encode_and_reduce_dims(field_names)

    # Build the scatterplot data structure
    scatterplot_data = []
    for idx, row in df_agg.iterrows():
        scatterplot_data.append(
            {
                "xValue": float(x_vals[idx]),
                "yValue": float(y_vals[idx]),
                "grantFieldCode": row["grantFieldCode"],
                "grantField": row["grantField"],
                "fundingAmount": float(row["funding_amount"]),
                "paperPerDollar": 0.0,
            }
        )
    return scatterplot_data


def encode_fields_with_scibert(field_names):
    """Encode field names with the SciBERT model.

    Args:
      field_names: List of field names.

    Returns:
      torch.Tensor: One embedding per field name (mean of the last hidden state).
    """
    import torch

    tokenizer, model = _get_scibert()
    inputs = tokenizer(
        field_names, padding=True, truncation=True, return_tensors="pt", max_length=512
    )
    with torch.no_grad():
        outputs = model(**inputs)
    # Use the mean of the last hidden state of each input as the feature representation
    embeddings = outputs.last_hidden_state.mean(dim=1)
    return embeddings


def reduce_dimensions(embeddings, n_components=2, random_state=5):
    """Reduce dimensions with t-SNE.

    The t-SNE perplexity is 10.0 for fewer than 100 inputs, else 30.0; 1000 iterations
    are run.

    Args:
        embeddings: Input array of high-dimensional features.
        n_components: Number of dimensions of the target space.
        random_state: Random seed for reproducible results.

    Returns:
        numpy.ndarray: The reduced coordinates.
    """
    if embeddings.shape[0] < 100:
        perplexity_value = 10.0
    else:
        perplexity_value = 30.0
    from sklearn.manifold import TSNE

    tsne = TSNE(
        n_components=n_components,
        n_iter=1000,
        perplexity=perplexity_value,
        random_state=random_state,
    )
    reduced_dims = tsne.fit_transform(embeddings)

    return reduced_dims


def encode_and_reduce_dims(field_names, json_filename="field_coords.json"):
    """Encode field names and reduce them to 2D coordinates.

    If the coordinates were already computed and stored in the JSON file, they are read
    from the file; otherwise they are computed and saved to it.

    Args:
        field_names: List of field names.
        json_filename: Name of the coordinates JSON file in the data folder.

    Returns:
        A tuple (xValues, yValues).
    """
    # Try to read coordinates from the JSON file
    json_path = os.path.join(DATA_FOLDER, json_filename)
    if os.path.exists(json_path):
        with open(json_path, "r") as file:
            field_coords = json.load(file)
        # Check whether all requested field_names are in the saved data
        if all(field_name in field_coords for field_name in field_names):
            xValues = [field_coords[field_name]["x"] for field_name in field_names]
            yValues = [field_coords[field_name]["y"] for field_name in field_names]
            return xValues, yValues

    # If the file does not exist or does not contain all field_names, compute them
    embeddings = encode_fields_with_scibert(field_names)
    embeddings_np = embeddings.numpy()
    reduced_dims = reduce_dimensions(embeddings_np)
    xValues, yValues = reduced_dims[:, 0], reduced_dims[:, 1]

    # Merge the newly computed coordinates with any existing coordinates
    field_coords = {}
    if os.path.exists(json_path):
        with open(json_path, "r") as file:
            field_coords = json.load(file)
    for field_name, x, y in zip(field_names, xValues, yValues):
        field_coords[field_name] = {"x": float(x), "y": float(y)}

    # Save the coordinates to the JSON file
    with open(json_path, "w") as file:
        json.dump(field_coords, file)

    return xValues, yValues
