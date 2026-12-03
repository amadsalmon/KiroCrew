"""``_background_session_model``: the model the persistent ``_bg`` session starts on.

``get_bg_session`` starts that session on the background agent with no model
override. On a shared-runtime backend nothing is sent, so the host runs the
agent spec's own ``model``; on any other backend the provider factory selects it,
and a ``templates.<agent>.model`` pin outranks the spec there.
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from kiro_crew.agent_sdk.backends import ACP_BACKEND_CLAUDE, ACP_BACKEND_KIRO
from kiro_crew.config.integration_sections import TemplateSettingsConfig
from kiro_crew.config.loader import KiroCrewConfig
from kiro_crew.model_registry import to_provider_id
from kiro_crew.session_parts.policy import BACKGROUND_AGENT, _background_session_model

BACKGROUND_PIN = "claude-haiku-4.5"
TEMPLATE_PIN = "claude-opus-4.8"
CHAT_DEFAULT = "claude-sonnet-4.6"


@pytest.fixture
def write_spec(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Write the background agent's spec with *model* into an isolated agent dir."""
    agents = tmp_path / "agents"
    agents.mkdir()
    monkeypatch.setattr("kiro_crew.config.loader.kiro_agents_dir", lambda: agents)

    def write(model: str) -> None:
        spec = {"name": BACKGROUND_AGENT, "model": model, "tools": []}
        (agents / f"{BACKGROUND_AGENT}.json").write_text(json.dumps(spec), encoding="utf-8")

    return write


def _config(backend: str, *, template_pin: str = "") -> KiroCrewConfig:
    cfg = KiroCrewConfig()
    cfg.agent.acp_backend = backend
    cfg.agent.model = CHAT_DEFAULT
    if template_pin:
        cfg.templates = {BACKGROUND_AGENT: TemplateSettingsConfig(model=template_pin)}
    return cfg


class TestOnTheSharedRuntime:
    def test_the_spec_pin_is_what_runs(self, write_spec):
        write_spec(BACKGROUND_PIN)
        assert _background_session_model(_config(ACP_BACKEND_KIRO)) == BACKGROUND_PIN

    def test_an_auto_spec_leaves_the_backend_to_choose(self, write_spec):
        write_spec("auto")
        assert _background_session_model(_config(ACP_BACKEND_KIRO)) == ""

    def test_a_template_pin_is_not_sent_so_it_does_not_answer(self, write_spec):
        write_spec(BACKGROUND_PIN)
        cfg = _config(ACP_BACKEND_KIRO, template_pin=TEMPLATE_PIN)
        assert _background_session_model(cfg) == BACKGROUND_PIN


class TestThroughTheProviderFactory:
    def test_a_template_pin_outranks_the_spec_pin(self, write_spec):
        write_spec(BACKGROUND_PIN)
        cfg = _config(ACP_BACKEND_CLAUDE, template_pin=TEMPLATE_PIN)
        # The answer is the id the claude harness is sent for that pin.
        assert _background_session_model(cfg) == to_provider_id(TEMPLATE_PIN, "claude_code")
        assert _background_session_model(cfg) != to_provider_id(BACKGROUND_PIN, "claude_code")

    def test_the_spec_pin_answers_without_a_template_pin(self, write_spec):
        write_spec(BACKGROUND_PIN)
        assert _background_session_model(_config(ACP_BACKEND_CLAUDE)) == BACKGROUND_PIN

    def test_an_auto_spec_never_falls_to_the_chat_default(self, write_spec):
        write_spec("auto")
        assert _background_session_model(_config(ACP_BACKEND_CLAUDE)) == ""
