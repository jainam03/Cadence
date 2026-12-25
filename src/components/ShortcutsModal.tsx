import { Keyboard, X } from 'lucide-react';

interface ShortcutsModalProps {
  onClose: () => void;
}

const SHORTCUT_GROUPS = [
  {
    title: 'Navigation',
    items: [
      { keys: ['1'], label: 'Practice Studio' },
      { keys: ['2'], label: 'JD & Resume prep' },
      { keys: ['3'], label: 'Question bank' },
      { keys: ['4'], label: 'Progress & history' },
      { keys: ['5'], label: 'Scoring rubric' },
    ],
  },
  {
    title: 'Live studio & controls',
    items: [
      { keys: ['M'], label: 'Mute / unmute microphone while live' },
      { keys: ['S'], label: 'Shuffle to next question (when idle)' },
      { keys: ['C'], label: 'Show / hide rubric cues' },
      { keys: ['T'], label: 'Toggle light / dark theme' },
      { keys: ['K'], label: 'Open Gemini API key settings' },
      { keys: ['?'], label: 'Open this shortcuts guide' },
      { keys: ['Esc'], label: 'Close open dialog or cancel confirmation' },
    ],
  },
] as const;

export function ShortcutsModal({ onClose }: ShortcutsModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4 backdrop-blur-md"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-modal-title"
    >
      <div
        className="cadence-surface w-full max-w-lg rounded-xl p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-4">
          <div className="flex items-center gap-2.5">
            <Keyboard className="h-4 w-4 text-slate-700" />
            <h2
              id="shortcuts-modal-title"
              className="font-display-serif text-xl font-medium text-slate-950"
            >
              Keyboard shortcuts
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shortcuts guide"
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-6">
          {SHORTCUT_GROUPS.map((group) => (
            <div key={group.title}>
              <h3 className="text-xs font-semibold text-slate-500">
                {group.title}
              </h3>
              <ul className="mt-2.5 divide-y divide-slate-200 border-y border-slate-200">
                {group.items.map((item) => (
                  <li
                    key={item.label}
                    className="flex items-center justify-between gap-4 py-2.5 text-sm"
                  >
                    <span className="text-slate-700">{item.label}</span>
                    <span className="flex items-center gap-1 shrink-0">
                      {item.keys.map((k) => (
                        <kbd
                          key={k}
                          className="min-w-[26px] rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 text-center font-mono text-[11px] font-medium text-slate-800"
                        >
                          {k}
                        </kbd>
                      ))}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <p className="mt-5 text-xs text-slate-500">
          Single-key shortcuts pause automatically while you are typing in any input or text box.
        </p>
      </div>
    </div>
  );
}
