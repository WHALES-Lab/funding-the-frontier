from function.grant_selection import GrantSelection
from function.read_dataset_from_big_query import read_from_sql_async
from google.cloud import bigquery
import logging
import re

logger = logging.getLogger(__name__)


async def get_impact_entity_view_policy_data(
    df_grant_to_paper_ref: str,
    df_paper_to_policy_ref: str,
    df_policy_ref: str,
    df_policy_to_classification_ref: str,
    grants: GrantSelection,
    entity_topic: str = "all",
    entity_level: str = None,
    group_by_field: str = "policy_source_title",
    df_grant_to_field_l1_ref: str = None,
    grant_field_id: str = None,
    client=None,
):
    """Get analysis data for policy sources (indirect impact path).

    Args:
        df_grant_to_paper_ref: BigQuery table mapping grants to papers.
        df_paper_to_policy_ref: BigQuery table mapping papers to policies.
        df_policy_ref: BigQuery policy table.
        df_policy_to_classification_ref: BigQuery table mapping policies to
            classifications.
        grants: Grant IDs to analyze.
        entity_topic: Topic to filter by, or "all".
        entity_level: Classification column used for the topic filter.
        group_by_field: Policy column to group by: "policy_source_title",
            "policy_source_country" or "policy_source_type".
        df_grant_to_field_l1_ref: BigQuery table mapping grants to L1 fields.
        grant_field_id: Optional L1 field code used to filter the grants.
        client: BigQuery client.

    Returns:
        A dict with "barchartData" (list of {name: count}).

    Raises:
        ValueError: If group_by_field or entity_level is not a supported value.
    """
    valid_group_fields = [
        "policy_source_title",
        "policy_source_country",
        "policy_source_type",
    ]
    if group_by_field not in valid_group_fields:
        raise ValueError(
            f"Invalid group_by_field: {group_by_field}. Must be one of {valid_group_fields}"
        )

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

    # Build the base CTE (grant -> paper -> policy).
    base_sql = f"""
    WITH base AS (
        SELECT
            g2p.grant_id,
            g2p.paper_id,
            p2pol.policy_id
        FROM `{df_grant_to_paper_ref}` g2p
        JOIN `{df_paper_to_policy_ref}` p2pol
            ON g2p.paper_id = p2pol.paper_id
        WHERE g2p.grant_id IN ({filtered_grants.sql})
    )
    """
    true_var = "L0"

    # Add the topic filter.
    logger.debug("%s %s", "entity_level: ", entity_level)
    if entity_topic != "all":
        if not re.fullmatch(r"L[0-9]{1,2}", str(entity_level)):
            raise ValueError("entity_level must be a topic level such as 'L1'")
        true_var = entity_level
        filter_sql = f"""
        , filtered_policy AS (
            SELECT policy_id
            FROM `{df_policy_to_classification_ref}`
            WHERE {true_var} = @entity_topic
        )
        , final_base AS (
            SELECT b.*
            FROM base b
            JOIN filtered_policy f ON b.policy_id = f.policy_id
        )
        """
    else:
        filter_sql = """
        , final_base AS (
            SELECT * FROM base
        )
        """

    # Add policy info and grouped statistics.
    policy_sql = f"""
    , policy_data AS (
        SELECT
            p.{group_by_field} AS name,
            fb.policy_id
        FROM final_base fb
        JOIN `{df_policy_ref}` p
            ON fb.policy_id = p.policy_id
    )
    , grouped_data AS (
        SELECT
            name,
            COUNT(DISTINCT policy_id) AS count
        FROM policy_data
        WHERE name IS NOT NULL AND name != ''
        GROUP BY name
        ORDER BY count DESC
    )
    SELECT name, count FROM grouped_data
    """

    sql = base_sql + filter_sql + policy_sql
    df = await read_from_sql_async(sql, client, job_config=job_config)

    barchartData = [{row["name"]: row["count"]} for _, row in df.iterrows()]
    return {"barchartData": barchartData}
