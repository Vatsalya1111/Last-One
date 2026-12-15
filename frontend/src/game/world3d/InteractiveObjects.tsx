import { useFrame } from '@react-three/fiber';
import { CuboidCollider, RigidBody } from '@react-three/rapier';
import { sfx } from '../../services/audio';
import { Model } from './Environment';
import { CRATES } from './level';
import { input, player, useWorld } from './state';

const REACH = 1.7;

/** Supply crates: E searches the nearest one. Phase 3 replaces this list with the scenario's own objects. */
export function InteractiveObjects() {
  const searched = useWorld((s) => s.searched);
  useFrame(() => {
    const ui = useWorld.getState();
    let near: string | null = null;
    let best = REACH;
    for (const c of CRATES) {
      const d = Math.hypot(player.pos.x - c.at[0], player.pos.z - c.at[2]);
      if (d < best && Math.abs(player.pos.y - c.at[1]) < 1 && !ui.searched.includes(c.id)) {
        best = d;
        near = c.id;
      }
    }
    if (near !== ui.near) ui.set({ near });
    if (input.interact) {
      input.interact = false;
      if (near && player.grounded && !player.action?.lock) {
        const c = CRATES.find((x) => x.id === near)!;
        player.facing = Math.atan2(c.at[0] - player.pos.x, c.at[2] - player.pos.z);
        player.action = { clip: 'pickup', left: 0.75, lock: true };
        sfx('pickup');
        ui.set({ searched: [...ui.searched, near], near: null });
      }
    }
  });
  return CRATES.map((c) => (
    <RigidBody key={c.id} type="fixed" colliders={false} position={c.at} rotation={[0, c.yaw, 0]}>
      <CuboidCollider args={[0.26, 0.23, 0.58]} position={[0, 0.23, 0]} />
      <Model name="wooden_crate_02" only="wooden_crate_02_crate" />
      {searched.includes(c.id) ? (
        // Lifted off and leaning against the side.
        <group position={[0.4, 0.22, 0]} rotation={[0, 0, -1.15]}>
          <group position={[0, -0.42, 0]}>
            <Model name="wooden_crate_02" only="wooden_crate_02_lid" />
          </group>
        </group>
      ) : (
        <Model name="wooden_crate_02" only="wooden_crate_02_lid" />
      )}
    </RigidBody>
  ));
}
