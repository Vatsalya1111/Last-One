import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, BookOpen, Cpu, FileText, ShieldCheck, ShieldAlert, Skull, Trophy, RotateCcw, Home, ArrowRight, Clock, Lock } from 'lucide-react';
import type { DisasterEngine } from '../game/engine/DisasterEngine';
import type { Decision, Effects, Outcome } from '../game/engine/types';
import { useRuntime } from '../game/engine/runtimeStore';
import { useT } from '../locales/i18n';
import { useGame } from '../store/gameStore';
import { ITEMS, type ItemId } from '../features/inventory/items';

function Shell({ children, danger, wide }: { children: React.ReactNode; danger?: boolean; wide?: boolean }) {
  return (
    <motion.div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-3 backdrop-blur-[2px]" initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <motion.div
        role="dialog"
        aria-modal="true"
        className={`glass hud-corner max-h-[92%] w-full overflow-y-auto rounded-lg p-5 md:p-6 ${wide ? 'max-w-2xl' : 'max-w-xl'} ${danger ? 'glass-danger' : ''}`}
        initial={{ y: 20, scale: 0.97 }}
        animate={{ y: 0, scale: 1 }}
      >
        {children}
      </motion.div>
    </motion.div>
  );
}

function EffectChips({ e }: { e: Effects }) {
  const { t, p } = useT();
  const chips: { text: string; good: boolean }[] = [];
  if (e.health) chips.push({ text: `${e.health > 0 ? '+' : ''}${e.health} ${t('dash.health')}`, good: e.health > 0 });
  if (e.energy) chips.push({ text: `${e.energy > 0 ? '+' : ''}${e.energy} ${t('dash.energy')}`, good: e.energy > 0 });
  if (e.hydration) chips.push({ text: `${e.hydration > 0 ? '+' : ''}${e.hydration} ${t('dash.hydration')}`, good: e.hydration > 0 });
  if (e.xp) chips.push({ text: `+${e.xp} XP`, good: true });
  if (e.credits) chips.push({ text: `+${e.credits} ${t('dash.credits')}`, good: true });
  if (e.hazard) chips.push({ text: `+${e.hazard}% ${t('game.hazard')}`, good: false });
  for (const id of e.items ?? []) chips.push({ text: `+ ${p(ITEMS[id].name)}`, good: true });
  for (const id of e.removeItems ?? []) chips.push({ text: `− ${p(ITEMS[id].name)}`, good: false });
  if (!chips.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-1.5">
      {chips.map((c, i) => (
        <span key={i} className={`rounded px-2 py-0.5 text-xs font-semibold ${c.good ? 'bg-ok/15 text-emerald-200' : 'bg-blood/15 text-red-200'}`}>
          {c.text}
        </span>
      ))}
    </div>
  );
}

