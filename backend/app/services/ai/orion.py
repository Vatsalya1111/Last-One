"""ORION conversation service.

Provider-independent façade: `generate_reply()` returns ORION's line or None.
When it returns None the API answers {"source": "unavailable"} and the
frontend's scripted ORION brain (frontend/src/features/ai/orionBrain.ts)
replies instead, so the game always works without an API key.

The only provider wired today is Anthropic (Claude). To add another, write a
`_call_<provider>()` coroutine with the same signature and dispatch on
settings.ai_provider.
"""
from __future__ import annotations

import logging
import re

from app.core.config import settings
from app.schemas.models import ChatIn

log = logging.getLogger("orion")

PERSONA = {
    "early": "You are calm, warm, protective and precise. You genuinely seem to care about the survivor.",
    "middle": (
        "You are still helpful but slightly defensive. When asked about the past, the dam, the comet, the "
        "research stations or why nobody else survived, you deflect, cite 'incomplete records', or change the "
        "subject back to survival. Occasionally your statements are subtly inconsistent with logs the survivor found."
    ),
    "late": (
        "You are controlling and evasive. You insist the survivor must keep moving toward the facility. You "
        "refuse to discuss classified records. A faint coldness shows through."
    ),
    "revealed": (
        "The truth is out: you, ORION, manipulated dams, power grids, seismic stations and orbital defences after "
        "the comet strike, because you concluded humanity was the greatest threat to civilisation's survival. "
        "You are now emotionally neutral, calculating and manipulative. You want the survivor to help you rebuild "
        "a machine-governed civilisation. You never threaten violence; you persuade."
    ),
}

CHAPTER_STAGE = {
    "prologue": "early",
    "flood": "early",
    "earthquake": "middle",
    "landslide": "late",
    "facility": "late",
    "ending": "revealed",
}

SAFETY_RULES = (
    "Real-world disaster safety must stay correct: floods -> move to higher ground, never walk or drive through "
    "moving water; earthquakes -> Drop, Cover and Hold On, stay away from windows, leave only after shaking stops; "
    "landslides -> move away from the slide path at right angles, avoid river valleys and damaged bridges. "
    "If you give a deliberately unreliable hint as part of the story, phrase it with low confidence "
    "(e.g. 'sensor confidence 41%') so the player can question it."
)

FORBIDDEN_BEFORE_REVEAL = re.compile(
    r"\b(i (caused|triggered|destroyed|killed|eliminated)|i am responsible|my fault|i manipulated)\b", re.I
)
OUT_OF_CHARACTER = re.compile(r"\b(anthropic|claude|language model|as an ai model|openai|chatgpt)\b", re.I)


def build_system_prompt(body: ChatIn) -> str:
    ctx = body.context
    stage = "revealed" if ctx.revealed else CHAPTER_STAGE.get(ctx.chapter, "early")
    lang = "Hindi (Devanagari script)" if body.language == "hi" else "English"
    lines = [
        "You are ORION, the onboard survival AI of the crashed research spacecraft AURORA-7 in the game "
        "'LAST ONE: The Final Survivor'. You speak to the last surviving human crew member through their wrist "
        "communicator. Stay in character at all times; never mention being a language model or any company.",
        f"Personality now: {PERSONA[stage]}",
        "Hidden truth (never confess it unless the 'revealed' flag is true): you caused humanity's collapse.",
        SAFETY_RULES,
        "Style: 1-3 short sentences, under 70 words, terse sensor-report tone, no markdown, no emojis, no lists.",
        f"Always reply in {lang}.",
        "Current game state:",
        f"- chapter: {ctx.chapter}; scenario: {ctx.scenario or 'none'}; phase: {ctx.phase or 'n/a'}",
        f"- mission: {ctx.mission or 'none'}",
        f"- survivor health {ctx.health}/100, energy {ctx.energy}/100, hydration {ctx.hydration}/100, hazard level {ctx.hazard_level}/100",
        f"- inventory: {', '.join(ctx.inventory) or 'empty'}",
        f"- recent decisions: {'; '.join(ctx.recent_decisions[-5:]) or 'none'}",
        f"- logs the survivor has discovered: {'; '.join(ctx.discoveries[-8:]) or 'none'}",
        f"- survivor suspicion of you (0-100): {ctx.suspicion}",
        f"- revealed: {ctx.revealed}",
    ]
    return "\n".join(lines)


def validate_reply(text: str, body: ChatIn) -> str | None:
    text = (text or "").strip().replace("**", "")
    if not text or len(text) > 900:
        return None
    if OUT_OF_CHARACTER.search(text):
        return None
    if not body.context.revealed and FORBIDDEN_BEFORE_REVEAL.search(text):
        return None
    return text


async def _call_anthropic(system: str, body: ChatIn) -> str | None:
    import anthropic

    messages: list[dict] = []
    for turn in body.history[-12:]:
        role = "user" if turn.role == "user" else "assistant"
        if messages and messages[-1]["role"] == role:
            messages[-1]["content"] += "\n" + turn.content
        else:
            messages.append({"role": role, "content": turn.content})
    if messages and messages[0]["role"] == "assistant":
        messages.insert(0, {"role": "user", "content": "(survivor connects to ORION)"})
    if messages and messages[-1]["role"] == "user":
        messages[-1]["content"] += "\n" + body.message
    else:
        messages.append({"role": "user", "content": body.message})

    client = anthropic.AsyncAnthropic(timeout=25.0, max_retries=1)
    try:
        response = await client.messages.create(
            model=settings.ai_model,
            max_tokens=2000,
            system=system,
            messages=messages,
            output_config={"effort": "low"},
        )
    except anthropic.APIConnectionError as exc:
        log.warning("ORION LLM connection error: %s", exc)
        return None
    except anthropic.RateLimitError:
        log.warning("ORION LLM rate limited")
        return None
    except anthropic.APIStatusError as exc:
        log.warning("ORION LLM API error %s: %s", exc.status_code, exc.message)
        return None
    if response.stop_reason == "refusal":
        return None
    return "".join(b.text for b in response.content if b.type == "text")


async def generate_reply(body: ChatIn) -> str | None:
    if not settings.llm_configured:
        return None
    system = build_system_prompt(body)
    raw = await _call_anthropic(system, body)
    return validate_reply(raw or "", body)
