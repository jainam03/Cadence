import { useState } from 'react';
import { Loader2, LogOut, ShieldCheck, UserRound, X } from 'lucide-react';
import { logoutAccountApi, type WorkspaceUser } from '../lib/backendApi';

interface AccountModalProps {
  user: WorkspaceUser;
  sessionCount: number;
  prepCount: number;
  customQuestionCount: number;
  onClose: () => void;
  onSignedOut: () => void;
}

export function AccountModal({
  user,
  sessionCount,
  prepCount,
  customQuestionCount,
  onClose,
  onSignedOut,
}: AccountModalProps) {
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleLogout = async () => {
    setError(null);
    setSigningOut(true);
    try {
      await logoutAccountApi();
      onSignedOut();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign out right now.');
    } finally {
      setSigningOut(false);
    }
  };

  const providerLabel = user.authProviders.includes('google') && user.authProviders.includes('email')
    ? 'Google & Email'
    : user.authProviders.includes('google')
      ? 'Google Sign-In'
      : 'Email & Password';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-3">
            {user.pictureUrl ? (
              <img
                src={user.pictureUrl}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="h-10 w-10 rounded-full border border-slate-200 object-cover"
              />
            ) : (
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-blue-50 text-blue-700">
                <UserRound className="h-5 w-5" />
              </div>
            )}
            <div className="min-w-0">
              <h2
                id="account-modal-title"
                className="truncate font-display text-base font-semibold text-slate-900"
              >
                {user.displayName}
              </h2>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close account modal"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-100 bg-slate-50 p-3 text-center">
          <div>
            <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {sessionCount}
            </p>
            <p className="text-[11px] text-slate-500">Sessions</p>
          </div>
          <div className="border-x border-slate-200/80">
            <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {prepCount}
            </p>
            <p className="text-[11px] text-slate-500">Prep Decks</p>
          </div>
          <div>
            <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
              {customQuestionCount}
            </p>
            <p className="text-[11px] text-slate-500">Custom Qs</p>
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between border-b border-slate-100 pb-4 text-xs">
          <span className="text-slate-500">Sign-in method</span>
          <span className="font-medium text-slate-900">{providerLabel}</span>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-slate-600">
          Your interview history, tailored JD/resume prep decks, custom questions, and studio defaults are stored in your connected MongoDB Atlas database so nothing is lost on restarts or redeploys.
        </p>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          disabled={signingOut}
          className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-60"
        >
          {signingOut ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <LogOut className="h-4 w-4" />
          )}
          Sign Out
        </button>

        <div className="mt-5 flex items-start gap-2 border-t border-slate-100 pt-3.5 text-[11px] leading-relaxed text-slate-500">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
          <span>
            Your Gemini API key stays strictly inside this browser and is never written to the cloud database.
          </span>
        </div>
      </div>
    </div>
  );
}
