import { ITEMS } from '../features/inventory/items';
import { INJURIES } from '../game/engine/consequences';
import type { Effects } from '../game/engine/types';
import { useT } from '../locales/i18n';

/** What a choice changed, in plain words: gains first, then losses. */
export function EffectList({ effects: e, seconds = 0 }: { effects: Effects; seconds?: number }) {
  const { t, p } = useT();
  const out: { text: string; good: boolean }[] = [];
  for (const k of ['health', 'energy', 'hydration', 'food'] as const) if (e[k]) out.push({ text: `${e[k]! > 0 ? '+' : ''}${e[k]} ${t(`dash.${k}`)}`, good: e[k]! > 0 });
  for (const i of e.items ?? []) out.push({ text: `+ ${p(ITEMS[i].name)}`, good: true });
  for (const i of e.removeItems ?? []) out.push({ text: `- ${p(ITEMS[i].name)}`, good: false });
  for (const i of e.injuries ?? []) out.push({ text: p(INJURIES[i].name), good: false });
  if (e.heal) out.push({ text: t('game.treated'), good: true });
  if (seconds >= 1) out.push({ text: t('game.seconds', { n: Math.round(seconds) }), good: false });
  if (!out.length) return null;
  out.sort((a, b) => Number(b.good) - Number(a.good));
  return (
    <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 font-display text-lg font-semibold">
      {out.map((c, i) => (
        <li key={i} className={c.good ? 'text-ok' : 'text-danger'}>
          {c.text}
        </li>
      ))}
    </ul>
  );
}
