from function.grant_selection import GrantSelection
from function.read_dataset_from_big_query import read_from_sql
from google.cloud import bigquery

# Constants for the valid range of each field
VALUE_RANGES = {
    "h-index": (1, 300),
    "productivity": (1, 400),
}


def get_pi_view_scisci_metric_data(
    grant_to_researcher_ref: str,
    scisci_metric_ref: str,
    grants: GrantSelection,
    client=None,
):
    """Return the h-index and productivity values of researchers on the given grants.

    Values outside VALUE_RANGES are excluded.

    Args:
        grant_to_researcher_ref: BigQuery table mapping grants to researchers.
        scisci_metric_ref: BigQuery researcher SciSci metric table.
        grants: Grant IDs to analyze.
        client: BigQuery client.

    Returns:
        {"hIndex": [float, ...], "productivity": [float, ...]}
    """
    if not grants:
        return {"hIndex": [], "productivity": []}

    job_config = bigquery.QueryJobConfig()

    h_min, h_max = VALUE_RANGES["h-index"]
    p_min, p_max = VALUE_RANGES["productivity"]

    query_parameters = [
        bigquery.ScalarQueryParameter("h_min", "FLOAT64", h_min),
        bigquery.ScalarQueryParameter("h_max", "FLOAT64", h_max),
        bigquery.ScalarQueryParameter("p_min", "FLOAT64", p_min),
        bigquery.ScalarQueryParameter("p_max", "FLOAT64", p_max),
    ]
    job_config.query_parameters = query_parameters

    sql = f"""
    WITH researchers AS (
        SELECT DISTINCT researcher_id
        FROM `{grant_to_researcher_ref}`
        WHERE grant_id IN ({grants.sql})
    )
    SELECT
        (SELECT ARRAY_AGG(m.`h-index`)
         FROM `{scisci_metric_ref}` m
         JOIN researchers r ON m.researcher_id = r.researcher_id
         WHERE m.`h-index` BETWEEN @h_min AND @h_max
        ) AS h_index_values,
        
        (SELECT ARRAY_AGG(m.productivity)
         FROM `{scisci_metric_ref}` m
         JOIN researchers r ON m.researcher_id = r.researcher_id
         WHERE m.productivity BETWEEN @p_min AND @p_max
        ) AS productivity_values
    """

    df = read_from_sql(sql, client, job_config=job_config)

    row = df.iloc[0]
    h_index_values = row["h_index_values"].tolist()
    productivity_values = row["productivity_values"].tolist()

    return {"hIndex": h_index_values, "productivity": productivity_values}
