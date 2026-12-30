"""Cache of the main view results computed in BigQuery.

The same grants and topic levels give the same result, so it is computed once and kept in
Redis for 24 hours. The key contains the time the tables were last built: after a data
update the old results are not used any more.
"""

import hashlib
import json
import logging
import time
import zlib

import redis

logger = logging.getLogger(__name__)

TTL_SECONDS = 24 * 60 * 60
VERSION_CHECK_SECONDS = 10 * 60
CODE_VERSION = 1  # Increase it when the calculation changes
# The last `mainview_` table that a data update writes
LAST_BUILT_TABLE = "mainview_topic_newsfeed"

_redis = redis.Redis(host="localhost", port=6379, db=0)
_data_versions = {}  # {dataset: (time of the check, version)}


def result_key(client, dataset, query_id, field_level_dict):
    """Key of a main view result.

    Args:
      client: BigQuery client.
      dataset: "project.dataset".
      query_id: Query id of the selected grants.
      field_level_dict: Topic levels per entity.

    Returns:
      str: Redis key.
    """
    checked, version = _data_versions.get(dataset, (0, None))
    if time.time() - checked > VERSION_CHECK_SECONDS:
        table = client.get_table(f"{dataset}.{LAST_BUILT_TABLE}")
        version = table.modified.isoformat()
        _data_versions[dataset] = (time.time(), version)
    parts = [CODE_VERSION, dataset, version, query_id, field_level_dict]
    text = json.dumps(parts, sort_keys=True)
    return f"mainview_result:{hashlib.md5(text.encode('utf-8')).hexdigest()}"


def load_result(key):
    """Load a main view result; None if it is not cached or Redis is not available."""
    try:
        raw = _redis.get(key)
    except redis.RedisError as e:
        logger.warning(f"[mainview cache] could not load: {e}")
        return None
    return None if raw is None else json.loads(zlib.decompress(raw).decode("utf-8"))


def save_result(key, result):
    """Keep a main view result; does nothing if Redis is not available."""
    try:
        raw = zlib.compress(json.dumps(result).encode("utf-8"))
        _redis.set(key, raw, ex=TTL_SECONDS)
    except redis.RedisError as e:
        logger.warning(f"[mainview cache] could not save: {e}")
