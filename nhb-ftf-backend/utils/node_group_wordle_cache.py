"""On-demand word clouds for "impact node x grant group" cells.

The main view request (`/api/get_mainview_data`) only stores its context here under its
`req_id`: grant ids, topic levels, grant groups and impact nodes.
`/api/get_node_group_wordle` then computes one cell's word cloud from this context when
the user opens it (see `MainviewBigQuery.cell_wordle`).
"""

import json
import zlib

import redis

TTL_SECONDS = 2 * 60 * 60  # The context expires 2 hours after the main view request
FLOWS = ("historical", "predicted")

_r = redis.Redis(host="localhost", port=6379, db=0)


def _redis_key(req_id):
    """Return the Redis key prefix of a main view request.

    Args:
      req_id: Main view request ID.

    Returns:
      str: Redis key.
    """
    return f"node_group_wordle:{req_id}"


def save_context(req_id, context):
    """Store what is needed to compute any word cloud cell of a main view request.

    Args:
      req_id: Main view request ID.
      context: Grant ids, topic levels, grant groups and impact nodes of the request.
    """
    raw = zlib.compress(json.dumps(context).encode("utf-8"))
    _r.set(f"{_redis_key(req_id)}:context", raw, ex=TTL_SECONDS)


def load_context(req_id):
    """Load the context stored by `save_context`; None if expired or unknown."""
    raw = _r.get(f"{_redis_key(req_id)}:context")
    return None if raw is None else json.loads(zlib.decompress(raw).decode("utf-8"))
