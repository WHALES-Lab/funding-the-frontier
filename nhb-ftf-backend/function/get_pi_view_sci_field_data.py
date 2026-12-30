from function.grant_selection import GrantSelection
from function.read_dataset_from_big_query import read_from_sql
from google.cloud import bigquery


def get_pi_view_sci_field_data(
    grant_to_researcher_ref: str,
    researcher_ref: str,
    scisci_fields_ref: str,
    mag_fields_ref: str,
    paper_affil_ref: str,
    paper_merge_ref: str,
    grants: GrantSelection,
    client=None,
):
    """Count researchers on the given grants per level-0 MAG field.

    Args:
        grant_to_researcher_ref: BigQuery table mapping grants to researchers.
        researcher_ref: BigQuery researcher table.
        scisci_fields_ref: BigQuery table of SciSci paper field assignments.
        mag_fields_ref: BigQuery MAG field table.
        paper_affil_ref: BigQuery paper author affiliation table.
        paper_merge_ref: BigQuery merged paper table.
        grants: Grant IDs to analyze.
        client: BigQuery client.

    Returns:
        A list of {field_name: author_count}, sorted by count (descending).
    """
    job_config = bigquery.QueryJobConfig()

    query_parameters = []
    job_config.query_parameters = query_parameters

    sql = f"""
    WITH
    -- 1) Find all researcher_ids on the requested grants
    filtered_researchers AS (
      SELECT DISTINCT researcher_id
      FROM `{grant_to_researcher_ref}`
      WHERE grant_id IN ({grants.sql})
    ),

    -- 2) Grab every paper_id + PaperID for those researchers
    affil_papers AS (
      SELECT DISTINCT
        a.researcher_id,
        a.paper_id
      FROM `{paper_affil_ref}` AS a
      JOIN filtered_researchers AS fr
        ON a.researcher_id = fr.researcher_id
    ),

    filtered_papers AS (
      SELECT
        m.paper_id,
        m.PaperID,
        ap.researcher_id
      FROM `{paper_merge_ref}` AS m
      JOIN affil_papers AS ap
        ON m.paper_id = ap.paper_id
    ),

    -- 3) Now join to SCISCI to get field assignments
    paper_fields AS (
      SELECT
        fp.researcher_id,
        f.FieldID
      FROM `{scisci_fields_ref}` AS f
      JOIN filtered_papers AS fp
        ON f.PaperID = fp.PaperID
    ),

    -- 4) Count distinct researchers per FieldID
    field_counts AS (
      SELECT
        FieldID,
        COUNT(DISTINCT researcher_id) AS author_count
      FROM paper_fields
      GROUP BY FieldID
    ),

    -- 5) Grab only Level=0 MAG fields, with names
    level0_fields AS (
      SELECT
        FieldID,
        `Normalized Name`
      FROM `{mag_fields_ref}`
      WHERE Level = 0
    )

    -- 6) Left-join so that fields with zero authors still appear
    SELECT
      lf.`Normalized Name`      AS normalized_name,
      COALESCE(fc.author_count, 0) AS author_count
    FROM level0_fields AS lf
    LEFT JOIN field_counts AS fc
      ON lf.FieldID = fc.FieldID
    ORDER BY author_count DESC
    """

    df = read_from_sql(sql, client, job_config=job_config)

    # Convert to a list of dicts.
    return [{row["normalized_name"]: row["author_count"]} for _, row in df.iterrows()]
