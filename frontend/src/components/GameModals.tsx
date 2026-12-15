import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, BookOpen, Check, FileText, Home, Lock, RotateCcw, Skull, X } from 'lucide-react';
import type { DisasterEngine } from '../game/engine/DisasterEngine';
import { factors } from '../game/engine/consequences';
import type { Decision, Outcome } from '../game/engine/types';
import { useRuntime } from '../game/engine/runtimeStore';
import { useT } from '../locales/i18n';
import { useGame } from '../store/gameStore';
import { ITEMS, type ItemId } from '../features/inventory/items';
import { EffectList } from './EffectList';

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

/** A moment that needs an answer. The world stays visible above; the choices sit along the bottom. */
export function DecisionModal({ engine, decision, openedAt }: { engine: DisasterEngine; decision: Decision; openedAt: number }) {
  const { t, p } = useT();
  const progress = useGame((s) => s.progress);
  const [verified, setVerified] = useState(false);
  const [left, setLeft] = useState(decision.timeLimit ?? 0);
  const { options } = decision;

  useEffect(() => {
    if (!decision.timeLimit) return;
    const id = setInterval(() => {
      const remain = decision.timeLimit! - (Date.now() - openedAt) / 1000;
      setLeft(remain);
      if (remain <= 0) {
        clearInterval(id);
        engine.choose(decision, decision.defaultOption ?? options[0].id);
      }
    }, 100);
    return () => clearInterval(id);
  }, [decision, options, openedAt, engine]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const o = options[Number(e.key) - 1];
      if (o && !e.repeat && engine.check(o.requires)) engine.choose(decision, o.id);
      if (e.key === 'Escape' && decision.dismissable) engine.closeModal();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [options, decision, engine]);

  const inv = progress.inventory;
  const urgent = !!decision.timeLimit;
  const now = { stamina: engine.stamina, health: progress.health, energy: progress.energy, hazard: engine.hazard, injuries: progress.injuries, has: (i: string) => !!inv[i as ItemId] };
  const itemName = (i: string) => ITEMS[i as ItemId].name;

  return (
    <motion.div className="absolute inset-0 z-30 flex flex-col justify-end bg-gradient-to-t from-black via-black/75 to-black/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
      <div role="dialog" aria-modal="true" aria-label={p(decision.title)} className="max-h-full overflow-y-auto px-4 pt-10 pb-5 md:px-10 md:pb-8">
        <div className="mx-auto grid max-w-6xl gap-x-12 gap-y-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
          <div>
            <h2 className={`font-display text-4xl leading-none font-bold ${urgent ? 'text-danger' : 'text-bone'}`}>{p(decision.title)}</h2>
            {urgent && (
              <div className="mt-3 flex items-center gap-3 text-danger" role="timer">
                <span className="h-1.5 flex-1 bg-white/15">
                  <span className="block h-full bg-danger transition-[width] duration-100" style={{ width: `${Math.max(0, (left / decision.timeLimit!) * 100)}%` }} />
                </span>
                <span className="w-8 text-right font-display text-2xl leading-none font-semibold tabular-nums">{Math.max(0, Math.ceil(left))}</span>
              </div>
            )}
            <p className="mt-3 text-lg leading-snug text-bone/90">{p(decision.prompt)}</p>
            {decision.orion && (
              <div className="mt-4 border-l-2 border-cyan pl-4">
                <p className="flex items-baseline justify-between gap-3">
                  <span className="font-display text-lg font-semibold text-cyan">ORION</span>
                  {!!inv.scanner && <span className={`text-sm ${decision.orion.confidence < 60 ? 'text-danger' : 'text-ok'}`}>{t('game.confidence', { n: decision.orion.confidence })}</span>}
                </p>
                <p className="leading-snug text-bone/85">{p(decision.orion.text)}</p>
              </div>
            )}
            {!!inv.field_manual &&
              !!decision.manual &&
              (verified ? (
                <p className="mt-4 border-l-2 border-accent pl-4 text-sm leading-relaxed text-bone/80">{p(decision.manual)}</p>
              ) : (
                <button
                  className="mt-4 inline-flex items-center gap-2 border-b border-accent/60 pb-0.5 text-accent hover:border-bone hover:text-bone"
                  onClick={() => {
                    setVerified(true);
                    engine.verify(decision);
                  }}
                >
                  <BookOpen size={15} /> {t('game.verify')}
                </button>
              ))}
          </div>
          <div className="space-y-2">
            {options.map((o, i) => {
              const ok = engine.check(o.requires);
              const need = o.requires?.items?.map((x) => p(itemName(x))).join(', ');
              const on = factors(o.favours, now, itemName);
              return (
                <button
                  key={o.id}
                  disabled={!ok}
                  onClick={() => engine.choose(decision, o.id)}
                  className="group flex w-full items-start gap-3.5 border border-white/15 bg-black/55 px-4 py-2.5 text-left transition-colors hover:border-accent hover:bg-accent/10 focus-visible:border-accent disabled:opacity-45 disabled:hover:border-white/15 disabled:hover:bg-black/55"
                >
                  <span className="key mt-0.5 shrink-0 group-hover:!border-accent group-hover:!text-accent">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-4">
                      <span className="text-lg leading-snug font-semibold text-bone">{p(o.label)}</span>
                      <span className="shrink-0 font-display text-bone/65 tabular-nums">{o.time ? t('game.seconds', { n: o.time }) : t('game.noDelay')}</span>
                    </span>
                    {o.detail && <span className="block text-bone/65">{p(o.detail)}</span>}
                    {on.length > 0 && (
                      <span className="mt-0.5 flex flex-wrap gap-x-3 text-sm text-bone/65">
                        {t('game.depends')}:
                        {on.map((f) => (
                          <span key={f.text.en} className={`inline-flex items-center gap-1 ${f.ok ? 'text-ok' : 'text-danger'}`}>
                            {f.ok ? <Check size={13} /> : <X size={13} />} {p(f.text)}
                          </span>
                        ))}
                      </span>
                    )}
                    {!ok && need && (
                      <span className="mt-0.5 flex items-center gap-1 text-sm text-accent">
                        <Lock size={12} /> {t('game.requires', { items: need })}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
            {decision.dismissable && (
              <button className="pt-1 font-display text-lg text-bone/65 hover:text-bone" onClick={() => engine.closeModal()}>
                {t('common.back')} <span className="key ml-1">Esc</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}

export function OutcomeModal({ engine, outcome, seconds }: { engine: DisasterEngine; outcome: Outcome; seconds: number }) {
  const { t, p } = useT();
  useEffect(() => {
    const h = (e: KeyboardEvent) => (e.key === 'Enter' || e.key === ' ') && engine.resolveOutcome(outcome);
    const id = setTimeout(() => window.addEventListener('keydown', h), 400);
    return () => {
      clearTimeout(id);
      window.removeEventListener('keydown', h);
    };
  }, [engine, outcome]);
  const line = { good: 'border-ok', risky: 'border-accent', bad: 'border-blood' }[outcome.quality];
  return (
    <motion.div className="absolute inset-0 z-30 flex flex-col justify-end bg-gradient-to-t from-black via-black/75 to-black/25" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.25 }}>
      <div role="dialog" aria-modal="true" aria-label={t('game.outcome')} className="max-h-full overflow-y-auto px-4 pt-10 pb-6 md:px-10 md:pb-10">
        <div className="mx-auto max-w-4xl">
          <div className={`border-l-4 pl-5 ${line}`}>
            <p className="text-xl leading-relaxed text-bone md:text-2xl">{p(outcome.text)}</p>
            <EffectList effects={outcome.effects} seconds={seconds} />
          </div>
          {outcome.insight && (
            <p className="mt-5 flex gap-3 pl-6 leading-relaxed text-bone/75">
              <BookOpen size={17} className="mt-1 shrink-0 text-accent" aria-label={t('game.insight')} />
              {p(outcome.insight)}
            </p>
          )}
          <button className="btn btn-primary mt-6 ml-6" onClick={() => engine.resolveOutcome(outcome)} autoFocus>
            {t('common.continue')} <ArrowRight size={16} />
          </button>
        </div>
      </div>
    </motion.div>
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
