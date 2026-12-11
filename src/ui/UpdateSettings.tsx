import { getVersion } from '@tauri-apps/api/app';
import { Download } from 'lucide-react';
import { useEffect, useState } from 'react';
import { checkForUpdate } from '../app/updater';
import { useUpdateStore, type UpdateStatus } from '../state/updateStore';

const STATUS: Record<UpdateStatus, string> = {
  idle: 'Up to date',
  checking: 'Checking for updates…',
  downloading: 'Downloading {v}…',
  ready: '{v} ready: installs when the app is idle',
  installing: 'Installing {v}…',
  error: 'Update failed',
};

/** Current version, self-update status, and a manual check. Updates install automatically when idle. */
export function UpdateSettings() {
  const status = useUpdateStore((s) => s.status);
  const version = useUpdateStore((s) => s.version);
  const lastChecked = useUpdateStore((s) => s.lastChecked);
  const error = useUpdateStore((s) => s.error);
  const [current, setCurrent] = useState<string | null>(null);

  useEffect(() => {
    getVersion().then(setCurrent, () => setCurrent(null));
  }, []);

  const label = status === 'idle' && lastChecked === null ? 'Not checked yet' : STATUS[status].replace('{v}', version ?? 'update');
  const busy = status === 'checking' || status === 'downloading' || status === 'installing';

  return (
    <section className="mb-4 rounded-xl border border-line bg-panel p-3" aria-label="Updates">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <Download className="h-4 w-4 text-slate-400" aria-hidden /> Updates
            {current && <span className="text-xs font-normal text-slate-500">v{current}</span>}
          </span>
          <span className={`block text-xs ${status === 'error' ? 'text-bad' : 'text-slate-500'}`}>
            {label}
            {error && status === 'error' ? `: ${error}` : ''}
          </span>
        </span>
        <button
          type="button"
          disabled={busy || status === 'ready'}
          onClick={() => void checkForUpdate()}
          className="shrink-0 rounded-md bg-panel-hi px-2.5 py-1.5 text-xs text-slate-200 hover:bg-line disabled:cursor-not-allowed disabled:opacity-40"
        >
          Check now
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        New builds from GitHub are downloaded in the background and installed when nobody is using the app (no voice session, and the
        screensaver is on, the window is hidden, or there's been no input for 10 minutes). The app restarts on its own.
      </p>
    </section>
  );
}
