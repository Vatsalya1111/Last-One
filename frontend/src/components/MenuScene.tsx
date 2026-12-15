/**
 * Main menu scene: the player's survivor, seen from behind, looking over the
 * drowned city at dusk. Drawn in SVG from the character's own colours; the 3D
 * version replaces it later in the migration (docs/MIGRATION_PLAN_3D.md).
 */
import { memo } from 'react';
import type { Character } from '../store/gameStore';
import { HAIR, OUTFIT, SKIN } from './ui';

/** Small deterministic generator, so the skyline is the same on every render. */
function seeded(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

/** One row of ruined towers as a single path: flat, stepped or broken tops. */
function skyline(seed: number, base: number, min: number, max: number, wMin: number, wMax: number) {
  const r = seeded(seed);
  let d = `M-20 ${base}`;
  for (let x = -20; x < 1620; ) {
    const w = wMin + r() * (wMax - wMin);
    const top = base - (min + r() * (max - min));
    const kind = r();
    d += `L${x.toFixed(0)} ${top.toFixed(0)}`;
    if (kind < 0.4) {
      d += `l${(w * 0.25).toFixed(0)} ${(12 + r() * 26).toFixed(0)}l${(w * 0.15).toFixed(0)} ${(-8 - r() * 20).toFixed(0)}l${(w * 0.3).toFixed(0)} ${(20 + r() * 50).toFixed(0)}L${(x + w).toFixed(0)} ${(top + 40 + r() * 50).toFixed(0)}`;
    } else if (kind < 0.6) {
      d += `h${(w * 0.45).toFixed(0)}v${(18 + r() * 20).toFixed(0)}H${(x + w).toFixed(0)}`;
    } else {
      d += `H${(x + w).toFixed(0)}`;
    }
    const gap = r() < 0.35 ? 8 + r() * 46 : 0;
    d += `V${base}h${gap.toFixed(0)}`;
    x += w + gap;
  }
  return `${d}V900H-20Z`;
}

const FAR = skyline(11, 640, 120, 330, 34, 80);
const MID = skyline(29, 690, 90, 300, 50, 120);
const NEAR = skyline(53, 760, 40, 210, 90, 190);

const LIGHTS = (() => {
  const r = seeded(97);
  return Array.from({ length: 16 }, () => ({ x: r() * 1600, y: 520 + r() * 130, o: 0.25 + r() * 0.5 }));
})();

function Survivor({ c }: { c: Character }) {
  const suit = OUTFIT[c.outfit % OUTFIT.length];
  const hair = HAIR[c.hair % HAIR.length];
  const skin = SKIN[c.skin % SKIN.length];
  const long = c.gender === 'female';
  return (
    <g transform="translate(1040 352)">
      <ellipse cx="62" cy="428" rx="120" ry="12" fill="#000" opacity="0.6" />
      {/* Legs and boots */}
      <path d="M32 208 L28 320 L20 404 L52 404 L60 322 L64 240 L72 322 L80 404 L112 404 L100 318 L96 208 Z" fill="#20262a" />
      <path d="M18 388 H54 V424 H10 Q10 412 18 408 Z M78 388 H114 V408 Q122 412 122 424 H78 Z" fill="#0f1214" />
      <path d="M30 300 Q44 306 58 300 M74 300 Q88 306 100 300" stroke="#0f1214" strokeWidth="4" fill="none" />
      {/* Arms */}
      <path d="M26 84 Q2 96 0 146 L4 206 Q8 220 20 216 L26 152 L36 116 Z" fill={suit} />
      <path d="M102 84 Q126 96 128 146 L124 206 Q120 220 108 216 L102 152 L92 116 Z" fill={suit} />
      <path d="M4 204 Q4 226 14 228 Q22 226 20 212 Z M124 204 Q124 226 114 228 Q106 226 108 212 Z" fill={skin} />
      {/* Jacket */}
      <path d="M24 84 Q40 68 64 68 Q88 68 104 84 L102 218 Q64 230 26 218 Z" fill={suit} />
      <path d="M26 204 Q64 216 102 204 V218 Q64 230 26 218 Z" fill="#000" opacity="0.35" />
      {/* Head */}
      <rect x="54" y="50" width="20" height="24" fill={skin} />
      <ellipse cx="64" cy="32" rx="22" ry="27" fill={hair} />
      <path d="M43 34 Q39 36 41 44 Q43 47 46 44 Z M85 34 Q89 36 87 44 Q85 47 82 44 Z" fill={skin} />
      {long && <path d="M42 26 Q36 74 48 92 Q64 100 80 92 Q92 74 86 26 Z" fill={hair} />}
      {/* Pack */}
      <rect x="32" y="90" width="64" height="104" rx="9" fill="#2d3332" />
      <rect x="38" y="140" width="52" height="46" rx="5" fill="#3a413f" />
      <path d="M32 112 H96 M52 140 V186 M76 140 V186" stroke="#171b1b" strokeWidth="3" />
      <rect x="28" y="76" width="72" height="18" rx="9" fill="#5b5344" />
      <rect x="86" y="146" width="7" height="12" fill="#79cfdc" />
      {/* Rim light from the horizon */}
      <path d="M104 84 Q127 96 128 146 L124 206 M86 22 Q88 36 84 48 M96 210 L101 318 L112 396" stroke="#f0b15e" strokeWidth="2.5" fill="none" opacity="0.75" />
      {/* Everything is backlit */}
      <path d="M24 84 Q40 68 64 68 Q88 68 104 84 Q126 96 128 146 L122 226 L100 230 L112 404 H20 L30 230 L6 226 L0 146 Q2 96 24 84 Z" fill="#07090a" opacity="0.38" />
    </g>
  );
}

export default memo(function MenuScene({ character }: { character: Character }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden bg-ink" aria-hidden>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice">
        <defs>
          <linearGradient id="ms-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#10181c" />
            <stop offset="0.45" stopColor="#2c3a3f" />
            <stop offset="0.7" stopColor="#7c6a50" />
            <stop offset="0.78" stopColor="#b8854a" />
          </linearGradient>
          <radialGradient id="ms-sun" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffd08a" stopOpacity="0.85" />
            <stop offset="0.35" stopColor="#e2a050" stopOpacity="0.4" />
            <stop offset="1" stopColor="#e2a050" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="ms-haze" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#8d7352" stopOpacity="0" />
            <stop offset="1" stopColor="#8d7352" stopOpacity="0.55" />
          </linearGradient>
          <linearGradient id="ms-smoke" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0" stopColor="#14191b" stopOpacity="0.75" />
            <stop offset="1" stopColor="#14191b" stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="1600" height="900" fill="url(#ms-sky)" />
        <ellipse cx="1190" cy="600" rx="620" ry="330" fill="url(#ms-sun)" />
        <path d={FAR} fill="#5d594d" />
        <path d="M655 560 Q610 420 690 300 Q760 190 700 40 L830 20 Q860 200 770 320 Q700 420 700 560 Z" fill="url(#ms-smoke)" />
        <rect y="400" width="1600" height="260" fill="url(#ms-haze)" />
        <path d={MID} fill="#333a39" />
        {LIGHTS.map((l, i) => (
          <rect key={i} x={l.x} y={l.y} width="3" height="5" fill="#f3bd6c" opacity={l.o} />
        ))}
        <rect y="470" width="1600" height="240" fill="url(#ms-haze)" opacity="0.55" />
        <path d={NEAR} fill="#171c1d" />
        {/* Ledge */}
        <path d="M-20 900 V812 L180 800 L330 822 L560 792 L760 800 L820 776 L1340 772 L1400 792 L1620 784 V900 Z" fill="#0a0d0e" />
        <path d="M820 776 L1340 772" stroke="#c99554" strokeWidth="2" opacity="0.5" />
        <path d="M1356 786 L1372 640 M1372 640 L1366 700 L1398 788 M900 776 L886 706 L894 776" stroke="#0a0d0e" strokeWidth="7" fill="none" />
        <Survivor c={character} />
      </svg>
      <div className="rain-layer opacity-35" />
      <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(7,9,10,0.94)_0%,rgba(7,9,10,0.72)_30%,rgba(7,9,10,0.08)_62%,rgba(7,9,10,0.3)_100%)]" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-ink to-transparent" />
    </div>
  );
});
