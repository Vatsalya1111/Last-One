/** Stamina rule shared by the 2D engine and the 3D player: about 5 seconds of sprinting. */
export interface Stamina {
  stamina: number;
  /** Out of breath: no sprinting until stamina recovers to 25. */
  exhausted: boolean;
}

export function stepStamina(s: Stamina, dt: number, sprinting: boolean, dehydrated = false, breath = 1): Stamina {
  if (sprinting) {
    const stamina = Math.max(0, s.stamina - 20 * dt);
    return { stamina, exhausted: s.exhausted || stamina === 0 };
  }
  const stamina = Math.min(100, s.stamina + (dehydrated ? 6 : 13) * breath * dt);
  return { stamina, exhausted: s.exhausted && stamina < 25 };
}
