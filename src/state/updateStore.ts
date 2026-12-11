import { create } from 'zustand';

/**
 * - `idle`: nothing found (yet).  `checking`: asking GitHub for latest.json.
 * - `downloading`: fetching the installer.  `ready`: downloaded, waits for the app to be idle.
 * - `installing`: installer running; the app restarts.  `error`: last attempt failed (retried next cycle).
 */
export type UpdateStatus = 'idle' | 'checking' | 'downloading' | 'ready' | 'installing' | 'error';

interface UpdateState {
  readonly status: UpdateStatus;
  /** Version that is downloading / ready / installing. */
  readonly version: string | null;
  readonly lastChecked: number | null;
  readonly error: string | null;
}

export const useUpdateStore = create<UpdateState>()(() => ({ status: 'idle', version: null, lastChecked: null, error: null }));

export const setUpdate = (patch: Partial<UpdateState>): void => useUpdateStore.setState(patch);
