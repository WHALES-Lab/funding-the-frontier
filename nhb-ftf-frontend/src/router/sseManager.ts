// Handler for the streaming output progress manager (main view API)

let currentES: EventSource | null = null;

// Singleton EventSource: opening a new progress stream closes the old one.

/** Open (or switch) the SSE connection; returns a close function for safe shutdown */
export function openProgressStream(
  url: string,
  handlers: {
    onOpen?: () => void;
    onMessage?: (payload: any) => void;
    onError?: (err?: any) => void;
  }
) {
  // First close the previous connection still holding a slot, to avoid "the second call hanging on Connecting for a long time"
  if (currentES) {
    try { currentES.close(); } catch {}
    currentES = null;
  }

  const es = new EventSource(url);
  currentES = es;  // Save the current instance as the "singleton"

  es.onopen = () => {
    handlers.onOpen?.();
  };

  es.onmessage = (ev) => {
    try {
      const payload = JSON.parse(ev.data);
      handlers.onMessage?.(payload);
    } catch {
      // Ignore non-JSON messages (e.g., comments/heartbeats)
    }
  };

  es.onerror = (e) => {
    handlers.onError?.(e);
    try { es.close(); } catch {}
    if (currentES === es) currentES = null;  // Also release the singleton on error
  };

  return () => {
    try { es.close(); } catch {}
    if (currentES === es) currentES = null;  // Make sure it is released
  };
}
