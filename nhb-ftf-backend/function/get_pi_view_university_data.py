from google.cloud import bigquery
from function.grant_selection import GrantSelection
from function.read_dataset_from_big_query import read_from_sql


def get_pi_view_university_data(
    grant_to_researcher_ref: str,
    researcher_ref: str,
    grid_ref: str,
    grants: GrantSelection,
    client=None,
):
    """Count researchers on the given grants per organization.

    Args:
        grant_to_researcher_ref: BigQuery table mapping grants to researchers.
        researcher_ref: BigQuery researcher table.
        grid_ref: BigQuery GRID organization table.
        grants: Grant IDs to analyze.
        client: BigQuery client.

    Returns:
        A list of {organization: researcher_count}, sorted by count (descending).
    """
    job_config = bigquery.QueryJobConfig()

    query_parameters = []
    job_config.query_parameters = query_parameters

    sql = f"""
    SELECT
      COALESCE(g.name, CAST(r.grid_id AS STRING)) AS organization,
      COUNT(DISTINCT r.researcher_id)        AS researcher_count
    FROM
      `{grant_to_researcher_ref}` gr
    JOIN
      `{researcher_ref}` r
    ON
      gr.researcher_id = r.researcher_id
    LEFT JOIN
      `{grid_ref}` g
    ON
      r.grid_id = g.id
    WHERE
      gr.grant_id IN ({grants.sql})
    GROUP BY
      r.grid_id, g.name
    ORDER BY
      researcher_count DESC
    """

    df = read_from_sql(sql, client, job_config=job_config)

    # Convert to the [{org_name: count}, ...] format
    result = [
        {row["organization"]: row["researcher_count"]}
        for _, row in df.iterrows()
        if row["organization"]
    ]
    return result
