import { relaunch } from '@tauri-apps/plugin-process';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { errorMessage } from '../core/DeviceProvider';
import { useScreensaverStore } from '../state/screensaverStore';
import { setUpdate } from '../state/updateStore';
import { useViewStore } from '../state/viewStore';
import { useVoiceStore } from '../state/voiceStore';

/** No touch/mouse/keyboard for this long counts as idle, even without the screensaver. */
export const INPUT_IDLE_MS = 10 * 60_000;

let pending: Update | null = null;
let busy = false;

/**
 * Asks GitHub Releases for a newer build (latest.json, signature-checked by the
 * plugin) and downloads it. Installing waits for `installIfIdle`.
 */
export async function checkForUpdate(): Promise<void> {
  if (busy || pending) return;
  busy = true;
  setUpdate({ status: 'checking', error: null });
  try {
    const update = await check();
    setUpdate({ lastChecked: Date.now() });
    if (!update) {
      setUpdate({ status: 'idle' });
      return;
    }
    setUpdate({ status: 'downloading', version: update.version });
    console.info(`[update] downloading ${update.version}`);
    await update.download();
    pending = update;
    setUpdate({ status: 'ready' });
  } catch (err: unknown) {
    console.warn('[update] check/download failed', err);
    setUpdate({ status: 'error', error: errorMessage(err), lastChecked: Date.now() });
  } finally {
    busy = false;
  }
}

/** Nobody is using the app: no voice session, and the screensaver is up, the window is hidden, or no recent input. */
const appIsIdle = (lastInput: number): boolean => {
  const voice = useVoiceStore.getState().status;
  if (voice !== 'off' && voice !== 'error') return false;
  const view = useViewStore.getState();
  return useScreensaverStore.getState().active || !view.windowVisible || !view.documentVisible || Date.now() - lastInput >= INPUT_IDLE_MS;
};

/** Installs a downloaded update if the app is idle. On Windows the installer closes the app and relaunches it. */
export async function installIfIdle(lastInput: number): Promise<void> {
  const update = pending;
  if (!update || busy || !appIsIdle(lastInput)) return;
  busy = true;
  setUpdate({ status: 'installing' });
  try {
    console.info(`[update] installing ${update.version}`);
    await update.install();
    await relaunch();
  } catch (err: unknown) {
    console.warn('[update] install failed', err);
    pending = null;
    await update.close().catch(() => undefined);
    setUpdate({ status: 'error', error: errorMessage(err) });
  } finally {
    busy = false;
  }
}
