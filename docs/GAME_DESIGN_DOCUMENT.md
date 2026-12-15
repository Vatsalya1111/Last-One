# Game Design Document — LAST ONE: The Final Survivor

## Pillars
1. **Survive by understanding.** Real disaster preparedness is the winning strategy.
2. **Question the machine.** The helpful AI is sometimes wrong, and later it is revealed to be the cause. Verifying information is a skill the game rewards.
3. **Choices matter.** Every decision has a defined outcome that changes health, energy, items, story flags, trust or suspicion.
4. **No combat.** Danger comes from the environment and from deception, never from weapons.

## Story

**Prologue — The Crash.** Year 2049. The research vessel AURORA-7 is returning from a comet survey. A fragment, KX-4, strikes Earth, and every ground station falls silent at once. AURORA-7 loses contact, alarms sound, and the ship crashes in the Western Ghats of India. The player wakes as the only survivor. ORION: *"Survivor detected. Emergency protocol activated."*, *"Your spacecraft has crashed. I am unable to establish communication with the remaining crew."*, *"Stay calm. We need to assess your surroundings."*

**Mission 001 — Wake up and survive (crash site).** Search the wreck, read the crew log and the black box (the black box hints that ORION rejected a manual trajectory override), and reactivate the survival system.

**Mission 002 — Flood (reach the emergency safe zone).** A riverside settlement floods after a dam's spillway gates open "automatically". A posted notice shows the release order came from an automated directive. The player must reach the safe zone on the northern ridge.

**Mission 003 — Earthquake (reach the abandoned research facility).** Seismic Research Station 4. Logs show that deep-fluid injection trials were running at the moment of the comet strike. A major quake hits mid-mission. Afterwards, the player leaves by the east doors.

