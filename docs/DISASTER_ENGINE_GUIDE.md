# Disaster Engine Guide

The Disaster Engine runs every mission in the game: the crash site, the flood, the earthquake, the landslide and the facility. A scenario is **data**: you add a disaster by writing configuration, not engine code.

```
frontend/src/game/
  engine/
    types.ts          data model (ScenarioConfig and friends)
    DisasterEngine.ts rules: hazard, damage, triggers, interactions, decisions, scoring
    runtimeStore.ts   Zustand store the HUD and modals read (hazard %, objective, modal…)
  scenes/
    ScenarioScene.ts  the single Phaser scene that draws and moves the player in ANY scenario
  systems/
    textures.ts       procedural sprites (no image files)
  disasters/
    registry.ts       id → ScenarioConfig
    <id>/config.ts    map, theme, hazard, objects, logs, ORION knowledge, objective
    <id>/events.ts    timed / zone / flag / hazard-level triggered events
    <id>/decisions.ts decision points, options, conditional outcomes
    <id>/rewards.ts   completion rewards and score weights
    <id>/index.ts     merges the four modules into one ScenarioConfig
```

## Responsibilities

| Layer | Knows about | Does |
|---|---|---|
| `ScenarioScene` (Phaser) | engine + config | Draws ground, walls, hazard overlay, fog/light, objects, debris, rain. Moves the player (keyboard, tap-to-move), detects the nearest object, forwards interactions. Calls `engine.update(dt, x, y, moving)` every frame. |
| `DisasterEngine` | config + stores | Hazard progression, damage, cover, debris hits, triggers, `run(actions)`, interactions, decisions → outcomes, completion/score, failure, checkpoint restore. No Phaser or React imports. |
| `useRuntime` | — | Per-mission UI state: hazard, stability, objective, warning, subtitle, interaction prompt, active modal. |
| `useGame` | — | Persistent player state: health, energy, inventory, flags, XP, quests, achievements, trust/suspicion. |
| `GameScreen` + `GameModals` (React) | runtime + engine | HUD, decision/outcome/log/complete/fail/pause modals. Calls `engine.choose`, `engine.verify`, `engine.resolveOutcome`, `engine.restoreCheckpoint`. |

The world freezes whenever `useRuntime().modal` is set (decision, log, pause…).

## The update loop (per frame)

1. If a modal is open: stop.
2. Advance time. If the hazard is active, `hazard += rate * dt` (capped at 100).
3. Damage:
   - Flood/landslide: depth = how far the player is below the water/mud front (inside `hazard.area`, not on active `highGround`). Above 40 px deep, `dps` applies (a life jacket halves flood damage).
   - `dangerZones` (fire, wires, glass, cracks) hurt while you stand in them and their `activeWhen` holds.
   - Energy drains in hazards and while moving, and regenerates slowly while resting. At 0 energy you lose health.
4. Earthquake: while shaking, players in a `cover` object are immune to debris (`holding`) and can't move. Debris lands at random points in `debrisArea` after a warning circle; a helmet halves the damage.
5. Triggers fire once each: `time`, `zone`, `flag`, `hazard` level. An optional `when` condition gates them.
6. A goal with `auto: true` completes when the player walks into its radius.
7. Damage is flushed to the store every 0.5 s and the HUD is synced at 10 Hz.
8. Fail if health reaches 0, or if hazard is at 100 while the player is still inside it.

## Conditions and effects

`Condition` (all clauses must hold): `flags`, `notFlags`, `items`, `notItems`, `minHazard`, `maxHazard`, `phase`.

`Effects`: `health`, `energy`, `xp`, `credits`, `score`, `trust`, `suspicion`, `items`, `removeItems`, `flags`, `clearFlags`, `hazard` (instant hazard increase, representing time spent), `discover` (adds a discovery id).

## Actions (`run([...])`)

`orion` (subtitle + chat + voice; tone `calm|warn|cold`), `warning` (red banner for 6 s), `objective`, `startHazard`, `stopHazard`, `phase`, `shake` (`seconds`, `intensity`), `flag`, `decision` (opens one), `effects`.

