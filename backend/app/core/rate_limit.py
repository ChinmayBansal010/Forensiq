import math
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException


_events: dict[str, deque[float]] = defaultdict(deque)
_windows: dict[str, int] = {}
_lock = threading.Lock()
_last_cleanup = 0.0
_CLEANUP_INTERVAL_SECONDS = 60


def enforce_rate_limit(
    identity: str,
    action: str,
    maximum: int,
    window_seconds: int,
) -> None:
    global _last_cleanup

    now = time.monotonic()
    key = f"{action}:{identity}"

    with _lock:
        _windows[key] = window_seconds

        if now - _last_cleanup >= _CLEANUP_INTERVAL_SECONDS:
            expired_keys = []
            for existing_key, existing_events in _events.items():
                existing_window = _windows.get(existing_key, window_seconds)
                cutoff = now - existing_window

                while existing_events and existing_events[0] <= cutoff:
                    existing_events.popleft()

                if not existing_events:
                    expired_keys.append(existing_key)

            for expired_key in expired_keys:
                _events.pop(expired_key, None)
                _windows.pop(expired_key, None)

            _last_cleanup = now

        events = _events[key]
        cutoff = now - window_seconds

        while events and events[0] <= cutoff:
            events.popleft()

        if len(events) >= maximum:
            retry_after = max(1, math.ceil(window_seconds - (now - events[0])))
            raise HTTPException(
                status_code=429,
                detail="Too many requests. Wait a little and try again.",
                headers={"Retry-After": str(retry_after)},
            )

        events.append(now)
