import { useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  Menu,
  Mic,
  Volume2,
  X,
} from 'lucide-react';
import coachPortraitImg from '../assets/images/coach_portrait_1798189164363.jpg';
import studioDeskImg from '../assets/images/studio_acoustic_desk_1798189166204.jpg';
import { ThemeToggle } from './ThemeToggle';

interface LandingPageProps {
  onStartSignup: () => void;
  onStartSignin: () => void;
  onOpenLegal: (page: 'privacy' | 'terms') => void;
}

type PreviewMode = 'speaking' | 'listening' | 'scored';

const HERO_TRACK_SAMPLES = [
  {
    id: 'behavioral',
    label: 'Behavioral',
    framework: 'STAR Method',
    target: '02:30',
    elapsed: '01:14',
    prompt:
      'Tell me about a time you disagreed with a teammate on an important decision. How did you handle it?',
    coachLine: 'What data or prototype did you use to bring everyone onto the same page?',
    youLine: 'I drafted a quick benchmark comparing latency under both approaches...',
    wpm: 142,
    fillers: '0.8',
    score: 88,
  },
  {
    id: 'technical',
    label: 'Technical',
    framework: 'Tradeoff Clarity',
    target: '02:45',
    elapsed: '01:38',
    prompt:
      'How would you debug a sudden spike in p99 API latency right after a routine deployment?',
    coachLine: 'Where would you look first to isolate the regression quickly?',
    youLine: 'I would correlate the deploy timestamp with query plans and cache hit rates...',
    wpm: 148,
    fillers: '0.4',
    score: 91,
  },
  {
    id: 'system-design',
    label: 'System Design',
    framework: 'Scope & Scale',
    target: '04:00',
    elapsed: '02:06',
    prompt:
      'Design a real-time notification system delivering millions of alerts per minute with low delay.',
    coachLine: 'How do you keep noisy fan-out from stalling critical alerts?',
    youLine: 'I would separate priority queues by channel and shard workers by tenant...',
    wpm: 136,
    fillers: '1.1',
    score: 85,
  },
] as const;

const TRACK_INDEX = [
  {
    id: 'behavioral',
    name: 'Behavioral',
    framework: 'STAR Method',
    target: '02:30',
    focus: 'Conflict, ownership, ambiguity, and leadership stories scored on STAR framing.',
    sample:
      'Describe a project where the goals were unclear when you started. How did you create alignment and deliver?',
    cues: [
      'Define the exact source of ambiguity and constraints',
      'Highlight your personal actions over team actions',
      'Close with a measurable outcome and takeaway',
    ],
  },
  {
    id: 'technical',
    name: 'Technical',
    framework: 'Problem & Tradeoff',
    target: '02:45',
    focus: 'Core engineering concepts, debugging walkthroughs, and concise tradeoff explanations.',
    sample:
      'Explain how you would investigate a memory leak in a production service without taking it offline.',
    cues: [
      'Establish baseline signals and reproduction scope',
      'Articulate clear tradeoffs for each diagnostic step',
      'Propose a safe mitigation before the root-cause fix',
    ],
  },
  {
    id: 'system-design',
    name: 'System Design',
    framework: 'Scope & Scale',
    target: '04:00',
    focus: 'Architecture scoping, bottlenecks, data flow, and scaling decisions under follow-ups.',
    sample:
      'How would you architect a collaborative document editor that handles concurrent edits offline and online?',
    cues: [
      'Clarify functional and non-functional requirements first',
      'Identify bottlenecks in storage, sync, and conflict resolution',
      'Explain failure recovery and monitoring signals',
    ],
  },
  {
    id: 'situational',
    name: 'Situational',
    framework: 'Decision Framing',
    target: '02:30',
    focus: 'Judgment calls, shifting priorities, and stakeholder alignment in real scenarios.',
    sample:
      'A critical launch is two days away and QA uncovers a medium-severity bug affecting 5% of users. What do you do?',
    cues: [
      'Weigh user impact, rollback cost, and launch risk',
      'Communicate a clear recommendation to stakeholders',
      'Define concrete monitoring and contingency steps',
    ],
  },
  {
    id: 'case-based',
    name: 'Case-Based',
    framework: 'Hypothesis Tree',
    target: '03:30',
    focus: 'Structured business diagnosis, hypothesis trees, and recommendation synthesis.',
    sample:
      'A subscription SaaS product saw trial-to-paid conversion drop 18% this quarter. How do you diagnose it?',
    cues: [
      'Break the funnel into clean, mutually exclusive drivers',
      'Prioritize the highest-impact hypotheses first',
      'End with an actionable recommendation and metric',
    ],
  },
  {
    id: 'guesstimate',
    name: 'Guesstimate',
    framework: 'Top-Down Math',
    target: '02:30',
    focus: 'Clear assumptions, top-down math, and verbal sanity checks without long silences.',
    sample:
      'Estimate how many coffee cups are used daily across a metro city of 5 million people.',
    cues: [
      'State every assumption clearly out loud',
      'Round numbers sensibly and narrate the math step by step',
      'Finish with a brief sanity check on the result',
    ],
  },
  {
    id: 'resume-deep-dive',
    name: 'Resume Deep-Dive',
    framework: 'Impact & Decisions',
    target: '03:00',
    focus: 'Probing follow-ups on your past projects, metrics, decisions, and role transitions.',
    sample:
      'Pick the project on your resume you are proudest of. What key tradeoff would you revisit today?',
    cues: [
      'Lead with context and the problem you owned',
      'Quantify the before-and-after impact honestly',
      'Reflect candidly on what you would improve now',
    ],
  },
] as const;

