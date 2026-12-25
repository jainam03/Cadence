import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { STUDIO_IMAGES } from '../data/questions';
import { verifyGeminiApiKey } from '../lib/apiKey';
import { ThemeToggle } from './ThemeToggle';

interface ApiKeyGateProps {
  onKeyVerified: (key: string, remember: boolean) => void;
}

export function ApiKeyGate({ onKeyVerified }: ApiKeyGateProps) {
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [remember, setRemember] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const trimmed = apiKeyInput.trim();
    if (!trimmed) {
      setError('Paste your Gemini API key to continue.');
      return;
    }

    setVerifying(true);
    const result = await verifyGeminiApiKey(trimmed);
    setVerifying(false);

    if (!result.ok) {
      setError(result.error);
      return;
    }

    onKeyVerified(trimmed, remember);
  };

  return (
    <div className="cadence-shell min-h-screen text-[#171A21] flex flex-col">
      {/* Minimal clean header */}
      <header className="cadence-header sticky top-0 z-30 border-b">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <span className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0">
            <span className="cadence-brand-mark" aria-hidden="true">C</span>
            <span>Cadence</span>
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle compact />
            <a
            href="https://aistudio.google.com/apikey"
            target="_blank"
            rel="noopener noreferrer"
            className="cadence-theme-toggle inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-medium whitespace-nowrap shrink-0"
          >
            Step 2 of 2 · Get a Gemini API key
            <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="cadence-surface grid w-full max-w-5xl overflow-hidden rounded-xl lg:grid-cols-12 lg:items-stretch">
          {/* Left Studio Column */}
          <section className="relative flex flex-col justify-end overflow-hidden bg-slate-900 p-8 lg:col-span-6 lg:min-h-[500px]">
            {!imgFailed ? (
              <img
                src={STUDIO_IMAGES.desk}
                alt="Minimalist interview studio desk with broadcast microphone"
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="absolute inset-0 h-full w-full object-cover object-center opacity-85"
              />
            ) : (
              <div className="absolute inset-0 bg-gradient-to-br from-slate-800 to-slate-950" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/55 to-slate-950/20" />

            <div className="relative z-10 space-y-4">
              <p className="text-xs font-medium text-slate-300">
                Live Voice Mock-Interview Coach
              </p>
              <h1 className="font-display text-2xl font-semibold leading-snug tracking-tight text-white text-balance sm:text-3xl">
                Practice answering out loud. Get clear, calibrated feedback.
              </h1>
              <p className="text-sm leading-relaxed text-slate-200">
                Rehearse behavioral, technical, and system design interviews in real time with live cadence tracking, filler word counts, and structured STAR evaluations.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/15 pt-4 text-xs text-slate-300">
                <span>Real-time voice conversation</span>
                <span aria-hidden="true">·</span>
                <span>Live WPM &amp; filler tracking</span>
                <span aria-hidden="true">·</span>
                <span>Cloud-synced session history</span>
              </div>
            </div>
          </section>

          {/* Right API Key Onboarding Form */}
          <section className="flex flex-col justify-center p-8 sm:p-10 lg:col-span-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700">
                <KeyRound className="h-4 w-4" />
                <span>Bring Your Own Key</span>
              </div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
                Connect your Gemini API key
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Every person using Cadence connects their own Gemini API key so your quota and usage stay strictly yours.
              </p>
            </div>

            <form onSubmit={handleSubmit} className="mt-7 space-y-5">
              <div className="space-y-2">
                <label
                  htmlFor="gemini-api-key-input"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Gemini API Key
                </label>
                <div className="relative">
                  <input
                    id="gemini-api-key-input"
                    type={showKey ? 'text' : 'password'}
                    value={apiKeyInput}
                    onChange={(e) => {
                      setApiKeyInput(e.target.value);
                      if (error) setError(null);
                    }}
                    placeholder="AIza..."
                    autoComplete="off"
                    spellCheck={false}
                    disabled={verifying}
                    className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-3.5 pr-11 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    aria-label={showKey ? 'Hide API key' : 'Show API key'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                  >
                    {showKey ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-600">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-700"
                />
                <span>
                  Remember this key in this browser (leave unchecked on shared computers to keep it only for this tab).
                </span>
              </label>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={verifying || !apiKeyInput.trim()}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-55"
              >
                {verifying ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Verifying key…
                  </>
                ) : (
                  <>
                    Verify &amp; Enter Studio
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-7 space-y-2.5 border-t border-slate-100 pt-5 text-xs leading-relaxed text-slate-500">
              <div className="flex items-start gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>
                  Your key is stored only in your browser and passed securely per request—never saved on the server, logged, or shared with other visitors.
                </span>
              </div>
              <p>
                Need a key? Create one in{' '}
                <a
                  href="https://aistudio.google.com/apikey"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-medium text-blue-700 hover:underline"
                >
                  Google AI Studio
                </a>{' '}
                and paste it above. You can change or remove it anytime inside the app.
              </p>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
