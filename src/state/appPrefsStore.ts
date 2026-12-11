import { create } from 'zustand';

export const DEFAULT_TITLE = 'Smart Home Command';

interface AppPrefs {
  /** Name shown in the header and the window title bar. */
  readonly title: string;
  /** Focus view: fullscreen over the taskbar. Restored on launch. */
  readonly focus: boolean;
  /** Floating voice pill (mic button, push-to-talk, wake word answers). Shared by both windows. */
  readonly voiceOverlay: boolean;
}

const KEY = 'shcm.appPrefs.v1';

const DEFAULTS: AppPrefs = { title: DEFAULT_TITLE, focus: false, voiceOverlay: true };

const load = (): AppPrefs => {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(KEY) ?? 'null');
    if (typeof raw !== 'object' || raw === null) return DEFAULTS;
    const r = raw as Record<string, unknown>;
    const title = typeof r['title'] === 'string' ? r['title'].trim().slice(0, 60) : '';
    return { title: title || DEFAULT_TITLE, focus: r['focus'] === true, voiceOverlay: r['voiceOverlay'] !== false };
  } catch {
    return DEFAULTS;
  }
};

export const useAppPrefsStore = create<AppPrefs>()(() => load());

export const updateAppPrefs = (patch: Partial<AppPrefs>): void => {
  useAppPrefsStore.setState(patch);
  try {
    // Merge onto what's stored, not this window's copy: the other window may have changed other fields.
    localStorage.setItem(KEY, JSON.stringify({ ...load(), ...patch }));
  } catch {
    // Storage blocked: applies until restart.
  }
};

// The voice overlay toggle (and title) stay in step across the dashboard and overlay windows.
// Focus is per-window state, so it isn't pulled from the other window's write.
window.addEventListener('storage', (e) => {
  if (e.key !== KEY) return;
  const { title, voiceOverlay } = load();
  useAppPrefsStore.setState({ title, voiceOverlay });
});
