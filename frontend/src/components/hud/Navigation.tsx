/** Compass, minimap and the full-screen map. */
import { X } from 'lucide-react';
import type { DisasterEngine } from '../../game/engine/DisasterEngine';
import { PX_PER_M } from '../../game/engine/units';
import { currentLang, useT } from '../../locales/i18n';
import type { DictKey } from '../../locales/en';
import { MAP_COLORS, drawMap, useCanvas } from './mapCanvas';

const POINTS = {
  en: ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'],
  hi: ['उ', 'उपू', 'पू', 'दपू', 'द', 'दप', 'प', 'उप'],
};
const SPREAD = 75; // degrees visible on each side of the centre

const wrap = (d: number) => ((((d + 180) % 360) + 360) % 360) - 180;

export function Compass({ engine }: { engine: DisasterEngine }) {
  const ref = useCanvas((ctx, w, h) => {
    const facing = (engine.heading * 180) / Math.PI + 90; // 0 = north
    const px = w / 2 / SPREAD;
    ctx.clearRect(0, 0, w, h);
    ctx.shadowColor = 'rgba(0,0,0,0.9)';
    ctx.shadowBlur = 4;
    ctx.textAlign = 'center';
    for (let deg = 0; deg < 360; deg += 15) {
      const off = wrap(deg - facing);
      if (Math.abs(off) > SPREAD) continue;
      const x = w / 2 + off * px;
      ctx.globalAlpha = 1 - (Math.abs(off) / SPREAD) ** 2;
      ctx.fillStyle = '#ece8df';
      if (deg % 45 === 0) {
        ctx.font = `${deg % 90 === 0 ? '700 17px' : '500 13px'} 'Barlow Condensed', 'Noto Sans Devanagari', sans-serif`;
        ctx.fillText(POINTS[currentLang()][deg / 45], x, 17);
      } else ctx.fillRect(x - 0.5, 8, 1, 7);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = MAP_COLORS.you;
    ctx.beginPath();
    ctx.moveTo(w / 2, 23);
    ctx.lineTo(w / 2 + 4, 29);
    ctx.lineTo(w / 2 - 4, 29);
    ctx.fill();

    const target = engine.waypoint();
    if (!target) return;
    const dx = target.x - engine.player.x;
    const dy = target.y - engine.player.y;
    const off = wrap((Math.atan2(dy, dx) * 180) / Math.PI + 90 - facing);
    const x = w / 2 + Math.max(-SPREAD + 8, Math.min(SPREAD - 8, off)) * px;
    ctx.fillStyle = target.kind === 'goal' ? MAP_COLORS.goal : MAP_COLORS.decision;
    ctx.beginPath();
    ctx.moveTo(x, 24);
    ctx.lineTo(x + 5, 29);
    ctx.lineTo(x, 34);
    ctx.lineTo(x - 5, 29);
    ctx.fill();
    ctx.font = "600 13px 'Barlow Condensed', 'Noto Sans Devanagari', sans-serif";
    ctx.fillText(`${Math.round(Math.hypot(dx, dy) / PX_PER_M)} ${currentLang() === 'hi' ? 'मी' : 'm'}`, x, 47);
  });
  return <canvas ref={ref} className="h-[52px] w-full" aria-hidden />;
}

export function Minimap({ engine, onOpen }: { engine: DisasterEngine; onOpen: () => void }) {
  const { t } = useT();
  const ref = useCanvas((ctx, w, h) => drawMap(ctx, engine, { w, h, cx: engine.player.x, cy: engine.player.y, scale: w / 700 }));
  return (
    <button onClick={onOpen} aria-label={t('hud.map')} className="hud-panel relative block h-28 w-28 overflow-hidden md:h-40 md:w-40">
      <canvas ref={ref} className="h-full w-full" />
      <span className="key absolute right-1 bottom-1">M</span>
    </button>
  );
}

const LEGEND: [keyof typeof MAP_COLORS, DictKey][] = [
  ['you', 'map.legend.you'],
  ['goal', 'map.legend.goal'],
  ['decision', 'map.legend.decision'],
  ['item', 'map.legend.item'],
  ['safe', 'map.legend.safe'],
  ['danger', 'map.legend.danger'],
];

export function MapOverlay({ engine, onClose }: { engine: DisasterEngine; onClose: () => void }) {
  const { t, p } = useT();
  const { world } = engine.cfg;
  const ref = useCanvas((ctx, w, h) =>
    drawMap(ctx, engine, { w, h, cx: world.w / 2, cy: world.h / 2, scale: Math.min(w / world.w, h / world.h), labels: true }),
  );
  return (
    <div role="dialog" aria-modal="true" aria-label={t('hud.map')} className="absolute inset-0 z-30 flex flex-col gap-3 bg-black/70 p-4 backdrop-blur-sm md:p-8">
      <header className="flex items-center justify-between">
        <h2 className="font-display text-3xl font-semibold text-bone">{p(engine.cfg.title)}</h2>
        <button className="btn" onClick={onClose} autoFocus>
          <X size={16} /> {t('common.close')} <span className="key">M</span>
        </button>
      </header>
      <canvas ref={ref} className="min-h-0 w-full flex-1" />
      <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-sm text-bone/80">
        {LEGEND.map(([c, key]) => (
          <li key={c} className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rotate-45" style={{ background: MAP_COLORS[c] }} /> {t(key)}
          </li>
        ))}
      </ul>
    </div>
  );
}
