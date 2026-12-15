/**
 * What choices do to the survivor: injuries that stay until treated, hunger, and the value of one outcome
 * against another. Pure rules, no randomness: the same situation always gives the same result.
 */
import type { L } from '../../locales/i18n';
import type { Condition, Decision, DecisionOption, Outcome } from './types';

export type InjuryId = 'cut' | 'leg' | 'burn' | 'lungs';
export interface Injury {
  id: InjuryId;
  /** Scenario it happened in. */
  from: string;
  /** Carried into another mission without treatment. */
  worse?: boolean;
}

export const INJURIES: Record<InjuryId, { name: L; /** Inside a sentence. */ phrase: L; effect: L; worse: L }> = {
  cut: {
    name: { en: 'Cut hand', hi: 'कटा हुआ हाथ' },
    phrase: { en: 'a cut hand', hi: 'कटा हुआ हाथ' },
    effect: { en: 'Bleeds slowly. Gripping and lifting hurt.', hi: 'धीरे-धीरे ख़ून बहता है। पकड़ना और उठाना दर्दनाक है।' },
    worse: { en: 'Infected. Bleeds faster.', hi: 'संक्रमित। ख़ून तेज़ी से बहता है।' },
  },
  leg: {
    name: { en: 'Sprained leg', hi: 'मोच वाला पैर' },
    phrase: { en: 'a sprained leg', hi: 'पैर की मोच' },
    effect: { en: 'Slower, and no sprinting or jumping.', hi: 'चाल धीमी, दौड़ना और कूदना बंद।' },
    worse: { en: 'Swollen. Slower still.', hi: 'सूजा हुआ। चाल और धीमी।' },
  },
  burn: {
    name: { en: 'Burn', hi: 'जलने का घाव' },
    phrase: { en: 'a burn', hi: 'जलने का घाव' },
    effect: { en: 'You lose water twice as fast.', hi: 'शरीर से पानी दोगुनी तेज़ी से घटता है।' },
    worse: { en: 'Blistered. Water loss tripled.', hi: 'छाले पड़ गए। पानी तीन गुना तेज़ी से घटता है।' },
  },
  lungs: {
    name: { en: 'Damaged lungs', hi: 'फेफड़ों को नुक़सान' },
    phrase: { en: 'damaged lungs', hi: 'फेफड़ों का नुक़सान' },
    effect: { en: 'Stamina returns at half speed.', hi: 'दम आधी गति से लौटता है।' },
    worse: { en: 'Coughing. Stamina barely returns.', hi: 'खाँसी। दम मुश्किल से लौटता है।' },
  },
};

export interface Handicap {
  pace: number;
  sprint: boolean;
  /** Health lost per second. */
  bleed: number;
  thirst: number;
  /** How fast stamina comes back. */
  breath: number;
}

export function handicap(list: Injury[]): Handicap {
  const of = (id: InjuryId) => list.find((i) => i.id === id);
  const [cut, leg, burn, lungs] = [of('cut'), of('leg'), of('burn'), of('lungs')];
  return {
    pace: leg ? (leg.worse ? 0.7 : 0.82) : 1,
    sprint: !leg,
    bleed: cut ? (cut.worse ? 0.14 : 0.07) : 0,
    thirst: burn ? (burn.worse ? 3 : 2) : 1,
    breath: lungs ? (lungs.worse ? 0.3 : 0.5) : 1,
  };
}

/** What a long walk to the next mission costs. Untreated injuries get worse once. */
export const TRAVEL = { food: -14, hydration: -10, perInjury: -5 };

export interface Factor {
  text: L;
  ok: boolean;
}
const ITEM_FACTOR = (name: L): L => ({ en: name.en, hi: name.hi });

