from google.cloud import bigquery
from function.grant_selection import GrantSelection
from function.read_dataset_from_big_query import read_from_sql_async
import logging

logger = logging.getLogger(__name__)


async def get_impact_entity_view_paper_data(
    df_grant_to_paper_ref: str,
    df_mag_paper_fields_of_study_ref: str,
    df_paper_merge_year_range_with_measure_ref: str,
    df_paper_author_affiliations_ref: str,
    df_researcher_ref: str,
    df_grid_ref: str,
    grants: GrantSelection,
    entity_topic: str = "all",
    df_grant_to_field_l1_ref: str = None,
    grant_field_id: str = None,
    client=None,
):
    """Count researchers by organization for papers funded by the given grants.

    Args:
        df_grant_to_paper_ref: BigQuery table mapping grants to papers.
        df_mag_paper_fields_of_study_ref: BigQuery table of MAG paper fields of study.
        df_paper_merge_year_range_with_measure_ref: BigQuery paper table with year range
            and measures.
        df_paper_author_affiliations_ref: BigQuery paper author affiliation table.
        df_researcher_ref: BigQuery researcher table.
        df_grid_ref: BigQuery GRID organization table.
        grants: Grant IDs to analyze.
        entity_topic: "all", or the field IDs from L0 down to the selected level, joined
            by "-" (one ID for L0, two for L1, ...); papers must have all of them.
        df_grant_to_field_l1_ref: BigQuery table mapping grants to L1 fields.
        grant_field_id: Optional L1 field code used to filter the grants.
        client: BigQuery client.

    Returns: A dict with "barchartData" (list of {organization: count}).
    """
    if not grants:
        return {"barchartData": []}

    # Apply the field filter if a field ID is specified.
    filtered_grants = grants

    if grant_field_id and grant_field_id.strip() != "":
        filtered_grants = grants.in_field(df_grant_to_field_l1_ref, grant_field_id)

    # A topic can be listed twice, e.g. when a level repeats its parent
    topics = (
        []
        if entity_topic in ("", "all")
        else sorted({int(topic) for topic in entity_topic.split("-")})
    )
    job_config = bigquery.QueryJobConfig(
        query_parameters=[
            bigquery.ArrayQueryParameter("topics", "INT64", topics),
        ]
    )
    sql = f"""
    WITH
    -- Papers linked to the grants
    grant_papers AS (
        SELECT DISTINCT 
            g2p.grant_id,
            paper_id
        FROM `{df_grant_to_paper_ref}` g2p
        WHERE g2p.grant_id IN ({filtered_grants.sql})
    ),
    
    -- Papers that match the entity topic
    filtered_papers AS (
        SELECT p.PaperID, p.paper_id
        FROM (SELECT mag.PaperID, mag.FieldID, mag.Score,m.paper_id FROM `{df_mag_paper_fields_of_study_ref}` mag JOIN `{df_paper_merge_year_range_with_measure_ref}` m ON mag.PaperID = m.PaperID
        ) p
        WHERE p.FieldID IN UNNEST(@topics)
        GROUP BY p.PaperID, p.paper_id  -- Include p.paper_id in GROUP BY
        HAVING COUNT(DISTINCT p.FieldID) = ARRAY_LENGTH(@topics)
    ),
    
    -- Apply the entity topic filter if needed
    final_papers AS (
        SELECT gp.*
        FROM grant_papers gp
        {'JOIN filtered_papers fp ON gp.paper_id = fp.paper_id' 
         if topics else ''}
    ),
    
    -- Paper authors
    paa AS (SELECT 
        researcher_id,
        paper_id,
    FROM `{df_paper_author_affiliations_ref}`),
    paper_authors AS (
        SELECT DISTINCT 
            paa.paper_id,
            paa.researcher_id
        FROM  paa
        JOIN final_papers fp ON paa.paper_id = fp.paper_id
    ),
    
    -- Researcher organizations
    researcher_orgs AS (
        SELECT 
            r.researcher_id,
            r.grid_id
        FROM `{df_researcher_ref}` r
        JOIN paper_authors pa ON r.researcher_id = pa.researcher_id
    ),
    
    -- Organization names and counts
    org_counts AS (
        SELECT 
            COALESCE(g.name, 'Unknown Organization') AS org_name,
            COUNT(DISTINCT ro.researcher_id) AS researcher_count
        FROM researcher_orgs ro
        LEFT JOIN `{df_grid_ref}` g ON ro.grid_id = g.id
        GROUP BY org_name
        ORDER BY researcher_count DESC
    )
    
    SELECT org_name AS name, researcher_count AS count
    FROM org_counts
    """
    logger.debug("%s", sql)
    df = await read_from_sql_async(sql, client, job_config=job_config)

    barchartData = [
        {row["name"]: row["count"]}
        for _, row in df.iterrows()
        if row["name"] != "Unknown Organization"
    ]
    return {"barchartData": barchartData}
