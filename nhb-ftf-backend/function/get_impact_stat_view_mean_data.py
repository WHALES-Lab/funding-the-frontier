from function.grant_selection import GrantSelection
import pandas as pd
from google.cloud import bigquery

import time as _time
import concurrent.futures as _cf
import logging

logger = logging.getLogger(__name__)

# A BigQuery call here sometimes hangs and never returns, leaving the Impact Type
# View loading forever. Give each try a time limit and retry once; the SQL and
# its result are unchanged.
_QUERY_TIMEOUT_S = 60
_QUERY_TRIES = 2


def _read_with_timeout_retry(sql, client, job_config):
    """Run a query with a time limit per try, retrying once before raising.

    Args:
      sql: SQL query.
      client: BigQuery client.
      job_config: Query job config.

    Returns:
      pandas.DataFrame: Query result.
    """
    for attempt in range(1, _QUERY_TRIES + 1):
        t0 = _time.time()
        job = None
        logger.info(f"[ImpactStat] query start (try {attempt}/{_QUERY_TRIES})")
        try:
            job = client.query(sql, job_config=job_config, timeout=_QUERY_TIMEOUT_S)
            rows = job.result(timeout=_QUERY_TIMEOUT_S)
            df = rows.to_dataframe()
            logger.info(f"[ImpactStat] query done in {_time.time() - t0:.1f}s")
            return df
        except (_cf.TimeoutError, TimeoutError, Exception) as e:
            logger.error(
                f"[ImpactStat] query failed after {_time.time() - t0:.1f}s (try {attempt}): {type(e).__name__}: {e}"
            )
            try:
                if job is not None:
                    job.cancel()
            except Exception:
                pass
            if attempt == _QUERY_TRIES:
                raise


def get_impact_stat_view_mean_data(
    grant_ref: str, selected_grants: GrantSelection, client=None
):
    """Return the mean of each impact metric, for all grants and for the selected
    grants.

    Each metric is capped to its 0% and 95% quantiles before averaging. NULL values
    are skipped, and a mean with no values is returned as 0.

    Args:
        grant_ref: Full BigQuery table name, e.g. `project.dataset.Grants_with_measure`.
        selected_grants: Selected grant IDs passed to the SQL.
        client: BigQuery client.

    Returns:
        A dict mapping "<metric>MeanData" to {"global": mean, "selected": mean},
        e.g. {"numPaperMeanData": {"global": 12.358, "selected": 12.359}, ...}.
    """
    metrics = [
        "num_paper",
        "num_hit_paper",
        "num_disruptive_paper",
        "num_patent",
        "num_clinical_trial",
        "num_citing_patent",
        "num_citing_clinical_trial",
        "num_citing_policy",
        "num_citing_newsfeed",
    ]

    # First use a CTE to compute the floor/root of each metric (0% / 95% quantiles)
    floors_roots = []
    for m in metrics:
        floors_roots.append(
            f"APPROX_QUANTILES({m}, 100)[OFFSET(0)] AS {m}_floor,\n"
            f"APPROX_QUANTILES({m}, 100)[OFFSET(95)] AS {m}_root"
        )
    floors_roots_sql = ",\n".join(floors_roots)

    # Two CTEs, global_capped / selected_capped, apply the cap to the full table and to selected_grants respectively
    def cap_expr(m):
        """Return the SQL expression that caps a metric to its floor and root.

        Args:
          m: Metric column name.

        Returns:
          str: SQL expression aliased as `<m>_cap`.
        """
        return (
            f"GREATEST(\n"
            f"  LEAST(g.{m}, q.{m}_root),\n"
            f"  q.{m}_floor\n"
            f") AS {m}_cap"
        )

    global_caps_sql = ",\n".join([cap_expr(m) for m in metrics])
    selected_caps_sql = global_caps_sql

    # The final SELECT averages each m_cap over the two sets
    select_parts = []
    for m in metrics:
        # Convert column names to camelCase, e.g. num_paper -> numPaper
        parts = m.split("_")
        col_name = parts[0] + "".join(w.capitalize() for w in parts[1:])
        select_parts.append(
            f"(SELECT AVG({m}_cap) FROM global_capped) AS {col_name}Global"
        )
        select_parts.append(
            f"(SELECT AVG({m}_cap) FROM selected_capped) AS {col_name}Selected"
        )
    select_sql = ",\n".join(select_parts)

    full_sql = f"""
    WITH
      quantiles AS (
        SELECT
    {floors_roots_sql}
        FROM `{grant_ref}`
      ),
      global_capped AS (
        SELECT
    {global_caps_sql}
        FROM `{grant_ref}` AS g
        CROSS JOIN quantiles AS q
      ),
      selected_capped AS (
        SELECT
    {selected_caps_sql}
        FROM `{grant_ref}` AS g
        CROSS JOIN quantiles AS q
        WHERE g.grant_id IN ({selected_grants.sql})
      )
    SELECT
    {select_sql}
    """

    job_config = bigquery.QueryJobConfig()

    # Returns only one row, with 2 * len(metrics) columns
    row = _read_with_timeout_retry(full_sql, client, job_config).iloc[0]

    def _mean(value):
        # AVG is NULL when there are no values (e.g. no selected grants): report 0
        """Return the value as a float, or 0 if it is NULL.

        Args:
          value: AVG value from the query.

        Returns:
          float: The mean, or 0.
        """
        return 0 if pd.isna(value) else float(value)

    result = {}
    for m in metrics:
        parts = m.split("_")
        col_name = parts[0] + "".join(w.capitalize() for w in parts[1:])
        result[f"{col_name}MeanData"] = {
            "global": _mean(row[f"{col_name}Global"]),
            "selected": _mean(row[f"{col_name}Selected"]),
        }

    return result
