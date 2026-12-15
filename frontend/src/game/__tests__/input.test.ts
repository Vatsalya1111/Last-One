import { act, createElement, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DisasterEngine } from '../engine/DisasterEngine';
import { getScenario } from '../disasters/registry';
import { useControls } from '../world3d/useControls';
import { nearestObject } from '../world3d/reach';
import { PRESS, input, pointer, releaseKeys, takePress, useWorld } from '../world3d/state';
import { useGame } from '../../store/gameStore';

(globalThis as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;

describe('pressing E', () => {
  beforeEach(releaseKeys);

  it('counts when pressed just before reaching something', () => {
    input.interact = PRESS;
    expect(takePress(false, false, 0.3)).toBe(false);
    expect(takePress(true, false, 0.016)).toBe(true);
    expect(takePress(true, false, 0.016)).toBe(false);
  });

  it('is forgotten after a moment with nothing in reach', () => {
    input.interact = PRESS;
    for (let t = 0; t < PRESS + 0.1; t += 0.1) takePress(false, false, 0.1);
    expect(takePress(true, false, 0.016)).toBe(false);
  });

  it('waits for the pick-up animation instead of being lost', () => {
    input.interact = PRESS;
    for (let i = 0; i < 20; i++) expect(takePress(true, true, 0.1)).toBe(false);
    expect(takePress(true, false, 0.016)).toBe(true);
  });
});

describe('what E reaches', () => {
  const flat = { surface: () => 0, views: undefined };
  const setup = () => {
    useGame.getState().resetAll();
    useGame.getState().newGame();
    const cfg = structuredClone(getScenario('crashsite'));
    const log = cfg.objects.find((o) => o.id === 'log_crew')!;
    const desk = cfg.objects.find((o) => o.id === 'console')!;
    Object.assign(desk, { x: log.x + 20, y: log.y });
    cfg.objects = [log, desk];
    return { e: new DisasterEngine(cfg), at: { x: log.x / 20, y: 0, z: log.y / 20 }, log, desk };
  };

  it('prefers something new over a log that has been read', () => {
    const { e, at, log } = setup();
    expect(nearestObject(e, flat, at)?.id).toBe('log_crew');
    useGame.getState().applyEffects({ discover: log.logId }, { silent: true });
    expect(nearestObject(e, flat, at)?.id).toBe('console');
  });

  it('still lets a read log be opened again, but not a decision that is made', () => {
    const { e, at, log } = setup();
    useGame.getState().applyEffects({ discover: log.logId, flags: ['decided:crashsite:activate'] }, { silent: true });
    expect(nearestObject(e, flat, at)?.id).toBe('log_crew');
  });
});

describe('the mouse', () => {
  let root: Root;
  let area: HTMLDivElement;
  let held: Element | null = null;
  let grant: 'now' | 'late' | 'refuse' = 'now';
  let pending: (() => void)[] = [];
  const asked = vi.fn();
  const change = () => document.dispatchEvent(new Event('pointerlockchange'));

  beforeEach(async () => {
    held = null;
    pending = [];
    grant = 'now';
    asked.mockClear();
    releaseKeys();
    Object.assign(pointer, { expected: false, free: false });
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    Object.defineProperty(document, 'pointerLockElement', { configurable: true, get: () => held });
    document.exitPointerLock = () => {
      held = null;
      change();
    };
    useWorld.setState({ ready: true, paused: false, captured: false });
    const host = document.body.appendChild(document.createElement('div'));
    root = createRoot(host);
    function Area() {
      const ref = useRef<HTMLDivElement>(null);
      useControls(ref, () => useWorld.setState({ paused: true }), false);
      return createElement('div', { ref });
    }
    await act(async () => root.render(createElement(Area)));
    area = host.firstElementChild as HTMLDivElement;
    area.requestPointerLock = (() => {
      asked();
      if (grant === 'refuse') return Promise.reject(new Error('refused'));
      return new Promise<void>((done) => {
        const give = () => {
          held = area;
          change();
          done();
        };
        if (grant === 'late') pending.push(give);
        else give();
      });
    }) as typeof area.requestPointerLock;
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });
  const click = () => {
    const e = new MouseEvent('pointerdown', { button: 0, bubbles: true });
    Object.defineProperty(e, 'pointerType', { value: 'mouse' });
    area.dispatchEvent(e);
  };

  it('is captured by the first click, and the next click does what E does', () => {
    click();
    expect(held).toBe(area);
    expect(input.interact).toBe(0);
    click();
    expect(input.interact).toBe(PRESS);
  });

  it('is never kept behind a dialog that opened while the browser was still answering', () => {
    grant = 'late';
    pointer.capture();
    useWorld.setState({ paused: true });
    pending.forEach((give) => give());
    expect(held).toBeNull();
    grant = 'now';
    useWorld.setState({ paused: false });
    expect(held).toBe(area);
  });

  it('comes back after Escape, though the browser refuses at first', async () => {
    click();
    held = null;
    change();
    expect(useWorld.getState().paused).toBe(true);
    grant = 'refuse';
    useWorld.setState({ paused: false });
    await vi.advanceTimersByTimeAsync(100);
    expect(held).toBeNull();
    grant = 'now';
    await vi.advanceTimersByTimeAsync(1400);
    expect(held).toBe(area);
  });

  it('comes back on the next key press', async () => {
    grant = 'refuse';
    pointer.capture();
    await vi.advanceTimersByTimeAsync(5000);
    grant = 'now';
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    expect(held).toBe(area);
  });

  it('stays with the interface while the player talks to ORION', () => {
    pointer.free = true;
    pointer.capture();
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
    expect(asked).not.toHaveBeenCalled();
  });

  it('lets clicks use things where the browser never captures it', async () => {
    grant = 'refuse';
    click();
    await vi.advanceTimersByTimeAsync(50);
    expect(input.interact).toBe(0);
    click();
    expect(input.interact).toBe(PRESS);
  });
});