const VOICES = ['Zephyr', 'Kore', 'Charon', 'Aoede', 'Puck', 'Fenrir'] as const;

const WAVE_BARS = [
  0.26, 0.42, 0.34, 0.68, 0.52, 0.94, 0.62, 0.88, 1.0, 0.72, 0.9, 0.58, 0.84,
  0.48, 0.76, 0.96, 0.64, 0.86, 0.54, 0.7, 0.44, 0.6, 0.36, 0.46, 0.3, 0.42,
];

export function LandingPage({
  onStartSignup,
  onStartSignin,
  onOpenLegal,
}: LandingPageProps) {
  const [coachImgFailed, setCoachImgFailed] = useState(false);
  const [deskImgFailed, setDeskImgFailed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('listening');
  const [previewTrackIdx, setPreviewTrackIdx] = useState(0);
  const [selectedTrackId, setSelectedTrackId] = useState<string>(TRACK_INDEX[0].id);
  const [demoRounds, setDemoRounds] = useState(3);

  const activeSample = HERO_TRACK_SAMPLES[previewTrackIdx];
  const activeExplorerTrack =
    TRACK_INDEX.find((t) => t.id === selectedTrackId) ?? TRACK_INDEX[0];

  const handleLegalClick = (e: React.MouseEvent, page: 'privacy' | 'terms') => {
    e.preventDefault();
    onOpenLegal(page);
  };

  return (
    <div className="cadence-shell min-h-screen">
      <header className="cadence-header sticky top-0 z-40 border-b">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-6 px-6">
          <a href="#top" className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <span className="cadence-brand-mark" aria-hidden="true">C</span>
            <span className="font-display text-lg font-extrabold tracking-tight text-slate-950">
              Cadence
            </span>
          </a>

          <nav aria-label="Primary" className="hidden items-center gap-1 text-sm md:flex">
            <a href="#studio" className="cadence-nav-item">Studio</a>
            <a href="#tracks" className="cadence-nav-item">Tracks</a>
            <a href="#how-it-works" className="cadence-nav-item">How it works</a>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={onStartSignin}
              className="cadence-secondary hidden h-9 items-center rounded-lg px-3.5 text-sm font-medium sm:inline-flex whitespace-nowrap shrink-0"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={onStartSignup}
              className="cadence-primary inline-flex h-9 items-center gap-1.5 rounded-lg px-4 text-sm font-semibold whitespace-nowrap shrink-0"
            >
              Start free
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="cadence-theme-toggle inline-flex h-9 w-9 items-center justify-center rounded-lg md:hidden"
            >
              {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav aria-label="Mobile" className="border-t border-slate-200 bg-white px-6 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-medium text-slate-800">
              <a href="#studio" onClick={() => setMobileMenuOpen(false)}>Studio</a>
              <a href="#tracks" onClick={() => setMobileMenuOpen(false)}>Tracks</a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>How it works</a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onStartSignin();
                }}
                className="border-t border-slate-200 pt-3 text-left font-semibold"
              >
                Sign in
              </button>
            </div>
          </nav>
        )}
      </header>

      <main id="top">
        {/* Hero — Bold Audio Instrument Stage */}
        <section className="mx-auto max-w-6xl px-6 pb-20 pt-14 sm:pt-20 lg:pb-24">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-12">
            <div className="lg:col-span-5">
              <h1
                className="font-display font-extrabold tracking-[-0.035em] text-slate-950 text-balance"
                style={{ fontSize: 'clamp(2.6rem, 4.9vw, 4.15rem)', lineHeight: 1.03 }}
              >
                Speak better in interviews.
              </h1>

              <p className="mt-5 text-base leading-relaxed text-slate-600 sm:text-lg">
                Real-time voice mock interviews that measure your pace, catch filler words as you speak, and score every answer with a structured rubric.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onStartSignup}
                  className="cadence-rec-btn h-12 rounded-lg px-5 text-sm font-semibold"
                >
                  <span className="h-2.5 w-2.5 rounded-full bg-white" aria-hidden="true" />
                  Start a live session
                </button>
                <a
                  href="#tracks"
                  className="cadence-secondary inline-flex h-12 items-center gap-2 rounded-lg px-5 text-sm font-semibold"
                >
                  Explore tracks
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-4 border-t border-slate-200 pt-6">
                <div>
                  <p className="font-mono text-2xl font-semibold text-slate-950 tabular-nums">7</p>
                  <p className="text-xs font-medium text-slate-500">Tracks</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-semibold text-slate-950 tabular-nums">6</p>
                  <p className="text-xs font-medium text-slate-500">Voices</p>
                </div>
                <div>
                  <p className="font-mono text-2xl font-semibold text-slate-950 tabular-nums">2-5</p>
                  <p className="text-xs font-medium text-slate-500">Loop rounds</p>
                </div>
              </div>
            </div>

            {/* Tactile Hardware Voice Console Preview */}
            <div className="lg:col-span-7">
              <div
                className="cadence-studio overflow-hidden rounded-2xl"
                data-state={previewMode === 'scored' ? 'idle' : previewMode}
              >
                {/* Console Top Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 bg-white/[0.03] px-5 py-3.5 sm:px-6">
                  <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/30 p-1">
                    {HERO_TRACK_SAMPLES.map((sample, idx) => (
                      <button
                        key={sample.id}
                        type="button"
                        onClick={() => setPreviewTrackIdx(idx)}
                        className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                          previewTrackIdx === idx
                            ? 'bg-white text-[#0A0F14]'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 font-mono text-xs tabular-nums text-slate-300">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor:
                          previewMode === 'listening'
                            ? '#2DD4A0'
                            : previewMode === 'speaking'
                              ? '#22C3D6'
                              : '#64748B',
                      }}
                    />
                    <span>{activeSample.elapsed}</span>
                    <span className="text-slate-600">/</span>
                    <span className="text-slate-500">{activeSample.target}</span>
                  </div>
                </div>

                {/* Console Body */}
                <div className="p-6 sm:p-7">
                  <div className="flex items-center gap-3">
                    {!coachImgFailed ? (
                      <img
                        src={coachPortraitImg}
                        alt="Cadence voice coach"
                        referrerPolicy="no-referrer"
                        onError={() => setCoachImgFailed(true)}
                        className="h-10 w-10 rounded-full border border-white/20 object-cover object-top"
                      />
                    ) : (
                      <span className="inline-grid h-10 w-10 place-items-center rounded-full bg-white/10 text-xs font-bold text-white">
                        Z
                      </span>
                    )}
                    <div>
                      <p className="text-sm font-semibold text-white">Zephyr · Mock Interviewer</p>
                      <p className="text-xs text-slate-400">{activeSample.framework}</p>
                    </div>
                  </div>

                  <p className="mt-5 font-display text-xl font-bold leading-snug tracking-tight text-white sm:text-2xl">
                    &ldquo;{activeSample.prompt}&rdquo;
                  </p>

                  {/* Hardware VU Waveform Meter */}
                  <div className="mt-6 rounded-xl border border-white/10 bg-black/35 px-4 pb-4 pt-3">
                    {/* Analog time ticks */}
                    <div className="mb-3 flex items-center justify-between font-mono text-[10px] text-slate-500" aria-hidden="true">
                      <span>-24dB</span>
                      <span>-12dB</span>
                      <span>0dB</span>
                      <span>-12dB</span>
                      <span>-24dB</span>
                    </div>

                    <div className="flex h-16 items-center justify-between gap-1" aria-hidden="true">
                      {WAVE_BARS.map((peak, idx) => {
                        const heightPct =
                          previewMode === 'scored'
                            ? 18 + Math.round(peak * 32)
                            : 24 + Math.round(peak * 74);
                        const barColor =
                          previewMode === 'listening'
                            ? '#2DD4A0'
                            : previewMode === 'speaking'
                              ? '#22C3D6'
                              : '#64748B';
                        return (
                          <span
                            key={idx}
                            className="cadence-wave-bar w-full max-w-[5px] rounded-full"
                            style={{
                              height: `${heightPct}%`,
                              backgroundColor: barColor,
                              ['--wave-dur' as string]: `${
                                previewMode === 'scored' ? 2.5 : 0.72 + (idx % 5) * 0.14
                              }s`,
                              ['--wave-delay' as string]: `${(idx % 7) * 0.08}s`,
                            }}
                          />
                        );
                      })}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3 border-t border-white/10 pt-3 text-xs">
                      <p className="truncate text-slate-300">
                        {previewMode === 'speaking' ? (
                          <>
                            <span className="font-semibold text-[#22C3D6]">Coach: </span>
                            {activeSample.coachLine}
                          </>
                        ) : previewMode === 'listening' ? (
                          <>
                            <span className="font-semibold text-[#2DD4A0]">You: </span>
                            {activeSample.youLine}
                          </>
                        ) : (
                          <>
                            <span className="font-semibold text-white">Score: </span>
                            Clear framing, concise tradeoff, strong outcome
                          </>
                        )}
                      </p>
                      <span className="font-mono font-semibold text-white tabular-nums shrink-0">
                        {previewMode === 'scored' ? `${activeSample.score}/100` : `${activeSample.wpm} WPM`}
                      </span>
                    </div>
                  </div>

                  {/* Tactile Control Deck */}
                  <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPreviewMode('listening')}
                        className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-all ${
                          previewMode === 'listening'
                            ? 'bg-[#2DD4A0] text-[#0A0F14]'
                            : 'cadence-studio-btn'
                        }`}
                      >
                        <Mic className="h-3.5 w-3.5" />
                        Your turn
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode('speaking')}
                        className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-all ${
                          previewMode === 'speaking'
                            ? 'bg-[#22C3D6] text-[#0A0F14]'
                            : 'cadence-studio-btn'
                        }`}
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Coach
                      </button>
                      <button
                        type="button"
                        onClick={() => setPreviewMode('scored')}
                        className={`inline-flex h-9 items-center gap-2 rounded-lg px-3.5 text-xs font-semibold transition-all ${
                          previewMode === 'scored'
                            ? 'bg-white text-[#0A0F14]'
                            : 'cadence-studio-btn'
                        }`}
                      >
                        Report
                      </button>
                    </div>

                    <span className="font-mono text-xs text-slate-400 tabular-nums">
                      Fillers: <strong className="text-white">{activeSample.fillers}/m</strong>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
        {/* Studio Capabilities — Crisp High-Contrast Cards & Real Studio Photography */}
        <section id="studio" className="border-t border-slate-200 py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                Built like a real voice studio.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-600">
                Every control is tuned for speaking out loud—low-latency turn taking, live pacing feedback, and structured reports you can actually learn from.
              </p>
            </div>

            <div className="mt-12 grid gap-5 lg:grid-cols-12">
              {/* Feature 1: Studio Desk Photo */}
              <article className="cadence-surface overflow-hidden rounded-2xl lg:col-span-7">
                <div className="grid h-full sm:grid-cols-12">
                  <div className="flex flex-col justify-between p-7 sm:col-span-6">
                    <div>
                      <h3 className="font-display text-xl font-bold text-slate-950">
                        Low-latency live voice
                      </h3>
                      <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                        Speak naturally without robotic pauses. Interrupt the interviewer, ask for a directional hint, and answer live follow-up questions with 6 distinct voices.
                      </p>
                    </div>
                    <div className="mt-6 flex flex-wrap gap-1.5 border-t border-slate-200 pt-4">
                      {VOICES.map((voice) => (
                        <span
                          key={voice}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[11px] font-medium text-slate-700"
                        >
                          {voice}
                        </span>
                      ))}
                    </div>
                  </div>
                  <div className="relative min-h-[240px] bg-[#0C1015] sm:col-span-6">
                    {!deskImgFailed ? (
                      <img
                        src={studioDeskImg}
                        alt="Minimalist acoustic interview desk with broadcast microphone"
                        referrerPolicy="no-referrer"
                        onError={() => setDeskImgFailed(true)}
                        className="absolute inset-0 h-full w-full object-cover object-center"
                      />
                    ) : (
                      <div className="flex h-full items-center justify-center text-xs text-slate-400">
                        Voice Studio
                      </div>
                    )}
                  </div>
                </div>
              </article>

              {/* Feature 2: Multi-Round Loops */}
              <article className="cadence-surface flex flex-col justify-between rounded-2xl p-7 lg:col-span-5">
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-950">
                    2 to 5 round mock loops
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    Chain rounds from a track mix or tailored JD deck. Completed rounds evaluate in the background while you keep moving, finishing with a combined PDF packet.
                  </p>
                </div>

                <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <span>Loop length</span>
                    <div className="flex items-center gap-1">
                      {[2, 3, 4, 5].map((n) => (
                        <button
                          key={n}
                          type="button"
                          onClick={() => setDemoRounds(n)}
                          className={`h-7 w-7 rounded-md font-mono text-xs font-semibold transition-colors ${
                            demoRounds === n
                              ? 'cadence-primary'
                              : 'border border-slate-300 bg-white text-slate-700 hover:border-slate-500'
                          }`}
                        >
                          {n}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="mt-3.5 flex gap-1.5">
                    {Array.from({ length: demoRounds }).map((_, idx) => (
                      <div key={idx} className="flex-1 space-y-1">
                        <div
                          className="h-2 rounded-sm"
                          style={{
                            backgroundColor:
                              idx === 0
                                ? '#0F8A5F'
                                : idx === 1
                                  ? '#0E7C90'
                                  : 'var(--rule-strong)',
                          }}
                        />
                        <p className="text-center font-mono text-[10px] font-medium text-slate-500">
                          R{idx + 1}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </article>

              {/* Feature 3: Resume + JD Prep */}
              <article className="cadence-surface flex flex-col justify-between rounded-2xl p-7 lg:col-span-5">
                <div>
                  <h3 className="font-display text-xl font-bold text-slate-950">
                    Resume &amp; JD prep decks
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    Upload your PDF or Word resume alongside a target job description. Cadence highlights skill gaps and builds a custom question deck saved to your account.
                  </p>
                </div>
                <div className="mt-6 flex items-center justify-between gap-2 border-t border-slate-200 pt-4 text-xs font-medium text-slate-600">
                  <span>In-memory parsing</span>
                  <span className="font-mono text-slate-900">5 MB max</span>
                </div>
              </article>

              {/* Feature 4: Progress Trajectory */}
              <article className="cadence-surface flex flex-col justify-between rounded-2xl p-7 lg:col-span-7">
                <div>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-display text-xl font-bold text-slate-950">
                      Track pace &amp; clarity over time
                    </h3>
                    <span className="font-mono text-xs font-medium text-emerald-700">
                      130-160 WPM zone
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                    Filter past sessions by track, timeframe, or keyword. Watch Clarity, Structure, Pacing, and Depth climb alongside your speaking rate and filler count.
                  </p>
                </div>

                <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <svg
                    viewBox="0 0 420 88"
                    className="h-20 w-full overflow-visible"
                    role="img"
                    aria-label="Sample upward interview score trajectory across target pacing band"
                  >
                    <rect x="0" y="20" width="420" height="28" rx="4" fill="#0F8A5F" fillOpacity="0.12" />
                    <line x1="0" y1="20" x2="420" y2="20" stroke="#94A3B8" strokeDasharray="3 4" strokeWidth="1" />
                    <line x1="0" y1="48" x2="420" y2="48" stroke="#94A3B8" strokeDasharray="3 4" strokeWidth="1" />
                    <path
                      d="M 8 70 L 76 58 L 144 61 L 212 43 L 280 37 L 348 28 L 412 18"
                      fill="none"
                      stroke="#0E7C90"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    {[
                      [8, 70],
                      [76, 58],
                      [144, 61],
                      [212, 43],
                      [280, 37],
                      [348, 28],
                      [412, 18],
                    ].map(([cx, cy], idx) => (
                      <circle
                        key={idx}
                        cx={cx}
                        cy={cy}
                        r={idx === 6 ? 4.5 : 3.2}
                        fill={idx === 6 ? '#0E7C90' : '#FFFFFF'}
                        stroke="#0E7C90"
                        strokeWidth="2"
                      />
                    ))}
                  </svg>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Interactive 7-Track Explorer */}
        <section id="tracks" className="border-t border-slate-200 bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                  7 tracks across 4 levels.
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Pick any track to preview a real prompt and the rubric cues interviewers listen for.
                </p>
              </div>
              <p className="text-xs font-medium text-slate-500">
                Entry · Mid · Senior · Staff
              </p>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-12 lg:items-start">
              <div className="flex flex-wrap gap-2 lg:col-span-4 lg:flex-col">
                {TRACK_INDEX.map((track) => {
                  const active = track.id === activeExplorerTrack.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => setSelectedTrackId(track.id)}
                      className={`flex items-center justify-between rounded-lg border px-4 py-3 text-left text-sm font-semibold transition-all ${
                        active
                          ? 'cadence-primary'
                          : 'border-slate-200 bg-slate-50 text-slate-800 hover:border-slate-400 hover:bg-white'
                      }`}
                    >
                      <span>{track.name}</span>
                      <ArrowRight className={`hidden h-4 w-4 lg:block ${active ? 'opacity-100' : 'opacity-30'}`} />
                    </button>
                  );
                })}
              </div>

              <div key={activeExplorerTrack.id} className="cadence-surface rounded-2xl p-7 sm:p-8 lg:col-span-8">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
                  <div className="flex items-center gap-3">
                    <h3 className="font-display text-xl font-bold text-slate-950">
                      {activeExplorerTrack.name}
                    </h3>
                    <span className="rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                      {activeExplorerTrack.framework}
                    </span>
                  </div>
                  <span className="font-mono text-xs font-semibold text-slate-600">
                    {activeExplorerTrack.target} target
                  </span>
                </div>

                <p className="mt-4 text-sm text-slate-600">{activeExplorerTrack.focus}</p>

                <blockquote className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-5 font-display text-lg font-bold leading-snug text-slate-950">
                  &ldquo;{activeExplorerTrack.sample}&rdquo;
                </blockquote>

                <div className="mt-6">
                  <p className="text-xs font-semibold text-slate-900">What interviewers listen for</p>
                  <ul className="mt-3 space-y-2.5">
                    {activeExplorerTrack.cues.map((cue) => (
                      <li key={cue} className="flex items-start gap-2.5 text-sm text-slate-700">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        <span>{cue}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-7 border-t border-slate-200 pt-5">
                  <button
                    type="button"
                    onClick={onStartSignup}
                    className="cadence-rec-btn h-10 rounded-lg px-4 text-sm font-semibold"
                  >
                    <Mic className="h-4 w-4" />
                    Practice {activeExplorerTrack.name}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How it works */}
        <section id="how-it-works" className="border-t border-slate-200 py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              Up and running in minutes.
            </h2>

            <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {[
                { n: '01', title: 'Sign in', body: 'Google or email syncs your session reports and decks across devices.' },
                { n: '02', title: 'Add Gemini key', body: 'Paste your own API key once. It stays inside your browser only.' },
                { n: '03', title: 'Speak live', body: 'Pick a track, JD deck, or multi-round loop and answer out loud.' },
                { n: '04', title: 'Review & repeat', body: 'Read rubric scores, tighter rewrites, and export PDF packets.' },
              ].map((step) => (
                <div key={step.n} className="cadence-surface rounded-xl p-6">
                  <span className="font-mono text-xs font-semibold text-slate-500">{step.n}</span>
                  <h3 className="mt-3 font-display text-base font-bold text-slate-950">{step.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{step.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Closing Console Banner */}
        <section className="border-t border-slate-200 bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="cadence-studio rounded-2xl px-8 py-12 sm:px-12 lg:flex lg:items-center lg:justify-between lg:gap-12">
              <div className="max-w-xl">
                <h2 className="font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
                  Hear how your next interview sounds.
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
                  Free account with your own Gemini API key from{' '}
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 font-medium text-white underline decoration-white/40 underline-offset-4 hover:decoration-white"
                  >
                    Google AI Studio
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  . Never saved in the cloud database.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3 lg:mt-0 lg:shrink-0">
                <button
                  type="button"
                  onClick={onStartSignup}
                  className="cadence-rec-btn h-12 rounded-lg px-6 text-sm font-semibold"
                >
                  <span className="h-2.5 w-2.5 rounded-full bg-white" aria-hidden="true" />
                  Start practicing
                </button>
                <button
                  type="button"
                  onClick={onStartSignin}
                  className="cadence-studio-btn h-12 rounded-lg px-5 text-sm font-semibold"
                >
                  Sign in
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 px-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="cadence-brand-mark" aria-hidden="true">C</span>
            <span className="font-display text-sm font-extrabold text-slate-950">Cadence</span>
            <span className="text-xs text-slate-500">&copy; {new Date().getFullYear()}</span>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-slate-600">
            <a href="#studio" className="hover:text-slate-950">Studio</a>
            <a href="#tracks" className="hover:text-slate-950">Tracks</a>
            <a href="#how-it-works" className="hover:text-slate-950">How it works</a>
            <a href="/privacy" onClick={(e) => handleLegalClick(e, 'privacy')} className="hover:text-slate-950">
              Privacy
            </a>
            <a href="/terms" onClick={(e) => handleLegalClick(e, 'terms')} className="hover:text-slate-950">
              Terms
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
