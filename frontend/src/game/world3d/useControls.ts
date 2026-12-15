import { useEffect, useRef, type RefObject } from 'react';
import { useSettings } from '../../store/settingsStore';
import { TURN, turnView } from './motion';
import { PRESS, input, pointer, releaseKeys, releasePointer, useWorld, view } from './state';

const HOLD: Record<string, 'forward' | 'back' | 'left' | 'right' | 'sprint'> = {
  KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back', KeyA: 'left', KeyD: 'right', ShiftLeft: 'sprint', ShiftRight: 'sprint',
};

/**
 * Keyboard, mouse look and zoom, the same in every 3D mission. The pointer is captured on the first click and
 * taken back by itself after every dialog, so a decision never leaves the player without a camera.
 * While it is captured there is no cursor to click the prompt with, so a click does what E does.
 * Where the browser refuses to capture it, the camera still follows the mouse, and keeps turning while the
 * cursor rests at the left or right edge. The left and right arrow keys turn as well, for laptops whose
 * touchpad switches off while keys are held.
 */
export function useControls(area: RefObject<HTMLElement | null>, onPause: () => void, ownsEscape = true, enabled = true) {
  const pause = useRef(onPause);
  useEffect(() => {
    pause.current = onPause;
  });
  useEffect(() => {
    const el = area.current;
    if (!el || !enabled) return;
    const ui = useWorld.getState;
    /** Direction the arrow keys and the screen edge turn the camera: 1 is left. */
    let keyTurn = 0;
    let edgeTurn = 0;
    const down = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        if (ownsEscape && !e.repeat && ui().ready) pause.current();
        return;
      }
      const typing = document.activeElement?.tagName;
      if (typing === 'INPUT' || typing === 'TEXTAREA') return;
      if (ui().paused || e.ctrlKey || e.metaKey || e.altKey) return;
      // After Escape the browser only gives the mouse back once the player does something.
      if (!e.repeat && !refused) capture();
      const hold = HOLD[e.code];
      if (hold) input[hold] = true;
      else if (e.code === 'ArrowLeft') keyTurn = 1;
      else if (e.code === 'ArrowRight') keyTurn = -1;
      else if (e.code === 'Space') {
        if (!e.repeat) input.jump = 0.12;
      } else if (e.repeat) return;
      else if (e.code === 'KeyC') input.crouch = !input.crouch;
      else if (e.code === 'KeyX') input.walk = !input.walk;
      else if (e.code === 'KeyE') input.interact = PRESS;
      else return;
      e.preventDefault();
    };
    const up = (e: KeyboardEvent) => {
      const hold = HOLD[e.code];
      if (hold) input[hold] = false;
      if (e.code === (keyTurn > 0 ? 'ArrowLeft' : 'ArrowRight')) keyTurn = 0;
    };
    // The first movement after capturing can be the jump of the cursor to the middle of the screen.
    let settle = false;
    const locked = () => document.pointerLockElement === el;
    /** This browser doesn't capture the mouse even when the player clicks. */
    let refused = false;
    let again = 0;
    const capture = (clicked = false) => {
      clearTimeout(again);
      if (locked() || ui().paused || pointer.free || !ui().ready || !document.hasFocus() || !matchMedia('(any-pointer: fine)').matches) return;
      // Raw mouse input has no system acceleration; not every browser offers it. Refused in some embedded browsers.
      const ask = (o?: object) => Promise.resolve((el.requestPointerLock as (o?: object) => Promise<void> | void).call(el, o));
      void ask({ unadjustedMovement: true })
        .catch(() => ask())
        .catch(() => {
          if (clicked) refused = true;
          // Chrome refuses for about a second after Escape.
          else if (!refused) again = window.setTimeout(retry, 1300);
        });
    };
    let retries = 0;
    const retry = () => {
      if (retries++ < 2) capture();
    };
    pointer.capture = () => {
      retries = 0;
      capture();
    };
    const pointerDown = (e: PointerEvent) => {
      if (ui().paused) return;
      if (e.pointerType !== 'mouse') return;
      if (e.button === 0 && (locked() || refused)) input.interact = PRESS;
      capture(true);
    };
    const move = (e: PointerEvent) => {
      if (ui().paused || e.pointerType === 'touch') return;
      // The cursor can't leave the window, so resting at its edge goes on turning.
      const margin = innerWidth * 0.035;
      edgeTurn = locked() ? 0 : e.clientX < margin ? 1 : e.clientX > innerWidth - margin ? -1 : 0;
      if (settle) {
        settle = false;
        return;
      }
      const { mouseSpeed, invertY } = useSettings.getState();
      Object.assign(view, turnView(view, e.movementX, e.movementY, { speed: mouseSpeed, invertY }));
    };
    const leave = () => {
      edgeTurn = 0;
      settle = true;
    };
    let raf = 0;
    let last = performance.now();
    const spin = (now: number) => {
      raf = requestAnimationFrame(spin);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const turn = keyTurn || edgeTurn;
      if (turn && !ui().paused) view.yaw += turn * TURN * useSettings.getState().mouseSpeed * dt;
    };
    raf = requestAnimationFrame(spin);
    const wheel = (e: WheelEvent) => {
      if (ui().paused) return;
      e.preventDefault();
      view.distance = Math.min(7, Math.max(1.6, view.distance * Math.exp(e.deltaY * 0.0012)));
    };
    // The browser uses Escape to release the pointer and doesn't report the key, so pause then.
    let wasLocked = false;
    const lockChange = () => {
      // Granted too late: a dialog has opened since, and it needs the cursor.
      if (locked() && (ui().paused || pointer.free)) {
        releasePointer();
        return;
      }
      if (wasLocked && !locked() && !pointer.expected && !ui().paused) pause.current();
      pointer.expected = false;
      if (locked() && !wasLocked) settle = true;
      wasLocked = locked();
      useWorld.setState({ captured: wasLocked });
    };
    const blur = () => {
      releaseKeys();
      keyTurn = edgeTurn = 0;
    };
    const unsubscribe = useWorld.subscribe((s, prev) => {
      if (s.paused && !prev.paused) {
        blur();
        releasePointer();
      }
      // Back from a dialog or menu, or the world has just appeared: take the mouse again.
      if ((!s.paused && prev.paused) || (s.ready && !prev.ready)) pointer.capture();
    });
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', blur);
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('pointermove', move);
    el.addEventListener('pointerdown', pointerDown);
    el.addEventListener('wheel', wheel, { passive: false });
    document.addEventListener('pointerlockchange', lockChange);
    return () => {
      unsubscribe();
      clearTimeout(again);
      pointer.capture = () => {};
      blur();
      releasePointer();
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', blur);
      document.documentElement.removeEventListener('pointerleave', leave);
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      el.removeEventListener('pointerdown', pointerDown);
      el.removeEventListener('wheel', wheel);
      document.removeEventListener('pointerlockchange', lockChange);
      useWorld.setState({ captured: false });
    };
  }, [area, ownsEscape, enabled]);
}