export function DecisionModal({ engine, decision, openedAt }: { engine: DisasterEngine; decision: Decision; openedAt: number }) {
  const { t, p } = useT();
  const inv = useGame((s) => s.progress.inventory);
  const [verified, setVerified] = useState(false);
  const [left, setLeft] = useState(decision.timeLimit ?? 0);

  useEffect(() => {
    setVerified(false);
  }, [decision.id]);

  useEffect(() => {
    if (!decision.timeLimit) return;
    const id = setInterval(() => {
      const remain = decision.timeLimit! - (Date.now() - openedAt) / 1000;
      setLeft(remain);
      if (remain <= 0) {
        clearInterval(id);
        engine.choose(decision, decision.defaultOption ?? decision.options[0].id);
      }
    }, 100);
    return () => clearInterval(id);
  }, [decision, openedAt, engine]);

  const available = decision.options;

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= available.length) {
        const o = available[n - 1];
        if (engine.check(o.requires)) engine.choose(decision, o.id);
      }
      if (e.key === 'Escape' && decision.dismissable) engine.closeModal();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [available, decision, engine]);

  const hasScanner = !!inv.scanner;
  const canVerify = !!inv.field_manual && !!decision.manual;
  const urgent = !!decision.timeLimit;

  return (
    <Shell danger={urgent} wide>
      <p className={`label flex items-center gap-2 ${urgent ? '!text-danger' : ''}`}>
        <AlertTriangle size={14} /> {t('game.decision')}
      </p>
      <h2 className={`mt-1 font-display text-xl tracking-[0.12em] ${urgent ? 'text-danger' : 'text-white'}`}>{p(decision.title)}</h2>
      <p className="mt-3 leading-relaxed text-slate-200">{p(decision.prompt)}</p>

      {urgent && (
        <div className="mt-4">
          <div className="flex justify-between text-xs text-danger">
            <span className="flex items-center gap-1">
              <Clock size={12} /> {t('game.timeLeft', { n: Math.max(0, Math.ceil(left)) })}
            </span>
          </div>
          <div className="mt-1 h-1.5 rounded bg-black/60">
            <div className="h-full rounded bg-danger transition-[width] duration-100" style={{ width: `${Math.max(0, (left / decision.timeLimit!) * 100)}%` }} />
          </div>
        </div>
      )}

      {decision.orion && (
        <div className="mt-4 rounded-md border border-cyan/30 bg-cyan/5 p-3">
          <p className="flex items-center justify-between text-xs tracking-wider text-cyan uppercase">
            <span className="flex items-center gap-1.5">
              <Cpu size={13} /> {t('game.orionSays')}
            </span>
            {hasScanner && (
              <span className={decision.orion.confidence < 60 ? 'text-danger' : 'text-ok'}>{t('game.confidence', { n: decision.orion.confidence })}</span>
            )}
          </p>
          <p className="mt-1 text-cyan-50">“{p(decision.orion.text)}”</p>
        </div>
      )}

      {canVerify && (
        <div className="mt-3">
          {verified ? (
            <div className="rounded-md border border-amber-400/40 bg-amber-400/5 p-3 text-sm text-amber-100">
              <p className="mb-1 flex items-center gap-1.5 text-xs tracking-wider text-amber-300 uppercase">
                <BookOpen size={13} /> {t('game.verified')}
              </p>
              {p(decision.manual)}
            </div>
          ) : (
            <button
              className="btn !py-1.5 !text-xs"
              onClick={() => {
                setVerified(true);
                engine.verify(decision);
              }}
            >
              <BookOpen size={14} /> {t('game.verify')}
            </button>
          )}
        </div>
      )}

      <div className="mt-4 space-y-2">
        {available.map((o, idx) => {
          const ok = engine.check(o.requires);
          const req = o.requires?.items?.map((i) => p(ITEMS[i as ItemId].name)).join(', ');
          return (
            <button
              key={o.id}
              disabled={!ok}
              onClick={() => engine.choose(decision, o.id)}
              className="group flex w-full items-start gap-3 rounded-md border border-line bg-black/40 px-3 py-2.5 text-left transition hover:border-cyan/60 hover:bg-cyan/5 disabled:opacity-40 disabled:hover:border-line disabled:hover:bg-black/40"
            >
              <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded bg-cyan/10 font-display text-xs text-cyan group-hover:bg-cyan group-hover:text-ink">{idx + 1}</span>
              <span className="flex-1">
                <span className="block font-semibold">{p(o.label)}</span>
                {o.detail && <span className="block text-xs text-slate-400">{p(o.detail)}</span>}
                {!ok && req && (
                  <span className="mt-0.5 flex items-center gap-1 text-xs text-amber-300">
                    <Lock size={11} /> {t('game.requires', { items: req })}
                  </span>
                )}
              </span>
            </button>
          );
        })}
      </div>
      {decision.dismissable && (
        <button className="btn btn-ghost mt-3 !text-xs" onClick={() => engine.closeModal()}>
          {t('common.back')}
        </button>
      )}
    </Shell>
  );
}

