import pandas as pd

import time
import asyncio
import logging

logger = logging.getLogger(__name__)


async def read_from_sql_async(sql, client, job_config=None, test_mode=False, name=None):
    """Run a BigQuery query asynchronously in a thread pool.

    Args:
      sql: SQL query.
      client: BigQuery client.
      job_config: Optional query job config.
      test_mode: If True, return an empty dataframe without querying.
      name: Optional task name, used in the timing log.

    Returns:
      pandas.DataFrame: Query result, or None if the query failed.
    """
    t0 = time.time()

    if test_mode:
        return pd.DataFrame()

    # Use a thread pool to run the blocking BigQuery operation
    loop = asyncio.get_running_loop()

    def run_query():
        """Run the query and return the result as a dataframe.

        Returns:
          pandas.DataFrame: Query result, or None if the query failed.
        """
        try:
            if job_config:
                query_job = client.query(sql, job_config=job_config)
            else:
                query_job = client.query(sql)

            results = query_job.result()
            return results.to_dataframe()
        except Exception as e:
            logger.error(f"BigQuery error: {e}")
            logger.error(f"Error sql is \n\n{sql}\n\n")

    # Run the blocking operation in a separate thread
    result = await loop.run_in_executor(None, run_query)
    if name:
        logger.info(f"[Task {name}] from sql, time cost = {time.time() - t0}")
    else:
        logger.info(f"[Task]time cost = {time.time() - t0}")
    return result


def read_from_sql(sql, client, job_config=None):
    """Run a BigQuery query and return the result as a dataframe.

    Args:
      sql: SQL query.
      client: BigQuery client.
      job_config: Optional query job config.

    Returns:
      pandas.DataFrame: Query result.
    """
    if job_config:
        query_job = client.query(sql, job_config=job_config)
    else:
        query_job = client.query(sql)
    results = query_job.result()
    df = results.to_dataframe()
    return df
