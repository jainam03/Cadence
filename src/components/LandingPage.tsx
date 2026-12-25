import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Menu, X } from 'lucide-react';
import studioDeskImg from '../assets/images/studio_acoustic_desk_1798189166204.jpg';
import coachPortraitImg from '../assets/images/coach_portrait_1798189164363.jpg';

interface LandingPageProps {
  onStartSignup: () => void;
  onStartSignin: () => void;
  onOpenLegal: (page: 'privacy' | 'terms') => void;
}

const HOW_IT_WORKS = [
  {
    step: '01',
    title: 'Sign in & connect your Gemini key',
    body: 'Use Google or email to keep your practice history synced. Paste your own Gemini API key next—verification is instant and the key stays inside your browser.',
  },
  {
    step: '02',
    title: 'Choose a track, deck, or Full Loop',
    body: 'Pick one of seven interview tracks, upload a resume and job description for tailored prompts, or queue 2 to 5 sequential rounds for realistic stamina.',
  },
  {
    step: '03',
    title: 'Answer out loud in real time',
    body: 'Speak naturally with low-latency microphone capture and six interviewer voices. Pause, interrupt, ask for a hint, and watch live WPM and filler counts.',
  },
  {
    step: '04',
    title: 'Review reports & track trends',
    body: 'Read rubric scores across Clarity, Structure, Pacing, and Depth alongside tighter rewrites of your answers, PDF exports, and long-term Progress charts.',
  },
] as const;

const PLAYBOOK_ITEMS = [
  {
    number: '01',
    title: 'Lock in your pace before polishing wording',
    body: 'Aim for 130–160 words per minute and keep filler words under 2.0 per minute. Slowing down slightly clears up rambling stories and lifts clarity scores immediately.',
  },
  {
    number: '02',
    title: 'Run a 3-round Tailored Loop before real calls',
    body: 'Upload the exact job description and your resume, then run back-to-back rounds without resetting. Sequential questions expose gaps that isolated drills hide.',
  },
  {
    number: '03',
    title: 'Target one weak rubric pillar at a time',
    body: 'Compare your transcript side by side with the report rewrite, identify your lowest dimension, and re-answer the same prompt focusing strictly on that fix.',
  },
  {
    number: '04',
    title: 'Read trends across sessions, not single scores',
    body: 'One hard prompt is noise. Use the Progress dashboard filters by track and timeframe to verify that your average score and speaking rate are actually moving.',
  },
] as const;

const TRACK_INDEX = [
  {
    name: 'Behavioral',
    focus: 'Conflict, ownership, ambiguity, and leadership stories scored on STAR framing.',
  },
  {
    name: 'Technical',
    focus: 'Core engineering concepts, debugging walkthroughs, and concise tradeoff explanations.',
  },
  {
    name: 'System Design',
    focus: 'Architecture scoping, bottlenecks, data flow, and scaling decisions under follow-ups.',
  },
  {
    name: 'Situational',
    focus: 'Judgment calls, shifting priorities, and stakeholder alignment in real-world scenarios.',
  },
  {
    name: 'Case-Based',
    focus: 'Structured business diagnosis, hypothesis trees, and recommendation synthesis.',
  },
  {
    name: 'Guesstimate',
    focus: 'Clear assumptions, top-down math, and verbal sanity checks without long silences.',
  },
  {
    name: 'Resume Deep-Dive',
    focus: 'Probing follow-ups on your past projects, metrics, decisions, and role transitions.',
  },
] as const;

const LEVELS = ['Entry', 'Mid-Level', 'Senior', 'Staff'] as const;
const VOICES = ['Zephyr', 'Kore', 'Charon', 'Aoede', 'Puck', 'Fenrir'] as const;

