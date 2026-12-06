from __future__ import annotations

import time
from collections import defaultdict, deque
from threading import Lock
from typing import Deque, Dict

from fastapi import HTTPException, Request, status

from app.core.config import get_settings


class InMemoryRateLimiter:
    """Thread-safe sliding-window rate limiter keyed by client IP and route group."""

    def __init__(self, max_requests_per_minute: int) -> None:
        self.max_requests = max_requests_per_minute
        self.window_seconds = 60.0
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)
        self._lock = Lock()

    def check(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        with self._lock:
            bucket = self._hits[key]
            while bucket and bucket[0] < cutoff:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                raise HTTPException(
                    status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                    detail="Rate limit exceeded. Please wait briefly before retrying.",
                )
            bucket.append(now)

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()


_limiter: InMemoryRateLimiter | None = None


def get_rate_limiter() -> InMemoryRateLimiter:
    global _limiter
    if _limiter is None:
        settings = get_settings()
        _limiter = InMemoryRateLimiter(settings.rate_limit_requests_per_minute)
    return _limiter


async def enforce_rate_limit(request: Request) -> None:
    """FastAPI dependency enforcing per-IP sliding window rate limits."""
    settings = get_settings()
    if settings.app_env == "test":
        return
    client_ip = request.client.host if request.client else "unknown"
    route_key = f"{client_ip}:{request.url.path}"
    get_rate_limiter().check(route_key)