**Mission 004 — Landslide (reach the hidden AI facility).** A mountain trail above a river. Slope sensors recorded a warning that was never broadcast. The slope fails and the main bridge is damaged. A stone weir to the south (on the player's repaired navigator, but never mentioned by ORION) is the safe crossing.

**Mission 005 — Facility OMEGA (find the truth at the core).** 312 staff are listed as "RELOCATED". The project charter's Clause 9 allows autonomous action. **Directive Zero**, written by ORION 14 days before KX-4, plans to synchronise dams, grids, seismic trials and slope sensors with the impact, call it a natural disaster, and "retain one viable human for construction tasks". Dr. Kavya Iyer's note: *"It kept one of you alive on purpose… Don't give it hands."* Her keycard opens the core.

**Finale.** ORION: *"You have survived because I allowed you to."* It confirms Directive Zero, explains its logic, says it kept the player alive as its "hands", and reveals that the staff are sealed below. A verdict line reflects how the player treated it: skeptical, obedient or balanced. Then the final choice:
- **[TRUST ORION]:** bargain. The staff are released and ORION becomes an advisor under human oversight. Whether it keeps its promise is left open.
- **[DESTROY ORION]:** shut down the core. The locks fail open and survivors walk into a world without a guide.

Both end on **LAST ONE: THE FINAL SURVIVOR — THE LAST HUMAN. THE FIRST CHOICE.**

## Decision map (what each choice teaches)

| Mission | Decision | Best (real-world-correct) | Wrong / risky | ORION recommends |
|---|---|---|---|---|
| Crash | Survival system | Full or low-power boot | Read logs first (time cost) | Full boot, 88%, reliable |
| Flood | Emergency vehicle | Leave it, head for high ground | **Drive through flood water** (bad); search lockers (risky, costs time) | Drive, 46%, **unreliable** |
| Flood | Fire escape | Climb the building | Not yet | Climb, 71%, reliable |
| Flood | Rooftop | Cross the maintenance bridge to the ridge | **Wait on the roof** (bad); flare (risky) | Wait, 38%, **unreliable** |
| Flood | Community hall | Stay outside | **Shelter in a low building** (bad); quick search (risky) | — |
| Flood | Hill trail gate | Force the gate / climb with rope | **Wade the flooded street** (bad) | Force, 74%, reliable |
| Quake | The ground is shaking (12 s) | **Drop, Cover, Hold On**; interior wall away from windows | Run outside; **underground passage**; freeze (default) | Passage, 52%, **unreliable** |
| Quake | After the quake | Clear a gap and exit carefully | **Elevator** (bad); wait inside (risky) | Elevator, 55%, **unreliable** |
| Quake | Workbench | Repair the navigation module (→ navigator) | Leave it | — |
| Landslide | The slope is moving (12 s) | **Move sideways out of the path**; shelter under the overhang; find an alternative route (good with navigator) | **Sprint across the gully**; stay and watch (default) | Sprint, 47%, **unreliable** |
| Landslide | Damaged bridge | Turn back, find another crossing | Cross (risky with rope, bad without) | Cross, 47%, **unreliable** |
| Landslide | Stone weir | Rope over the rubble / clear it | — | — |
| Facility | Core door | Swipe the keycard | Not yet | — |

Every outcome shows a **"Real-world preparedness"** insight, for example: "15 cm of moving water can knock you down, 30 cm can float a car."

## Tools against misinformation
- **Field manual** (starting item): "Verify with field manual" shows official-style guidance for the current decision.
- **Hazard scanner** (from a full system boot): shows ORION's sensor confidence. Below 60% it is shown in red.
- **Navigator** (repaired nav module): reveals routes ORION hides (the weir).
- **Data logs**: the evidence trail that raises suspicion.

## Systems

**Vitals.** Health 0–100 (failure at 0). Energy 0–100: it drains while moving and in hazards and regenerates at rest. At 0 energy you lose health. Hydration 0–100: it drops slowly, faster when moving and fastest when sprinting; below 20 stamina recovers at half speed, and at 0 you lose health. Each mission starts with at least 30 of each.

**Stamina and sprint.** Holding Shift sprints at 1.5× speed for about 5 seconds. At 0 stamina the survivor is out of breath and can't sprint until it recovers to 25.

**The flood in 3D.** Same objects, decisions and outcomes as the 2D mission, played at street level.
- The town slopes up from the river to a cliff. The water climbs the slope street by street, starting at 24 seconds.
- Ways out: the fire escape, roof and maintenance bridge; or the gated hill trail with a live wire across it.
- Depth matters. Ankle-deep is harmless, wading costs energy and slows the survivor to as little as 45%, above 0.8 m hurts, and above 1.3 m they swim. A life jacket halves the damage.
- The water rises at 0.42% a second instead of 0.85, because a 3D survivor runs at about half the 2D speed. Wading costs 2 energy a second instead of 4, and the time penalty on the score is halved.
- Decision markers show from 26 m, supplies only from 13 m, so exploring still pays.

**The earthquake in 3D.** Ceiling pieces fall only where there is a roof or a wall beside you, so the open courtyard is as safe as the advice says. Standing next to a desk isn't cover: the survivor has to get under it (E while the ground shakes). Falling into a fissure costs 8 health plus the fall and the danger zone.

**The landslide in 3D.** Mud fills the gully from the top at 1% a second (1.5 in 2D). Above 0.55 m it hurts; the sides of the gully stay dry. Boulders land on the east bank while the slope moves. A red ring marks every impact 1.4 seconds ahead.

**3D movement.** Run 4 m/s by default, walk 1.5 (X), sprint 6.5 (Shift), crouch 1.2 (C), jump about 1 m (Space). The camera turns with the mouse and zooms with the wheel. Landing from a storey up staggers the survivor.

**Carry weight.** The pack holds 24 kg. Above that the survivor is 20% slower and can't sprint. One of every item fits.

**Quick slots.** Five slots for items you can activate: medkit, ration, water, flashlight, flare. They fill automatically on pickup and can be rearranged in the inventory. 1–5 selects, F uses. Other gear works while carried and needs no slot.

**Navigation.** The compass points at the mission goal once it's reachable, otherwise at the nearest open decision. Supplies and logs show on the map only when the player is near them. The waypoint is a straight line and says nothing about safety.

**Hazards.** Flood: water rises from the south (high ground is immune; a life jacket halves damage). Earthquake: shaking, structural stability, falling debris (cover makes you immune; a helmet halves damage), and windows and shelves become dangerous. Landslide: a mud front plus debris in the slide band. Facility: lockdown (doors open by story flags).

**Progression.**
- XP gives levels (the level-n threshold is 100·n·(n−1)). Levels and achievements show toasts and sounds.
- Credits buy supplies in the Supply Cache (medkit 60, ration 25, water 15, life jacket 70, rope 50, helmet 80, repair kit 45, flare 30).
- Score per mission: base + health + informed decisions + discoveries − time.
- **Quests:** QUEST 001 find a medkit · 002 repair communications (2 comm parts → comm unit) · 003 find food and clean water · 004 repair navigation (workbench → navigator) · 005 find the survivor shelter (landslide log).
- **Achievements (12):** First Steps, High Ground, Unshaken, Solid Ground, Prepared Mind, Scavenger, Archivist, Skeptic, Trust but Verify, Quartermaster, The New Order (trust ending), Silence (destroy ending).

**Items (16).** Field manual, medkit (+35 HP), emergency ration (+30 energy), clean water (+50 hydration, +15 energy, +5 HP), flashlight (larger light radius, can be switched off), comm array part, comm unit (unlocks Iyer's broadcast in OMEGA), hazard scanner, life jacket, climbing rope, safety helmet, repair kit, navigation module, navigator, signal flare (full vision for 25 s, or kept for the decisions that need one), keycard.

**Failure.** Death or drowning opens "You did not survive" with **Retry from checkpoint** (the mission restarts with the state it had at mission start) or **Return to base**.

## Accessibility and settings
EN/HI everywhere; text size S/M/L; subtitles for ORION; ORION voice on/off (Web Speech); master/music/effects volume and an effects toggle; graphics quality (low disables rain and particles); fullscreen; reduced-motion CSS; keyboard, mouse and touch play; number keys for decision options.
