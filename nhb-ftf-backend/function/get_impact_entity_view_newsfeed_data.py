from google.cloud import bigquery
from function.grant_selection import GrantSelection
from function.read_dataset_from_big_query import read_from_sql_async
import logging

logger = logging.getLogger(__name__)


async def get_impact_entity_view_newsfeed_data(
    df_grant_to_paper_ref: str,
    df_paper_to_newsfeed_ref: str,
    df_newsfeed_ref: str,
    grants: GrantSelection,
    entity_topic: str = "all",
    entity_level: str = None,
    df_grant_to_field_l1_ref: str = None,
    grant_field_id: str = None,
    client=None,
):
    """Get the country distribution of newsfeeds (indirect impact path).

    Args:
        df_grant_to_paper_ref: BigQuery table mapping grants to papers.
        df_paper_to_newsfeed_ref: BigQuery table mapping papers to newsfeeds.
        df_newsfeed_ref: BigQuery newsfeed table.
        grants: Grant IDs to analyze.
        entity_topic: Topic to filter by, or "all".
        entity_level: Level of entity_topic.
        df_grant_to_field_l1_ref: BigQuery table mapping grants to L1 fields.
        grant_field_id: Optional L1 field code used to filter the grants.
        client: BigQuery client.

    Returns:
        A dict with "barchartData" (list of {country: count}).
    """
    if not grants:
        return {"barchartData": []}

    # Apply the field filter if a field ID is specified.
    filtered_grants = grants

    if grant_field_id and grant_field_id.strip() != "":
        filtered_grants = grants.in_field(df_grant_to_field_l1_ref, grant_field_id)

    job_config = bigquery.QueryJobConfig(
        query_parameters=[
            bigquery.ScalarQueryParameter("entity_topic", "STRING", entity_topic),
        ]
    )

    # Build the base CTE (grant -> paper -> newsfeed).
    base_sql = f"""
    WITH base AS (
        SELECT
            g2p.grant_id,
            g2p.paper_id,
            p2n.newsfeed_id
        FROM `{df_grant_to_paper_ref}` g2p
        JOIN `{df_paper_to_newsfeed_ref}` p2n
            ON g2p.paper_id = p2n.paper_id
        WHERE g2p.grant_id IN ({filtered_grants.sql})
        )
    """
    map_dict = {
        "L0": "Country",
        "L1": "Outlet or Author",
    }
    # Add the topic filter.
    true_var = map_dict["L0"]
    if entity_topic != "all":
        true_var = map_dict[entity_level]
        filter_sql = f"""
        , filtered_newsfeed AS (
            SELECT newsfeed_id
            FROM `{df_newsfeed_ref}`
            WHERE `{true_var}` = @entity_topic
        )
        , final_base AS (
            SELECT b.*
            FROM base b
            WHERE b.newsfeed_id IN (SELECT newsfeed_id FROM filtered_newsfeed)
        )
        """
    else:
        filter_sql = """
        , final_base AS (
            SELECT * FROM base
        )
        """

    # Add newsfeed country information. IN instead of JOIN: a newsfeed id can have many
    # rows here (id -1 has 170,552), and joining them to every citation is very slow.
    newsfeed_sql = f"""
    , newsfeed_data AS (
        SELECT
            n.Country AS country,
            n.newsfeed_id
        FROM `{df_newsfeed_ref}` n
        WHERE n.newsfeed_id IN (SELECT newsfeed_id FROM final_base)
    )
    """

    group_sql = """
    , grouped_data AS (
        SELECT
            country AS name,
            COUNT(DISTINCT newsfeed_id) AS count
        FROM newsfeed_data
        WHERE country IS NOT NULL
        GROUP BY country
        ORDER BY count DESC
    )
    SELECT name, count FROM grouped_data
    """

    sql = base_sql + filter_sql + newsfeed_sql + group_sql
    df = await read_from_sql_async(sql, client, job_config=job_config)

    barchartData = [{row["name"]: row["count"]} for _, row in df.iterrows()]
    return {"barchartData": barchartData}
