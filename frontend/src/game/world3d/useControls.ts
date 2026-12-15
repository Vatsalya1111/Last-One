import { useEffect, useRef, type RefObject } from 'react';
import { input, pointer, releaseKeys, releasePointer, useWorld, view } from './state';

const HOLD: Record<string, 'forward' | 'back' | 'left' | 'right' | 'sprint'> = {
  KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', ShiftLeft: 'sprint', ShiftRight: 'sprint',
};

const look = (dx: number, dy: number, k: number) => {
  view.yaw -= dx * k;
  view.pitch = Math.min(1.25, Math.max(-0.7, view.pitch + dy * k));
};

/** Keyboard, mouse look (pointer lock, or dragging where locking isn't possible) and zoom. */
export function useControls(area: RefObject<HTMLElement | null>, onPause: () => void, ownsEscape = true, enabled = true) {
  const pause = useRef(onPause);
  useEffect(() => {
    pause.current = onPause;
  });
  useEffect(() => {
    const el = area.current;
    if (!el || !enabled) return;
    const ui = useWorld.getState;
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (ownsEscape && !e.repeat && ui().ready) pause.current();
        return;
      }
      const typing = document.activeElement?.tagName;
      if (typing === 'INPUT' || typing === 'TEXTAREA') return;
      if (ui().paused || e.ctrlKey || e.metaKey || e.altKey) return;
      const hold = HOLD[e.code];
      if (hold) input[hold] = true;
      else if (e.code === 'Space') {
        if (!e.repeat) input.jump = 0.12;
      } else if (e.repeat) return;
      else if (e.code === 'KeyC') input.crouch = !input.crouch;
      else if (e.code === 'KeyX') input.walk = !input.walk;
      else if (e.code === 'KeyE') input.interact = true;
      else return;
      e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      const hold = HOLD[e.code];
      if (hold) input[hold] = false;
    };
    let dragging = false;
    const locked = () => document.pointerLockElement === el;
    const pointerDown = (e: PointerEvent) => {
      if (ui().paused) return;
      dragging = true;
      // Refused in some embedded browsers; dragging still turns the camera there.
      if (e.pointerType === 'mouse' && !locked()) void Promise.resolve(el.requestPointerLock()).catch(() => undefined);
    };
    const pointerUp = () => (dragging = false);
    const move = (e: PointerEvent) => {
      if (ui().paused) return;
      if (locked()) look(e.movementX, e.movementY, 0.0022);
      else if (dragging) look(e.movementX, e.movementY, 0.005);
    };
    const wheel = (e: WheelEvent) => {
      if (ui().paused) return;
      e.preventDefault();
      view.distance = Math.min(7, Math.max(1.6, view.distance * Math.exp(e.deltaY * 0.0012)));
    };
    // The browser uses Escape to release the pointer and doesn't report the key, so pause then.
    let wasLocked = false;
    const lockChange = () => {
      if (wasLocked && !locked() && !pointer.expected && !ui().paused) pause.current();
      pointer.expected = false;
      wasLocked = locked();
    };
    const blur = () => {
      releaseKeys();
      dragging = false;
    };
    const unsubscribe = useWorld.subscribe((s, prev) => {
      if (s.paused && !prev.paused) {
        blur();
        releasePointer();
      }
    });
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    window.addEventListener('pointerup', pointerUp);
    window.addEventListener('pointermove', move);
    el.addEventListener('pointerdown', pointerDown);
    el.addEventListener('wheel', wheel, { passive: false });
    document.addEventListener('pointerlockchange', lockChange);
    return () => {
      unsubscribe();
      blur();
      releasePointer();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      window.removeEventListener('pointerup', pointerUp);
      window.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', pointerDown);
      el.removeEventListener('wheel', wheel);
      document.removeEventListener('pointerlockchange', lockChange);
    };
  }, [area, ownsEscape, enabled]);
}
