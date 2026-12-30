"""Redis-backed progress messages streamed to the frontend over SSE."""

import json
import time
import redis
import logging

logger = logging.getLogger(__name__)

r = redis.Redis(host="localhost", port=6379, db=0)


class ProgressManager:
    """Queue progress messages per request and stream them as server-sent events."""

    def start(self, req_id: str):
        """Reset the progress queue and done flag of a request.

        Args:
          req_id: Request id.
        """
        # Clean up all related Redis keys to make sure no stale state remains
        r.delete(f"q:{req_id}")
        r.delete(f"done:{req_id}")
        r.set(f"done:{req_id}", "0")

        # Don't set the ready flag here; the frontend makes sure the connection is established before sending the request

    def emit(self, req_id: str, message: str):
        """Queue a progress message for a request.

        Args:
          req_id: Request id.
          message: Progress message text.
        """
        logger.debug(f"[ProgressManager] Emitting for req_id: {req_id}")
        item = {"type": "progress", "message": message, "ts": time.time()}
        r.rpush(f"q:{req_id}", json.dumps(item))

    def done(self, req_id: str):
        """Queue the done message and mark a request as done.

        Args:
          req_id: Request id.
        """
        item = {"type": "done", "message": "done", "ts": time.time()}
        r.rpush(f"q:{req_id}", json.dumps(item))
        r.set(f"done:{req_id}", "1")

    def stream(self, req_id: str):
        """Stream the progress messages of a request as server-sent events.

        Args:
          req_id: Request id.

        Yields:
          str: SSE data lines with progress messages, or ping events as heartbeats.
        """
        logger.info(f"[ProgressManager] Streaming for req_id: {req_id}")

        r.set(f"ready:{req_id}", "1")

        key = f"q:{req_id}"

        # First send messages already in the queue (if any)
        initial_messages = r.lrange(key, 0, -1)
        for msg in initial_messages:
            yield f"data: {msg.decode('utf-8')}\n\n"
            # If it is a done message, exit
            try:
                if json.loads(msg).get("type") == "done":
                    return
            except Exception:
                pass

        while True:
            res = r.blpop(key, timeout=15)
            if res:
                _, payload = res
                yield f"data: {payload.decode('utf-8')}\n\n"
                if json.loads(payload).get("type") == "done":
                    break
            else:
                # Heartbeat, to keep the connection from being closed by a proxy
                yield 'event: ping\ndata: {"ping": true}\n\n'
                if r.get(f"done:{req_id}") == b"1":
                    break


progress = ProgressManager()
