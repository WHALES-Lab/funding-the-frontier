"""Logging setup for the backend's own modules.

Our log lines go to stdout, like the print() calls they replace, so under gunicorn and
systemd they still end up in journalctl. Only the backend's own loggers are configured
(app, function.*, utils.*, classes.*); the root logger is left alone, so werkzeug's
request log and third-party library logs look the same as before.

The level comes from the LOG_LEVEL environment variable (default INFO). Set
LOG_LEVEL=DEBUG to also see the detailed output (SQL text, intermediate data).
"""

import logging
import os
import sys

# Top-level names of the backend's own modules. app.py is "__main__" when run with
# `python app.py` and "app" when imported (e.g. by wsgi.py under gunicorn).
_BACKEND_LOGGERS = ("__main__", "app", "function", "utils", "classes")
_FORMAT = "%(asctime)s %(levelname)s %(name)s: %(message)s"
_DATE_FORMAT = "%Y-%m-%d %H:%M:%S"


def setup_logging():
    """Send the backend's own log records to stdout at LOG_LEVEL (default INFO)."""
    level_name = os.environ.get("LOG_LEVEL", "INFO").upper()
    level = getattr(logging, level_name, logging.INFO)
    for name in _BACKEND_LOGGERS:
        logger = logging.getLogger(name)
        if any(getattr(h, "_ftf_backend", False) for h in logger.handlers):
            continue  # Already set up (e.g. the module was imported twice)
        handler = logging.StreamHandler(sys.stdout)
        handler.setFormatter(logging.Formatter(_FORMAT, _DATE_FORMAT))
        handler._ftf_backend = True
        logger.addHandler(handler)
        logger.setLevel(level)
        logger.propagate = False
