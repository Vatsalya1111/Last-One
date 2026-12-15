import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { ITEMS } from '../features/inventory/items';
import { INJURIES } from '../game/engine/consequences';
import type { DecisionReport, Grade, Report, Verdict } from '../game/report';
import { useT } from '../locales/i18n';
import type { DictKey } from '../locales/en';
import { EffectList } from './EffectList';

const GRADE: Record<Grade, string> = { excellent: 'text-ok', good: 'text-bone', risky: 'text-accent', critical: 'text-blood' };
const BAR: Record<Grade, string> = { excellent: 'bg-ok', good: 'bg-bone', risky: 'bg-accent', critical: 'bg-blood' };
const VERDICT: Record<Verdict, string> = { best: 'text-ok', effective: 'text-bone', costly: 'text-accent', harmful: 'text-blood' };

const minutes = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const tone = (v: number): Grade => (v >= 0.85 ? 'excellent' : v >= 0.6 ? 'good' : v >= 0.35 ? 'risky' : 'critical');

function Entry({ d }: { d: DecisionReport }) {
  const { t, p } = useT();
  return (
    <li className="border-t border-white/12 py-5 first:border-0 first:pt-0">
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="font-display text-2xl font-semibold text-bone">{p(d.title)}</h3>
        <span className={`shrink-0 font-display text-lg font-semibold ${VERDICT[d.verdict]}`}>{t(`rep.${d.verdict}` as DictKey)}</span>
      </div>
      <p className="mt-1 font-semibold text-bone/90">{p(d.chosen)}</p>
      <p className="mt-1.5 text-bone/70">{p(d.happened)}</p>
      <EffectList effects={d.effects} seconds={d.seconds} />
      <p className="mt-2.5 text-bone/70">{p(d.risk)}</p>
      {d.better && (
        <div className="mt-3 border-l-2 border-accent pl-4">
          <p className="font-semibold text-accent">
            {t('rep.better')}: {p(d.better.option)}
          </p>
          <p className="mt-0.5 text-bone/75">{p(d.better.why)}</p>
        </div>
      )}
    </li>
  );
}

/** What the mission says about the player: rating, every decision with a better alternative, and ORION's words. */
export function SurvivalReport({ report: r, score, last, onNext, onHome }: { report: Report; score: number; last: boolean; onNext: () => void; onHome: () => void }) {
  const { t, p } = useT();
  const facts: [string, string][] = [
    [t('rep.timeTaken'), minutes(r.seconds)],
    [t('rep.health'), String(r.health)],
    [t('rep.lost'), String(r.healthLost)],
    [t('rep.hurt'), r.injuries.map((i) => p(INJURIES[i.id].name)).join(', ') || t('rep.none')],
    [t('rep.collected'), r.collected.map((i) => p(ITEMS[i].name)).join(', ') || t('rep.nothing')],
  ];
  return (
    <motion.div role="dialog" aria-modal="true" aria-label={t('rep.title')} className="absolute inset-0 z-30 flex flex-col bg-ink/94" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.6 }}>
      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto grid max-w-6xl gap-x-14 gap-y-10 px-5 py-8 md:px-10 md:py-12 lg:grid-cols-[21rem_1fr]">
          <section>
            <p className="font-display text-xl text-bone/60">{t('rep.title')}</p>
            <h2 className="mt-0.5 font-display text-3xl leading-tight font-bold text-bone">{p(r.mission)}</h2>
            <div className="mt-6 flex items-end gap-3">
              <span className={`font-display text-8xl leading-[0.8] font-bold tabular-nums ${GRADE[r.grade]}`}>{r.rating}</span>
              <span>
                <span className={`block font-display text-3xl leading-none font-semibold ${GRADE[r.grade]}`}>{t(`rep.${r.grade}`)}</span>
                <span className="text-bone/55">{t('rep.rating')}</span>
              </span>
            </div>
            <ul className="mt-7 space-y-2.5">
              {r.parts.map((x) => (
                <li key={x.key} className="grid grid-cols-[9rem_1fr_3.6rem] items-center gap-3">
                  <span className="text-bone/80">{t(`rep.${x.key}`)}</span>
                  <span className="h-1.5 bg-white/10">
                    <motion.span className={`block h-full ${BAR[tone(x.value)]}`} initial={{ width: 0 }} animate={{ width: `${Math.round(x.value * 100)}%` }} transition={{ duration: 0.9, delay: 0.3 }} />
                  </span>
                  <span className="text-right font-display text-bone/70 tabular-nums">
                    {Math.round(x.value * x.weight)} / {x.weight}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="mt-8 space-y-2 border-t border-white/12 pt-5">
              {facts.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-6">
                  <dt className="shrink-0 text-bone/55">{k}</dt>
                  <dd className="text-right text-bone/90">{v}</dd>
                </div>
              ))}
            </dl>
            {r.losses.length > 0 && (
              <div className="mt-6">
                <p className="text-bone/55">{t('rep.where')}</p>
                {r.losses.map((l) => (
                  <p key={l.cause} className="mt-1 flex justify-between text-bone/90">
                    <span>{t(`rep.cause.${l.cause}`)}</span>
                    <span className="text-blood tabular-nums">-{l.amount}</span>
                  </p>
                ))}
              </div>
            )}
          </section>
          <section>
            <div className="mb-9 border-l-2 border-cyan pl-5">
              <p className="font-display text-xl font-semibold text-cyan">{t('rep.orion')}</p>
              {r.orion.map((l) => (
                <p key={l.en} className="mt-2 text-lg leading-snug text-bone/90">
                  {p(l)}
                </p>
              ))}
            </div>
            <h2 className="mb-4 font-display text-xl text-bone/60">{t('rep.analysis')}</h2>
            {r.decisions.length ? (
              <ol>
                {r.decisions.map((d, i) => (
                  <Entry key={i} d={d} />
                ))}
              </ol>
            ) : (
              <p className="text-bone/70">{t('rep.noDecisions')}</p>
            )}
          </section>
        </div>
      </div>
      <footer className="flex flex-wrap items-center justify-between gap-4 border-t border-white/12 bg-black/50 px-5 py-4 md:px-10">
        <span className="text-bone/55">{t('rep.score', { n: score })}</span>
        <div className="flex gap-3">
          <button className="btn" onClick={onHome}>
            {t('game.toDashboard')}
          </button>
          <button className="btn btn-primary" onClick={onNext} autoFocus>
            {last ? t('chapter.ending') : t('game.nextChapter')} <ArrowRight size={16} />
          </button>
        </div>
      </footer>
    </motion.div>
  );
}
