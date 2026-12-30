"""Selected grants, kept in BigQuery and named by a query id.

The grant ids matching a query are written to a table of `SELECTION_BQ_DATASET` and never
leave BigQuery: the frontend only holds the query id, and the SQL of every view reads the
ids from the table. The tables are deleted automatically after 24 hours.

The query id is a hash of the query, so the same query uses the same table. The query is
also kept in Redis, to rebuild its table after it was deleted.
"""

import datetime
import hashlib
import json
import logging
import re
import threading

import redis
from google.api_core.exceptions import NotFound
from google.cloud import bigquery

from config.database_config import BQ_PROJECT_ID, SELECTION_BQ_DATASET

logger = logging.getLogger(__name__)

QUERY_ID = re.compile(r"q_[0-9a-f]{32}")
MIN_LIFETIME = datetime.timedelta(hours=6)  # A table deleted sooner is built again
QUERY_TTL_SECONDS = 7 * 24 * 60 * 60

_redis = redis.Redis(host="localhost", port=6379, db=0)
_known = {}  # {query id: (GrantSelection, expiration time)}
_lock = threading.Lock()
_build_locks = (
    {}
)  # {query id: lock}: the same query is not built twice at the same time


class SelectionExpired(Exception):
    """The table of a query id is gone and cannot be built again."""


class GrantSubset:
    """Grants given by a SQL query with one column, grant_id."""

    def __init__(self, sql):
        self.sql = sql

    def in_field(self, field_table, field_code):
        """The grants of a grant field (L1 field code)."""
        return GrantSubset(
            f"SELECT grant_id FROM `{field_table}` "
            f"WHERE code = {int(field_code)} AND grant_id IN ({self.sql})"
        )


class GrantSelection(GrantSubset):
    """Selected grants stored in a table. `len()` is the number of grants."""

    def __init__(self, query_id, num_grants):
        self.query_id, self.num_grants = query_id, num_grants
        table = f"{BQ_PROJECT_ID}.{SELECTION_BQ_DATASET}.{query_id}"
        super().__init__(f"SELECT grant_id FROM `{table}`")

    def __len__(self):
        return self.num_grants

    def to_json(self):
        return {"query_id": self.query_id, "num_grants": self.num_grants}


def empty_selection():
    return GrantSelection(None, 0)


def create_selection(client, sql, parameters=(), base=None):
    """Store the grants of a query.

    Args:
      client: BigQuery client.
      sql: Query with one column, grant_id, without duplicates.
      parameters: BigQuery query parameters.
      base: Query id of the selection that `sql` reads, if any.

    Returns:
      GrantSelection: The stored grants.
    """
    query = {
        "sql": sql,
        "parameters": [p.to_api_repr() for p in parameters],
        "base": base,
    }
    text = json.dumps(query, sort_keys=True)
    query_id = f"q_{hashlib.md5(text.encode('utf-8')).hexdigest()}"
    try:
        _redis.set(f"grant_selection:{query_id}", text, ex=QUERY_TTL_SECONDS)
    except redis.RedisError as e:
        logger.warning(f"[selection] could not store the query of {query_id}: {e}")
    return _find(client, query_id) or _build(client, query_id, query)


def get_selection(client, query_id):
    """Get the grants of a query id; no query id means no grants.

    Raises:
      SelectionExpired: If the table is gone and cannot be built again.
    """
    if not query_id:
        return empty_selection()
    if not QUERY_ID.fullmatch(query_id):
        raise SelectionExpired()
    selection = _find(client, query_id)
    if selection is not None:
        return selection
    try:
        text = _redis.get(f"grant_selection:{query_id}")
    except redis.RedisError:
        text = None
    if text is None:
        raise SelectionExpired()
    query = json.loads(text)
    if query["base"]:
        get_selection(client, query["base"])
    return _build(client, query_id, query)


def _find(client, query_id):
    """The selection of a table that exists and is not about to be deleted, or None."""
    now = datetime.datetime.now(datetime.timezone.utc)
    selection, expires = _known.get(query_id, (None, now))
    if expires - now > MIN_LIFETIME:
        return selection
    try:
        table = client.get_table(f"{BQ_PROJECT_ID}.{SELECTION_BQ_DATASET}.{query_id}")
    except NotFound:
        return None
    if table.expires is None or table.expires - now < MIN_LIFETIME:
        return None
    return _remember(query_id, table)


def _build(client, query_id, query):
    with _lock:
        build_lock = _build_locks.setdefault(query_id, threading.Lock())
    with build_lock:
        # Another request may have built it while this one was waiting
        selection = _find(client, query_id)
        if selection is None:
            selection = _run(client, query_id, query)
    with _lock:
        _build_locks.pop(query_id, None)
    return selection


def _run(client, query_id, query):
    """Write the grants of a query to its table."""
    target = f"{BQ_PROJECT_ID}.{SELECTION_BQ_DATASET}.{query_id}"
    config = bigquery.QueryJobConfig(
        destination=target, write_disposition="WRITE_TRUNCATE"
    )
    config.query_parameters = [
        (
            bigquery.ArrayQueryParameter
            if "arrayType" in p["parameterType"]
            else bigquery.ScalarQueryParameter
        ).from_api_repr(p)
        for p in query["parameters"]
    ]
    client.query(query["sql"], job_config=config).result()
    # Replacing a table keeps its expiration time: start a new period
    table = bigquery.Table(target)
    now = datetime.datetime.now(datetime.timezone.utc)
    table.expires = now + datetime.timedelta(hours=24)
    return _remember(query_id, client.update_table(table, ["expires"]))


def _remember(query_id, table):
    selection = GrantSelection(query_id, table.num_rows)
    with _lock:
        if len(_known) >= 10000:
            _known.clear()
        _known[query_id] = (selection, table.expires)
    return selection
