import pandas as pd
from function.grant_selection import GrantSelection
from function.read_dataset_from_big_query import read_from_sql
from google.cloud import bigquery
import logging

logger = logging.getLogger(__name__)


# Frontend `PICardSortMetric` value -> column of the final SELECT
SORT_COLUMNS = {
    "productivity": "productivity",
    "h-index": "h_index",
    "total publications": "total_publications",
    "total grants": "total_grants",
}
MAX_PAGE_SIZE = 500


def get_pi_view_card_data(
    grant_investigator_with_metric_ref: str,
    researcher_ref: str,
    grid_ref: str,
    grants: GrantSelection,
    selected_university: str,
    selected_sort_metric: str,
    selected_sort_order: str = "descending",
    client=None,
    page_num=1,
    page_size=50,
    funded_scope_grants=None,
):
    """Return one page of the PI card list.

    Used by both modes:

    - Historical: `grants` is the selected grants and
      `funded_scope_grants` is None (everyone counts as funded).
    - Prediction: `grants` is the high-score predicted grants of the whole
      dataset and `funded_scope_grants` is all selected grants (any year). A PI
      is "funded" if they are a PI of any grant in `funded_scope_grants`.

    The query takes the PI rows of `grants` (one row per grant x PI) with an
    optional university filter on the row's organization name, deduplicates by
    researcher_id keeping the row with the highest h-index, sorts all PIs by the
    selected metric and order (NULLs last, researcher_id as tie-breaker), then takes one
    page.

    Args:
        grant_investigator_with_metric_ref: BigQuery grant investigator table with
            metrics.
        researcher_ref: BigQuery researcher table.
        grid_ref: BigQuery GRID organization table.
        grants: Grants whose PIs are listed.
        selected_university: Organization name to filter by, or "all".
        selected_sort_metric: Key of SORT_COLUMNS; defaults to productivity.
        selected_sort_order: "ascending" or "descending".
        client: BigQuery client.
        page_num: 1-based page number.
        page_size: Page size, capped at MAX_PAGE_SIZE.
        funded_scope_grants: Grants that define "funded" PIs, or None.

    Returns:
        {"data": [card, ...], "total": <#PIs after filter>,
         "fundedCount": <#funded PIs after filter>}
    """
    page_num = max(1, int(page_num))
    page_size = max(1, min(MAX_PAGE_SIZE, int(page_size)))
    offset = (page_num - 1) * page_size

    sort_col = SORT_COLUMNS.get((selected_sort_metric or "").lower(), "productivity")
    sort_dir = "ASC" if (selected_sort_order or "").lower() == "ascending" else "DESC"

    query_parameters = [
        bigquery.ScalarQueryParameter("page_size", "INT64", page_size),
        bigquery.ScalarQueryParameter("offset", "INT64", offset),
    ]

    # University filter: same as the former frontend filter on `organizationName`
    uni_filter = ""
    if (selected_university or "all").lower() != "all":
        uni_filter = (
            "AND COALESCE(g.name, 'Unknown Organization') = @selected_university"
        )
        query_parameters.append(
            bigquery.ScalarQueryParameter(
                "selected_university", "STRING", selected_university
            )
        )

    # "Funded" = PI of any grant in the selected scope (prediction mode only)
    if funded_scope_grants is None:
        funded_cte = ""
        funded_join = ""
        funded_expr = "TRUE"
    else:
        funded_cte = f"""
    funded AS (
        SELECT DISTINCT researcher_id
        FROM `{grant_investigator_with_metric_ref}`
        WHERE grant_id IN ({funded_scope_grants.sql})
    ),"""
        funded_join = "LEFT JOIN funded f ON inv.researcher_id = f.researcher_id"
        funded_expr = "(f.researcher_id IS NOT NULL)"

    sql = f"""
    WITH inv AS (
        SELECT
            gi.researcher_id,
            gi.grid_id,
            gi.`h-index` AS h_index,
            gi.productivity,
            gi.Pi_career_age AS career_age,
            gi.gender_label,
            gi.ethnicity_label,
            r.first_name,
            r.last_name,
            r.total_publications,
            r.total_grants,
            COALESCE(g.name, 'Unknown Organization') AS organization_name
        FROM `{grant_investigator_with_metric_ref}` gi
        JOIN `{researcher_ref}` r
            ON gi.researcher_id = r.researcher_id
        LEFT JOIN `{grid_ref}` g
            ON gi.grid_id = g.id
        WHERE gi.grant_id IN ({grants.sql})
        {uni_filter}
    ),{funded_cte}
    dedup AS (
        SELECT
            inv.*,
            {funded_expr} AS is_funded,
            ROW_NUMBER() OVER (
                PARTITION BY inv.researcher_id
                ORDER BY inv.h_index DESC NULLS LAST
            ) AS rn
        FROM inv
        {funded_join}
    )
    SELECT
        researcher_id, first_name, last_name, grid_id, organization_name,
        h_index, productivity, total_publications, total_grants,
        career_age, gender_label, ethnicity_label, is_funded,
        COUNT(*) OVER () AS total_count,
        COUNTIF(is_funded) OVER () AS funded_count
    FROM dedup
    WHERE rn = 1
    ORDER BY {sort_col} {sort_dir} NULLS LAST, researcher_id
    LIMIT @page_size
    OFFSET @offset
    """
    job_config = bigquery.QueryJobConfig(query_parameters=query_parameters)
    logger.debug("%s", sql)
    df = read_from_sql(sql, client, job_config=job_config)

    gender_map = {1: "male", 0: "female"}
    ethnicity_map = {0: "white", 1: "hispanic", 2: "black", 3: "asian"}

    def num(v, cast):
        """Cast a value, or return None if it is null.

        Args:
          v: Value to cast.
          cast: Cast function, e.g. int or float.

        Returns:
          The cast value, or None.
        """
        return cast(v) if pd.notnull(v) else None

    cards = []
    for _, row in df.iterrows():
        is_funded = bool(row["is_funded"])
        cards.append(
            {
                "researcherID": row["researcher_id"],
                "demographicInfo": {
                    "fullName": f"{row['first_name'] or ''} {row['last_name'] or ''}".strip(),
                    "organizationName": row["organization_name"],
                    "gender": gender_map.get(row["gender_label"], "unknown"),
                    "ethnicity": ethnicity_map.get(row["ethnicity_label"], "unknown"),
                    "careerAge": num(row["career_age"], int),
                    "weblink": "",
                    "isInSubInstitute": is_funded,
                    "isFunded": is_funded,
                },
                "scisciIndex": {
                    "hIndex": num(row["h_index"], float),
                    "productivity": num(row["productivity"], float),
                    "totalPublications": num(row["total_publications"], int),
                    "totalGrants": num(row["total_grants"], int),
                    "pScore": 0,
                },
            }
        )

    total = int(df["total_count"].iloc[0]) if len(df) else 0
    funded_count = int(df["funded_count"].iloc[0]) if len(df) else 0
    if len(df) == 0 and page_num > 1:
        # Page past the end: still report the totals
        first = get_pi_view_card_data(
            grant_investigator_with_metric_ref,
            researcher_ref,
            grid_ref,
            grants,
            selected_university,
            selected_sort_metric,
            selected_sort_order,
            client=client,
            page_num=1,
            page_size=1,
            funded_scope_grants=funded_scope_grants,
        )
        return {
            "data": [],
            "total": first["total"],
            "fundedCount": first["fundedCount"],
        }
    return {"data": cards, "total": total, "fundedCount": funded_count}


