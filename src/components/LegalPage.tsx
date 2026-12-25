import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

interface LegalPageProps {
  page: 'privacy' | 'terms';
  onBack: () => void;
}

export function LegalPage({ page, onBack }: LegalPageProps) {
  const isPrivacy = page === 'privacy';

  return (
    <div className="cadence-shell min-h-screen text-slate-900">
      <header className="cadence-header sticky top-0 z-30 border-b">
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-6">
          <span className="font-display text-lg font-bold tracking-tight text-slate-900">
            Cadence
          </span>
          <div className="flex items-center gap-3 shrink-0">
            <ThemeToggle compact />
            <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Cadence
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-12">
        <article className="space-y-8 rounded-2xl border border-slate-200 bg-white p-8 sm:p-10">
          <div className="space-y-2 border-b border-slate-100 pb-6">
            <div className="inline-flex items-center gap-2 text-xs font-semibold text-blue-700">
              <ShieldCheck className="h-4 w-4" />
              <span>{isPrivacy ? 'Privacy Policy' : 'Terms of Service'}</span>
            </div>
            <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900">
              {isPrivacy ? 'Privacy Policy' : 'Terms of Service'}
            </h1>
            <p className="text-xs text-slate-500">Last updated: December 2026</p>
          </div>

          {isPrivacy ? (
            <div className="space-y-6 text-sm leading-relaxed text-slate-700">
              <section className="space-y-2">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  1. Information we collect
                </h2>
                <p>
                  When you create an account or sign in with Google, Cadence stores your email address, display name, sign-in method, and optional profile avatar URL so you can access your saved practice history across sessions and devices.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  2. Practice data &amp; uploaded documents
                </h2>
                <p>
                  Your interview transcripts, clarity and pacing evaluations, custom questions, studio preferences, and generated prep deck summaries are saved to your private account in the configured MongoDB Atlas database. Uploaded PDF and Word (.docx) resumes and job descriptions are parsed strictly in memory during question generation and are never saved as raw files.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  3. Your Gemini API key (BYOK)
                </h2>
                <p>
                  Cadence uses a Bring-Your-Own-Key model. Your Gemini API key is kept solely inside your own browser storage (tab session by default, or local browser storage if you opt in) and forwarded per request to process voice interviews and feedback. It is never stored in our database, logged on our server, or shared with other users.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  4. Audio &amp; third-party services
                </h2>
                <p>
                  During live mock interviews, audio is streamed over an encrypted WebSocket directly to the Gemini API using your own API key. Google Sign-In verifies your identity using standard OAuth 2.0 ID tokens requesting only basic profile and email information.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  5. Data retention &amp; deletion
                </h2>
                <p>
                  You can delete individual interview sessions or tailored prep decks at any time from inside the app. To request full account deletion, contact the site operator at{' '}
                  <a
                    href="mailto:jbchheda03@gmail.com"
                    className="font-medium text-blue-700 hover:underline"
                  >
                    jbchheda03@gmail.com
                  </a>
                  .
                </p>
              </section>
            </div>
          ) : (
            <div className="space-y-6 text-sm leading-relaxed text-slate-700">
              <section className="space-y-2">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  1. Service description
                </h2>
                <p>
                  Cadence is a mock-interview coaching workspace that lets candidates practice spoken behavioral, technical, case, and situational questions with AI-generated follow-ups and structured clarity and pacing feedback.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  2. Bring-your-own API key &amp; usage
                </h2>
                <p>
                  You are responsible for supplying a valid Gemini API key and complying with Google&apos;s applicable API terms and usage limits. Cadence does not charge for or proxy a shared API key.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  3. Acceptable use
                </h2>
                <p>
                  You agree to upload only documents you have the right to use and not to abuse, disrupt, or attempt to access another user&apos;s account or interview data.
                </p>
              </section>

              <section className="space-y-2">
                <h2 className="font-display text-base font-semibold text-slate-900">
                  4. Disclaimer
                </h2>
                <p>
                  Feedback scores, pacing metrics, and model rewrites are provided for interview practice and educational purposes only and do not guarantee hiring outcomes. The service is provided &ldquo;as is&rdquo; without warranties of uninterrupted availability.
                </p>
              </section>
            </div>
          )}
        </article>
      </main>
    </div>
  );
}
