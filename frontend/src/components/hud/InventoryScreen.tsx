/**
 * Full-screen inventory. In a mission it opens over the paused world; from the
 * main menu it opens over the menu (no engine, so mission-only items can't be used).
 */
import { useEffect, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { X } from 'lucide-react';
import type { DisasterEngine } from '../../game/engine/DisasterEngine';
import { CARRY_CAPACITY, ITEMS, QUICK_SLOTS, carryWeight, type ItemCategory, type ItemId } from '../../features/inventory/items';
import { useGame } from '../../store/gameStore';
import { useT } from '../../locales/i18n';
import { sfx } from '../../services/audio';
import { INJURIES } from '../../game/engine/consequences';
import { Avatar, ItemIcon, StatBar } from '../ui';

const FILTERS: ('all' | ItemCategory)[] = ['all', 'supplies', 'gear', 'mission'];
/** Pointer travel (px) that turns a press into a drag. */
const DRAG_START = 6;

const slotAt = (x: number, y: number) => {
  const el = document.elementFromPoint(x, y)?.closest<HTMLElement>('[data-slot]');
  return el ? Number(el.dataset.slot) : null;
};

export default function InventoryScreen({ engine, onClose }: { engine?: DisasterEngine; onClose: () => void }) {
  const { t, p } = useT();
  const { inventory: inv, quickSlots, health, energy, hydration, food, injuries } = useGame((s) => s.progress);
  const character = useGame((s) => s.character);
  const setQuickSlot = useGame((s) => s.setQuickSlot);
  const consume = useGame((s) => s.useItem);
  const [filter, setFilter] = useState<'all' | ItemCategory>('all');
  const [picked, setPicked] = useState<ItemId | null>(null);
  const [drag, setDrag] = useState<{ id: ItemId; x: number; y: number } | null>(null);
  const over = drag ? slotAt(drag.x, drag.y) : null;

  const items = (Object.keys(inv) as ItemId[]).filter((id) => inv[id] && (filter === 'all' || ITEMS[id].category === filter));
  const selected = picked && inv[picked] ? picked : null;
  const def = selected ? ITEMS[selected] : null;
  const weight = carryWeight(inv);
  const heavy = weight > CARRY_CAPACITY;

  const assign = (slot: number, id: ItemId | null) => {
    setQuickSlot(slot, id);
    sfx('click');
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      const n = Number(e.key);
      if (n >= 1 && n <= QUICK_SLOTS && selected && ITEMS[selected].quick) {
        setQuickSlot(n - 1, selected);
        sfx('click');
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose, selected, setQuickSlot]);

  const usable = (id: ItemId) => !!ITEMS[id].use || (!!engine && !!ITEMS[id].quick);
  const use = (id: ItemId) => {
    if (!usable(id)) return;
    if (engine) engine.useItem(id);
    else consume(id);
  };

  // Pointer events instead of HTML drag-and-drop, which doesn't exist on touch screens.
  const startDrag = (id: ItemId) => (down: ReactPointerEvent) => {
    if (!ITEMS[id].quick || down.button !== 0) return;
    let moved = false;
    const move = (e: PointerEvent) => {
      if (!moved && Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < DRAG_START) return;
      moved = true;
      setDrag({ id, x: e.clientX, y: e.clientY });
    };
    const end = (e: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', end);
      window.removeEventListener('pointercancel', end);
      setDrag(null);
      const slot = moved && e.type === 'pointerup' ? slotAt(e.clientX, e.clientY) : null;
      if (slot !== null) {
        setPicked(id);
        assign(slot, id);
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', end);
    window.addEventListener('pointercancel', end);
  };

  return (
    <div role="dialog" aria-modal="true" aria-label={t('inv.title')} className={`fixed inset-0 z-40 flex flex-col gap-4 overflow-y-auto select-none p-4 backdrop-blur-[3px] md:p-8 ${engine ? 'bg-ink/75' : 'bg-ink/95'}`}>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
          <h2 className="font-display text-4xl font-bold text-bone">{t('inv.title')}</h2>
          <div className="flex gap-4" role="tablist">
            {FILTERS.map((f) => (
              <button
                key={f}
                role="tab"
                aria-selected={filter === f}
                onClick={() => setFilter(f)}
                className={`border-b-2 pb-0.5 font-display text-lg font-semibold ${filter === f ? 'border-accent text-bone' : 'border-transparent text-mute hover:text-bone'}`}
              >
                {t(`inv.cat.${f}`)}
              </button>
            ))}
          </div>
        </div>
        <button className="btn" onClick={onClose}>
          <X size={16} /> {t('common.close')} <span className="key">{engine ? 'I' : 'Esc'}</span>
        </button>
      </header>

      <div className="grid flex-1 content-start gap-6 md:grid-cols-[minmax(0,1fr)_17rem] lg:grid-cols-[13rem_minmax(0,1fr)_20rem]">
        {/* Survivor */}
        <section className="hidden space-y-3 lg:block">
          <Avatar {...character} size={208} />
          <p className="truncate font-display text-2xl leading-none font-semibold text-bone">{character.name}</p>
          <StatBar label={t('dash.health')} value={health} color="var(--color-bone)" danger={health < 30} />
          <StatBar label={t('dash.hydration')} value={hydration} color="#6ba9c9" danger={hydration < 20} />
          <StatBar label={t('dash.food')} value={food} color="#c9a26b" danger={food < 20} />
          <StatBar label={t('dash.energy')} value={energy} color="#b7b08a" danger={energy < 15} />
          {injuries.map((i) => (
            <p key={i.id} className="border-l-2 border-blood pl-2 text-sm leading-snug text-bone/80">
              <span className="block font-semibold text-bone">{p(INJURIES[i.id].name)}</span>
              {p(i.worse ? INJURIES[i.id].worse : INJURIES[i.id].effect)}
            </p>
          ))}
        </section>

        {/* Pack */}
        <section className="min-w-0">
          <div className="mb-3 flex items-center gap-3 text-sm">
            <span className="text-mute">{t('inv.capacity')}</span>
            <span className="h-1.5 max-w-60 flex-1 bg-black/60">
              <span className={`block h-full ${heavy ? 'bg-blood' : 'bg-bone/80'}`} style={{ width: `${Math.min(100, (weight / CARRY_CAPACITY) * 100)}%` }} />
            </span>
            <span className={`font-display text-base font-semibold tabular-nums ${heavy ? 'text-blood' : 'text-bone'}`}>
              {weight.toFixed(1)} / {CARRY_CAPACITY} kg
            </span>
          </div>
          {heavy && <p className="mb-3 text-sm text-blood">{t('inv.overweight')}</p>}
          {items.length === 0 ? (
            <p className="py-10 text-mute">{t(filter === 'all' ? 'inv.empty' : 'inv.emptyCat')}</p>
          ) : (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(6.5rem,1fr))] gap-1.5">
              {items.map((id) => {
                const it = ITEMS[id];
                const slot = quickSlots.indexOf(id);
                return (
                  <li key={id}>
                    <button
                      onPointerDown={startDrag(id)}
                      onClick={() => {
                        setPicked(id);
                        sfx('click');
                      }}
                      onDoubleClick={() => use(id)}
                      aria-pressed={selected === id}
                      className={`slot !h-28 !w-full !grid-rows-[1fr_2rem] !px-1 !pb-1 ${it.quick ? 'touch-none' : ''}`}
                    >
                      {slot >= 0 && <span className="key absolute top-1 left-1">{slot + 1}</span>}
                      {inv[id]! > 1 && <span className="absolute top-1 right-2 font-display text-base font-semibold text-bone">{inv[id]}</span>}
                      <ItemIcon name={it.icon} color={it.color} size={34} />
                      <span className="line-clamp-2 text-xs leading-tight text-bone/90">{p(it.name)}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Details */}
        <section className="glass self-start p-4 md:min-h-72">
          {!def || !selected ? (
            <p className="text-mute">{t('inv.select')}</p>
          ) : (
            <>
              <div className="flex items-center gap-3">
                <ItemIcon name={def.icon} color={def.color} size={40} />
                <div>
                  <h3 className="font-display text-2xl leading-none font-semibold text-bone">{p(def.name)}</h3>
                  <p className="mt-1 text-sm text-mute">{t(`inv.cat.${def.category}`)}</p>
                </div>
              </div>
              <p className="mt-3 text-[0.95rem] leading-snug text-bone/90">{p(def.desc)}</p>
              <dl className="mt-4 space-y-1 text-sm">
                <Stat label={t('inv.quantity')} value={String(inv[selected])} />
                <Stat label={t('inv.weight')} value={`${(def.weight * inv[selected]!).toFixed(1)} kg`} />
                {(['health', 'hydration', 'food', 'energy'] as const).map((k) => def.use?.[k] && <Stat key={k} label={t(`dash.${k}`)} value={`+${def.use[k]}`} good />)}
                {def.stat && <Stat label={t('inv.effects')} value={p(def.stat)} good />}
              </dl>
              {def.quick ? (
                <div className="mt-4 space-y-3">
                  <button className="btn btn-primary w-full" disabled={!usable(selected)} onClick={() => use(selected)}>
                    {t('inv.use')}
                  </button>
                  {!usable(selected) && <p className="text-sm text-mute">{t('inv.missionOnly')}</p>}
                  <div>
                    <p className="mb-1.5 text-sm text-mute">{t('inv.assign')}</p>
                    <div className="flex gap-1">
                      {quickSlots.map((id, i) => (
                        <button key={i} className={`btn flex-1 !px-0 !py-1 ${id === selected ? '!border-accent !text-accent' : ''}`} aria-pressed={id === selected} onClick={() => assign(i, selected)}>
                          {i + 1}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mt-4 border-t border-line pt-3 text-sm text-mute">{t(def.category === 'mission' ? 'inv.missionNote' : 'inv.passiveNote')}</p>
              )}
            </>
          )}
        </section>
      </div>

      {/* Quick slots */}
      <footer className="flex flex-col items-center gap-2">
        <div className="flex gap-1.5">
          {quickSlots.map((id, i) => (
            <div key={i} className="relative">
              <button
                className={`slot !h-16 !w-16 ${id ? 'touch-none' : ''}`}
                data-slot={i}
                data-over={over === i}
                onPointerDown={id ? startDrag(id) : undefined}
                onClick={() => id && setPicked(id)}
                aria-label={id ? `${i + 1}: ${p(ITEMS[id].name)} (${inv[id]})` : t('inv.slotEmpty', { n: i + 1 })}
              >
                <span className="absolute top-0.5 left-1.5 font-display text-sm font-semibold text-bone/70">{i + 1}</span>
                {id && (
                  <>
                    <ItemIcon name={ITEMS[id].icon} color={ITEMS[id].color} size={28} />
                    <span className="absolute right-1.5 bottom-0.5 font-display text-base font-semibold text-bone">{inv[id]}</span>
                  </>
                )}
              </button>
              {id && (
                <button
                  className="absolute -top-1.5 -right-1.5 grid h-5 w-5 place-items-center border border-line bg-coal text-mute hover:text-bone"
                  onClick={() => assign(i, null)}
                  aria-label={t('inv.clearSlot', { n: i + 1 })}
                >
                  <X size={12} />
                </button>
              )}
            </div>
          ))}
        </div>
        <p className="text-center text-sm text-mute">{t('inv.quickHint')}</p>
      </footer>

      {drag && (
        <div className="pointer-events-none fixed z-50 -translate-x-1/2 -translate-y-1/2" style={{ left: drag.x, top: drag.y }}>
          <ItemIcon name={ITEMS[drag.id].icon} color={ITEMS[drag.id].color} size={36} />
        </div>
      )}
    </div>
  );
}

function Stat({ label, value, good }: { label: string; value: string; good?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-mute">{label}</dt>
      <dd className={`text-right ${good ? 'font-semibold text-ok' : ''}`}>{value}</dd>
    </div>
  );
}