export function OutcomeModal({ engine, outcome }: { engine: DisasterEngine; outcome: Outcome }) {
  const { t, p } = useT();
  const tone =
    outcome.quality === 'good'
      ? { cls: 'text-ok', icon: <ShieldCheck size={16} />, label: '✓' }
      : outcome.quality === 'risky'
        ? { cls: 'text-amber-300', icon: <ShieldAlert size={16} />, label: '!' }
        : { cls: 'text-blood', icon: <Skull size={16} />, label: '✕' };
  useEffect(() => {
    const h = (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && engine.resolveOutcome(outcome);
    const id = setTimeout(() => window.addEventListener('keydown', h), 400);
    return () => {
      clearTimeout(id);
      window.removeEventListener('keydown', h);
    };
  }, [engine, outcome]);
  return (
    <Shell danger={outcome.quality === 'bad'}>
      <p className={`label flex items-center gap-2 ${tone.cls}`}>
        {tone.icon} {t('game.outcome')}
      </p>
      <p className="mt-3 text-lg leading-relaxed">{p(outcome.text)}</p>
      <EffectChips e={outcome.effects} />
      {outcome.insight && (
        <div className="mt-4 rounded-md border border-amber-400/40 bg-amber-400/5 p-3">
          <p className="mb-1 flex items-center gap-1.5 text-xs tracking-wider text-amber-300 uppercase">
            <BookOpen size={13} /> {t('game.insight')}
          </p>
          <p className="text-sm text-amber-50">{p(outcome.insight)}</p>
        </div>
      )}
      <button className="btn btn-primary mt-5 w-full" onClick={() => engine.resolveOutcome(outcome)} autoFocus>
        {t('common.continue')} <ArrowRight size={16} />
      </button>
    </Shell>
  );
}

export function LogModal({ engine, logId }: { engine: DisasterEngine; logId: string }) {
  const { t, p } = useT();
  const log = engine.cfg.logs[logId];
  useEffect(() => {
    const h = (e: KeyboardEvent) => (e.key === 'Escape' || e.key === 'Enter') && engine.closeModal();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [engine]);
  return (
    <Shell wide>
      <p className="label flex items-center gap-2 !text-violet-300">
        <FileText size={14} /> {t('game.readLog')}
      </p>
      <h2 className="mt-1 font-display text-lg tracking-wider text-violet-100">{p(log.title)}</h2>
      <pre className="mt-4 rounded-md border border-violet-400/20 bg-black/60 p-4 font-mono text-sm leading-relaxed whitespace-pre-wrap text-violet-50">{p(log.body)}</pre>
      <button className="btn mt-4 w-full" onClick={() => engine.closeModal()} autoFocus>
        {t('common.close')}
      </button>
    </Shell>
  );
}

export function SignModal({ engine }: { engine: DisasterEngine }) {
  const { t, p } = useT();
  const m = useRuntime((s) => s.modal);
  if (m?.type !== 'sign') return null;
  return (
    <Shell>
      <h2 className="font-display text-lg tracking-wider">{p(m.title)}</h2>
      <p className="mt-3 text-slate-200">{p(m.text)}</p>
      <button className="btn mt-4 w-full" onClick={() => engine.closeModal()} autoFocus>
        {t('common.close')}
      </button>
    </Shell>
  );
}

export function CompleteModal({
  score,
  breakdown,
  nextScenario,
  onNext,
  onHome,
}: {
  score: number;
  breakdown: { label: string; value: number }[];
  nextScenario: boolean;
  onNext: () => void;
  onHome: () => void;
}) {
  const { t } = useT();
  const labels: Record<string, string> = {
    base: t('game.missionComplete'),
    health: t('dash.health'),
    good: t('game.goodChoices'),
    logs: t('game.readLog'),
    time: t('game.timeTaken'),
  };
  return (
    <Shell wide>
      <div className="text-center">
        <Trophy className="mx-auto text-amber-300" size={42} />
        <h2 className="mt-2 font-display text-2xl tracking-[0.2em] text-ok">{t('game.missionComplete')}</h2>
        <p className="mt-2 font-display text-4xl text-white">{score}</p>
        <p className="label">{t('game.score')}</p>
      </div>
      <div className="mt-5 space-y-1 rounded-md bg-black/40 p-3 text-sm">
        {breakdown.map((b) => (
          <div key={b.label} className="flex justify-between">
            <span className="text-mute">{labels[b.label] ?? b.label}</span>
            <span className={b.value < 0 ? 'text-red-300' : 'text-emerald-200'}>{b.value > 0 ? `+${b.value}` : b.value}</span>
          </div>
        ))}
      </div>
      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <button className="btn btn-primary flex-1 !py-3" onClick={onNext} autoFocus>
          {t('game.nextChapter')} <ArrowRight size={16} />
        </button>
        <button className="btn flex-1 !py-3" onClick={onHome}>
          <Home size={16} /> {t('game.toDashboard')}
        </button>
      </div>
      {!nextScenario && <p className="mt-3 text-center text-xs text-danger">{t('chapter.ending')}</p>}
    </Shell>
  );
}

export function FailModal({ reason, onRetry, onHome }: { reason: Parameters<ReturnType<typeof useT>['p']>[0]; onRetry: () => void; onHome: () => void }) {
  const { t, p } = useT();
  return (
    <Shell danger>
      <div className="text-center">
        <Skull className="mx-auto text-blood" size={42} />
        <h2 className="mt-2 font-display text-2xl tracking-[0.2em] text-blood">{t('game.missionFailed')}</h2>
        <p className="mt-3 text-slate-200">{p(reason)}</p>
      </div>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <button className="btn btn-danger flex-1 !py-3" onClick={onRetry} autoFocus>
          <RotateCcw size={16} /> {t('game.retry')}
        </button>
        <button className="btn flex-1 !py-3" onClick={onHome}>
          <Home size={16} /> {t('game.toDashboard')}
        </button>
      </div>
    </Shell>
  );
}
