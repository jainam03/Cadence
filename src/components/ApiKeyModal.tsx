import { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  LogOut,
  X,
} from 'lucide-react';
import { maskApiKey, verifyGeminiApiKey } from '../lib/apiKey';

interface ApiKeyModalProps {
  currentKey: string;
  currentRemember: boolean;
  onClose: () => void;
  onUpdateKey: (key: string, remember: boolean) => void;
  onDisconnect: () => void;
}

export function ApiKeyModal({
  currentKey,
  currentRemember,
  onClose,
  onUpdateKey,
  onDisconnect,
}: ApiKeyModalProps) {
  const [newKey, setNewKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [remember, setRemember] = useState(currentRemember);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedNotice(false);

    const trimmed = newKey.trim();
    // If no new key typed, simply update storage persistence preference
    if (!trimmed) {
      onUpdateKey(currentKey, remember);
      setSavedNotice(true);
      setTimeout(() => onClose(), 600);
      return;
    }

    setVerifying(true);
    const result = await verifyGeminiApiKey(trimmed);
    setVerifying(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    onUpdateKey(trimmed, remember);
    setNewKey('');
    setSavedNotice(true);
    setTimeout(() => onClose(), 600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/40 px-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="api-key-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="api-key-modal-title"
              className="font-display text-lg font-semibold text-slate-900"
            >
              Your Gemini API Key
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Only your browser stores this key. Remove it anytime on shared devices.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close API key settings"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5">
          <p className="text-[11px] font-medium text-slate-500">Currently connected</p>
          <div className="mt-1 flex items-center justify-between gap-3">
            <span className="font-mono text-xs font-medium text-slate-800">
              {maskApiKey(currentKey)}
            </span>
            <span className="text-[11px] text-slate-500">
              {currentRemember ? 'Saved in browser' : 'This tab only'}
            </span>
          </div>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="replace-api-key"
              className="block text-xs font-semibold text-slate-700"
            >
              Replace key (optional)
            </label>
            <div className="relative">
              <input
                id="replace-api-key"
                type={showKey ? 'text' : 'password'}
                value={newKey}
                onChange={(e) => {
                  setNewKey(e.target.value);
                  if (error) setError(null);
                }}
                placeholder="Paste a new Gemini API key…"
                autoComplete="off"
                spellCheck={false}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-10 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600"
              />
              <button
                type="button"
                onClick={() => setShowKey((prev) => !prev)}
                aria-label={showKey ? 'Hide API key' : 'Show API key'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
              >
                {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2 text-xs text-slate-600">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700"
            />
            <span>Remember key across browser reloads</span>
          </label>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-800"
            >
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}

          {savedNotice && (
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>Updated</span>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onDisconnect}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-red-700 hover:text-red-900 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              Remove Key
            </button>

            <div className="flex items-center gap-2">
              <a
                href="https://aistudio.google.com/apikey"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                Get Key
                <ExternalLink className="h-3 w-3" />
              </a>
              <button
                type="submit"
                disabled={verifying}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {verifying ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                {verifying ? 'Verifying…' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
