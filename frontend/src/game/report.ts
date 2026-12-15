/**
 * The survival report after a mission. Everything in it is worked out from what happened in the run:
 * the same run always gives the same rating, the same advice and the same words from ORION.
 */
import type { L } from '../locales/i18n';
import { ITEMS, type ItemId } from '../features/inventory/items';
import { INJURIES, type Choice, type Injury, type InjuryId } from './engine/consequences';
import type { Effects, ScenarioConfig } from './engine/types';

export type LossCause = 'hazard' | 'zone' | 'debris' | 'fall' | 'injury' | 'neglect';
export interface RunLog {
  choices: Choice[];
  /** Health lost outside of decisions, by cause. */
  losses: Record<LossCause, number>;
  injuries: InjuryId[];
  start: { health: number; food: number; hydration: number; items: Partial<Record<ItemId, number>> };
}
export const emptyRun = (start: RunLog['start']): RunLog => ({ choices: [], losses: { hazard: 0, zone: 0, debris: 0, fall: 0, injury: 0, neglect: 0 }, injuries: [], start });

export type Grade = 'excellent' | 'good' | 'risky' | 'critical';
export type Verdict = 'best' | 'effective' | 'costly' | 'harmful';

export interface DecisionReport {
  title: L;
  chosen: L;
  happened: L;
  verdict: Verdict;
  effects: Effects;
  seconds: number;
  /** What was at stake, in a sentence. */
  risk: L;
  better: { option: L; why: L } | null;
}
export interface Report {
  mission: L;
  rating: number;
  grade: Grade;
  parts: { key: 'decisions' | 'survival' | 'time' | 'resources' | 'injuries'; value: number; weight: number }[];
  seconds: number;
  par: number;
  health: number;
  healthLost: number;
  losses: { cause: LossCause; amount: number }[];
  injuries: Injury[];
  collected: ItemId[];
  decisions: DecisionReport[];
  orion: L[];
}

/** Seconds a careful player needs. */
const PAR: Record<string, number> = { crashsite: 130, flood: 170, earthquake: 140, landslide: 170, facility: 200 };
const clamp = (v: number) => Math.min(1, Math.max(0, v));
const fill = (en: string, hi: string): L => ({ en, hi });
const join = (parts: L[], en = ', ', hi = ', '): L => ({ en: parts.map((p) => p.en).join(en), hi: parts.map((p) => p.hi).join(hi) });

/** "a, b and c" */
function list(parts: L[]): L {
  if (parts.length === 1) return parts[0];
  const [head, last] = [join(parts.slice(0, -1)), parts.at(-1)!];
  return { en: `${head.en} and ${last.en}`, hi: `${head.hi} और ${last.hi}` };
}

export const gradeOf = (rating: number): Grade => (rating >= 85 ? 'excellent' : rating >= 65 ? 'good' : rating >= 45 ? 'risky' : 'critical');

function verdictOf(c: Choice): Verdict {
  if (c.value >= c.best.value - 6 && c.outcome.quality !== 'bad') return 'best';
  return c.outcome.quality === 'good' ? 'effective' : c.outcome.quality === 'risky' ? 'costly' : 'harmful';
}

/** "14 health, a sprained leg and 12 seconds" */
function price(e: Effects, seconds: number): L | null {
  const out: L[] = [];
  if ((e.health ?? 0) < 0) out.push(fill(`${-e.health!} health`, `${-e.health!} स्वास्थ्य`));
  for (const i of e.injuries ?? []) out.push(INJURIES[i].phrase);
  if ((e.energy ?? 0) < 0) out.push(fill(`${-e.energy!} energy`, `${-e.energy!} ऊर्जा`));
  if (seconds >= 3) out.push(fill(`${seconds} seconds`, `${seconds} सेकंड`));
  return out.length ? list(out) : null;
}

function riskOf(c: Choice): L {
  const e = c.outcome.effects;
  const hurt = (e.health ?? 0) < 0 || !!e.injuries?.length;
  const threat = c.decision.options.flatMap((o) => o.outcomes).reduce((worst, o) => Math.min(worst, o.effects.health ?? 0), 0);
  if (hurt) {
    const cost = price({ health: e.health, injuries: e.injuries }, 0)!;
    return { en: `The risk was real: it cost you ${cost.en}.`, hi: `जोखिम असली था: इसकी क़ीमत ${cost.hi} रही।` };
  }
  if (threat < 0) return fill(`Handled badly, this moment could have cost up to ${-threat} health.`, `ग़लत फ़ैसले पर इस पल में ${-threat} तक स्वास्थ्य जा सकता था।`);
  return fill('Little danger here. The cost was time.', 'यहाँ ख़तरा कम था। क़ीमत समय की थी।');
}

