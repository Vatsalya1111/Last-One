import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  X, Box, BookOpen, Cross, Package, Droplet, Flashlight, RadioTower, Radio, ScanLine, LifeBuoy, Cable, HardHat, Wrench, Cpu,
  Compass, Flame, KeyRound, type LucideIcon,
} from 'lucide-react';

const ICONS: Record<string, LucideIcon> = {
  BookOpen, Cross, Package, Droplet, Flashlight, RadioTower, Radio, ScanLine, LifeBuoy, Cable, HardHat, Wrench, Cpu, Compass, Flame, KeyRound,
};
import { useUI } from '../store/uiStore';
import { useRuntime } from '../game/engine/runtimeStore';
import { useT } from '../locales/i18n';
import { useSettings } from '../store/settingsStore';
import { sfx } from '../services/audio';

/** Modal panel shell with title, close button and Escape support. */
export function Panel({
  title,
  onClose,
  children,
  wide,
  icon,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  icon?: ReactNode;
}) {
  const { t } = useT();
  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);
  return (
    <motion.div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/60 p-3 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`glass hud-corner flex max-h-[88vh] w-full flex-col rounded-lg ${wide ? 'max-w-4xl' : 'max-w-xl'}`}
        initial={{ y: 24, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
        exit={{ y: 12, opacity: 0 }}
      >
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <h2 className="flex items-center gap-2 font-display text-sm tracking-[0.2em] text-cyan uppercase">
            {icon}
            {title}
          </h2>
          <button className="btn btn-ghost !p-1.5" onClick={onClose} aria-label={t('common.close')}>
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </motion.div>
    </motion.div>
  );
}

export function StatBar({
  label,
  value,
  max = 100,
  color,
  danger,
  compact,
}: {
  label: string;
  value: number;
  max?: number;
  color: string;
  danger?: boolean;
  compact?: boolean;
}) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100));
  return (
    <div className={compact ? '' : 'space-y-1'}>
      <div className="flex justify-between text-sm">
        <span className="text-mute">{label}</span>
        <span className={danger ? 'text-danger' : 'text-slate-200'}>
          {Math.round(value)}
          {max === 100 ? '' : ` / ${max}`}
        </span>
      </div>
      <div className="h-1.5 overflow-hidden bg-black/60">
        <div
          className={`h-full transition-[width] duration-300 ${danger ? 'pulse-danger' : ''}`}
          style={{ width: `${pct}%`, background: color }}
        />
      </div>
    </div>
  );
}

