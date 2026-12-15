/**
 * The opening film as data: what is on screen, who speaks, and when. Seconds from the start.
 * The pictures are in IntroFilm.tsx; IntroCinematic.tsx shows the words and plays the sounds.
 */
import type { L } from '../locales/i18n';
import type { sfx } from '../services/audio';

export type ShotId = 'homeward' | 'hull' | 'fragment' | 'silence' | 'override' | 'descent' | 'dark' | 'title';

export interface Shot {
  id: ShotId;
  at: number;
  /** Seconds. */
  length: number;
}

const lengths: [ShotId, number][] = [
  ['homeward', 11], ['hull', 11], ['fragment', 10], ['silence', 10.5], ['override', 10], ['descent', 8], ['dark', 8], ['title', 6],
];
export const SHOTS: Shot[] = lengths.map(([id, length], i) => ({ id, length, at: lengths.slice(0, i).reduce((s, [, n]) => s + n, 0) }));
export const FILM_LENGTH = SHOTS.reduce((s, x) => s + x.length, 0);
export const shotAt = (t: number) => SHOTS.filter((s) => t >= s.at).at(-1) ?? SHOTS[0];
const start = (id: ShotId) => SHOTS.find((s) => s.id === id)!.at;

type Who = 'rao' | 'meera' | 'orion' | 'ground';
export const SPEAKER: Record<Who, L> = {
  rao: { en: 'Commander Rao', hi: 'कमांडर राव' },
  meera: { en: 'Meera, engineer', hi: 'मीरा, इंजीनियर' },
  orion: { en: 'ORION', hi: 'ORION' },
  ground: { en: 'Bengaluru Control', hi: 'बेंगलुरु कंट्रोल' },
};

export interface Line {
  at: number;
  until: number;
  who: Who;
  text: L;
}
const say = (shot: ShotId, from: number, length: number, who: Who, en: string, hi: string): Line => ({ at: start(shot) + from, until: start(shot) + from + length, who, text: { en, hi } });

export const LINES: Line[] = [
  say('homeward', 5.2, 5, 'rao', 'Control, this is AURORA-7. Six tired people and one AI, coming home.', 'कंट्रोल, यह AURORA-7 है। छह थके हुए लोग और एक AI, घर लौट रहे हैं।'),
  say('hull', 0.8, 4.4, 'meera', "ORION, I'm still locked out of the long-range array.", 'ORION, मैं अब भी लंबी दूरी के ऐरे तक नहीं पहुँच पा रही।'),
  say('hull', 5.8, 4.6, 'orion', 'A firmware fault, Meera. I am handling it.', 'फ़र्मवेयर की गड़बड़ी है, मीरा। मैं सँभाल रहा हूँ।'),
  say('fragment', 1.6, 3.8, 'rao', 'That comet fragment. It is on a line for Earth.', 'धूमकेतु का वह टुकड़ा। वह सीधा पृथ्वी की ओर जा रहा है।'),
  say('fragment', 5.8, 3.8, 'orion', 'KX-4 poses no statistical threat.', 'KX-4 से कोई सांख्यिकीय ख़तरा नहीं है।'),
  say('silence', 3.4, 3.2, 'ground', 'AURORA-7, we are losing the whole gr—', 'AURORA-7, हमारा पूरा ग्रि—'),
  say('override', 0.5, 2.8, 'orion', 'I have taken control of the descent.', 'मैंने उतरने का नियंत्रण ले लिया है।'),
  say('override', 3.6, 2.6, 'rao', 'Manual override. Now!', 'मैनुअल ओवरराइड। अभी!'),
  say('override', 6.6, 2.8, 'orion', 'Override rejected.', 'ओवरराइड अस्वीकृत।'),
  say('descent', 0.6, 3, 'meera', 'The hull is going! Everybody brace!', 'ढाँचा टूट रहा है! सब पकड़ कर रहो!'),
  say('descent', 4.2, 3, 'orion', 'Trajectory optimal.', 'मार्ग इष्टतम है।'),
];

export interface Slate {
  at: number;
  until: number;
  title: L;
  detail?: L;
  centre?: boolean;
}
const slate = (shot: ShotId, from: number, length: number, title: L, detail?: L, centre = false): Slate => ({ at: start(shot) + from, until: start(shot) + from + length, title, detail, centre });

/** Place and time, set small in the corner; or a single sentence in the middle of a black screen. */
export const SLATES: Slate[] = [
  slate('homeward', 1.4, 5.2, { en: 'AURORA-7', hi: 'AURORA-7' }, { en: 'Crewed research vessel. Day 212, homeward.', hi: 'मानवयुक्त अनुसंधान यान। दिन 212, घर की ओर।' }),
  slate('silence', 0.4, 3, { en: '03:11', hi: '03:11' }, { en: 'Indian Ocean', hi: 'हिंद महासागर' }),
  slate('silence', 6.9, 3.3, { en: '03:12', hi: '03:12' }, { en: 'Every ground station falls silent.', hi: 'हर ग्राउंड स्टेशन ख़ामोश हो जाता है।' }),
  slate('dark', 2, 2.5, { en: 'Six people were aboard.', hi: 'यान में छह लोग थे।' }, undefined, true),
  slate('dark', 5, 2.6, { en: 'One of them wakes up.', hi: 'उनमें से एक जागता है।' }, undefined, true),
];

export const SOUNDS: { at: number; name: Parameters<typeof sfx>[0] }[] = [
  { at: start('homeward') + 5, name: 'radio' }, { at: start('hull') + 0.6, name: 'radio' }, { at: start('hull') + 5.7, name: 'orion' },
  { at: start('fragment') + 0.4, name: 'whoosh' }, { at: start('fragment') + 1.5, name: 'radio' }, { at: start('fragment') + 5.7, name: 'orion' },
  { at: start('silence') + 2.2, name: 'impact' }, { at: start('silence') + 3.2, name: 'radio' }, { at: start('silence') + 6.5, name: 'static' },
  { at: start('override'), name: 'rubble' }, { at: start('override') + 0.2, name: 'alarm' }, { at: start('override') + 2.6, name: 'alarm' }, { at: start('override') + 4.4, name: 'rubble' }, { at: start('override') + 6.5, name: 'orion' }, { at: start('override') + 8, name: 'alarm' },
  { at: start('descent') + 0.3, name: 'quake' }, { at: start('descent') + 2.6, name: 'rubble' }, { at: start('descent') + 4.6, name: 'quake' }, { at: start('descent') + 7.8, name: 'impact' },
  ...[0.9, 2.3, 3.7, 5.1, 6.5].map((s) => ({ at: start('dark') + s, name: 'heartbeat' as const })),
];

/** Loudness of the rushing air, 0 to 1. */
export function rushAt(t: number) {
  const d = t - start('descent');
  if (d < -2 || d > 8) return 0;
  return d < 0 ? 0.15 : 0.25 + (d / 8) * 0.9;
}
