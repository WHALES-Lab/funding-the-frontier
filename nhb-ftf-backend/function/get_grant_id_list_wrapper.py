import sys
from google.cloud import bigquery
import logging

logger = logging.getLogger(__name__)

sys.path.append("../classes")


def get_grant_id_list_wrapper(
    table_ref,
    start_year=None,
    end_year=None,
    funding_usd=None,
    country=None,
    funding_agency=None,
    sub_institute=None,
    grant_topic_code_list=None,
    grants=None,
):
    """Build the query of the grant ids that match the given filters.

    The query is parameterized; every filter is optional.

    Args:
      table_ref: BigQuery table of the grants.
      start_year: [min, max] start year.
      end_year: [min, max] end year.
      funding_usd: [min, max] funding amount in USD.
      country: Country name.
      funding_agency: Funding agency dict.
      sub_institute: List of dicts with 'funderGridID'.
      grant_topic_code_list: Grant topic codes.
      grants: GrantSelection to filter, or None.

    Returns:
      Tuple (SQL with one column, grant_id; its query parameters).
    """
    query_parameters = []
    where_clauses = []

    logger.debug(
        "%s %s",
        "get_grant_id_list_wrapper(), input parameters: ",
        {
            "start_year": start_year,
            "end_year": end_year,
            "funding_usd": funding_usd,
            "country": country,
            "funding_agency": funding_agency,
            "sub_institute": sub_institute,
            "grant_topic_code_list": grant_topic_code_list,
            "grants": len(grants) if grants is not None else 0,
        },
    )

    if start_year:
        where_clauses.append("g.start_year BETWEEN @start_year_min AND @start_year_max")
        query_parameters.append(
            bigquery.ScalarQueryParameter("start_year_min", "INT64", start_year[0])
        )
        query_parameters.append(
            bigquery.ScalarQueryParameter("start_year_max", "INT64", start_year[1])
        )

    if end_year:
        where_clauses.append("g.end_year BETWEEN @end_year_min AND @end_year_max")
        query_parameters.append(
            bigquery.ScalarQueryParameter("end_year_min", "INT64", end_year[0])
        )
        query_parameters.append(
            bigquery.ScalarQueryParameter("end_year_max", "INT64", end_year[1])
        )

    if funding_usd:
        where_clauses.append("g.funding_usd BETWEEN @funding_min AND @funding_max")
        query_parameters.append(
            bigquery.ScalarQueryParameter("funding_min", "FLOAT64", funding_usd[0])
        )
        query_parameters.append(
            bigquery.ScalarQueryParameter("funding_max", "FLOAT64", funding_usd[1])
        )

    # sub_institute is a list of dicts; extract the valid funderGridID values from it
    if sub_institute:
        funder_grid_ids = [
            item["funderGridID"] for item in sub_institute if item["funderGridID"]
        ]
        if funder_grid_ids:
            where_clauses.append("g.grid_id IN UNNEST(@funder_grid_ids)")
            query_parameters.append(
                bigquery.ArrayQueryParameter(
                    "funder_grid_ids", "STRING", funder_grid_ids
                )
            )
            logger.debug("%s %s", "funder_grid_ids: ", funder_grid_ids)

    # Filter by grant_id. Not `if grants:`: a selection of 0 grants is a filter too
    if grants is not None:
        where_clauses.append(f"g.grant_id IN ({grants.sql})")

    # Filter by grant_topic_code
    if grant_topic_code_list:
        where_clauses.append("g.code IN UNNEST(@grant_codes)")
        query_parameters.append(
            bigquery.ArrayQueryParameter("grant_codes", "INT64", grant_topic_code_list)
        )

    # Build the WHERE clause
    where_sql = ""
    if where_clauses:
        where_sql = "WHERE\n  " + "\n  AND ".join(where_clauses)

    sql = f"""
    SELECT DISTINCT g.grant_id
    FROM `{table_ref}` AS g
    {where_sql}
    """.strip()

    return sql, query_parameters
