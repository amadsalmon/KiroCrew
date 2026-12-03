"""PATCH /api/config/kirocrew for the chat-title settings: the title model and instructions."""

from __future__ import annotations

import json

import pytest
from aiohttp.test_utils import TestClient, TestServer
from test_config_patch import _make_app, _patch, tmp_config  # noqa: F401

from kiro_crew.config.loader import KiroCrewConfig
from kiro_crew.config.sections import TITLE_INSTRUCTIONS_MAX_CHARS, coerce_role_efforts


class TestTitleModel:
    @pytest.mark.asyncio
    async def test_the_title_role_takes_a_model_and_no_effort(
        self, tmp_config  # noqa: F811
    ) -> None:
        # A title runs at the effort of the background session it is generated on,
        # so a hand-edited title effort is dropped on load like the PATCH refuses it.
        async with TestClient(TestServer(_make_app())) as c:
            assert (await _patch(c, "agent.role_models.title", "claude-sonnet-4.6")).status == 200
            assert (await _patch(c, "agent.role_efforts.title", "low")).status == 400
        assert KiroCrewConfig.load().agent.resolve_model("title") == "claude-sonnet-4.6"
        assert coerce_role_efforts({"title": "low", "background": "low"}) == {"background": "low"}


class TestTitleInstructions:
    """Settings → Chat → Sessions → "Title Instructions"."""

    @pytest.mark.asyncio
    async def test_text_round_trips_trimmed(self, tmp_config) -> None:  # noqa: F811
        async with TestClient(TestServer(_make_app())) as c:
            resp = await _patch(c, "dashboard.title_instructions", "  Start with the repo\n")
            assert resp.status == 200, await resp.text()
        assert KiroCrewConfig.load().dashboard.title_instructions == "Start with the repo"

    @pytest.mark.asyncio
    async def test_text_past_the_cap_is_refused_and_a_hand_edit_is_cut(
        self, tmp_config  # noqa: F811
    ) -> None:
        too_long = "x" * (TITLE_INSTRUCTIONS_MAX_CHARS + 1)
        async with TestClient(TestServer(_make_app())) as c:
            assert (await _patch(c, "dashboard.title_instructions", too_long)).status == 400
        stored = json.loads(tmp_config.read_text(encoding="utf-8"))
        stored.setdefault("dashboard", {})["title_instructions"] = too_long
        tmp_config.write_text(json.dumps(stored), encoding="utf-8")
        assert KiroCrewConfig.load().dashboard.title_instructions == too_long[:-1]
