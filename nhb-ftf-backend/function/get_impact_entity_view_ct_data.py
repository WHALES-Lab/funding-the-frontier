import re

from google.cloud import bigquery
from function.grant_selection import GrantSelection
from function.read_dataset_from_big_query import read_from_sql_async


async def get_impact_entity_view_ct_data(
    df_grant_to_paper_ref: str = None,
    df_grant_to_clinical_trial_ref: str = None,
    df_paper_to_clinical_trial_ref: str = None,
    df_clinical_trial_ref: str = None,
    df_clinical_trial_to_intervention_ref: str = None,
    df_clinical_trial_to_meshterm_with_field_level_ref: str = None,
    grants: GrantSelection = None,
    entity_topic: str = "all",
    entity_level: str = None,
    impact_type: str = "direct",
    ct_sub: str = "phase",
    df_grant_to_field_l1_ref: str = None,
    grant_field_id: str = None,
    client=None,
):
    """Count clinical trials linked to the given grants for the entity view bar chart.

    Args:
        df_grant_to_paper_ref: BigQuery table mapping grants to papers.
        df_grant_to_clinical_trial_ref: BigQuery table mapping grants to clinical
            trials.
        df_paper_to_clinical_trial_ref: BigQuery table mapping papers to clinical
            trials.
        df_clinical_trial_ref: BigQuery clinical trial table.
        df_clinical_trial_to_intervention_ref: BigQuery table mapping clinical trials to
            interventions.
        df_clinical_trial_to_meshterm_with_field_level_ref: BigQuery table mapping
            clinical trials to MeSH terms with field levels.
        grants: Grant IDs to analyze.
        entity_topic: Topic to filter by, or "all".
        entity_level: Column used for the topic filter.
        impact_type: "direct" or "indirect".
        ct_sub: Group by "phase" or "type".
        df_grant_to_field_l1_ref: BigQuery table mapping grants to L1 fields.
        grant_field_id: Optional L1 field code used to filter the grants.
        client: BigQuery client.

    Returns:
        A dict with "barchartData" (list of {name: count}).

    Raises:
        ValueError: If impact_type, ct_sub or entity_level is not a supported value.
    """
    if not grants:
        return {"barchartData": []}

    # Apply the field filter if a field ID is specified.
    filtered_grants = grants

    if grant_field_id and grant_field_id.strip() != "":
        filtered_grants = grants.in_field(df_grant_to_field_l1_ref, grant_field_id)

    if impact_type not in ["direct", "indirect"]:
        raise ValueError("impact_type must be 'direct' or 'indirect'")
    if ct_sub not in ["phase", "type"]:
        raise ValueError("ct_sub must be 'phase' or 'type'")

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
                clinical_trial_id
            FROM `{df_grant_to_clinical_trial_ref}`
            WHERE grant_id IN ({filtered_grants.sql})
        )
        """
    else:
        base_sql = f"""
        WITH base AS (
            SELECT 
                g2p.grant_id,
                g2p.paper_id,
                p2ct.clinical_trial_id
            FROM `{df_grant_to_paper_ref}` g2p
            JOIN `{df_paper_to_clinical_trial_ref}` p2ct
                ON g2p.paper_id = p2ct.paper_id
            WHERE g2p.grant_id IN ({filtered_grants.sql})
        )
        """

    # Add the topic filter.
    if entity_topic != "all":
        if not re.fullmatch(r"L[0-9]{1,2}", str(entity_level)):
            raise ValueError("entity_level must be a topic level such as 'L1'")
        filter_sql = f"""
        , filtered_ct AS (
            SELECT clinical_trial_id
            FROM `{df_clinical_trial_to_meshterm_with_field_level_ref}`
            WHERE {entity_level} = @entity_topic
        )
        , final_base AS (
            SELECT b.*
            FROM base b
            JOIN filtered_ct f ON b.clinical_trial_id = f.clinical_trial_id
        )
        """
    else:
        filter_sql = """
        , final_base AS (
            SELECT * FROM base
        )
        """

    # Build grouped counts based on ct_sub.
    if ct_sub == "phase":
        group_sql = f"""
        , grouped_data AS (
            SELECT 
                ct.phase AS name,
                COUNT(DISTINCT fb.clinical_trial_id) AS count
            FROM final_base fb
            JOIN `{df_clinical_trial_ref}` ct 
                ON fb.clinical_trial_id = ct.clinical_trial_id
            GROUP BY ct.phase
            ORDER BY count DESC
        )
        SELECT name, count FROM grouped_data
        """
    else:
        group_sql = f"""
        , grouped_data AS (
            SELECT 
                i.type AS name,
                COUNT(DISTINCT fb.clinical_trial_id) AS count
            FROM final_base fb
            JOIN `{df_clinical_trial_to_intervention_ref}` i 
                ON fb.clinical_trial_id = i.clinical_trial_id
            GROUP BY i.type
            ORDER BY count DESC
        )
        SELECT name, count FROM grouped_data
        """

    sql = base_sql + filter_sql + group_sql

    df = await read_from_sql_async(sql, client, job_config=job_config)

    barchartData = [
        {row["name"]: row["count"]}
        for _, row in df.iterrows()
        if row["name"] and row["name"] != "null"
    ]
    return {"barchartData": barchartData}
