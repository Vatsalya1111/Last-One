import { Target, Backpack, Trophy, Settings as SettingsIcon, ShoppingCart, Lock, CheckCircle2, Circle, Cpu, Coins } from 'lucide-react';
import { Panel, ItemIcon, LangToggle } from './ui';
import OrionChat from './OrionChat';
import { useT } from '../locales/i18n';
import type { DictKey } from '../locales/en';
import { useGame } from '../store/gameStore';
import { useUI } from '../store/uiStore';
import { useSettings } from '../store/settingsStore';
import { useAuth } from '../store/authStore';
import { ITEMS, type ItemId } from '../features/inventory/items';
import { QUESTS } from '../features/quests/quests';
import { ACHIEVEMENTS } from '../features/achievements/achievements';
import { CHAPTERS, chapterIndex } from '../features/story/chapters';
import { detachSaves, resetRemote, flushSave } from '../services/saveService';
import { voiceSupported } from '../services/voice';
import { sfx } from '../services/audio';

export function MissionsPanel({ onClose }: { onClose: () => void }) {
  const { t, p } = useT();
  const progress = useGame((s) => s.progress);
  const cur = chapterIndex(progress.chapter);
  return (
    <Panel title={t('quest.title')} onClose={onClose} wide icon={<Target size={16} />}>
      <h3 className="label mb-2">{t('quest.main')}</h3>
      <ol className="mb-6 space-y-2">
        {CHAPTERS.filter((c) => c.id !== 'complete').map((c, i) => {
          const done = i < cur || progress.chapter === 'complete';
          const active = i === cur && progress.chapter !== 'complete';
          return (
            <li key={c.id} className={`flex items-center gap-3 rounded-md border px-3 py-2 ${active ? 'border-cyan/50 bg-cyan/5' : 'border-line bg-black/30'}`}>
              {done ? <CheckCircle2 size={18} className="text-ok" /> : active ? <Circle size={18} className="text-cyan" /> : <Lock size={16} className="text-mute" />}
              <div className="flex-1">
                <p className="text-[0.65rem] tracking-[0.2em] text-mute">{c.code}</p>
                <p className={done || active ? 'font-semibold' : 'text-mute'}>{i > cur ? '???' : p(c.mission)}</p>
              </div>
              <span className="text-xs text-mute">{t(c.titleKey)}</span>
              {done && c.scenario && progress.completed[c.scenario] && (
                <span className="font-display text-xs text-amber-300">{progress.completed[c.scenario].score}</span>
              )}
            </li>
          );
        })}
      </ol>
      <h3 className="label mb-2">{t('quest.side')}</h3>
      <div className="grid gap-3 md:grid-cols-2">
        {QUESTS.map((q) => {
          const done = progress.questsDone.includes(q.id);
          const prog = done ? q.goal : q.progress(progress);
          return (
            <div key={q.id} className={`rounded-md border p-3 ${done ? 'border-ok/40 bg-ok/5' : 'border-line bg-black/30'}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[0.65rem] tracking-[0.2em] text-mute">{q.code}</p>
                  <p className="font-semibold">{p(q.title)}</p>
                </div>
                <span className={`rounded px-2 py-0.5 text-[0.65rem] font-bold uppercase ${done ? 'bg-ok/20 text-ok' : 'bg-cyan/10 text-cyan'}`}>
                  {done ? t('quest.done') : t('quest.active')}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-300">{p(q.description)}</p>
              <p className="mt-2 text-sm">
                <span className="text-mute">{t('quest.progress')}: </span>
                {p(q.objective)} ({prog}/{q.goal})
              </p>
              <div className="mt-1 h-1.5 rounded bg-black/60">
                <div className="h-full rounded bg-cyan" style={{ width: `${(prog / q.goal) * 100}%` }} />
              </div>
              <p className="mt-2 text-xs text-amber-200">
                {t('quest.reward')}: +{q.reward.xp} XP · +{q.reward.credits} {t('dash.credits')}
                {q.reward.item ? ` · ${p(ITEMS[q.reward.item as ItemId].name)}` : ''}
              </p>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

export function InventoryGrid() {
  const { t, p } = useT();
  const inv = useGame((s) => s.progress.inventory);
  const useItem = useGame((s) => s.useItem);
  const entries = Object.entries(inv).filter(([, n]) => n) as [ItemId, number][];
  if (!entries.length) return <p className="text-sm text-mute">{t('inv.empty')}</p>;
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {entries.map(([id, n]) => {
        const it = ITEMS[id];
        return (
          <div key={id} className="flex gap-3 rounded-md border border-line bg-black/30 p-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-md bg-black/60 ring-1" style={{ color: it.color, boxShadow: `inset 0 0 12px ${it.color}33` }}>
              <ItemIcon name={it.icon} color={it.color} />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">
                {p(it.name)} {n > 1 && <span className="text-xs text-mute">{t('inv.qty', { n })}</span>}
              </p>
              <p className="text-xs leading-snug text-slate-400">{p(it.desc)}</p>
            </div>
            {it.use ? (
              <button className="btn self-center !px-2.5 !py-1 !text-xs" onClick={() => useItem(id)}>
                {t('inv.use')}
              </button>
            ) : (
              <span className="self-center text-[0.6rem] tracking-wider text-mute uppercase">{t('inv.passive')}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export function InventoryPanel({ onClose }: { onClose: () => void }) {
  const { t } = useT();
  return (
    <Panel title={t('inv.title')} onClose={onClose} wide icon={<Backpack size={16} />}>
      <InventoryGrid />
    </Panel>
  );
}

export function AchievementsPanel({ onClose }: { onClose: () => void }) {
  const { t, p } = useT();
  const got = useGame((s) => s.progress.achievements);
  return (
    <Panel title={`${t('ach.title')} (${got.length}/${ACHIEVEMENTS.length})`} onClose={onClose} wide icon={<Trophy size={16} />}>
      <div className="grid gap-2 sm:grid-cols-2">
        {ACHIEVEMENTS.map((a) => {
          const ok = got.includes(a.id);
          return (
            <div key={a.id} className={`flex items-center gap-3 rounded-md border p-3 ${ok ? 'border-fuchsia-400/40 bg-fuchsia-500/5' : 'border-line bg-black/30 opacity-60'}`}>
              <div className={`grid h-10 w-10 place-items-center rounded-full ${ok ? 'bg-fuchsia-500/20 text-fuchsia-300' : 'bg-black/50 text-mute'}`}>
                {ok ? <Trophy size={18} /> : <Lock size={16} />}
              </div>
              <div>
                <p className="font-semibold">{p(a.title)}</p>
                <p className="text-xs text-slate-400">{p(a.desc)}</p>
                <p className="text-[0.65rem] text-amber-200">+{a.xp} XP</p>
              </div>
            </div>
          );
        })}
      </div>
    </Panel>
  );
}

export function StorePanel({ onClose }: { onClose: () => void }) {
  const { t, p } = useT();
  const credits = useGame((s) => s.progress.credits);
  const buy = useGame((s) => s.buyItem);
  const items = Object.values(ITEMS).filter((i) => i.price);
  return (
    <Panel title={t('store.title')} onClose={onClose} wide icon={<ShoppingCart size={16} />}>
      <div className="mb-4 flex items-center justify-between">
        <p className="text-sm text-mute">{t('store.desc')}</p>
        <span className="flex items-center gap-1 font-display text-amber-300">
          <Coins size={16} /> {credits}
        </span>
      </div>
      <div className="grid gap-2 sm:grid-cols-2">
        {items.map((it) => (
          <div key={it.id} className="flex items-center gap-3 rounded-md border border-line bg-black/30 p-3">
            <ItemIcon name={it.icon} color={it.color} />
            <div className="flex-1">
              <p className="font-semibold">{p(it.name)}</p>
              <p className="text-xs text-slate-400">{p(it.desc)}</p>
            </div>
            <button className="btn !px-2.5 !py-1 !text-xs" disabled={credits < (it.price ?? 0)} onClick={() => buy(it.id)}>
              {t('store.buy')} · {it.price}
            </button>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line/60 py-3">
      <span className="text-sm">{label}</span>
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}

function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={() => {
        sfx('click');
        onChange(!on);
      }}
      className={`relative h-6 w-11 rounded-full transition ${on ? 'bg-cyan' : 'bg-white/15'}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  );
}

function Slider({ value, onChange, label }: { value: number; onChange: (v: number) => void; label: string }) {
  return (
    <input type="range" min={0} max={1} step={0.05} value={value} aria-label={label} onChange={(e) => onChange(Number(e.target.value))} className="w-36 accent-cyan-400" />
  );
}

export function SettingsPanel({ onClose }: { onClose: () => void }) {
  const { t } = useT();
  const s = useSettings();
  const ask = useUI((u) => u.ask);
  const go = useUI((u) => u.go);
  const toast = useUI((u) => u.toast);
  const resetAll = useGame((g) => g.resetAll);
  const logout = useAuth((a) => a.logout);

  const fullscreen = !!document.fullscreenElement;
  const toggleFs = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      /* not allowed */
    }
  };

  return (
    <Panel title={t('set.title')} onClose={onClose} icon={<SettingsIcon size={16} />}>
      <Row label={t('set.language')}>
        <LangToggle />
      </Row>
      <Row label={t('set.master')}>
        <Slider label={t('set.master')} value={s.masterVolume} onChange={(v) => s.set({ masterVolume: v })} />
      </Row>
      <Row label={t('set.music')}>
        <Slider label={t('set.music')} value={s.musicVolume} onChange={(v) => s.set({ musicVolume: v })} />
      </Row>
      <Row label={t('set.sfx')}>
        <Slider label={t('set.sfx')} value={s.sfxVolume} onChange={(v) => s.set({ sfxVolume: v })} />
      </Row>
      <Row label={t('set.sfxOn')}>
        <Toggle label={t('set.sfxOn')} on={s.sfxOn} onChange={(v) => s.set({ sfxOn: v })} />
      </Row>
      <Row label={t('set.fullscreen')}>
        <Toggle label={t('set.fullscreen')} on={fullscreen} onChange={() => void toggleFs()} />
      </Row>
      <Row label={t('set.graphics')}>
        {(['low', 'medium', 'high'] as const).map((g) => (
          <button key={g} onClick={() => s.set({ graphics: g })} aria-pressed={s.graphics === g} className={`rounded px-2.5 py-1 text-xs font-bold ${s.graphics === g ? 'bg-cyan text-ink' : 'bg-black/40 text-mute'}`}>
            {t(`set.graphics.${g}` as DictKey)}
          </button>
        ))}
      </Row>
      <Row label={t('set.aiVoice')}>
        {!voiceSupported() && <span className="text-xs text-mute">{t('set.voiceUnsupported')}</span>}
        <Toggle label={t('set.aiVoice')} on={s.aiVoice} onChange={(v) => s.set({ aiVoice: v && voiceSupported() })} />
      </Row>
      <Row label={t('set.subtitles')}>
        <Toggle label={t('set.subtitles')} on={s.subtitles} onChange={(v) => s.set({ subtitles: v })} />
      </Row>
      <Row label={t('set.textSize')}>
        {(['sm', 'md', 'lg'] as const).map((z) => (
          <button key={z} onClick={() => s.set({ textSize: z })} aria-pressed={s.textSize === z} className={`rounded px-2.5 py-1 text-xs font-bold ${s.textSize === z ? 'bg-cyan text-ink' : 'bg-black/40 text-mute'}`}>
            {t(`set.text.${z}` as DictKey)}
          </button>
        ))}
      </Row>
      <div className="mt-5 flex flex-wrap justify-between gap-3">
        <button
          className="btn btn-danger"
          onClick={() =>
            ask({
              message: t('set.resetConfirm'),
              danger: true,
              onConfirm: () => {
                resetAll();
                void resetRemote();
                toast(t('set.resetDone'), 'info');
              },
            })
          }
        >
          {t('set.reset')}
        </button>
        <button
          className="btn"
          onClick={async () => {
            await flushSave();
            detachSaves();
            await logout();
            go('auth');
          }}
        >
          {t('dash.logout')}
        </button>
      </div>
    </Panel>
  );
}

export function AIPanel({ onClose }: { onClose: () => void }) {
  const { t } = useT();
  return (
    <Panel title={t('dash.ai')} onClose={onClose} icon={<Cpu size={16} />}>
      <div className="-m-5 h-[65vh]">
        <OrionChat />
      </div>
    </Panel>
  );
}
