import { useMemo } from 'react';
import type { Character } from '../../store/gameStore';
import type { Graphics } from '../../store/settingsStore';
import { stepStamina } from '../engine/stamina';
import { Buildings, Lighting, Props, Puddles, Rocks, Scatter, Trees } from './Environment';
import { InteractiveObjects } from './InteractiveObjects';
import { BEAM, BOXES, PROPS, PUDDLES, ROCKS, ROOF, SCATTER, SKYLINE, SPAWN, TREES, streetHeight } from './level';
import { PlayerCharacter } from './PlayerCharacter';
import { PlayerController, type PlayerRules } from './PlayerController';
import { Stage } from './Stage';
import type { Mood } from './spec';
import { player, useWorld } from './state';
import { WeatherSystem } from './WeatherSystem';

const MOOD: Mood = { fog: '#737c7f', fogNear: 14, sun: '#ffdfb8', sunPower: 1.9, sky: 0.42, ambient: 0.55 };
const LAMPS = PROPS.filter((p) => p.model === 'street_lamp_01');

/** Stamina and the practice list; no mission, no save. */
function practiceRules(): PlayerRules {
  let s = { stamina: 100, exhausted: false };
  let timer = 0;
  return {
    home: SPAWN,
    canSprint: () => !s.exhausted,
    onJump: () => useWorld.getState().done('jump'),
    step: ({ dt, sprinting, speed }) => {
      const ui = useWorld.getState();
      const { x, y, z } = player.pos;
      s = stepStamina(s, dt, sprinting);
      if (sprinting && speed > 4.5) ui.done('sprint');
      if (player.crouched && Math.abs(x - BEAM.x) < 0.3 && Math.abs(z - BEAM.z) < 0.9) ui.done('crouch');
      if (player.grounded && Math.abs(y - ROOF.h) < 0.2 && Math.abs(x - ROOF.x) < ROOF.w / 2) ui.done('roof');
      timer += dt;
      if (timer < 0.1) return;
      timer = 0;
      const stamina = Math.round(s.stamina);
      if (stamina !== ui.stamina || s.exhausted !== ui.exhausted) ui.set({ stamina, exhausted: s.exhausted });
    },
  };
}

/** Practice area for the 3D controls. */
export default function TestStreet({ graphics, character }: { graphics: Graphics; character: Character }) {
  const paused = useWorld((s) => s.paused);
  const rules = useMemo(practiceRules, []);
  return (
    <Stage graphics={graphics} paused={paused}>
      {(quality) => (
        <>
          <Lighting quality={quality} mood={MOOD} lamps={LAMPS} />
          <Buildings boxes={BOXES} skyline={SKYLINE} quality={quality} />
          <Props items={PROPS} />
          <Rocks items={ROCKS} />
          <Trees items={TREES} />
          <Puddles spots={PUDDLES} />
          {quality.decoration && <Scatter boxes={BOXES} areas={SCATTER} height={streetHeight} />}
          <InteractiveObjects />
          <WeatherSystem drops={quality.rain} />
          <PlayerController rules={rules}>
            <PlayerCharacter character={character} />
          </PlayerController>
        </>
      )}
    </Stage>
  );
}