export function LandingPage({
  onStartSignup,
  onStartSignin,
  onOpenLegal,
}: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [coachImgFailed, setCoachImgFailed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLegalClick = (e: React.MouseEvent, page: 'privacy' | 'terms') => {
    e.preventDefault();
    onOpenLegal(page);
  };

  return (
    <div className="cadence-shell min-h-screen text-[#171A21]">
      {/* Strictly 3-zone Top Bar Contract */}
      <header className="cadence-header sticky top-0 z-40 border-b backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-6">
          <a
            href="#top"
            className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <span className="cadence-brand-mark" aria-hidden="true">C</span>
            <span>Cadence</span>
          </a>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-8 text-sm font-medium text-slate-600 md:flex"
          >
            <a
              href="#how-it-works"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-950 hover:underline underline-offset-4"
            >
              How It Works
            </a>
            <a
              href="#features"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-950 hover:underline underline-offset-4"
            >
              Features
            </a>
            <a
              href="#playbook"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-950 hover:underline underline-offset-4"
            >
              Playbook
            </a>
            <a
              href="#tracks"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-slate-950 hover:underline underline-offset-4"
            >
              Tracks
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onStartSignup}
              className="cadence-primary inline-flex items-center justify-center rounded-full px-5 py-2.5 text-sm font-semibold text-white whitespace-nowrap shrink-0"
            >
              Start Practicing
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-700 transition-colors hover:bg-slate-50 md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Mobile"
            className="border-t border-slate-200 bg-white px-6 py-4 md:hidden"
          >
            <div className="flex flex-col gap-3 text-sm font-medium text-slate-700">
              {[
                { href: '#how-it-works', label: 'How It Works' },
                { href: '#features', label: 'Features' },
                { href: '#playbook', label: 'Playbook' },
                { href: '#tracks', label: 'Tracks' },
              ].map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="py-1 transition-colors hover:text-blue-700"
                >
                  {link.label}
                </a>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onStartSignin();
                }}
                className="mt-1 border-t border-slate-100 pt-3 text-left text-blue-700 hover:underline"
              >
                Sign in to an existing account
              </button>
            </div>
          </nav>
        )}
      </header>

      <main id="top">
        {/* Hero Section */}
        <section className="mx-auto max-w-6xl px-6 pb-20 pt-12 sm:pt-16 lg:pb-24 lg:pt-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch lg:gap-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-blue-700">
                Live Voice Mock-Interview Coach
              </p>

              <h1
                className="mt-4 font-display font-bold tracking-tight text-slate-950 text-balance"
                style={{ fontSize: 'clamp(2.25rem, 4.1vw, 3.65rem)', lineHeight: 1.07 }}
              >
                Practice interviews out loud. Fix how you actually sound.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">
                Cadence runs real-time spoken mock interviews with live pacing and filler tracking, resume- and JD-matched question decks, full multi-round loops, and structured rubric reports you can track over time.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-3">
                <button
                  type="button"
                  onClick={onStartSignup}
                  className="cadence-primary inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white"
                >
                  Create Free Account
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onStartSignin}
                  className="text-sm font-semibold text-slate-700 underline-offset-4 transition-colors hover:text-slate-950 hover:underline"
                >
                  Sign in to existing account
                </button>
              </div>

              <div className="mt-9 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-slate-200 pt-5 text-xs text-slate-500">
                <span>Live voice only</span>
                <span aria-hidden="true">·</span>
                <span>Bring your own Gemini API key</span>
                <span aria-hidden="true">·</span>
                <span>Cloud-synced progress &amp; PDFs</span>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[380px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 sm:min-h-[440px]">
                {!heroImgFailed ? (
                  <img
                    src={studioDeskImg}
                    alt="Acoustic interview practice studio desk with microphone"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="absolute inset-0 h-full w-full object-cover object-center"
                  />
                ) : (
                  <div className="absolute inset-0 bg-gradient-to-br from-slate-800 to-slate-950" />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-slate-950/10" />

                {/* Illustrative studio readout anchored cleanly inside frame */}
                <div className="relative z-10 flex h-full flex-col justify-end p-6 sm:p-7">
                  <div className="rounded-xl border border-white/15 bg-slate-950/75 p-5 backdrop-blur-md">
                    <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-3">
                      <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-slate-300">
                        Illustrative studio readout
                      </span>
                      <span className="font-mono text-[11px] text-slate-300">
                        3-round loop
                      </span>
                    </div>

                    <div className="mt-4 grid grid-cols-3 gap-4">
                      <div>
                        <p className="text-[11px] text-slate-400">Optimal Pace</p>
                        <p className="mt-1 font-mono text-lg font-medium text-white tabular-nums">
                          130–160
                        </p>
                        <p className="font-mono text-[10px] text-emerald-400">WPM target</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Filler Ceiling</p>
                        <p className="mt-1 font-mono text-lg font-medium text-white tabular-nums">
                          &le; 2.0
                        </p>
                        <p className="font-mono text-[10px] text-slate-400">per minute</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Rubric Pillars</p>
                        <p className="mt-1 font-mono text-lg font-medium text-white tabular-nums">
                          4
                        </p>
                        <p className="font-mono text-[10px] text-slate-400">scored / round</p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-white/10 pt-3 text-[11px] text-slate-300">
                      <span>Clarity</span>
                      <span aria-hidden="true">·</span>
                      <span>Structure</span>
                      <span aria-hidden="true">·</span>
                      <span>Pacing</span>
                      <span aria-hidden="true">·</span>
                      <span>Depth</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="border-t border-slate-200 bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-blue-700">
                How It Works
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-slate-950 text-balance sm:text-4xl">
                From setup to scored feedback in four clear steps.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-600">
                No credit card, no subscription tier, and no canned typing exercises. Connect a Gemini API key once and start speaking right away.
              </p>
            </div>

            <div className="mt-12 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
              {HOW_IT_WORKS.map((item) => (
                <article key={item.step} className="border-t border-slate-300 pt-5">
                  <span className="font-mono text-xs font-medium text-blue-700 tabular-nums">
                    {item.step}.
                  </span>
                  <h3 className="mt-3 font-display text-base font-semibold leading-snug text-slate-950">
                    {item.title}
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    {item.body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* What It Offers — Asymmetric Bento Grid */}
        <section id="features" className="border-t border-slate-200 bg-[#F7F8FA] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div className="max-w-2xl">
                <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-blue-700">
                  What It Offers
                </p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-slate-950 text-balance sm:text-4xl">
                  Built around how real interviews feel.
                </h2>
              </div>
              <p className="max-w-sm text-sm leading-relaxed text-slate-600">
                Every session pairs live audio conversation with measurable delivery signals and saved reports.
              </p>
            </div>

            <div className="mt-12 grid gap-5 lg:grid-cols-12">
              {/* Row 1 Left — 7 cols */}
              <article className="overflow-hidden rounded-2xl border border-slate-200 bg-white lg:col-span-7">
                <div className="grid h-full sm:grid-cols-12 sm:items-stretch">
                  <div className="flex flex-col justify-between p-7 sm:col-span-7">
                    <div>
                      <h3 className="font-display text-xl font-semibold tracking-tight text-slate-950">
                        Low-Latency Live Voice Studio
                      </h3>
                      <p className="mt-3 text-sm leading-relaxed text-slate-600">
                        Off-main-thread AudioWorklet microphone capture keeps conversation responsive so you can think out loud, interrupt naturally, request a hint when stuck, and hear live follow-ups instead of scripted recordings.
                      </p>
                    </div>
                    <div className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
                      <span className="font-medium text-slate-800">6 interviewer voices</span>
                      <span className="mx-2" aria-hidden="true">·</span>
                      <span>{VOICES.join(', ')}</span>
                    </div>
                  </div>
                  <div className="relative min-h-[220px] bg-slate-100 sm:col-span-5">
                    {!coachImgFailed ? (
                      <img
                        src={coachPortraitImg}
                        alt="Calm interview coach listening in a quiet acoustic studio"
                        referrerPolicy="no-referrer"
                        onError={() => setCoachImgFailed(true)}
                        className="absolute inset-0 h-full w-full object-cover object-top"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-slate-200 text-xs text-slate-500">
                        Live Voice Studio
                      </div>
                    )}
                  </div>
                </div>
              </article>

              {/* Row 1 Right — 5 cols */}
              <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 lg:col-span-5">
                <div>
                  <h3 className="font-display text-xl font-semibold tracking-tight text-slate-950">
                    Multi-Question Full Mock Loops
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    Run 2 to 5 sequential rounds from a track mix or a tailored JD deck. Completed rounds evaluate in the background while you keep moving, finishing with cross-round strengths, priority gaps, and a combined PDF packet.
                  </p>
                </div>
                <div className="mt-6 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between font-mono text-[11px] text-slate-500">
                    <span>Round sequence</span>
                    <span className="tabular-nums">2–5 rounds</span>
                  </div>
                  <div className="mt-2.5 grid grid-cols-5 gap-1.5" aria-hidden="true">
                    <span className="h-1.5 rounded-full bg-emerald-600" />
                    <span className="h-1.5 rounded-full bg-emerald-600" />
                    <span className="h-1.5 rounded-full bg-blue-700" />
                    <span className="h-1.5 rounded-full bg-slate-200" />
                    <span className="h-1.5 rounded-full bg-slate-200" />
                  </div>
                </div>
              </article>

              {/* Row 2 Left — 5 cols */}
              <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 lg:col-span-5">
                <div>
                  <h3 className="font-display text-xl font-semibold tracking-tight text-slate-950">
                    Tailored JD &amp; Resume Prep
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    Upload your resume alongside a target job description to highlight specific skill gaps, generate role-matched questions, and jump directly into a single drill or a full multi-round loop.
                  </p>
                </div>
                <p className="mt-6 border-t border-slate-100 pt-4 text-xs text-slate-500">
                  Saved decks stay linked to your account so you can revisit them right before your next interview round.
                </p>
              </article>

              {/* Row 2 Right — 7 cols */}
              <article className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-7 lg:col-span-7">
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-semibold tracking-tight text-slate-950">
                      Progress Dashboard &amp; Trend Charts
                    </h3>
                    <span className="font-mono text-[11px] text-slate-400">
                      Illustrative trend shape
                    </span>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    Filter your history by timeframe, track, or keyword to watch score trajectories across every rubric pillar alongside speaking pace (130–160 WPM target band) and filler rate per minute.
                  </p>
                </div>

                {/* Minimal decorative SVG curve representing the real Progress chart aesthetic */}
                <div className="mt-6 rounded-xl border border-slate-100 bg-[#F7F8FA] p-4">
                  <div className="mb-2 flex items-center justify-between text-[11px] text-slate-500">
                    <span>Score trajectory · Optimal pace zone shaded</span>
                    <span className="font-mono tabular-nums text-emerald-700">130–160 WPM</span>
                  </div>
                  <svg
                    viewBox="0 0 420 92"
                    className="h-20 w-full overflow-visible"
                    role="img"
                    aria-label="Illustrative upward interview trend line across a shaded target band"
                  >
                    <rect
                      x="0"
                      y="24"
                      width="420"
                      height="32"
                      fill="#16A34A"
                      fillOpacity="0.08"
                    />
                    <line
                      x1="0"
                      y1="24"
                      x2="420"
                      y2="24"
                      stroke="#CBD5E1"
                      strokeDasharray="3 4"
                      strokeWidth="1"
                    />
                    <line
                      x1="0"
                      y1="56"
                      x2="420"
                      y2="56"
                      stroke="#CBD5E1"
                      strokeDasharray="3 4"
                      strokeWidth="1"
                    />
                    <path
                      d="M 8 72 L 76 62 L 144 65 L 212 48 L 280 42 L 348 33 L 412 26"
                      fill="none"
                      stroke="#1D4ED8"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {[
                      [8, 72],
                      [76, 62],
                      [144, 65],
                      [212, 48],
                      [280, 42],
                      [348, 33],
                      [412, 26],
                    ].map(([cx, cy], idx) => (
                      <circle
                        key={idx}
                        cx={cx}
                        cy={cy}
                        r="3.2"
                        fill="#FFFFFF"
                        stroke="#1D4ED8"
                        strokeWidth="2"
                      />
                    ))}
                  </svg>
                </div>
              </article>

              {/* Row 3 Left — 6 cols */}
              <article className="rounded-2xl border border-slate-200 bg-white p-7 lg:col-span-6">
                <h3 className="font-display text-lg font-semibold tracking-tight text-slate-950">
                  Structured Rubric Reports &amp; PDF Export
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  Every finished round generates scores for Clarity, Structure, Pacing, and Depth, paired with concrete evidence from your transcript, tighter model rewrites, and downloadable PDF or Markdown reports.
                </p>
              </article>

              {/* Row 3 Right — 6 cols */}
              <article className="rounded-2xl border border-slate-200 bg-white p-7 lg:col-span-6">
                <h3 className="font-display text-lg font-semibold tracking-tight text-slate-950">
                  Curated Question Bank &amp; Custom Prompts
                </h3>
                <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                  Start immediately with curated questions across seven tracks and four seniority levels, or generate custom role-specific prompts saved privately to your account for targeted drills.
                </p>
              </article>
            </div>
          </div>
        </section>

        {/* How to Use It to Your Advantage */}
        <section id="playbook" className="border-t border-slate-200 bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-5">
                <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-blue-700">
                  Playbook
                </p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-slate-950 text-balance sm:text-4xl">
                  How to use Cadence to your advantage.
                </h2>
                <p className="mt-4 text-base leading-relaxed text-slate-600">
                  Rehearsing silently in your head gives false confidence. Treat Cadence like a recording booth: isolate one delivery habit, test it under realistic follow-ups, and measure whether it actually sticks.
                </p>
                <p className="mt-6 border-t border-slate-200 pt-5 text-xs leading-relaxed text-slate-500">
                  Studio shortcut: press <span className="font-mono font-semibold text-slate-800">M</span> during any session to mute while you pause and think, or <span className="font-mono font-semibold text-slate-800">Esc</span> to close open panels.
                </p>
              </div>

              <div className="divide-y divide-slate-200 border-y border-slate-200 lg:col-span-7">
                {PLAYBOOK_ITEMS.map((item) => (
                  <div key={item.number} className="grid gap-2 py-6 sm:grid-cols-12 sm:gap-6">
                    <span className="font-mono text-xs font-medium text-slate-400 tabular-nums sm:col-span-1 sm:pt-1">
                      {item.number}
                    </span>
                    <div className="sm:col-span-11">
                      <h3 className="font-display text-base font-semibold text-slate-950">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        {item.body}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Tracks & Seniority Levels */}
        <section id="tracks" className="border-t border-slate-200 bg-[#F7F8FA] py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end">
              <div>
                <p className="font-mono text-xs font-medium uppercase tracking-[0.14em] text-blue-700">
                  Coverage
                </p>
                <h2 className="mt-3 font-display text-3xl font-semibold tracking-tight text-slate-950 sm:text-4xl">
                  Seven tracks across four levels.
                </h2>
              </div>
              <div className="text-xs text-slate-600">
                <span className="font-medium text-slate-900">Levels:</span>{' '}
                {LEVELS.join(' · ')}
              </div>
            </div>

            <div className="grid divide-y divide-slate-200 border-b border-slate-200 md:grid-cols-2 md:gap-x-12 md:divide-y-0">
              {TRACK_INDEX.map((track) => (
                <div
                  key={track.name}
                  className="flex flex-col justify-between gap-1.5 py-5 md:border-b md:border-slate-200"
                >
                  <h3 className="font-display text-base font-semibold text-slate-950">
                    {track.name}
                  </h3>
                  <p className="text-sm leading-relaxed text-slate-600">
                    {track.focus}
                  </p>
                </div>
              ))}
              <div className="flex flex-col justify-center gap-1.5 py-5 md:border-b md:border-slate-200">
                <h3 className="font-display text-base font-semibold text-slate-950">
                  Your Own Role &amp; JD
                </h3>
                <p className="text-sm leading-relaxed text-slate-600">
                  Upload a resume and job description to build custom prompts tailored to the exact role you are targeting.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Final Conversion Band */}
        <section className="border-t border-slate-200 bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="rounded-2xl bg-slate-950 px-8 py-14 text-white sm:px-12 lg:flex lg:items-center lg:justify-between lg:gap-12">
              <div className="max-w-xl">
                <h2 className="font-display text-3xl font-semibold tracking-tight text-white text-balance sm:text-4xl">
                  Ready to hear how your next interview sounds?
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-base">
                  Create a free account and bring your own Gemini API key (available at{' '}
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 text-white underline decoration-white/40 underline-offset-4 hover:decoration-white"
                  >
                    Google AI Studio
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  ). Your key stays inside your browser and is never saved to the database.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-4 lg:mt-0 lg:shrink-0">
                <button
                  type="button"
                  onClick={onStartSignup}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
                >
                  Start Practicing Free
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onStartSignin}
                  className="rounded-lg border border-white/20 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/10"
                >
                  Sign In
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-[#F7F8FA] py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="font-display text-sm font-bold tracking-tight text-slate-900">
              Cadence
            </span>
            <span className="text-xs text-slate-500">
              © {new Date().getFullYear()} Cadence
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
            <a href="#how-it-works" className="hover:text-slate-900 hover:underline">
              How It Works
            </a>
            <a href="#features" className="hover:text-slate-900 hover:underline">
              Features
            </a>
            <a href="#playbook" className="hover:text-slate-900 hover:underline">
              Playbook
            </a>
            <a href="#tracks" className="hover:text-slate-900 hover:underline">
              Tracks
            </a>
            <a
              href="/privacy"
              onClick={(e) => handleLegalClick(e, 'privacy')}
              className="hover:text-slate-900 hover:underline"
            >
              Privacy Policy
            </a>
            <a
              href="/terms"
              onClick={(e) => handleLegalClick(e, 'terms')}
              className="hover:text-slate-900 hover:underline"
            >
              Terms of Service
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
