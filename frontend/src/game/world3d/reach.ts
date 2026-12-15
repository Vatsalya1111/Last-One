import type { DisasterEngine } from '../engine/DisasterEngine';
import type { MapObject, Sprite } from '../engine/types';
import { useGame } from '../../store/gameStore';
import { placeOf, type World3DSpec } from './spec';

/** How close the player has to stand, in metres. Big things are measured from their middle. */
const REACH: Partial<Record<Sprite, number>> = { car: 3.7, gate: 2.8, bridge: 2.6, desk: 2.5, debris: 2.4, door: 2.4, ladder: 2.2, cave: 2.4, shelf: 2.4, person: 2.6, breach: 2.2 };

/** The object E would use: the closest active one in reach and on the same level as the player. Logs already read come last. */
export function nearestObject(engine: DisasterEngine, spec: Pick<World3DSpec, 'surface' | 'views'>, pos: { x: number; y: number; z: number }): MapObject | null {
  let best: MapObject | null = null;
  let bestD = Infinity;
  const { flags, discoveries } = useGame.getState().progress;
  for (const o of engine.cfg.objects) {
    // Tables are only worth getting under while the ground shakes.
    if ((o.kind === 'cover' && !engine.shaking) || (o.kind === 'goal' && o.auto) || !engine.objectActive(o)) continue;
    // A choice that can't be made again has nothing left to offer.
    if (o.decisionId && engine.cfg.decisions[o.decisionId]?.once && flags.includes(`decided:${engine.cfg.id}:${o.decisionId}`)) continue;
    const [x, y, z] = placeOf(spec, o);
    const d = Math.hypot(x - pos.x, z - pos.z);
    const rank = d + (o.logId && discoveries.includes(o.logId) ? 10 : 0);
    if (d > (REACH[o.sprite] ?? 1.9) || rank > bestD) continue;
    // Swimming lifts the player above things on the ground, but not onto a roof.
    const above = pos.y - y;
    if (above < -1.2 || above > 2.6) continue;
    best = o;
    bestD = rank;
  }
  return best;
}
