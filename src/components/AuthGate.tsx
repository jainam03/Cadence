import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Database,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import { STUDIO_IMAGES } from '../data/questions';
import { ThemeToggle } from './ThemeToggle';
import {
  loginAccountApi,
  loginWithGoogleApi,
  registerAccountApi,
  type AuthConfig,
  type WorkspaceBundle,
} from '../lib/backendApi';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleAccountsId {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void;
    auto_select?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      width?: number;
      logo_alignment?: 'left' | 'center';
    }
  ) => void;
}

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: GoogleAccountsId;
      };
    };
  }
}

interface AuthGateProps {
  authConfig: AuthConfig | null;
  configError: string | null;
  initialMode?: 'login' | 'register';
  onBackToHome?: () => void;
  onAuthenticated: (bundle: WorkspaceBundle) => void;
  onRetryConfig: () => void;
}

export function AuthGate({
  authConfig,
  configError,
  initialMode = 'login',
  onBackToHome,
  onAuthenticated,
  onRetryConfig,
}: AuthGateProps) {
  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
  }, [initialMode]);

  const dbConfigured = authConfig?.dbConfigured ?? true;
  const googleClientId = authConfig?.googleClientId ?? null;

  // Dynamically load Google Identity Services only when GOOGLE_CLIENT_ID is configured
  useEffect(() => {
    if (!googleClientId || !dbConfigured) return;
    let cancelled = false;

    const initButton = () => {
      if (cancelled || !googleBtnRef.current || !window.google?.accounts?.id) return;
      googleBtnRef.current.innerHTML = '';
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: async (response: GoogleCredentialResponse) => {
          if (!response.credential) {
            setError('Google sign-in did not return a valid credential.');
            return;
          }
          setError(null);
          setSubmitting(true);
          try {
            const bundle = await loginWithGoogleApi(response.credential);
            onAuthenticated(bundle);
          } catch (err) {
            setError(
              err instanceof Error ? err.message : 'Unable to sign in with Google.'
            );
          } finally {
            setSubmitting(false);
          }
        },
      });
      window.google.accounts.id.renderButton(googleBtnRef.current, {
        theme: 'outline',
        size: 'large',
        shape: 'rectangular',
        text: 'continue_with',
        width: 340,
      });
    };

    if (window.google?.accounts?.id) {
      initButton();
      return () => {
        cancelled = true;
      };
    }

    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (existing) {
      existing.addEventListener('load', initButton);
      return () => {
        cancelled = true;
        existing.removeEventListener('load', initButton);
      };
    }

    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initButton;
    document.head.appendChild(script);

    return () => {
      cancelled = true;
    };
  }, [dbConfigured, googleClientId, onAuthenticated]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const bundle =
        mode === 'register'
          ? await registerAccountApi({ email, password, displayName })
          : await loginAccountApi({ email, password });
      onAuthenticated(bundle);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : mode === 'register'
            ? 'Unable to create your account.'
            : 'Unable to sign in.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="cadence-shell min-h-screen text-[#171A21] flex flex-col">
      <header className="cadence-header sticky top-0 z-30 border-b">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-4 min-w-0">
            {onBackToHome ? (
              <button
                type="button"
                onClick={onBackToHome}
                className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0 hover:text-blue-700 transition-colors"
              >
                <span className="cadence-brand-mark" aria-hidden="true">C</span>
                <span>Cadence</span>
              </button>
            ) : (
              <span className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0">
                <span className="cadence-brand-mark" aria-hidden="true">C</span>
                <span>Cadence</span>
              </span>
            )}
            {onBackToHome && (
              <button
                type="button"
                onClick={onBackToHome}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to home
              </button>
            )}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <ThemeToggle compact />
            <div className="hidden items-center gap-2 text-[11px] font-medium sm:flex">
            <span className="font-semibold text-slate-900">1. Account</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-400">2. API Key</span>
            <span className="text-slate-300">/</span>
            <span className="text-slate-400">3. Studio</span>
            </div>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-6 py-10">
        <div className="cadence-surface grid w-full max-w-5xl overflow-hidden rounded-xl lg:grid-cols-12 lg:items-stretch">
          {/* Left Studio Column */}
          <section className="relative flex flex-col justify-end overflow-hidden bg-slate-900 p-8 lg:col-span-6 lg:min-h-[520px]">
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
                Sign in to resume your interview practice anywhere.
              </h1>
              <p className="text-sm leading-relaxed text-slate-200">
                Your session reports, PDF summaries, custom questions, and JD/resume prep decks stay synced safely in the cloud database across devices and deployments.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-white/15 pt-4 text-xs text-slate-300">
                <span>Google &amp; email sign-in</span>
                <span aria-hidden="true">·</span>
                <span>Always-on cloud storage</span>
                <span aria-hidden="true">·</span>
                <span>BYOK Gemini voice</span>
              </div>
            </div>
          </section>

          {/* Right Auth Column */}
          <section className="flex flex-col justify-center p-8 sm:p-10 lg:col-span-6">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700">
                <Lock className="h-3.5 w-3.5" />
                <span>Candidate Account</span>
              </div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
                {mode === 'login' ? 'Welcome back' : 'Create your account'}
              </h2>
              <p className="text-sm leading-relaxed text-slate-600">
                Sign in with Google or email to access your private interview history. Next, you’ll connect your own Gemini API key.
              </p>
            </div>

            {configError && (
              <div
                role="alert"
                className="mt-5 flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
              >
                <div className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{configError}</span>
                </div>
                <button
                  type="button"
                  onClick={onRetryConfig}
                  className="font-semibold text-red-800 hover:underline whitespace-nowrap shrink-0"
                >
                  Retry
                </button>
              </div>
            )}

            {!dbConfigured && (
              <div
                role="status"
                className="mt-5 space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3.5 text-xs leading-relaxed text-amber-950"
              >
                <div className="flex items-center gap-2 font-semibold text-amber-900">
                  <Database className="h-4 w-4 shrink-0 text-amber-700" />
                  <span>Database connection needed</span>
                </div>
                <p>
                  No local SQLite file is used anymore. Add <span className="font-mono font-semibold">MONGODB_URI</span> (from a free MongoDB Atlas M0 cluster) and <span className="font-mono font-semibold">AUTH_JWT_SECRET</span> to your server environment variables, then restart the server.
                </p>
              </div>
            )}

            {/* Google Sign-In Section */}
            <div className="mt-6">
              {googleClientId && dbConfigured ? (
                <div className="flex justify-center">
                  <div ref={googleBtnRef} className="min-h-[44px]" />
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-4 py-3 text-center text-xs text-slate-500">
                  Google Sign-In activates once <span className="font-mono text-slate-700">GOOGLE_CLIENT_ID</span> is configured on the server.
                </div>
              )}
            </div>

            <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
              <span className="h-px flex-1 bg-slate-200" />
              <span>or continue with email</span>
              <span className="h-px flex-1 bg-slate-200" />
            </div>

            {/* Email Tab Switcher */}
            <div className="flex border-b border-slate-200 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`relative flex-1 py-2.5 transition-colors ${
                  mode === 'login' ? 'text-blue-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Sign In
                {mode === 'login' && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-700" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`relative flex-1 py-2.5 transition-colors ${
                  mode === 'register' ? 'text-blue-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                Create Account
                {mode === 'register' && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-700" />
                )}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              {mode === 'register' && (
                <div>
                  <label
                    htmlFor="auth-display-name"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Full Name
                  </label>
                  <input
                    id="auth-display-name"
                    type="text"
                    required
                    maxLength={60}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Alex Rivera"
                    disabled={submitting || !dbConfigured}
                    className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 disabled:opacity-60"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Email Address
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  maxLength={120}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder="you@example.com"
                  autoComplete="email"
                  disabled={submitting || !dbConfigured}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 disabled:opacity-60"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block text-xs font-semibold text-slate-700"
                >
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  maxLength={128}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (error) setError(null);
                  }}
                  placeholder={mode === 'register' ? 'At least 8 characters' : 'Your password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  disabled={submitting || !dbConfigured}
                  className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 disabled:opacity-60"
                />
              </div>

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
                disabled={submitting || !dbConfigured}
                className="cadence-primary inline-flex w-full items-center justify-center gap-2 rounded-md px-5 py-2.5 text-sm font-medium disabled:opacity-55"
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {mode === 'register' ? 'Creating account…' : 'Signing in…'}
                  </>
                ) : (
                  <>
                    {mode === 'register' ? 'Create Account & Continue' : 'Sign In & Continue'}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="mt-6 flex items-start gap-2 border-t border-slate-100 pt-4 text-[11px] leading-relaxed text-slate-500">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>
                Your Gemini API key is never saved in the cloud database—you’ll enter it privately inside your browser on the next step.
              </span>
            </div>

            <div className="mt-4 flex items-center justify-center gap-4 text-[11px] text-slate-400">
              <a href="/privacy" className="hover:text-slate-700 hover:underline">
                Privacy Policy
              </a>
              <span aria-hidden="true">·</span>
              <a href="/terms" className="hover:text-slate-700 hover:underline">
                Terms of Service
              </a>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
