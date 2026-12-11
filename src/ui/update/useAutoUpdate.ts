import { useEffect, useRef } from 'react';
import { checkForUpdate, installIfIdle } from '../../app/updater';
import { inTauri } from '../../platform/window';

const FIRST_CHECK_MS = 30_000;
const CHECK_EVERY_MS = 30 * 60_000;
const IDLE_POLL_MS = 30_000;
const INPUT_EVENTS = ['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart'] as const;

/**
 * Self-update (dashboard window only, so there's one per app): checks GitHub
 * Releases shortly after launch and every 30 minutes, downloads in the
 * background, and installs + restarts once nobody is using the app.
 */
export function useAutoUpdate(): void {
  const lastInput = useRef(Date.now());

  useEffect(() => {
    if (!inTauri() || import.meta.env.DEV) return;
    const onInput = (): void => {
      lastInput.current = Date.now();
    };
    for (const e of INPUT_EVENTS) window.addEventListener(e, onInput, { passive: true, capture: true });
    const first = setTimeout(() => void checkForUpdate(), FIRST_CHECK_MS);
    const checks = setInterval(() => void checkForUpdate(), CHECK_EVERY_MS);
    const installs = setInterval(() => void installIfIdle(lastInput.current), IDLE_POLL_MS);
    return () => {
      for (const e of INPUT_EVENTS) window.removeEventListener(e, onInput, { capture: true });
      clearTimeout(first);
      clearInterval(checks);
      clearInterval(installs);
    };
  }, []);
}