/** The things an option depends on, in words, with whether they hold right now. */
export function factors(c: Condition | undefined, now: { stamina: number; health: number; energy: number; hazard: number; injuries: Injury[]; has: (item: string) => boolean }, itemName: (id: string) => L): Factor[] {
  if (!c) return [];
  const out: Factor[] = [];
  if (c.minStamina !== undefined) out.push({ text: { en: `Stamina ${c.minStamina}+`, hi: `दम ${c.minStamina}+` }, ok: now.stamina >= c.minStamina });
  if (c.minHealth !== undefined) out.push({ text: { en: `Health ${c.minHealth}+`, hi: `स्वास्थ्य ${c.minHealth}+` }, ok: now.health >= c.minHealth });
  if (c.minEnergy !== undefined) out.push({ text: { en: `Energy ${c.minEnergy}+`, hi: `ऊर्जा ${c.minEnergy}+` }, ok: now.energy >= c.minEnergy });
  if (c.maxHazard !== undefined) out.push({ text: { en: 'Danger still low', hi: 'ख़तरा अभी कम' }, ok: now.hazard <= c.maxHazard });
  for (const i of c.items ?? []) out.push({ text: ITEM_FACTOR(itemName(i)), ok: now.has(i) });
  for (const i of c.notInjured ?? []) {
    const sound: Record<InjuryId, L> = { cut: { en: 'Both hands', hi: 'दोनों हाथ ठीक' }, leg: { en: 'Sound legs', hi: 'पैर ठीक' }, burn: { en: 'No burns', hi: 'जलन नहीं' }, lungs: { en: 'Clear lungs', hi: 'साँस ठीक' } };
    out.push({ text: sound[i], ok: !now.injuries.some((x) => x.id === i) });
  }
  return out;
}

/** Seconds an option takes with a given outcome. */
export const secondsFor = (o: Pick<DecisionOption, 'time'>, oc: Outcome) => (o.time ?? 0) + (oc.effects.time ?? 0);

/** How good an outcome is for the survivor. Only used to compare the options of one decision. */
export function worth(o: Pick<DecisionOption, 'time'>, oc: Outcome) {
  const e = oc.effects;
  return (
    { good: 40, risky: 12, bad: -12 }[oc.quality] +
    (e.health ?? 0) +
    (e.energy ?? 0) * 0.3 +
    (e.hydration ?? 0) * 0.2 +
    (e.items?.length ?? 0) * 8 -
    (e.removeItems?.length ?? 0) * 3 -
    (e.injuries?.length ?? 0) * 12 -
    secondsFor(o, oc) * 0.35 -
    (e.hazard ?? 0) * 0.5
  );
}

/** Closing a dialog without doing anything isn't a decision worth judging. */
export const isStepBack = (oc: Outcome) => oc.quality === 'risky' && Object.keys(oc.effects).length === 0;

export interface Choice {
  decision: Decision;
  option: DecisionOption;
  outcome: Outcome;
  seconds: number;
  value: number;
  /** The best option that was open to the player in the same situation. */
  best: { option: DecisionOption; outcome: Outcome; seconds: number; value: number };
  worst: number;
  /** Elapsed seconds, and the survivor's condition when choosing. */
  at: number;
  stamina: number;
  followedOrion: boolean | null;
}

/** Judges a choice against everything else the player could have done at that moment. */
export function judge(d: Decision, option: DecisionOption, outcomeOf: (o: DecisionOption) => Outcome, open: (o: DecisionOption) => boolean, at: number, stamina: number): Choice {
  const rated = d.options.filter((o) => o === option || open(o)).map((o) => ({ option: o, outcome: outcomeOf(o), seconds: secondsFor(o, outcomeOf(o)), value: worth(o, outcomeOf(o)) }));
  const mine = rated.find((r) => r.option === option)!;
  const others = rated.filter((r) => !isStepBack(r.outcome));
  const best = others.reduce((a, b) => (b.value > a.value ? b : a), mine);
  return { decision: d, ...mine, best, worst: Math.min(...rated.map((r) => r.value)), at, stamina, followedOrion: d.orion ? d.orion.optionId === option.id : null };
}
