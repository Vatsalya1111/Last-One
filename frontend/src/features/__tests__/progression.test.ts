/** Player progression and the scripted ORION brain. */
import { beforeEach, describe, expect, it } from 'vitest';
import { levelFor, useGame, xpForLevel } from '../../store/gameStore';
import { orionReply, stageFor } from '../ai/orionBrain';
import { getScenario } from '../../game/disasters/registry';
import { prog, resetPlayer } from '../../test/helpers';

beforeEach(resetPlayer);

describe('levels', () => {
  it('follows the 100·n·(n−1) XP curve', () => {
    expect(levelFor(0)).toBe(1);
    expect(xpForLevel(2)).toBe(200);
    expect(levelFor(199)).toBe(1);
    expect(levelFor(200)).toBe(2);
    expect(levelFor(xpForLevel(6))).toBe(6);
  });
});

describe('items and store', () => {
  it('buys with credits and refuses when short', () => {
    expect(prog().credits).toBe(50);
    expect(useGame.getState().buyItem('ration')).toBe(true);
    expect(prog().credits).toBe(25);
    expect(prog().inventory.ration).toBe(1);
    expect(useGame.getState().buyItem('medkit')).toBe(false);
    expect(prog().credits).toBe(25);
  });

  it('using a medkit heals and consumes it', () => {
    useGame.getState().applyEffects({ health: -50, items: ['medkit'] }, { silent: true });
    expect(useGame.getState().useItem('medkit')).toBe(true);
    expect(prog().health).toBe(85);
    expect(prog().inventory.medkit).toBeUndefined();
  });

  it('clamps health and energy to 0–100', () => {
    useGame.getState().applyEffects({ health: 500, energy: -500 }, { silent: true });
    expect(prog().health).toBe(100);
    expect(prog().energy).toBe(0);
  });
});

describe('quests and achievements', () => {
  it('auto-completes Quest 001 when a medkit is found', () => {
    useGame.getState().applyEffects({ items: ['medkit'] }, { silent: true });
    useGame.getState().evaluate();
    expect(prog().questsDone).toContain('q_medkit');
  });

  it('newGame keeps achievements but resets the rest', () => {
    useGame.setState({ progress: { ...prog(), achievements: ['skeptic'], xp: 900, chapter: 'flood' } });
    useGame.getState().newGame();
    expect(prog().achievements).toContain('skeptic');
    expect(prog().xp).toBe(0);
    expect(prog().chapter).toBe('prologue');
  });
});

describe('scripted ORION', () => {
  const ask = (msg: string, lang: 'en' | 'hi' = 'en', scenario = 'crashsite') =>
    orionReply(msg, { lang, progress: prog(), knowledge: getScenario(scenario).orion, hazard: 0, hazardActive: false, turn: 0 });

  it('changes stage with the story and with suspicion', () => {
    expect(stageFor('prologue', 0)).toBe('early');
    expect(stageFor('ending', 0)).toBe('revealed');
    expect(stageFor('earthquake', 0)).not.toBe('early');
  });

  it('answers scenario questions in English', () => {
    const r = ask('What happened to the crew?');
    expect(r.text.length).toBeGreaterThan(10);
    expect(r.text).toMatch(/[A-Za-z]/);
  });

  it('answers in Hindi', () => {
    const r = ask('क्रू का क्या हुआ?', 'hi');
    expect(r.text).toMatch(/[ऀ-ॿ]/);
  });

  it('distinguishes "where are we" from "where should I go"', () => {
    expect(ask('where are we').text).not.toBe(ask('where should I go next').text);
  });

  it('always replies, even to nonsense', () => {
    expect(ask('qwzx plorb').text.length).toBeGreaterThan(0);
  });
});
