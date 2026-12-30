import re
from google.cloud import bigquery
from function.grant_selection import GrantSelection
from function.read_dataset_from_big_query import read_from_sql_async


async def get_impact_entity_view_patent_data(
    df_grant_to_paper_ref: str = None,
    df_grant_to_patent_ref: str = None,
    df_paper_to_patent_ref: str = None,
    df_patent_to_cpc_ref: str = None,
    df_patent_to_assignee_ref: str = None,
    df_grid_ref: str = None,
    grants: GrantSelection = None,
    entity_topic: str = "all",
    entity_level: str = None,
    impact_type: str = "direct",  # "direct" or "indirect"
    df_grant_to_field_l1_ref: str = None,
    grant_field_id: str = None,
    client=None,
):
    """Count patents by assignee for the grants in the entity view bar chart.

    University assignees are excluded.

    Args:
        df_grant_to_paper_ref: BigQuery table mapping grants to papers.
        df_grant_to_patent_ref: BigQuery table mapping grants to patents.
        df_paper_to_patent_ref: BigQuery table mapping papers to patents.
        df_patent_to_cpc_ref: BigQuery table mapping patents to CPC codes.
        df_patent_to_assignee_ref: BigQuery table mapping patents to assignees.
        df_grid_ref: BigQuery GRID organization table.
        grants: Grant IDs to analyze.
        entity_topic: CPC topic to filter by, or "all".
        entity_level: CPC level ("L0" to "L3") of entity_topic.
        impact_type: "direct" or "indirect".
        df_grant_to_field_l1_ref: BigQuery table mapping grants to L1 fields.
        grant_field_id: Optional L1 field code used to filter the grants.
        client: BigQuery client.

    Returns:
        A dict with "barchartData" (list of {assignee: count}).

    Raises:
        ValueError: If impact_type is not "direct" or "indirect".
    """
    if not grants:
        return {"barchartData": []}

    # Apply the field filter if a field ID is specified.
    filtered_grants = grants

    if grant_field_id and grant_field_id.strip() != "":
        filtered_grants = grants.in_field(df_grant_to_field_l1_ref, grant_field_id)

    if impact_type not in ["direct", "indirect"]:
        raise ValueError("impact_type must be 'direct' or 'indirect'")

    # The main query uses the filtered grant ID list.
    job_config = bigquery.QueryJobConfig(
        query_parameters=[
            bigquery.ScalarQueryParameter("entity_topic", "STRING", entity_topic),
        ]
    )

    # Build the base CTE.
    if impact_type == "direct":
        base_sql = f"""
        WITH base AS (
            SELECT
                grant_id,
                patent_id
            FROM `{df_grant_to_patent_ref}`
            WHERE grant_id IN ({filtered_grants.sql})
        )
        """
    else:
        base_sql = f"""
        WITH base AS (
            SELECT
                g2p.grant_id,
                g2p.paper_id,
                p2pat.patent_id
            FROM `{df_grant_to_paper_ref}` g2p
            JOIN `{df_paper_to_patent_ref}` p2pat
                ON g2p.paper_id = p2pat.paper_id
            WHERE g2p.grant_id IN ({filtered_grants.sql})
        )
        """

    # Add the topic filter.
    if entity_topic != "all":
        map_dict = {
            "L0": "cpc_section",
            "L1": "cpc_class",
            "L2": "cpc_subclass",
            "L3": "cpc_group",
        }
        true_var = map_dict[entity_level]
        filter_sql = f"""
        , filtered_patent AS (
            SELECT patent_id
            FROM `{df_patent_to_cpc_ref}`
            WHERE {true_var} = @entity_topic
        )
        , final_base AS (
            SELECT b.*
            FROM base b
            JOIN filtered_patent f ON b.patent_id = f.patent_id
        )
        """
    else:
        filter_sql = """
        , final_base AS (
            SELECT * FROM base
        )
        """

    # Add patent assignees and exclude university assignees.
    assignee_sql = f"""
    , patent_assignees AS (
        SELECT pa.name, fb.patent_id, fb.grant_id, g.types AS org_type
        FROM final_base fb
        JOIN `{df_patent_to_assignee_ref}` pa ON fb.patent_id = pa.patent_id
        LEFT JOIN `{df_grid_ref}` g ON pa.grid_id = g.id
        -- exclude university assignees
        WHERE g.types NOT LIKE '%Education%'
    )
    """

    group_sql = """
    , grouped_data AS (
        SELECT
            name,
            COUNT(DISTINCT patent_id) AS count
        FROM patent_assignees
        GROUP BY name
        ORDER BY count DESC
    )
    SELECT name, count FROM grouped_data
    """

    sql = base_sql + filter_sql + assignee_sql + group_sql

    df = await read_from_sql_async(sql, client, job_config=job_config)

    exclude_pattern = re.compile(
        r"(?i)(university|massachusetts\s+institute\s+of\s+technology|harvard\s+college|california\s+institute\s+of\s+technology\s+caltech)"
    )

    barchartData = [
        {row["name"]: row["count"]}
        for _, row in df.iterrows()
        if row["name"] and not exclude_pattern.search(row["name"])
    ]
    return {"barchartData": barchartData}
