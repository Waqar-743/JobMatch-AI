import pytest
from fastapi import HTTPException
from starlette.requests import Request

from app import ratelimit


def _req(ip="1.2.3.4"):
    return Request({"type": "http", "headers": [], "client": (ip, 1)})


def test_limit_blocks_after_threshold(monkeypatch):
    monkeypatch.setattr(ratelimit.get_settings(), "environment", "production")
    limiter = ratelimit.RateLimit("t", 2, 60)
    limiter(_req())
    limiter(_req())
    with pytest.raises(HTTPException) as e:
        limiter(_req())
    assert e.value.status_code == 429 and "Retry-After" in e.value.headers
    limiter(_req("9.9.9.9"))  # other clients unaffected