export function Toasts() {
  const toasts = useUI((s) => s.toasts);
  // In a mission the top right belongs to the minimap, so the feed moves under the objective.
  const inGame = useUI((s) => s.screen === 'game');
  const inventoryOpen = useRuntime((s) => s.modal?.type === 'inventory');
  // The survival report lists what was found; only achievements still show on top of it.
  const report = useRuntime((s) => s.modal?.type === 'complete');
  const tones = {
    info: 'border-cyan/40 text-cyan-100',
    good: 'border-ok/50 text-emerald-100',
    bad: 'border-blood/60 text-red-100',
    xp: 'border-amber-400/50 text-amber-100',
    ach: 'border-fuchsia-400/60 text-fuchsia-100',
  };
  return (
    <div className={`pointer-events-none fixed z-[60] flex flex-col gap-1.5 ${inventoryOpen ? 'right-4 bottom-4 w-60' : report ? 'bottom-24 left-5 w-60' : inGame ? 'top-48 left-3 w-60 md:left-5' : 'top-4 right-4 w-72'}`} aria-live="polite">
      <AnimatePresence>
        {(report ? toasts.filter((x) => x.tone === 'ach') : inGame ? toasts.slice(-3) : toasts).map((t) => (
          <motion.div
            key={t.id}
            initial={{ x: inGame ? -24 : 24, opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ opacity: 0 }}
            className={`glass border-l-2 px-3 py-1.5 text-sm font-semibold ${tones[t.tone]}`}
          >
            {t.text}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function ConfirmDialog() {
  const c = useUI((s) => s.confirm);
  const close = useUI((s) => s.closeConfirm);
  const { t } = useT();
  return (
    <AnimatePresence>
      {c && (
        <motion.div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/70 p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            role="alertdialog"
            aria-modal="true"
            className={`glass hud-corner w-full max-w-md rounded-lg p-6 ${c.danger ? 'glass-danger' : ''}`}
            initial={{ scale: 0.95 }}
            animate={{ scale: 1 }}
          >
            <p className="mb-6 text-lg leading-snug">{c.message}</p>
            <div className="flex justify-end gap-3">
              <button className="btn" onClick={close} autoFocus>
                {t('common.cancel')}
              </button>
              <button
                className={`btn ${c.danger ? 'btn-danger' : 'btn-primary'}`}
                onClick={() => {
                  close();
                  c.onConfirm();
                }}
              >
                {t('common.confirm')}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function LangToggle({ className = '' }: { className?: string }) {
  const lang = useSettings((s) => s.language);
  const set = useSettings((s) => s.set);
  return (
    <div className={`inline-flex overflow-hidden rounded-md border border-line text-xs font-bold ${className}`} role="group" aria-label="Language">
      {(['en', 'hi'] as const).map((l) => (
        <button
          key={l}
          onClick={() => {
            sfx('click');
            set({ language: l });
          }}
          aria-pressed={lang === l}
          className={`px-3 py-1.5 tracking-widest ${lang === l ? 'bg-cyan text-ink' : 'bg-black/40 text-mute hover:text-white'}`}
        >
          {l === 'en' ? 'EN' : 'हिं'}
        </button>
      ))}
    </div>
  );
}

export function ItemIcon({ name, size = 20, color }: { name: string; size?: number; color?: string }) {
  const Cmp = ICONS[name] ?? Box;
  return <Cmp size={size} color={color} />;
}

export const SKIN = ['#f5d5b8', '#e8b48c', '#c68a5e', '#9a6440', '#6b4428'];
export const HAIR = ['#111111', '#3b2414', '#7a4a21', '#c9a15b', '#9ca3af'];
export const OUTFIT = ['#3f5f80', '#5b673f', '#b5582c', '#c7c5bb'];

/** Procedural character portrait (SVG). */
export function Avatar({
  gender,
  face,
  hair,
  skin,
  outfit,
  size = 96,
}: {
  gender: 'male' | 'female' | 'other';
  face: number;
  hair: number;
  skin: number;
  outfit: number;
  size?: number;
}) {
  const s = SKIN[skin % SKIN.length];
  const h = HAIR[hair % HAIR.length];
  const o = OUTFIT[outfit % OUTFIT.length];
  const long = gender === 'female';
  const jaw = face % 3;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="Character portrait">
      <defs>
        <radialGradient id={`bg${outfit}`} cx="50%" cy="40%" r="70%">
          <stop offset="0%" stopColor="#123040" />
          <stop offset="100%" stopColor="#05080c" />
        </radialGradient>
      </defs>
      <rect width="100" height="100" rx="14" fill={`url(#bg${outfit})`} />
      {long && <path d="M26 44 Q24 80 34 86 L66 86 Q76 80 74 44 Z" fill={h} />}
      <path d="M18 100 Q20 74 50 70 Q80 74 82 100 Z" fill={o} />
      <path d="M40 72 L50 82 L60 72" fill="none" stroke="#0b1117" strokeWidth="3" />
      {outfit === 2 && <rect x="22" y="86" width="56" height="5" fill="#facc15" opacity="0.8" />}
      <rect x="44" y="60" width="12" height="12" fill={s} />
      <ellipse cx="50" cy={46} rx={jaw === 1 ? 17 : 16} ry={jaw === 2 ? 19 : 20} fill={s} />
      <path
        d={
          long
            ? 'M32 44 Q30 22 50 22 Q70 22 68 44 Q62 32 50 32 Q38 32 32 44 Z'
            : face % 2
              ? 'M33 40 Q34 23 50 23 Q66 23 67 40 Q60 31 50 31 Q40 31 33 40 Z'
              : 'M33 38 Q36 25 50 25 Q64 25 67 38 L64 34 Q50 27 36 34 Z'
        }
        fill={h}
      />
      <circle cx="43" cy="47" r="2" fill="#0b1117" />
      <circle cx="57" cy="47" r="2" fill="#0b1117" />
      <path d={jaw === 0 ? 'M45 57 Q50 59 55 57' : 'M45 57 L55 57'} stroke="#7c4a2d" strokeWidth="1.6" fill="none" />
      <path d="M30 50 L26 52" stroke="#22d3ee" strokeWidth="2" />
      <circle cx="26" cy="52" r="2" fill="#22d3ee" />
    </svg>
  );
}

/** Animated cinematic backdrop: ruined skyline, drifting fog, optional rain. */
export function RuinBackdrop({ rain = true, dim = 0.35 }: { rain?: boolean; dim?: number }) {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden vignette" aria-hidden>
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_110%,#1b3346_0%,#070b10_55%,#030507_100%)]" />
      <div className="absolute top-[12%] left-[62%] h-40 w-40 rounded-full bg-orange-500/10 blur-3xl" />
      <svg className="absolute bottom-0 h-[55%] w-[200%]" style={{ animation: 'drift 120s linear infinite' }} viewBox="0 0 2000 500" preserveAspectRatio="none">
        <g fill="#0a1118">
          {Array.from({ length: 60 }).map((_, i) => {
            const x = i * 34;
            const hgt = 120 + ((i * 97) % 260);
            const broken = i % 3 === 0;
            return (
              <path
                key={i}
                d={broken ? `M${x} 500 L${x} ${500 - hgt} L${x + 12} ${500 - hgt + 20} L${x + 22} ${500 - hgt - 10} L${x + 30} ${500 - hgt + 30} L${x + 30} 500 Z` : `M${x} 500 L${x} ${500 - hgt} L${x + 30} ${500 - hgt} L${x + 30} 500 Z`}
              />
            );
          })}
        </g>
        <g fill="#f97316" opacity="0.35">
          {Array.from({ length: 40 }).map((_, i) => (
            <rect key={i} x={(i * 53) % 2000} y={260 + ((i * 37) % 200)} width="3" height="4" />
          ))}
        </g>
      </svg>
      <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black via-black/60 to-transparent" />
      <div className="absolute inset-0 opacity-40 mix-blend-screen" style={{ background: 'linear-gradient(90deg, transparent, rgba(120,160,190,0.08), transparent)', animation: 'drift 40s linear infinite', width: '200%' }} />
      {rain && <div className="rain-layer opacity-60" />}
      <div className="absolute inset-0" style={{ background: `rgba(0,0,0,${dim})` }} />
    </div>
  );
}

export function Logo({ small }: { small?: boolean }) {
  const { t } = useT();
  return (
    <div className="select-none text-center">
      <h1 className={`title-glow font-display font-black tracking-[0.35em] text-white ${small ? 'text-2xl' : 'text-5xl md:text-7xl'}`}>
        LAST<span className="text-cyan"> ONE</span>
      </h1>
      <p className={`font-display tracking-[0.5em] text-cyan/80 ${small ? 'mt-1 text-[0.6rem]' : 'mt-3 text-xs md:text-sm'}`}>{t('app.subtitle')}</p>
    </div>
  );
}
