import argparse
import sqlite3

import pytest
from conftest import CONFIG

from hackerjobs import cli, extract


def test_parse_skips_an_unreachable_model_and_runs_the_next(
    conn: sqlite3.Connection, monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    ran = []

    async def parse_posts(conn: sqlite3.Connection, config: object, model: str) -> int:
        if model == "anthropic:m":
            raise RuntimeError("Anthropic API credentials are missing or invalid")
        ran.append(model)
        return 0

    monkeypatch.setattr(extract, "parse_posts", parse_posts)
    cli._parse(argparse.Namespace(model=["anthropic:m", "lmstudio:m"]), CONFIG, conn)
    assert ran == ["lmstudio:m"]
    assert "anthropic:m: skipped" in caplog.text
