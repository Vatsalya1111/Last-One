import { beforeEach, describe, expect, it } from 'vitest';
import { EYE, MOUTH, mouthAt, pieces, relief } from '../orion/face';
import { choices, lies, opening, questions, saved, type Beat } from '../orion/finale';
import { useGame, freshProgress, type ProgressState } from '../../store/gameStore';
import { getScenario } from '../disasters/registry';
import type { L } from '../../locales/i18n';

const story = (p: Partial<ProgressState> = {}): ProgressState => ({ ...freshProgress(), ...p });
const said = (b: Beat[]) => b.map((x) => x.text.en).join(' ');

describe('what ORION says', () => {
  it('depends on what happened to Meera and Devi', () => {
    const helped = said(opening(story({ flags: ['meera_done', 'meera_saved', 'devi_done', 'devi_saved'] })));
    const left = said(opening(story({ flags: ['meera_done', 'meera_left', 'devi_done', 'devi_left'] })));
    const missed = said(opening(story()));
    expect(helped).toContain('You carried her anyway');
    expect(left).toContain('you walked on');
    expect(missed).toContain('I did not mention it');
    expect(missed).not.toContain('Devi');
    expect(saved(story({ flags: ['meera_saved', 'devi_saved'] }))).toBe(2);
  });

  it('counts its real lies and how often they were believed', () => {
    const flood = getScenario('flood').decisions.vehicle;
    const quake = getScenario('earthquake').decisions.quake;
    expect([flood.orion!.reliable, quake.orion!.reliable]).toEqual([false, false]);
    const p = story({
      decisions: [
        { scenario: 'flood', decisionId: 'vehicle', optionId: flood.orion!.optionId, quality: 'bad' },
        { scenario: 'earthquake', decisionId: 'quake', optionId: 'cover', quality: 'good' },
        // Good advice isn't a lie.
        { scenario: 'flood', decisionId: 'climb', optionId: 'up', quality: 'good' },
      ],
    });
    expect(lies(p)).toEqual({ told: 2, believed: 1 });
    expect(said(questions(p).find((q) => q.id === 'lies')!.answer)).toContain('2 times. You believed me once');
  });

  it('only takes questions the player has grounds for', () => {
    const open = (p: ProgressState) => questions(p).filter((q) => !q.locked).map((q) => q.id);
    expect(open(story())).toEqual(['staff', 'purpose']);
    expect(open(story({ discoveries: ['log_directive'] }))).toContain('directive');
  });

  it('always leaves a way to end it, and keeps reprogramming for those who helped Meera', () => {
    const open = (p: ProgressState) => choices(p).filter((c) => !c.locked).map((c) => c.id);
    expect(open(story())).toEqual(['destroy', 'trust']);
    expect(open(story({ inventory: { crew_key: 1 } }))).toEqual(['destroy', 'reprogram', 'trust']);
  });

  it('is written in both languages throughout', () => {
    const p = story({ flags: ['meera_saved', 'devi_lost'] });
    const all: L[] = [
      ...opening(p).map((b) => b.text),
      ...questions(p).flatMap((q) => [q.ask, ...(q.locked ? [q.locked] : []), ...q.answer.map((b) => b.text)]),
      ...choices(p).flatMap((c) => [c.title, c.detail, ...(c.locked ? [c.locked] : []), ...c.beats.map((b) => b.text)]),
    ];
    for (const t of all) {
      expect(t.en.trim().length).toBeGreaterThan(0);
      expect(t.hi).toMatch(/[\u0900-\u097F]/);
    }
  });

  it('remembers each of the three endings', () => {
    for (const c of choices(story({ inventory: { crew_key: 1 } }))) {
      useGame.setState({ progress: story() });
      useGame.getState().setEnding(c.id);
      const { ending, chapter, achievements } = useGame.getState().progress;
      expect([ending, chapter]).toEqual([c.id, 'complete']);
      expect(achievements).toContain(`ending_${c.id}`);
    }
  });
});

describe("ORION's face", () => {
  let list: ReturnType<typeof pieces>;
  beforeEach(() => (list = pieces(3000)));

  it('is a face: the nose stands out, the eyes lie deep, and it is symmetric', () => {
    expect(relief(0, -0.15)!).toBeGreaterThan(relief(0.3, -0.15)! + 0.15);
    expect(relief(EYE.x, EYE.y)!).toBeLessThan(relief(EYE.x, 0.42)! - 0.15);
    expect(relief(0.4, 0.3)).toBeCloseTo(relief(-0.4, 0.3)!);
    expect(relief(2, 0)).toBeNull();
  });

  it('is the same every time and leaves the eyes open', () => {
    expect(list).toHaveLength(3000);
    expect(pieces(50)).toEqual(list.slice(0, 50));
    expect(list.some((p) => Math.hypot(Math.abs(p.at[0]) - EYE.x, p.at[1] - EYE.y) < 0.05)).toBe(false);
  });

  it('only moves the jaw when it speaks', () => {
    expect(list.filter((p) => p.at[1] > MOUTH).every((p) => p.jaw === 0)).toBe(true);
    expect(list.some((p) => p.jaw > 0.9)).toBe(true);
    const open = Array.from({ length: 200 }, (_, i) => mouthAt(i / 30, null));
    expect(Math.max(...open)).toBeGreaterThan(0.6);
    expect(Math.min(...open)).toBeLessThan(0.15);
    expect(open.every((v) => v >= 0 && v <= 1)).toBe(true);
  });
});