def get_pi_view_card_university_list(
    grant_investigator_with_metric_ref: str,
    researcher_ref: str,
    grid_ref: str,
    grants: GrantSelection,
    client=None,
):
    """Return the university options of the PI card list.

    Lists every organization that appears for `grants`, with its number of PIs.
    It uses the same organization definition as the card query (`COALESCE(grid.name,
    'Unknown Organization')` of the grant x PI row), so selecting an option returns
    exactly `count` PIs.

    Args:
        grant_investigator_with_metric_ref: BigQuery grant investigator table with
            metrics.
        researcher_ref: BigQuery researcher table.
        grid_ref: BigQuery GRID organization table.
        grants: Grants whose PIs are counted.
        client: BigQuery client.

    Returns:
        [{"name": str, "count": int}, ...] sorted by count (descending), then name.
    """
    sql = f"""
    SELECT
        COALESCE(g.name, 'Unknown Organization') AS organization_name,
        COUNT(DISTINCT gi.researcher_id) AS researcher_count
    FROM `{grant_investigator_with_metric_ref}` gi
    JOIN `{researcher_ref}` r
        ON gi.researcher_id = r.researcher_id
    LEFT JOIN `{grid_ref}` g
        ON gi.grid_id = g.id
    WHERE gi.grant_id IN ({grants.sql})
    GROUP BY organization_name
    ORDER BY researcher_count DESC, organization_name
    """
    job_config = bigquery.QueryJobConfig()
    df = read_from_sql(sql, client, job_config=job_config)
    return [
        {"name": row["organization_name"], "count": int(row["researcher_count"])}
        for _, row in df.iterrows()
    ]