function betterThan(c: Choice): DecisionReport['better'] {
  if (verdictOf(c) === 'best' || c.best.option === c.option) return null;
  const mine = price(c.outcome.effects, c.seconds);
  const theirs = price(c.best.outcome.effects, c.best.seconds);
  const compare: L = {
    en: `In the same situation it would have cost ${theirs?.en ?? 'nothing'}${mine ? ` instead of ${mine.en}` : ''}.`,
    hi: `उसी हालत में इसकी क़ीमत ${theirs?.hi ?? 'कुछ नहीं'} होती${mine ? `, ${mine.hi} नहीं` : ''}।`,
  };
  const lesson = c.best.outcome.insight;
  return { option: c.best.option.label, why: lesson ? { en: `${compare.en} ${lesson.en}`, hi: `${compare.hi} ${lesson.hi}` } : compare };
}

function orionSays(r: Omit<Report, 'orion'>, choices: Choice[], end: { kit: boolean }): L[] {
  const lines: { weight: number; text: L }[] = [];
  const quote = (l: L): L => ({ en: `“${l.en}”`, hi: `“${l.hi}”` });
  const worst = [...choices].sort((a, b) => a.value - a.best.value - (b.value - b.best.value))[0];
  if (worst && worst.best.value - worst.value > 10) {
    const [mine, theirs] = [price(worst.outcome.effects, worst.seconds), price(worst.best.outcome.effects, worst.best.seconds)];
    const [a, b] = [quote(worst.option.label), quote(worst.best.option.label)];
    const faster = worst.best.seconds - worst.seconds;
    const lost = (worst.best.outcome.effects.health ?? 0) - (worst.outcome.effects.health ?? 0);
    lines.push({
      weight: 10,
      text:
        faster >= 4 && lost > 0
          ? fill(`${a.en} saved ${faster} seconds and cost ${lost} more health than it had to. In a longer emergency, that is a bad trade.`, `${a.hi} से ${faster} सेकंड बचे, पर ज़रूरत से ${lost} ज़्यादा स्वास्थ्य गया। लंबी आपात स्थिति में यह घाटे का सौदा है।`)
          : fill(`${a.en} cost you ${mine?.en ?? 'time'}. ${b.en} would have cost ${theirs?.en ?? 'nothing'}.`, `${a.hi} की क़ीमत ${mine?.hi ?? 'समय'} रही। ${b.hi} की क़ीमत ${theirs?.hi ?? 'कुछ नहीं'} होती।`),
    });
  }
  const misled = choices.filter((c) => c.decision.orion && !c.decision.orion.reliable);
  const followed = misled.filter((c) => c.followedOrion);
  const ignored = misled.filter((c) => !c.followedOrion && verdictOf(c) !== 'harmful');
  if (followed.length) {
    const t = quote(followed[0].decision.title);
    lines.push({ weight: 9, text: fill(`At ${t.en} you did what I recommended, and it hurt you. You could have checked the field manual.`, `${t.hi} में आपने मेरी सलाह मानी और आपको चोट पहुँची। आप फ़ील्ड मैनुअल देख सकते थे।`) });
  }
  if (ignored.length) {
    const t = quote(ignored[0].decision.title);
    lines.push({
      weight: 4,
      text:
        ignored.length === 1
          ? fill(`At ${t.en} you ignored my recommendation. The result suggests you were right.`, `${t.hi} में आपने मेरी सलाह नहीं मानी। नतीजा बताता है कि आप सही थे।`)
          : fill(`You ignored my recommendation ${ignored.length} times. Each time, the result suggests you were right.`, `आपने ${ignored.length} बार मेरी सलाह नहीं मानी। हर बार नतीजा बताता है कि आप सही थे।`),
    });
  }
  if (r.injuries.length) {
    const names = list(r.injuries.map((i) => INJURIES[i.id].phrase));
    lines.push({ weight: 8, text: fill(end.kit ? `You are leaving with ${names.en} and an unopened medical kit. Use it before the next site, or the wounds get worse.` : `You are leaving with ${names.en}. Without a medical kit, the wounds will be worse by the next site.`, end.kit ? `आप ${names.hi} और बिना खुली मेडिकल किट के साथ जा रहे हैं। अगली जगह से पहले उसे इस्तेमाल करें, वरना घाव बिगड़ेंगे।` : `आप ${names.hi} के साथ जा रहे हैं। मेडिकल किट के बिना अगली जगह तक घाव बिगड़ जाएँगे।`) });
  }
  const big = r.losses[0];
  if (big && big.amount >= 15) {
    const what: Record<LossCause, L> = {
      hazard: fill('deep water or mud', 'गहरे पानी या कीचड़'), zone: fill('fire, cables or glass you walked through', 'आग, तारों या काँच के बीच चलने'), debris: fill('falling debris', 'गिरते मलबे'),
      fall: fill('falls', 'गिरने'), injury: fill('untreated wounds', 'बिना इलाज के घावों'), neglect: fill('hunger, thirst or exhaustion', 'भूख, प्यास या थकान'),
    };
    lines.push({ weight: 6, text: fill(`${big.amount} health went to ${what[big.cause].en}, not to any decision. Watch where you stand.`, `${big.amount} स्वास्थ्य ${what[big.cause].hi} से गया, किसी फ़ैसले से नहीं। ध्यान दें कि आप कहाँ खड़े हैं।`) });
  }
  if (r.seconds > r.par * 1.5) lines.push({ weight: 5, text: fill(`You took ${r.seconds} seconds. ${r.par} would have been enough.`, `आपने ${r.seconds} सेकंड लिए। ${r.par} काफ़ी थे।`) });
  if (r.grade === 'excellent') lines.push({ weight: 7, text: fill(`${r.health} health left and no wasted choices. I would not have predicted that.`, `${r.health} स्वास्थ्य बचा और कोई फ़ैसला बेकार नहीं गया। मैंने इसका अनुमान नहीं लगाया था।`) });
  if (!lines.length) lines.push({ weight: 1, text: fill(`You survived with ${r.health} health. Adequate.`, `आप ${r.health} स्वास्थ्य के साथ बच गए। पर्याप्त।`) });
  return lines.sort((a, b) => b.weight - a.weight).slice(0, 3).map((l) => l.text);
}

