"""``GET /api/chat/title-prompt``: what Settings needs to show the title settings.

Owner-only, like the settings it serves. The answer is built-in prompt text, the
UI language the prompts run under and the model an unset Title Model runs on; it
reads no conversation and writes nothing.
"""

from __future__ import annotations

import asyncio
from dataclasses import asdict

from aiohttp import web

from kiro_crew.config.loader import KiroCrewConfig
from kiro_crew.config.sections import TITLE_INSTRUCTIONS_MAX_CHARS
from kiro_crew.context import ui_language_tag
from kiro_crew.dashboard.chat_title_prompt import (
    DEFAULT_TITLE_INSTRUCTIONS,
    prompts_around_instructions,
)
from kiro_crew.dashboard.handlers._shared import require_owner_dashboard_request


def _title_prompt_config() -> tuple[str, str]:
    """The UI language tag and the model a title runs on while the Title Model is unset.

    An unset title call passes no model to ``run_bg_oneliner``, so it runs on the
    model the persistent background session started on.
    """
    from kiro_crew.session import _background_session_model  # circular import

    cfg = KiroCrewConfig.load()
    return ui_language_tag(cfg), _background_session_model(cfg)


async def api_chat_title_prompt(request: web.Request) -> web.Response:
    """The built-in title instructions, their cap, both title prompts split around them,
    and what an unset Title Model runs on.

    ``prompts`` holds the first-title prompt and then the refresh prompt, each as
    the ``before`` and ``after`` text of its instructions slot, with placeholders where a
    real call puts the conversation and the current title. ``inherited_model`` is the
    model a title runs on while ``agent.role_models.title`` is unset (``""``: the
    backend's own choice).
    """
    owner_denied = await require_owner_dashboard_request(request, "chat.title_prompt.read")
    if owner_denied is not None:
        return owner_denied
    # Loads the config and reads the agent specs: off the event loop.
    ui_language, inherited_model = await asyncio.to_thread(_title_prompt_config)
    return web.json_response(
        {
            "default_instructions": DEFAULT_TITLE_INSTRUCTIONS,
            "max_chars": TITLE_INSTRUCTIONS_MAX_CHARS,
            "prompts": [asdict(prompt) for prompt in prompts_around_instructions(ui_language)],
            "inherited_model": inherited_model,
        }
    )
