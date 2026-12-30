"""BigQuery client that recovers from connections that died silently.

The client keeps its HTTPS connections open and reuses them. After a network change or a
long idle time such a connection can be dead without an error, and a request sent on it
would wait forever. Here every request gives up after about `NO_RESPONSE_TIMEOUT_S` without
any response, the open connections are dropped, and the client's own retry sends the request
again on a new connection.

Slow queries are not interrupted: while a query runs, BigQuery answers every 10 s that it
is not finished yet.

Sign-in: no key file. Application Default Credentials use the identity of the machine:
- on the server, the service account attached to the VM;
- on a laptop, the user signed in with `gcloud auth application-default login`.
"""

import logging

import google.auth
import requests
from google.auth.exceptions import TransportError
from google.auth.transport.requests import AuthorizedSession
from google.cloud import bigquery

logger = logging.getLogger(__name__)

NO_RESPONSE_TIMEOUT_S = 15
# Extra time to send a large request: selecting all 313,530 grants sends about 9 MB
# of grant ids, which normally takes 26-41 s.
EXTRA_S_PER_MB = 10


class ReconnectingSession(AuthorizedSession):
    """HTTP session with a limit on the time without a response."""

    def request(self, method, url, data=None, headers=None, **kwargs):
        """Send a request; on a time-out, drop the open connections and raise."""
        size_mb = len(data or "") / 1e6
        kwargs["timeout"] = NO_RESPONSE_TIMEOUT_S + EXTRA_S_PER_MB * size_mb
        try:
            return super().request(method, url, data=data, headers=headers, **kwargs)
        except (
            requests.exceptions.Timeout,
            requests.exceptions.ConnectionError,
            TransportError,
        ) as e:
            logger.warning(f"[BigQuery] no response ({type(e).__name__}): reconnecting")
            self.drop_connections()
            raise

    def drop_connections(self):
        """Close the idle connections; the session opens new ones when needed."""
        for session in (self, self._auth_request_session):
            if session is not None:
                for adapter in session.adapters.values():
                    adapter.close()


def create_bigquery_client(project):
    """Create a BigQuery client that uses `ReconnectingSession`.

    Args:
      project: Google Cloud project ID.

    Returns:
      bigquery.Client: The client.

    Raises:
      google.auth.exceptions.DefaultCredentialsError: If the machine is not signed in.
    """
    credentials, _ = google.auth.default(scopes=bigquery.Client.SCOPE)
    return bigquery.Client(
        credentials=credentials,
        project=project,
        _http=ReconnectingSession(credentials),
    )
