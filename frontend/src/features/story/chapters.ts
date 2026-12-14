import type { L } from '../../locales/i18n';
import type { DictKey } from '../../locales/en';

export type ChapterId = 'prologue' | 'flood' | 'earthquake' | 'landslide' | 'facility' | 'ending' | 'complete';

export interface ChapterDef {
  id: ChapterId;
  titleKey: DictKey;
  /** Scenario played in this chapter (Disaster Engine id). */
  scenario?: string;
  mission: L;
  code: string;
  next: ChapterId;
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 'prologue',
    titleKey: 'chapter.prologue',
    scenario: 'crashsite',
    code: 'MISSION 001',
    mission: { en: 'Wake up and survive', hi: 'जागो और ज़िंदा रहो' },
    next: 'flood',
  },
  {
    id: 'flood',
    titleKey: 'chapter.flood',
    scenario: 'flood',
    code: 'MISSION 002',
    mission: { en: 'Reach the emergency safe zone', hi: 'आपातकालीन सुरक्षित क्षेत्र तक पहुँचें' },
    next: 'earthquake',
  },
  {
    id: 'earthquake',
    titleKey: 'chapter.earthquake',
    scenario: 'earthquake',
    code: 'MISSION 003',
    mission: { en: 'Reach the abandoned research facility', hi: 'छोड़े गए अनुसंधान केंद्र तक पहुँचें' },
    next: 'landslide',
  },
  {
    id: 'landslide',
    titleKey: 'chapter.landslide',
    scenario: 'landslide',
    code: 'MISSION 004',
    mission: { en: 'Reach the hidden AI facility', hi: 'छिपे हुए AI केंद्र तक पहुँचें' },
    next: 'facility',
  },
  {
    id: 'facility',
    titleKey: 'chapter.facility',
    scenario: 'facility',
    code: 'MISSION 005',
    mission: { en: 'Find the truth at the core', hi: 'कोर में सच्चाई खोजें' },
    next: 'ending',
  },
  {
    id: 'ending',
    titleKey: 'chapter.ending',
    code: 'FINAL',
    mission: { en: 'Make the first choice', hi: 'पहला फ़ैसला करें' },
    next: 'complete',
  },
  {
    id: 'complete',
    titleKey: 'chapter.complete',
    code: 'END',
    mission: { en: 'The story is complete', hi: 'कहानी पूरी हुई' },
    next: 'complete',
  },
];

export const CHAPTER_MAP = Object.fromEntries(CHAPTERS.map((c) => [c.id, c])) as Record<ChapterId, ChapterDef>;
export const CHAPTER_ORDER: ChapterId[] = CHAPTERS.map((c) => c.id);

export function chapterIndex(id: ChapterId) {
  return CHAPTER_ORDER.indexOf(id);
}
