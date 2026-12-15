/** The five always-visible quick slots. */
import { Backpack } from 'lucide-react';
import type { DisasterEngine } from '../../game/engine/DisasterEngine';
import { useRuntime } from '../../game/engine/runtimeStore';
import { CARRY_CAPACITY, ITEMS, carryWeight, type ItemId } from '../../features/inventory/items';
import { useGame } from '../../store/gameStore';
import { useT } from '../../locales/i18n';
import { sfx } from '../../services/audio';
import { ItemIcon } from '../ui';

export function selectSlot(slot: number) {
  useRuntime.getState().set({ selectedSlot: slot });
  sfx('click');
}

/** Use whatever is in the selected slot. Bound to F and to the Use button. */
export function activateSelectedSlot(engine: DisasterEngine) {
  const id = useGame.getState().progress.quickSlots[useRuntime.getState().selectedSlot];
  if (id) engine.useItem(id);
}

export default function QuickBar({ engine, onInventory }: { engine: DisasterEngine; onInventory: () => void }) {
  const { t, p } = useT();
  const slots = useGame((s) => s.progress.quickSlots);
  const inv = useGame((s) => s.progress.inventory);
  const selected = useRuntime((s) => s.selectedSlot);
  const lightOn = useRuntime((s) => s.lightOn);
  const current = slots[selected];
  const weight = carryWeight(inv);
  const gear = (Object.keys(inv) as ItemId[]).filter((id) => inv[id] && !ITEMS[id].quick);

  return (
    <div className="pointer-events-auto flex flex-col items-center gap-1.5">
      <div className="flex h-7 items-center gap-2">
        {current && (
          <>
            <span className="on-world font-display text-base font-semibold text-bone">
              {p(ITEMS[current].name)}
              {current === 'flashlight' && <span className="ml-1.5 text-bone/70">{lightOn ? t('hud.on') : t('hud.off')}</span>}
            </span>
            <button className="on-world flex items-center gap-1.5 font-display text-base font-semibold text-accent" onClick={() => activateSelectedSlot(engine)}>
              <span className="key">F</span> {t('hud.use')}
            </button>
          </>
        )}
      </div>
      <div className="flex items-end gap-1">
        {slots.map((id, i) => (
          <button
            key={i}
            className="slot"
            aria-pressed={selected === i}
            aria-label={id ? `${i + 1}: ${p(ITEMS[id].name)} (${inv[id]})` : t('inv.slotEmpty', { n: i + 1 })}
            onClick={() => selectSlot(i)}
          >
            <span className="absolute top-0.5 left-1.5 font-display text-xs font-semibold text-bone/70">{i + 1}</span>
            {id && (
              <>
                <span className={id === 'flashlight' && !lightOn ? 'opacity-40' : ''}>
                  <ItemIcon name={ITEMS[id].icon} color={ITEMS[id].color} size={24} />
                </span>
                <span className="absolute right-1.5 bottom-0.5 font-display text-sm font-semibold text-bone">{inv[id]}</span>
              </>
            )}
          </button>
        ))}
        <button className="slot relative ml-1.5" onClick={onInventory} aria-label={t('inv.title')}>
          <span className="absolute top-0.5 left-1.5 font-display text-xs font-semibold text-bone/70">I</span>
          <Backpack size={22} className="text-bone" />
          <span className="absolute inset-x-1 bottom-1 h-[3px] bg-black/60">
            <span className={`block h-full ${weight > CARRY_CAPACITY ? 'bg-blood' : 'bg-bone/70'}`} style={{ width: `${Math.min(100, (weight / CARRY_CAPACITY) * 100)}%` }} />
          </span>
        </button>
        {/* Gear works by itself, so it has no slot. Showing it here proves that it was picked up. */}
        {gear.length > 0 && (
          <ul className="ml-1 grid max-w-24 grid-cols-4 gap-x-1.5 gap-y-1 self-center" aria-label={t('hud.gear')}>
            {gear.map((id) => (
              <li key={id} title={p(ITEMS[id].name)} aria-label={p(ITEMS[id].name)} className="[filter:drop-shadow(0_1px_2px_#000)]">
                <ItemIcon name={ITEMS[id].icon} color={ITEMS[id].color} size={16} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
