import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Group } from 'three';
import type { DisasterEngine } from '../engine/DisasterEngine';
import { useRuntime } from '../engine/runtimeStore';
import type { MapObject } from '../engine/types';
import { PX_PER_M } from '../engine/units';
import { sfx } from '../../services/audio';
import { useGame } from '../../store/gameStore';
import type { Graphics } from '../../store/settingsStore';
import { BarrierView } from './Barriers';
import { Casualty, EngineBlock, Fires } from './Crash';
import { Dust } from './Dust';
import { Buildings, Lighting, Props, Rocks, Scatter, Trees } from './Environment';
import { FallingDebris } from './FallingDebris';
import { FloatingDebris, FloodWater } from './FloodWater';
import { Glows } from './Glows';
import { Hillside, Pines } from './Hillside';
import { MissionObjects, NameBoard } from './MissionObjects';
import { OmegaFacility } from './Omega';
import { PlayerCharacter } from './PlayerCharacter';
import { PlayerController, type PlayerRules } from './PlayerController';
import { CeilingLights, Fissures, LabWindows, SampleShelves, Shaking } from './Quake';
import { Mud, River, RopeBridge, SlideSound } from './Slide';
import { Stage } from './Stage';
import { FloodSound, PlayerLights, Storm } from './Storm';
import { player, useWorld, view } from './state';
import type { Vec3, World3DSpec } from './spec';
import { useCover } from './useCover';
import { WeatherSystem } from './WeatherSystem';

/** Downed power line: cable, leaning pole, and flickering sparks where it is live. */
function LiveWires({ engine, spec }: { engine: DisasterEngine; spec: World3DSpec }) {
  const sparks = useRef<Group>(null);
  useFrame(({ clock }) => {
    sparks.current?.children.forEach((s, i) => {
      s.visible = Math.sin(clock.elapsedTime * (9 + i * 2.3) + i * 5) > 0.5;
      if (s.visible) s.scale.setScalar(0.5 + Math.random());
    });
  });
  return engine.cfg.dangerZones
    .filter((z) => z.kind === 'wire')
    .map((z) => {
      const [cx, cy, w] = [z.x + z.w / 2, z.y + z.h / 2, z.w / PX_PER_M];
      return (
        <group key={z.id} position={[cx / PX_PER_M, spec.surface(cx, cy), cy / PX_PER_M]}>
          {Array.from({ length: 9 }, (_, i) => (
            <mesh key={i} position={[-w / 2 + (i * w) / 8, 0.04 + Math.abs(Math.sin(i * 1.9)) * 0.06, Math.sin(i * 1.3) * 0.28]} rotation={[0, Math.sin(i * 2.1) * 0.8, Math.PI / 2]} castShadow>
              <cylinderGeometry args={[0.028, 0.028, w / 6, 6]} />
              <meshStandardMaterial color="#0c0d0e" roughness={0.6} />
            </mesh>
          ))}
          {!spec.roof && (
            <mesh position={[-w / 2 + 0.2, 2.2, 0.5]} rotation={[0.2, 0, -0.5]} castShadow>
              <cylinderGeometry args={[0.1, 0.13, 5.6, 8]} />
              <meshStandardMaterial color="#4a3b2b" roughness={0.95} />
            </mesh>
          )}
          <group ref={sparks}>
            {[-0.9, -0.1, 0.8, 1.3].map((x, i) => (
              <mesh key={x} position={[x, 0.14, Math.sin(i * 1.7) * 0.3]}>
                <octahedronGeometry args={[0.07]} />
                <meshBasicMaterial color="#ffe9a0" toneMapped={false} />
              </mesh>
            ))}
          </group>
          <pointLight position={[0, 0.6, 0]} color="#ffd56a" intensity={7} distance={6} />
        </group>
      );
    });
}

/** Engines that have had their opening line, so a remount doesn't repeat it. */
const introduced = new WeakSet<DisasterEngine>();

/** Runs the cover rules inside the canvas. */
function Cover({ engine, spec }: { engine: DisasterEngine; spec: World3DSpec }) {
  useCover(engine, spec);
  return null;
}

