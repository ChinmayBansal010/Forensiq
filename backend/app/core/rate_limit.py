import math
import threading
import time
from collections import defaultdict, deque

from fastapi import HTTPException


_events: dict[str, deque[float]] = defaultdict(deque)
_lock = threading.Lock()


def enforce_rate_limit(
    identity: str,
    action: str,
    maximum: int,
    window_seconds: int,
) -> None:
    now = time.monotonic()
    key = f"{action}:{identity}"

    with _lock:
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
