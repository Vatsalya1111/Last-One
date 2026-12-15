# Cinematic Upgrade: Progress Report

Phases 1 to 6 are on `main` and on the live site, released after the owner's review on 2026-12-15. Phase 8 and the fixes listed with it followed on 2026-12-16, also after the owner's review. Phases 7 and 9 follow.

## Phases

| # | Phase | State |
|---|---|---|
| 1 | Audit and stability | ✅ done |
| 2 | Introduction | ✅ done |
| 3 | Mission 001 in 3D | ✅ done |
| 4 | Movement and mouse controls | ✅ done |
| 5 | Decision and consequence engine | ✅ done for Missions 001 to 004; in the facility the choices are the talk with ORION and the ending |
| 6 | Mission reports | ✅ done |
| 7 | Knowledge lifeline | ❌ not started |
| 8 | ORION storyline and endings | ✅ done: facility in 3D, ORION's face and voice, questions, three endings |
| 9 | Final polish | ❌ not started |

## Audit

| Area | What was there |
|---|---|
| Missions | All five could be completed. Flood, earthquake and landslide were in 3D; the crash site and Facility OMEGA were flat top-down maps |
| Introduction | Nine slides with typed text over gradients: a flat drawn ship, a dot for the comet, a "NO SIGNAL" card, a glowing circle for ORION |
| Mission 001 | One decision in the whole mission; pick up items, switch ORION on, walk to the exit |
| Mouse | Every dialog released the mouse and the game never took it back. In the flood the player opens dialogs; in the earthquake and landslide they interrupt a run, so the camera went dead when it mattered. Dragging, the fallback, turned 2.3 times faster than normal mouse look |
| Vitals | Health, energy, hydration, stamina. No hunger and no injuries |
| Decisions | Outcomes depend on items, flags and hazard level. Not on health, stamina or time |
| Ending | Six lines of text, then two buttons: TRUST or DESTROY. No 3D, no dialogue, no "reprogram" ending |

## Done

**Controls.** One mouse rule for every 3D mission. The mouse comes back by itself after dialogs, the inventory, the pause menu and chat. Mouse speed and invert settings. Where a browser refuses to capture the mouse, plain movement still turns the camera, resting at the screen edge keeps turning, and ← → turn too. Jumps after a slow frame can't swing the view. A click does what E does, an E press just before reaching something still counts, the mouse also comes back after Esc, and it can't stay captured behind a dialog.

**Introduction.** A 75-second film made in real time: the ship, NASA maps of Earth by day and night, comet fragment, blackout of the cities, breakup, re-entry, title. Dialogue in English and Hindi, sound, skip with Esc. Devices that can't play it, or fall under 18 FPS, see stills from the film instead.

**Mission 001.** The same map in 3D: torn hull with emergency lights, burning engine, forest, ridge. The player wakes up with blurred vision. Three new decisions:
- *Meera, trapped.* ORION says nobody else is alive. Four answers with four results. Saving her uses the only medical kit and gives an engineering key.
- *Tear in the hull.* A way out without switching ORION on: no hazard scanner, and a cut unless the edges are padded.
- *Burning locker.* Rope and food against smoke and burns. The rope opens safer options in the flood and the landslide.

**Decisions and consequences** (`game/engine/consequences.ts`, no randomness).
- An option can take seconds, in which the water or mud keeps rising, and can depend on stamina, energy, health, gear or injuries. The player sees each condition and whether it holds before choosing.
- Four injuries stay until a medical kit treats them: cut hand (bleeds, weak grip), sprained leg (slow, no sprint or jump), burn (thirst), damaged lungs (slow stamina). Untreated, they get worse once on the way to the next mission.
- Hunger: walking between missions and time use up food; a ration restores it. At zero it costs health.
- Flood: the trail gate can be broken, vaulted, climbed with a rope, or waited at. Climbing and searching depend on injuries and the flashlight.
- Earthquake: a second survivor, Devi; a fast way out that needs a helmet.
- Landslide: sprinting the gully, clearing the weir and jumping it depend on stamina, legs and hands.

**Survival report** (`game/report.ts`). Rating out of 100 from decisions (40), health (25), supplies (13), time (12) and injuries (10): Excellent from 85, Good from 65, Risky from 45, else Critical. Every decision is compared with the options that were really open at that moment. Health lost outside of decisions is listed by cause. ORION's debrief is chosen by rules from the run's own numbers. Ratings appear in the Missions screen.

**Facility OMEGA and the ending** (phase 8).
- The facility in 3D on the same map (`disasters/facility/world3d.ts`, `world3d/Omega.tsx`): halls with blast doors, archive, glass cells, cameras that follow the player, and a 17 m core shaft.
- ORION's body (`game/orion/Orion.tsx`, `face.ts`): about 9,000 metal pieces in one draw call. They circle the core, form a face that looks at the player and speaks, and can fall apart.
- The meeting (`game/orion/finale.ts`, `cinematic/Finale.tsx`, `pages/EndingScreen.tsx`): what ORION says depends on Meera, Devi, the logs read, and how many of its lies were told and believed. Up to four questions, then three endings: shut down, reprogram (needs Meera's key), trust. Without 3D the same scene plays with a simple eye.
- The voice is the browser's own speech at its lowest pitch, with a growl made in the game. How it sounds depends on the voices installed.
- Reaching the core leads straight to ORION. The facility's rating is saved, but its report isn't shown.

**Fixes reported by the owner.**
- *Items that seemed not to be taken.* They were, but gear without a quick slot showed nowhere. Now a card says what was collected and where it went, and carried gear is shown beside the backpack.
- *Hiding in the earthquake station.* Desks can be used at any time, not only during the shaking.
- *The landslide bunker.* It is a real room in 3D, with a bunk to wait out the slide, the note and the medical kit. In 2D the hatch still only opens the note.

## Tests

224 of 224 automated tests pass (62 new since the upgrade began). Played in Chrome with real keys and clicks:
- the film, skip, natural end, Hindi and stills;
- Mission 001 carefully and recklessly (54, Risky), on into the flood with the injuries getting worse;
- the gate with fresh legs, tired legs, a cut hand and waiting; the same for choices in the earthquake and landslide;
- the earthquake with Devi (95, Excellent) and the landslide by the weir jump (87, Excellent), each to its report, in English and Hindi;
- sprint speed with and without a sprained leg (3.2 and 6.4 m/s);
- all graphics presets, and the mouse in all four 3D missions after dialogs. 136 to 144 FPS on the RTX 4050.

The decision tests opened some dialogs directly and set stamina or injuries by hand. The flood was played from start to report by the hill trail (92, Excellent); the rooftop route was not replayed.

## Not tested, or known limits

- Sound by ear, other browsers, and a person playing at normal speed.
- On the Intel graphics of a Core 7 240H, plugged in, at 1280 x 720: facility 99 to 120 FPS, ending 59 to 74 FPS on High. Older integrated graphics and battery power are slower.
- ORION's voice by ear, in English and Hindi.
- Balance is worked out, not play-tested: prices, hunger and the expected times may need tuning.
- Everything in the phases marked not started.
- Older documents still describe the previous introduction and a 2D Mission 001; they are updated with the final polish.
