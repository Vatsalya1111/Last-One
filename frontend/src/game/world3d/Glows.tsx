import type { World3DSpec } from './spec';

/** Lamps and status lights that shine by themselves; a few also light their surroundings. */
export function Glows({ items }: { items: NonNullable<World3DSpec['glows']> }) {
  return items.map((g, i) => (
    <group key={i} position={g.at}>
      <mesh>
        <boxGeometry args={g.size} />
        <meshBasicMaterial color={g.color} toneMapped={false} />
      </mesh>
      {g.light && <pointLight position={g.out ?? [0, 0, 0]} color={g.color} intensity={g.light} distance={18} decay={1.6} />}
    </group>
  ));
}
