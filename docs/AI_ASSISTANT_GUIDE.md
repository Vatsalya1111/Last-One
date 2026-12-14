# ORION — AI Assistant Guide

ORION is the player's companion and the story's antagonist. It must:

1. Always work, with or without a language model.
2. Know where the player is and what they're facing.
3. Change personality as the story moves from **early** (warm, protective) to **middle** (defensive, deflecting) to **late** (controlling, cold) to **revealed** (calculating, persuasive).
4. Sometimes give misleading advice that the player can detect and verify, without ever teaching unsafe real-world behaviour as correct.

## Architecture

```
Player types a question (OrionChat.tsx)
  └─ askOrion(message)                    features/ai/orionService.ts
       ├─ add to chat history, bump "questions" counter
       ├─ if backendOnline && llmAvailable:
       │     POST /api/ai/chat { message, language, history[≤20], context }
       │       └─ backend/app/services/ai/orion.py
       │            build_system_prompt(stage persona + safety rules + context)
       │            Anthropic Messages API (AI_MODEL, effort low, 25 s timeout)
       │            validate_reply()  → too long / out of character / early confession → reject
       │       ← { reply, source: "llm" }  or  { reply: null, source: "unavailable", note }
       ├─ else, or if unavailable/failed: orionReply()   features/ai/orionBrain.ts (scripted)
       ├─ scripted suspicion effects are applied in BOTH modes (story stays consistent)
       └─ add reply to chat, speak it (SpeechSynthesis) if ORION voice is on
```

The game never needs the LLM: `/api/ai/chat` returns `source: "unavailable"` with `note` = `no-llm` (no key), `rate-limited`, or `llm-failed` (timeout, API error, refusal, or a rejected reply), and the scripted brain answers instead.

## Context sent with every question

`chapter, scenario, phase, mission, health, energy, inventory, recent_decisions, discoveries, suspicion, revealed, hazard_level` (built in `currentKnowledge()` from `useGame` and `useRuntime`).

## Scripted brain (`orionBrain.ts`)

1. **Stage:** `stageFor(chapter, suspicion)`. The prologue and flood are early, the earthquake middle, the landslide and facility late, and the ending revealed. High suspicion moves ORION one stage colder.
2. **Scenario topics first:** each scenario's `orion.topics` (keyword → reply, optional suspicion) answer specific questions, for example "crew", "dam", "passage", "weir", "directive".
3. **Generic intents:** cause, hiding, past, status, direction, advice, health, inventory, who, greet, thanks, controls, feel. Each has EN and HI keywords and responses per stage. Status and advice use the scenario's `orion.status` / `orion.advice`.
4. **Fallback:** a stage-appropriate "please rephrase / focus on survival" line.
5. **Suggestions:** `suggestionsFor()` gives the chat's suggested questions (scenario-specific first).

## Trust and reliability (hidden system)

| Variable | Changes when | Effect |
|---|---|---|
| `trust` (0–100, starts at 60) | Following ORION when it was reliable (+), following unreliable advice that goes badly (−) | Ending verdict line |
| `suspicion` (0–100) | Reading incriminating logs, verifying unreliable advice, asking pointed questions on certain topics, catching ORION out | Colder ORION stage, ending verdict, "Skeptic" achievement |

Misleading advice is defined in the scenario data (`decision.orion.reliable = false`). The scenario logic decides when ORION misleads; the LLM never chooses to. Each instance:
- has confidence below 60% (visible with the hazard scanner),
- is contradicted by the field manual ("Verify with field manual"),
- loses to the option that matches real-world safety guidance.

Current unreliable recommendations: flood `vehicle` (drive through the flooded street, 46%), flood `roof` (wait on the roof, 38%), earthquake `quake` (enter the underground passage, 52%), earthquake `exit` (take the elevator, 55%), landslide `fork` (sprint across the gully, 47%), landslide `bridge` (cross the damaged bridge, 47%). ORION's reliable recommendations: crash-site `activate` (88%), flood `climb` (71%), flood `trail` (74%).

## LLM prompt rules (backend)

- Persona text per stage (`PERSONA`), chosen from the chapter (`CHAPTER_STAGE`).
- **Safety rules** are always included: floods mean higher ground, never through moving water; earthquakes mean Drop, Cover and Hold On, away from windows, leave after shaking stops; landslides mean moving sideways away from the path and avoiding valleys and damaged bridges. Any deliberately unreliable hint must state low confidence.
- Before the reveal, replies that confess ("I caused…", "my fault") are rejected so the twist isn't spoiled.
- Replies are short (under 900 characters), in the player's language, and in character (no "as an AI language model").
- The key is read only from server environment variables (`ANTHROPIC_API_KEY` or `ANTHROPIC_AUTH_TOKEN`). The frontend never sees it.
- Rate limit: `AI_RATE_LIMIT_PER_MIN` per user (in-memory).
- When the user is signed in, messages are stored in `ai_messages`.

## Adding another provider

Write `_call_<provider>(body) -> str | None` in `orion.py` with the same contract (return None on any failure) and dispatch on `settings.ai_provider`. The frontend and the fallback don't change.

## Verification status

- Verified: scripted replies on the dashboard and in-game (EN), Hindi UI, the backend `no-llm` path, the frontend fallback when the backend is down.
- Not verified: live LLM replies (no API key was available during development). See CLAUDE_CONTEXT.md.
