"""Small in-memory sliding-window rate limiter (fine for a single instance).

Use as a dependency: ``Depends(RateLimit("login", 10, 60))``.
"""
import time
from collections import defaultdict, deque
from typing import Deque, Dict

from fastapi import HTTPException, Request, status

from app.config import get_settings

_hits: Dict[str, Deque[float]] = defaultdict(deque)


def _client_key(request: Request) -> str:
    auth = request.headers.get("authorization", "")
    if auth:
        return "tok:" + auth[-24:]
    forwarded = request.headers.get("x-forwarded-for", "")
    return "ip:" + (forwarded.split(",")[0].strip() or (request.client.host if request.client else "unknown"))


class RateLimit:
    def __init__(self, name: str, limit: int, window_seconds: int):
        self.name, self.limit, self.window = name, limit, window_seconds

    def __call__(self, request: Request) -> None:
        if get_settings().environment == "test":
            return
        key = f"{self.name}:{_client_key(request)}"
        now = time.monotonic()
        hits = _hits[key]
        while hits and hits[0] <= now - self.window:
            hits.popleft()
        if len(hits) >= self.limit:
            retry = int(self.window - (now - hits[0])) + 1
            raise HTTPException(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "Too many requests. Please slow down.",
                headers={"Retry-After": str(retry)},
            )
        hits.append(now)


auth_limit = RateLimit("auth", 10, 60)
ai_limit = RateLimit("ai", 20, 60)
upload_limit = RateLimit("upload", 10, 60)
search_limit = RateLimit("search", 10, 60)