export function buildReport(cfg: ScenarioConfig, run: RunLog, end: { seconds: number; health: number; energy: number; hydration: number; food: number; injuries: Injury[]; inventory: Partial<Record<ItemId, number>> }): Report {
  const seconds = Math.round(end.seconds);
  const par = PAR[cfg.id] ?? 150;
  // Each choice counts by where it lies between the worst and the best the player could have done.
  const scores = run.choices.map((c) => (c.best.value - c.worst < 1 ? 1 : clamp((c.value - c.worst) / (c.best.value - c.worst))));
  const available = cfg.objects.filter((o) => o.kind === 'item').length;
  const collected = (Object.keys(ITEMS) as ItemId[]).flatMap((id) => Array<ItemId>(Math.max(0, (end.inventory[id] ?? 0) - (run.start.items[id] ?? 0))).fill(id));
  const fresh = run.injuries.length;
  const parts: Report['parts'] = [
    // No decisions, no points for them: the rest then counts for the whole rating.
    ...(scores.length ? [{ key: 'decisions' as const, weight: 40, value: scores.reduce((a, b) => a + b, 0) / scores.length }] : []),
    { key: 'survival', weight: 25, value: clamp(end.health / 100) },
    { key: 'time', weight: 12, value: clamp(1 - Math.max(0, seconds - par) / (par * 1.5)) },
    { key: 'resources', weight: 13, value: 0.5 * clamp((end.food + end.hydration + end.energy) / 270) + 0.5 * (available ? clamp(collected.length / Math.max(1, available * 0.7)) : 1) },
    { key: 'injuries', weight: 10, value: clamp(1 - fresh * 0.4 - Math.max(0, end.injuries.length - fresh) * 0.2) },
  ];
  const rating = Math.round((parts.reduce((s, p) => s + p.value * p.weight, 0) / parts.reduce((s, p) => s + p.weight, 0)) * 100);
  const losses = (Object.entries(run.losses) as [LossCause, number][]).map(([cause, n]) => ({ cause, amount: Math.round(n) })).filter((l) => l.amount > 0).sort((a, b) => b.amount - a.amount);
  const base: Omit<Report, 'orion'> = {
    mission: cfg.mission, rating, grade: gradeOf(rating), parts, seconds, par, health: Math.round(end.health),
    healthLost: losses.reduce((s, l) => s + l.amount, 0) + run.choices.reduce((s, c) => s + Math.max(0, -(c.outcome.effects.health ?? 0)), 0),
    losses, injuries: end.injuries, collected,
    decisions: run.choices.map((c) => ({ title: c.decision.title, chosen: c.option.label, happened: c.outcome.text, verdict: verdictOf(c), effects: c.outcome.effects, seconds: c.seconds, risk: riskOf(c), better: betterThan(c) })),
  };
  return { ...base, orion: orionSays(base, run.choices, { kit: !!end.inventory.medkit }) };
}
