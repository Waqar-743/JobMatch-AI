"""In-process pub/sub for live search progress (WebSocket fan-out).

Events are also persisted on the Search row, so clients that connect late or
reconnect after a refresh still get the full history.
"""
import asyncio
from collections import defaultdict
from typing import DefaultDict, Set

_subscribers: DefaultDict[str, Set[asyncio.Queue]] = defaultdict(set)


def subscribe(search_id: str) -> asyncio.Queue:
    q: asyncio.Queue = asyncio.Queue()
    _subscribers[search_id].add(q)
    return q


def unsubscribe(search_id: str, q: asyncio.Queue) -> None:
    _subscribers[search_id].discard(q)
    if not _subscribers[search_id]:
        _subscribers.pop(search_id, None)


def publish(search_id: str, event: dict) -> None:
    for q in list(_subscribers.get(search_id, ())):
        q.put_nowait(event)