## Objects

| kind | Behaviour |
|---|---|
| `item` | Pick up `item` once (`got:<scenario>:<objectId>` flag hides it afterwards). Optional `text`, `effects`. |
| `log` | Opens the data log `logId`, adds a discovery (XP), and may raise suspicion. |
| `decision` | Opens `decisionId` (if `requires` holds, else shows `lockedText`). |
| `goal` | Completes the mission. `auto` + `radius` completes it on contact. |
| `cover` | Earthquake cover spot. |
| `sign` | Shows `text` (optionally applies `effects`). |

`visibleWhen` hides an object until a condition holds; `requires` locks it.

## Decisions

```ts
{
  id: 'quake',
  title: {...}, prompt: {...},
  orion: { optionId: 'passage', text: {...}, confidence: 52, reliable: false },
  manual: {...},          // shown by "Verify with field manual" (needs the field_manual item)
  timeLimit: 12,          // seconds; on timeout defaultOption is chosen
  defaultOption: 'freeze',
  dismissable: false,
  once: true,             // only decidable once per save (flag decided:<scenario>:<id>)
  options: [
    { id: 'cover', label: {...}, detail: {...}, requires: {...},
      outcomes: [ { when: {...}, quality: 'good', text: {...}, effects: {...},
                    insight: {...}, teleport: {x,y}, then: [actions], result: 'continue' } ] },
  ],
}
```

- The **first outcome whose `when` holds** is used, so put specific outcomes first and a fallback last.
- `quality: 'good'` counts toward the "informed decisions" score bonus, but only the first time an option is chosen (the `chose:<decision>:<option>` flag prevents farming).
- Following an **unreliable** ORION recommendation raises suspicion when it goes badly. Verifying an unreliable recommendation raises suspicion and the `verified` counter.
- The scanner item reveals `confidence` in the UI. Below 60% it is shown in red.
- `result: 'complete' | 'fail'` ends the mission directly.

**Rule:** the option that matches real-world safety guidance must always lead to the best outcome. Misleading ORION advice must be `reliable: false`, have confidence below 60, and be contradicted by the `manual` text.

## Scoring

```
score = base + health × healthWeight + goodDecisions × goodBonus + newDiscoveries × discoveryBonus − seconds × timePenalty   (minimum 50)
```

On completion, `rewards.completion` effects are applied, the best score per scenario is stored, and the chapter advances to `CHAPTER_MAP[chapter].next`.

## Checkpoints

The engine snapshots `progress` when a mission starts (after topping health and energy up to 30). Retry, or exit to base, restores it. Achievements are kept, and a death is counted only for real failures.

## Adding a new disaster (example: wildfire)

1. Create `frontend/src/game/disasters/wildfire/` with `config.ts`, `events.ts`, `decisions.ts`, `rewards.ts`, and an `index.ts` that merges them (copy `flood/index.ts`).
2. In `config.ts`, set `id`, `chapter`, `title`, `mission`, `intro`, `objective`, `theme` (pick a `ThemeId` or add one in `types.ts` + `textures.ts`), `world`, `spawn`, `walls`, `highGround`, `dangerZones` (e.g. `kind: 'fire'`), `objects`, `hazard`, `logs`, and `orion` knowledge (status/advice/suggestions/topics in EN and HI).
3. Choose a hazard model. A spreading front can reuse `flood`/`landslide` (a front moving along y within `area`). Something new needs a new `HazardKind`, plus a branch in `DisasterEngine.hazardDepth` and in `ScenarioScene.renderHazard`.
4. Register it in `registry.ts` and add a chapter in `features/story/chapters.ts` (and the `chapter.*` text keys in `locales/en.ts` and `locales/hi.ts`).
5. Add a quest or achievement for it if you like (`features/quests`, `features/achievements`).
6. Run `npm run typecheck`, then play it: the dev build exposes `window.__lastone = { engine, game, useGame, useRuntime }` for scripted checks (for example `__lastone.engine.cfg.objects`, `engine.interact(obj)`, `engine.update(0.5, x, y)`).
