import { Mic } from 'lucide-react';
import { updateAppPrefs, useAppPrefsStore } from '../state/appPrefsStore';

/** On/off for the floating voice pill in both windows. */
export function VoiceOverlaySettings() {
  const enabled = useAppPrefsStore((s) => s.voiceOverlay);

  return (
    <section className="mb-4 rounded-xl border border-line bg-panel p-3" aria-label="Voice overlay">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-sm font-medium">
            <Mic className="h-4 w-4 text-slate-400" aria-hidden /> Voice overlay
          </span>
          <span className="block text-xs text-slate-500">{enabled ? 'Shown' : 'Hidden'}</span>
        </span>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label="Show the voice overlay"
          onClick={() => updateAppPrefs({ voiceOverlay: !enabled })}
          className={`relative h-6 w-11 shrink-0 rounded-full transition-colors ${enabled ? 'bg-accent' : 'bg-panel-hi'}`}
        >
          <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-[left] ${enabled ? 'left-[22px]' : 'left-0.5'}`} />
        </button>
      </div>
      <p className="mt-2 text-xs text-slate-500">
        The floating mic button and voice pill. Turning it off ends any voice session and disables push-to-talk and the wake word.
      </p>
    </section>
  );
}