/** One story mission in 3D, driven by the same DisasterEngine as the 2D scene. */
export default function MissionWorld({ engine, spec, graphics }: { engine: DisasterEngine; spec: World3DSpec; graphics: Graphics }) {
  const character = useGame((s) => s.character);
  const paused = useRuntime((s) => s.modal !== null);
  const ready = useWorld((s) => s.ready);
  const { cfg } = engine;

  const world = useMemo(() => {
    const at = (x: number, y: number): Vec3 => [x / PX_PER_M, spec.surface(x, y) + 0.06, y / PX_PER_M];
    const surface = spec.water;
    const water = surface && ((x: number, z: number) => surface(engine.hazard, x, z));
    const rules: PlayerRules = {
      home: at(cfg.spawn.x, cfg.spawn.y),
      water,
      canSprint: () => engine.canSprint,
      canJump: () => !useGame.getState().progress.injuries.some((i) => i.id === 'leg'),
      hold: () => engine.holding || useWorld.getState().under !== null,
      pace: () => engine.pace,
      onHardLanding: (v) => engine.strike('fall', Math.round((v - 8) * 3), v > 13 ? ['leg'] : []),
      step: ({ dt, moving, sprinting }) => {
        const at = spec.indoors?.(player.pos.x, player.pos.z) ?? { x: player.pos.x * PX_PER_M, y: player.pos.z * PX_PER_M };
        engine.update(dt, at.x, at.y, moving, sprinting);
        // Compass and map arrow follow the camera, as the player steers by it.
        engine.heading = Math.atan2(-Math.cos(view.yaw), -Math.sin(view.yaw));
      },
    };
    const width = cfg.world.w / PX_PER_M;
    const shore = cfg.world.h / PX_PER_M;
    const height = (x: number, z: number) => spec.surface(x * PX_PER_M, z * PX_PER_M);
    const flood = { level: () => water?.(0, 0) ?? -9, shore, slope: height(width / 2, shore - 10) / 10, width, frozen: () => engine.paused };
    // Walkable area, for the ground's collider.
    const solid = [-2, width + 2, -2, shore + 2];
    const boards =
      spec.boards ??
      cfg.walls
        .filter((w) => w.label && w.style === 'building')
        .map((w) => ({ text: w.label!, at: [(w.x + w.w / 2) / PX_PER_M, height(0, (w.y + w.h) / PX_PER_M) + 3.15, (w.y + w.h) / PX_PER_M + 0.16] as Vec3 }));
    const lamps = spec.props.filter((p) => p.model === 'street_lamp_01');
    const bulbs = lamps.map((p): Vec3 => [p.at[0], p.at[1] + 3.45, p.at[2]]);
    return { at, boards, bulbs, water, rules, height, flood, solid, lamps };
  }, [engine, spec, cfg]);

  useEffect(() => {
    const off = [
      engine.on('teleport', (p) => {
        const { x, y } = p as { x: number; y: number };
        useWorld.setState({ under: null });
        player.warp = world.at(x, y);
      }),
      engine.on('passage', (p) => {
        const way = spec.passages?.[(p as MapObject).id];
        if (!way) return;
        useGame.getState().applyEffects({ flags: way.enter ? [way.enter] : [], clearFlags: way.leave ? [way.leave] : [] }, { silent: true });
        player.warp = way.to;
        Object.assign(view, { yaw: way.yaw, pitch: 0.12 });
        player.facing = way.yaw + Math.PI;
        sfx('hatch');
      }),
      engine.on('fail', () => {
        player.action = { clip: 'death', left: 1e6, lock: true };
      }),
    ];
    if (ready && !introduced.has(engine)) {
      introduced.add(engine);
      // The story starts on the floor of the wreck.
      if (cfg.id === 'crashsite') player.action = { clip: 'kneel', left: 4.2, lock: true };
      engine.run([{ type: 'orion', text: cfg.intro }]);
    }
    return () => off.forEach((f) => f());
  }, [engine, spec, world, cfg, ready]);

  return (
    <Stage graphics={graphics} paused={paused} water={world.water}>
      {(quality) => (
        <>
          <Lighting quality={quality} mood={spec.mood} lamps={world.lamps} lit={spec.lights ? 0 : undefined} />
          <Buildings boxes={spec.boxes} skyline={spec.skyline} quality={quality} />
          <Props items={spec.props} water={world.water} />
          <Rocks items={spec.rocks} />
          <Trees items={spec.trees} />
          {spec.terrain && <Hillside grid={spec.terrain} worn={spec.worn} quality={quality} solid={world.solid} />}
          {spec.pines && <Pines items={spec.pines} shadow={quality.shadow > 0} />}
          {spec.glows && <Glows items={spec.glows} />}
          {quality.decoration && <Scatter boxes={spec.boxes} areas={spec.scatter} height={world.height} />}
          {spec.barriers.map((b) => (
            <BarrierView key={b.id} engine={engine} barrier={b} />
          ))}
          <LiveWires engine={engine} spec={spec} />
          <MissionObjects engine={engine} spec={spec} />
          {world.boards.map((b) => (
            <NameBoard key={b.at.join()} {...b} />
          ))}
          {cfg.hazard.kind === 'flood' && (
            <>
              <FloodSound engine={engine} />
              <FloodWater {...world.flood} />
              {quality.decoration && <FloatingDebris {...world.flood} />}
            </>
          )}
          {cfg.hazard.kind === 'quake' && (
            <>
              <Cover engine={engine} spec={spec} />
              <LabWindows />
              <SampleShelves />
              {spec.lights && <CeilingLights at={spec.lights} lamps={world.bulbs} quality={quality} />}
              {spec.pits && <Fissures engine={engine} pits={spec.pits} quality={quality} />}
            </>
          )}
          {cfg.hazard.kind === 'lockdown' && (
            <>
              <OmegaFacility engine={engine} quality={quality} />
              {spec.lights && <CeilingLights at={spec.lights} lamps={world.bulbs} quality={quality} worn />}
            </>
          )}
          {cfg.hazard.kind === 'landslide' && (
            <>
              <SlideSound engine={engine} />
              <Mud engine={engine} />
              <River engine={engine} />
              <RopeBridge engine={engine} />
            </>
          )}
          {cfg.objects
            .filter((o) => o.sprite === 'person')
            .map((o) => (
              <Casualty key={o.id} engine={engine} object={o} at={world.at(o.x, o.y)} />
            ))}
          {cfg.dangerZones.some((z) => z.kind === 'fire') && <Fires engine={engine} spec={spec} />}
          {cfg.id === 'crashsite' && (
            <>
              <EngineBlock at={[41.6, world.height(41.5, 10) + 1.5, 10]} />
            </>
          )}
          {cfg.hazard.debrisRate && <FallingDebris engine={engine} spec={spec} />}
          <Shaking engine={engine} />
          <Dust color={cfg.hazard.kind === 'landslide' ? '#4b4338' : '#7b776d'} />
          <PlayerLights engine={engine} />
          {cfg.theme.rain && (
            <>
              <Storm engine={engine} />
              <WeatherSystem drops={Math.round(quality.rain * 1.6)} dry={() => !!spec.indoors?.(player.pos.x, player.pos.z)} />
            </>
          )}
          <PlayerController rules={world.rules}>
            <PlayerCharacter character={character} />
          </PlayerController>
        </>
      )}
    </Stage>
  );
}
