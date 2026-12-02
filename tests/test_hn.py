import asyncio
import itertools
import json
from collections.abc import Callable

import httpx
import pytest

from hackerjobs import hn
from hackerjobs.hn import Post, Thread, parse_thread
from hackerjobs.models import Kind


def test_parse_thread_recognizes_hiring_and_seeking() -> None:
    assert parse_thread(1, "Ask HN: Who is hiring? (October 2026)") == Thread(
        1, Kind.HIRING, "2026-10"
    )
    assert parse_thread(2, "Ask HN: Who wants to be hired? (January 2026)") == Thread(
        2, Kind.SEEKING, "2026-01"
    )


def test_parse_thread_ignores_other_stories() -> None:
    assert parse_thread(3, "Ask HN: Freelancer? Seeking freelancer? (October 2025)") is None


def test_post_text_uses_full_link_urls_and_paragraphs() -> None:
    post = Post(
        1,
        1,
        "a",
        0,
        '<p>Acme &amp; Co<p>Apply: <a href="https://acme.example/jobs/123">https://acme.example/...</a>',
    )
    assert post.text == "Acme & Co\n\nApply: https://acme.example/jobs/123"


def test_fetch_reads_the_official_api_and_separates_removed_posts(mock_http) -> None:
    january = 1767225600  # 2026-01-01T00:00:00Z
    items = {
        10: {
            "id": 10,
            "type": "story",
            "time": january + 10,
            "title": "Ask HN: Who is hiring? (January 2026)",
            "kids": [20, 21, 22, 23],
        },
        11: {
            "id": 11,
            "type": "story",
            "time": january + 10,
            "title": "Ask HN: Freelancer? Seeking freelancer? (January 2026)",
        },
        12: {
            "id": 12,
            "type": "story",
            "time": january - 10,
            "title": "Ask HN: Who is hiring? (December 2025)",
        },
        20: {
            "id": 20,
            "type": "comment",
            "by": "acme",
            "time": 5,
            "text": "Acme<script>x</script>",
        },
        21: {"id": 21, "type": "comment", "deleted": True, "time": 6},
        22: {"id": 22, "type": "comment", "by": "spam", "time": 7, "text": "spam", "dead": True},
        23: None,
    }

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/user/whoishiring.json"):
            return httpx.Response(200, json={"submitted": [10, 11, 12]})
        item_id = int(request.url.path.rsplit("/", 1)[1].removesuffix(".json"))
        return httpx.Response(200, content=json.dumps(items[item_id]).encode())

    mock_http(handler)
    [fetched] = asyncio.run(hn.fetch("2026-01"))
    assert fetched.thread == Thread(10, Kind.HIRING, "2026-01")
    assert fetched.posts == [Post(20, 10, "acme", 5, "Acme")]
    assert fetched.removed == {21, 22}


def _thread_with_one_post(fail: Callable[[int], httpx.Response | None]) -> Callable:
    """HN API handler with one hiring thread (10) and one post (20); fail may intercept a call."""
    calls = itertools.count(1)
    items = {
        10: {
            "id": 10,
            "type": "story",
            "time": 1767225610,
            "title": "Ask HN: Who is hiring? (January 2026)",
            "kids": [20],
        },
        20: {"id": 20, "type": "comment", "by": "acme", "time": 5, "text": "Acme"},
    }

    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path.endswith("/user/whoishiring.json"):
            return httpx.Response(200, json={"submitted": [10]})
        item_id = int(request.url.path.rsplit("/", 1)[1].removesuffix(".json"))
        if item_id == 20 and (failure := fail(next(calls))):
            return failure
        return httpx.Response(200, json=items[item_id])

    return handler


def test_fetch_retries_dropped_connections_and_server_errors(mock_http, monkeypatch) -> None:
    monkeypatch.setattr(hn, "RETRY_DELAY", 0)

    def fail(call: int) -> httpx.Response | None:
        if call == 1:
            raise httpx.ReadError("connection reset")
        return httpx.Response(503) if call == 2 else None

    mock_http(_thread_with_one_post(fail))
    [fetched] = asyncio.run(hn.fetch("2026-01"))
    assert fetched.posts == [Post(20, 10, "acme", 5, "Acme")]


def test_fetch_gives_up_after_the_last_attempt(mock_http, monkeypatch) -> None:
    monkeypatch.setattr(hn, "RETRY_DELAY", 0)
    attempts: list[int] = []

    def fail(call: int) -> httpx.Response:
        attempts.append(call)
        return httpx.Response(502)

    mock_http(_thread_with_one_post(fail))
    with pytest.raises(httpx.HTTPStatusError):
        asyncio.run(hn.fetch("2026-01"))
    assert len(attempts) == hn.ATTEMPTS


def test_fetch_does_not_retry_client_errors(mock_http, monkeypatch) -> None:
    monkeypatch.setattr(hn, "RETRY_DELAY", 0)
    attempts: list[int] = []

    def fail(call: int) -> httpx.Response:
        attempts.append(call)
        return httpx.Response(404)

    mock_http(_thread_with_one_post(fail))
    with pytest.raises(httpx.HTTPStatusError):
        asyncio.run(hn.fetch("2026-01"))
    assert attempts == [1]
