import type { Graphics } from '../../store/settingsStore';

export interface Quality {
  /** Highest device pixel ratio. Adaptive quality can go below it, never above. */
  dpr: number;
  minDpr: number;
  /** Shadow map size in pixels; 0 turns shadows off. */
  shadow: number;
  rain: number;
  /** Distance at which the fog hides everything, in metres. */
  far: number;
  antialias: boolean;
  anisotropy: number;
  /** Street lamps that cast real light. */
  lampLights: number;
  decoration: boolean;
}

export interface Adaptive {
  dpr: number;
  /** Seconds in a row at full speed. */
  calm: number;
  /** Frame rate before the current run of reductions, and how many there have been. */
  before: number;
  drops: number;
  /** Lower resolution made no difference: the display or the browser limits the frame rate, so leave the picture sharp. */
  capped: boolean;
}

/**
 * Adaptive resolution, called once a second with the measured frame rate. Drops quickly when the
 * game is slow and recovers slowly, so it settles instead of flickering between two values.
 */
export function adapt(s: Adaptive, fps: number, max: number, min: number): Adaptive {
  if (s.capped) return s;
  if (fps < 45) {
    if (s.drops >= 2 && fps < s.before * 1.08) return { dpr: max, calm: 0, before: 0, drops: 0, capped: true };
    const dpr = Math.max(min, s.dpr - 0.15);
    return dpr === s.dpr ? { ...s, calm: 0 } : { ...s, dpr, calm: 0, before: s.drops ? s.before : fps, drops: s.drops + 1 };
  }
  if (fps < 56) return { ...s, calm: 0, drops: 0 };
  if (s.calm + 1 < 8) return { ...s, calm: s.calm + 1, drops: 0 };
  return { ...s, dpr: Math.min(max, s.dpr + 0.1), calm: 0, drops: 0 };
}

export const QUALITY: Record<Graphics, Quality> = {
  low: { dpr: 0.75, minDpr: 0.5, shadow: 0, rain: 700, far: 70, antialias: false, anisotropy: 2, lampLights: 0, decoration: false },
  medium: { dpr: 1, minDpr: 0.65, shadow: 1024, rain: 2200, far: 100, antialias: true, anisotropy: 4, lampLights: 2, decoration: true },
  high: { dpr: 1.5, minDpr: 0.8, shadow: 2048, rain: 5000, far: 120, antialias: true, anisotropy: 8, lampLights: 4, decoration: true },
};
