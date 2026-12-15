import { useEffect, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { CapsuleCollider, RigidBody, useBeforePhysicsStep, useRapier, type RapierCollider, type RapierRigidBody } from '@react-three/rapier';
import type { KinematicCharacterController } from '@dimforge/rapier3d-compat';
import type { Group } from 'three';
import { sfx } from '../../services/audio';
import { BODY, GRAVITY, JUMP_SPEED, SPEED, SWIM, approach, moveDirection, pickGait, turnTowards, wadeFactor } from './motion';
import { input, player, useWorld, view } from './state';
import type { Vec3 } from './spec';

/** The game around the player: the test street and the missions each supply their own. */
export interface PlayerRules {
  canSprint: () => boolean;
  canJump?: () => boolean;
  /** Speed multiplier from the survivor's condition. */
  pace?: () => number;
  /** Height of the water or mud surface at a place, if there is any. */
  water?: (x: number, z: number) => number;
  /** True while the player can't walk, for example when holding on under a table. */
  hold?: () => boolean;
  /** Runs after every physics step. */
  step: (s: { dt: number; moving: boolean; sprinting: boolean; speed: number }) => void;
  onJump?: () => void;
  onHardLanding?: (speed: number) => void;
  /** Where to put a player who fell out of the world. */
  home: Vec3;
}

const FALL_LIMIT = -8;

/** Falling faster than this hurts. */
const HARD_LANDING = 9.5;

/** Physics capsule driven by rapier's character controller: steps, slopes, pushing, crouching, jumping. */
export function PlayerController({ rules, children }: { rules: PlayerRules; children: ReactNode }) {
  const { world, rapier } = useRapier();
  const body = useRef<RapierRigidBody>(null);
  const collider = useRef<RapierCollider>(null);
  const model = useRef<Group>(null);
  const controller = useRef<KinematicCharacterController | null>(null);
  const sim = useRef({ vx: 0, vz: 0, vy: 0, air: 0, half: BODY.standHalf, stride: 0, spawn: [player.pos.x, player.pos.y, player.pos.z] as [number, number, number] });

  useEffect(() => {
    player.crouched = false;
    const c = world.createCharacterController(0.02);
    c.enableAutostep(0.36, 0.15, false);
    c.enableSnapToGround(0.3);
    c.setMaxSlopeClimbAngle(0.85);
    c.setMinSlopeSlideAngle(0.95);
    c.setApplyImpulsesToDynamicBodies(true);
    c.setCharacterMass(70);
    controller.current = c;
    return () => {
      controller.current = null;
      world.removeCharacterController(c);
    };
  }, [world]);

  useBeforePhysicsStep(() => {
    const b = body.current;
    const col = collider.current;
    const c = controller.current;
    if (!b || !col || !c) return;
    const dt = world.timestep;
    const s = sim.current;
    const at = b.translation();

    if (player.warp) {
      const [x, y, z] = player.warp;
      player.warp = null;
      s.vx = s.vy = s.vz = 0;
      player.pos = { x, y, z };
      b.setTranslation(player.pos, true);
      b.setNextKinematicTranslation(player.pos);
      return;
    }

    const surface = rules.water?.(at.x, at.z) ?? -Infinity;
    const depth = surface - at.y;
    player.swimming = depth > (player.swimming ? SWIM.stop : SWIM.start);
    if (player.swimming) input.crouch = false;

    if (player.action) {
      player.action.left -= dt;
      if (player.action.left <= 0) player.action = null;
    }
    const busy = !!player.action?.lock || !!rules.hold?.();

    // Crouch on request; stand up only where the full capsule fits.
    const roomAbove = () =>
      !world.intersectionWithShape(
        { x: at.x, y: at.y + BODY.standHalf + BODY.radius + 0.05, z: at.z },
        { x: 0, y: 0, z: 0, w: 1 },
        new rapier.Capsule(BODY.standHalf, BODY.radius - 0.03),
        rapier.QueryFilterFlags.EXCLUDE_SENSORS,
        undefined,
        undefined,
        b,
      );
    const wantCrouch = input.crouch;
    if (wantCrouch !== player.crouched && (wantCrouch || roomAbove())) {
      player.crouched = wantCrouch;
      s.half = wantCrouch ? BODY.crouchHalf : BODY.standHalf;
      col.setHalfHeight(s.half);
      col.setTranslationWrtParent({ x: 0, y: s.half + BODY.radius, z: 0 });
    }

    const [dx, dz] = busy ? [0, 0] : moveDirection(input, view.yaw);
    const moving = dx !== 0 || dz !== 0;
    const gait = pickGait({ moving, sprint: input.sprint, walk: input.walk, crouched: player.crouched, canSprint: rules.canSprint() });
    const sprinting = gait === 'sprint' && moving;

    const pace = (rules.pace?.() ?? 1) * (player.swimming ? 1 : wadeFactor(depth));
    const target = moving ? (player.swimming ? SPEED.swim * (sprinting ? 1.4 : 1) : SPEED[gait]) * pace : 0;
    const accel = (player.swimming ? 6 : player.grounded ? (moving ? 16 : 22) : 5) * dt;
    s.vx = approach(s.vx, dx * target, accel);
    s.vz = approach(s.vz, dz * target, accel);

    s.air = player.grounded ? 0 : s.air + dt;
    input.jump = Math.max(0, input.jump - dt);
    if (input.jump > 0 && !(rules.canJump?.() ?? true)) input.jump = 0;
    if (player.swimming) {
      // Float: rise or sink towards swimming depth.
      input.jump = 0;
      s.vy = approach(s.vy, Math.max(-2.5, Math.min(2.5, (depth - SWIM.float) * 4)), 30 * dt);
    } else if (input.jump > 0 && s.air < 0.1 && !busy && s.vy <= 0) {
      input.jump = 0;
      if (player.crouched) input.crouch = false;
      else {
        s.vy = JUMP_SPEED;
        s.air = 0.1;
        sfx('jump');
        rules.onJump?.();
      }
    } else if (player.grounded && s.vy <= 0) s.vy = -2;
    else s.vy = Math.max(-30, s.vy + GRAVITY * dt);

    const wanted = { x: s.vx * dt, y: s.vy * dt, z: s.vz * dt };
    c.computeColliderMovement(col, wanted, rapier.QueryFilterFlags.EXCLUDE_SENSORS);
    const m = c.computedMovement();
    const fall = s.vy;
    const wasGrounded = player.grounded;
    player.grounded = c.computedGrounded() && s.vy <= 0;
    if (s.vy > 0 && m.y < wanted.y * 0.4) s.vy = 0;
    if (player.grounded && !wasGrounded && !player.swimming && fall < -4) {
      const hard = -fall > HARD_LANDING;
      sfx(hard ? 'damage' : 'land');
      if (hard) rules.onHardLanding?.(-fall);
      player.action = hard ? { clip: 'hit', left: 0.5, lock: true } : { clip: 'land', left: 0.22, lock: false };
    }

    // Speed the body really moved at: walls stop the legs too.
    const real = Math.hypot(m.x, m.z) / dt;
    if (real < Math.hypot(s.vx, s.vz) * 0.35) {
      s.vx *= 0.8;
      s.vz *= 0.8;
    }
    player.speed += (real - player.speed) * Math.min(1, dt * 14);
    player.airborne = !player.swimming && (s.air > 0.14 || s.vy > 0.5);
    player.rising = s.vy > 0.5;

    const next = { x: at.x + m.x, y: at.y + m.y, z: at.z + m.z };
    if (next.y < FALL_LIMIT) {
      [next.x, next.y, next.z] = rules.home;
      s.vx = s.vy = s.vz = 0;
    }
    b.setNextKinematicTranslation(next);
    player.pos = next;
    if (moving) player.facing = turnTowards(player.facing, Math.atan2(dx, dz), 11, dt);

    if ((player.grounded || player.swimming) && real > 0.6) {
      s.stride += real * dt;
      if (s.stride > (player.swimming ? 1.4 : player.crouched ? 0.75 : 0.62 + real * 0.14)) {
        s.stride = 0;
        sfx(depth > 0.05 ? 'splash' : 'step');
      }
    }
    rules.step({ dt, moving, sprinting: sprinting && real > 0.5, speed: real });
  });

  const tuck = useRef(0);
  useFrame((_, dt) => {
    const m = model.current;
    if (!m) return;
    // Under a table: bent forward, head down, centred below the top.
    tuck.current += ((useWorld.getState().under ? 1 : 0) - tuck.current) * (1 - Math.exp(-14 * dt));
    const k = tuck.current;
    m.rotation.set(0.62 * k, player.facing, 0, 'YXZ');
    m.position.x = -Math.sin(player.facing) * 0.34 * k;
    m.position.z = -Math.cos(player.facing) * 0.34 * k;
    // The swimming stroke lies flat at hip height; lift it so head and shoulders break the surface.
    const lift = (player.swimming && player.speed > 0.4 ? 0.24 : 0) - 0.2 * k;
    m.position.y += (lift - m.position.y) * (1 - Math.exp(-5 * dt));
  });

  return (
    <RigidBody ref={body} type="kinematicPosition" colliders={false} position={sim.current.spawn} enabledRotations={[false, false, false]}>
      <CapsuleCollider ref={collider} args={[BODY.standHalf, BODY.radius]} position={[0, BODY.standHalf + BODY.radius, 0]} />
      <group ref={model} name="player">
        {children}
      </group>
    </RigidBody>
  );
}
