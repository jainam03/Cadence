import { useState } from 'react';
import { ArrowRight, ArrowUpRight, Check, Menu, X } from 'lucide-react';
import coachPortraitImg from '../assets/images/coach_portrait_1798189164363.jpg';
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
    target: '2:30',
    prompt:
      'Tell me about a time you disagreed with a teammate or manager on an important decision. How did you handle it, and what happened?',
    transcriptCoach: 'What data or prototype did you use to bring everyone onto the same page?',
    transcriptYou: 'I drafted a quick benchmark comparing latency under both approaches...',
    wpm: 142,
    fillers: '0.8',
    score: 88,
  },
  {
    id: 'technical',
    label: 'Technical',
    framework: 'Tradeoff Clarity',
    target: '2:45',
    prompt:
      'Walk me through how you would debug a sudden spike in p99 API latency after a routine deployment.',
    transcriptCoach: 'Where would you look first to isolate the regression quickly?',
    transcriptYou: 'I would correlate the deploy timestamp against database query plans and cache hit rates...',
    wpm: 148,
    fillers: '0.4',
    score: 91,
  },
  {
    id: 'system-design',
    label: 'System Design',
    framework: 'Scope and Bottlenecks',
    target: '4:00',
    prompt:
      'Design a real-time notification system capable of delivering millions of alerts per minute with low delay.',
    transcriptCoach: 'How do you prevent noisy fan-out from stalling critical alerts?',
    transcriptYou: 'I would separate priority queues by channel and shard workers by tenant...',
    wpm: 136,
    fillers: '1.1',
    score: 85,
  },
] as const;

const STEPS = [
  {
    step: '1',
    title: 'Sign in and connect your Gemini key',
    body: 'Use Google or email to sync your history across devices. Paste your own Gemini API key next—it stays inside your browser.',
  },
  {
    step: '2',
    title: 'Choose a track, deck, or loop',
    body: 'Pick from 7 interview tracks, upload a resume and job description, or chain 2 to 5 sequential rounds for realistic stamina.',
  },
  {
    step: '3',
    title: 'Answer out loud in real time',
    body: 'Speak naturally with low-latency audio capture and 6 interviewer voices. Interrupt, ask for a hint, and watch live pacing.',
  },
  {
    step: '4',
    title: 'Read the rubric and re-run',
    body: 'Review scores across Clarity, Structure, Pacing, and Depth alongside tighter answer rewrites and exportable PDF packets.',
  },
] as const;

const PLAYBOOK_ITEMS = [
  {
    number: '01',
    title: 'Fix your pace before polishing wording',
    body: 'Aim for 130-160 words per minute and keep filler words under 2.0 per minute. Slowing down cuts rambling stories and lifts clarity scores right away.',
  },
  {
    number: '02',
    title: 'Run a 3-round loop before real calls',
    body: 'Upload the exact job description and your resume, then run back-to-back rounds without resetting. Sequential questions surface gaps that isolated drills hide.',
  },
  {
    number: '03',
    title: 'Target one weak rubric pillar at a time',
    body: 'Compare your transcript side by side with the report rewrite, pick your lowest dimension, and answer the same prompt again focusing only on that fix.',
  },
  {
    number: '04',
    title: 'Track trends, not single scores',
    body: 'One hard prompt is noise. Filter your history by track and timeframe to see whether your average score and speaking rate actually move.',
  },
] as const;

const TRACK_INDEX = [
  {
    id: 'behavioral',
    name: 'Behavioral',
    framework: 'STAR Method',
    target: '2:30',
    focus: 'Conflict, ownership, ambiguity, and leadership stories scored on STAR framing.',
    sample:
      'Describe a project where the goals or requirements were unclear when you started. How did you create alignment and deliver?',
    cues: [
      'Define the exact source of ambiguity and constraints',
      'Highlight your personal actions over team actions',
      'Close with a measurable outcome and takeaway',
    ],
  },
  {
    id: 'technical',
    name: 'Technical',
    framework: 'Problem and Tradeoff',
    target: '2:45',
    focus: 'Core engineering concepts, debugging walkthroughs, and concise tradeoff explanations.',
    sample:
      'Explain how you would investigate a memory leak in a production service without taking it offline.',
    cues: [
      'Establish baseline signals and reproduction scope',
      'Articulate clear tradeoffs for each diagnostic step',
      'Propose a safe mitigation before root-cause fix',
    ],
  },
  {
    id: 'system-design',
    name: 'System Design',
    framework: 'Scope and Scale',
    target: '4:00',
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
    target: '2:30',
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
    target: '3:30',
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
    target: '2:30',
    focus: 'Clear assumptions, top-down math, and verbal sanity checks without long silences.',
    sample:
      'Estimate how many coffee cups are used daily across a major metro city of 5 million people.',
    cues: [
      'State every assumption clearly out loud',
      'Round numbers sensibly and narrate the math step by step',
      'Finish with a brief sanity check on the result',
    ],
  },
  {
    id: 'resume-deep-dive',
    name: 'Resume Deep-Dive',
    framework: 'Impact and Decisions',
    target: '3:00',
    focus: 'Probing follow-ups on your past projects, metrics, decisions, and role transitions.',
    sample:
      'Pick the project on your resume you are proudest of. What key tradeoff did you make that you would revisit today?',
    cues: [
      'Lead with context and the problem you owned',
      'Quantify the before-and-after impact honestly',
      'Reflect candidly on what you would improve now',
    ],
  },
] as const;

const VOICES = ['Zephyr', 'Kore', 'Charon', 'Aoede', 'Puck', 'Fenrir'] as const;

const WAVE_BARS = [
  0.34, 0.56, 0.42, 0.78, 0.62, 0.94, 0.58, 0.85, 1.0, 0.74, 0.92, 0.68, 0.82,
  0.54, 0.76, 0.96, 0.64, 0.88, 0.52, 0.72, 0.46, 0.64, 0.38, 0.5,
];

export function LandingPage({
  onStartSignup,
  onStartSignin,
  onOpenLegal,
}: LandingPageProps) {
  const [coachImgFailed, setCoachImgFailed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [previewMode, setPreviewMode] = useState<PreviewMode>('speaking');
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
          <a
            href="#top"
            className="flex items-center gap-2.5 whitespace-nowrap shrink-0"
          >
            <span className="cadence-brand-mark" aria-hidden="true">C</span>
            <span className="font-display-serif text-xl font-medium tracking-tight text-slate-950">
              Cadence
            </span>
          </a>

          <nav
            aria-label="Primary"
            className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex"
          >
            <a href="#how-it-works" className="transition-colors hover:text-slate-950">
              How it works
            </a>
            <a href="#studio" className="transition-colors hover:text-slate-950">
              Studio
            </a>
            <a href="#tracks" className="transition-colors hover:text-slate-950">
              Tracks
            </a>
            <a href="#playbook" className="transition-colors hover:text-slate-950">
              Playbook
            </a>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={onStartSignin}
              className="hidden rounded-md px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-950 sm:inline-flex whitespace-nowrap shrink-0"
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={onStartSignup}
              className="cadence-primary inline-flex items-center gap-1.5 rounded-md px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0"
            >
              Start practicing
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={mobileMenuOpen}
              className="cadence-theme-toggle inline-flex h-9 w-9 items-center justify-center rounded-md md:hidden"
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
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)} className="py-1">
                How it works
              </a>
              <a href="#studio" onClick={() => setMobileMenuOpen(false)} className="py-1">
                Studio
              </a>
              <a href="#tracks" onClick={() => setMobileMenuOpen(false)} className="py-1">
                Tracks
              </a>
              <a href="#playbook" onClick={() => setMobileMenuOpen(false)} className="py-1">
                Playbook
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onStartSignin();
                }}
                className="border-t border-slate-200 pt-3 text-left text-slate-900"
              >
                Sign in to an existing account
              </button>
            </div>
          </nav>
        )}
      </header>

      <main id="top">
        {/* Hero — Open Editorial Split + Real Interactive Broadcast Booth */}
        <section className="mx-auto max-w-6xl px-6 pb-20 pt-14 sm:pt-20 lg:pb-28">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-center lg:gap-14">
            <div className="lg:col-span-6">
              <p className="text-sm font-medium text-slate-600">
                Live voice mock-interview coach
              </p>

              <h1
                className="mt-4 font-display-serif font-medium tracking-[-0.025em] text-slate-950 text-balance"
                style={{ fontSize: 'clamp(2.65rem, 4.8vw, 4.25rem)', lineHeight: 1.04 }}
              >
                Practice interviews out loud. Hear what needs work.
              </h1>

              <p className="mt-6 max-w-lg text-base leading-relaxed text-slate-600 sm:text-[17px]">
                Speak through behavioral, technical, and system design questions with live pacing and filler detection, resume-matched decks, and structured rubric reports.
              </p>

              <div className="mt-9 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onStartSignup}
                  className="cadence-primary inline-flex items-center gap-2 rounded-md px-5 py-3 text-sm font-medium"
                >
                  Create free account
                  <ArrowRight className="h-4 w-4" />
                </button>
                <a
                  href="#tracks"
                  className="cadence-secondary inline-flex items-center rounded-md px-5 py-3 text-sm font-medium"
                >
                  Browse 7 tracks
                </a>
              </div>

              <div className="mt-10 flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-slate-200 pt-6 text-sm text-slate-600">
                <span>
                  <strong className="font-mono font-medium text-slate-950">7</strong> tracks
                </span>
                <span>
                  <strong className="font-mono font-medium text-slate-950">6</strong> voices
                </span>
                <span>
                  <strong className="font-mono font-medium text-slate-950">4</strong> levels
                </span>
                <span>Bring your own Gemini key</span>
              </div>
            </div>

            {/* Interactive Broadcast Booth Preview */}
            <div className="lg:col-span-6">
              <div
                className="cadence-studio rounded-xl p-6 sm:p-7"
                data-state={previewMode === 'scored' ? 'idle' : previewMode}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
                  <div className="flex items-center gap-3">
                    {!coachImgFailed ? (
                      <img
                        src={coachPortraitImg}
                        alt="Interview coach portrait"
                        referrerPolicy="no-referrer"
                        onError={() => setCoachImgFailed(true)}
                        className="h-9 w-9 rounded-md border border-white/15 object-cover object-top"
                      />
                    ) : (
                      <span className="inline-grid h-9 w-9 place-items-center rounded-md bg-white/10 text-xs font-medium text-white">
                        Z
                      </span>
                    )}
                    <div>
                      <p className="text-sm font-medium text-[#F3F1EC]">Zephyr</p>
                      <p className="text-xs text-[#9C9990]">
                        {activeSample.framework} ·{' '}
                        <span className="font-mono">{activeSample.target}</span> target
                      </p>
                    </div>
                  </div>

                  <span className="inline-flex items-center gap-2 text-xs font-medium text-[#D6D3CB]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{
                        backgroundColor:
                          previewMode === 'listening'
                            ? '#3CA37D'
                            : previewMode === 'speaking'
                              ? '#DF6247'
                              : '#8F8C83',
                      }}
                    />
                    {previewMode === 'speaking'
                      ? 'Coach speaking'
                      : previewMode === 'listening'
                        ? 'Your turn'
                        : 'Report ready'}
                  </span>
                </div>

                {/* Track underline switcher */}
                <div className="mt-4 flex items-center gap-5 border-b border-white/10 text-xs">
                  {HERO_TRACK_SAMPLES.map((sample, idx) => (
                    <button
                      key={sample.id}
                      type="button"
                      onClick={() => setPreviewTrackIdx(idx)}
                      className={`border-b-2 pb-2.5 font-medium transition-colors ${
                        previewTrackIdx === idx
                          ? 'border-[#DF6247] text-[#F3F1EC]'
                          : 'border-transparent text-[#8F8C83] hover:text-[#D6D3CB]'
                      }`}
                    >
                      {sample.label}
                    </button>
                  ))}
                </div>

                <p className="mt-5 font-display-serif text-xl font-normal leading-snug text-[#F3F1EC]">
                  &ldquo;{activeSample.prompt}&rdquo;
                </p>

                {/* Waveform readout */}
                <div className="mt-6 border-y border-white/10 py-5">
                  <div className="flex h-12 items-center justify-between gap-1.5" aria-hidden="true">
                    {WAVE_BARS.map((peak, idx) => {
                      const heightPct =
                        previewMode === 'scored'
                          ? 20 + Math.round(peak * 32)
                          : 26 + Math.round(peak * 72);
                      const barColor =
                        previewMode === 'listening'
                          ? '#4FB38E'
                          : previewMode === 'speaking'
                            ? '#DF6247'
                            : '#7A7770';
                      return (
                        <span
                          key={idx}
                          className="cadence-wave-bar w-full max-w-[4px] rounded-sm"
                          style={{
                            height: `${heightPct}%`,
                            backgroundColor: barColor,
                            ['--wave-dur' as string]: `${
                              previewMode === 'scored' ? 2.6 : 0.78 + (idx % 5) * 0.16
                            }s`,
                            ['--wave-delay' as string]: `${(idx % 7) * 0.08}s`,
                          }}
                        />
                      );
                    })}
                  </div>

                  <p className="mt-4 text-xs leading-relaxed text-[#C5C2B9]">
                    {previewMode === 'speaking' ? (
                      <>
                        <span className="font-medium text-[#F3F1EC]">Coach: </span>
                        {activeSample.transcriptCoach}
                      </>
                    ) : previewMode === 'listening' ? (
                      <>
                        <span className="font-medium text-[#4FB38E]">You: </span>
                        {activeSample.transcriptYou}
                      </>
                    ) : (
                      <>
                        <span className="font-medium text-[#F3F1EC]">Rubric: </span>
                        Clear framing, concrete tradeoff, concise result —{' '}
                        <span className="font-mono text-[#F3F1EC]">{activeSample.score}/100</span>
                      </>
                    )}
                  </p>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1 rounded-md border border-white/10 p-0.5 text-xs">
                    {(
                      [
                        { id: 'speaking', label: 'Coach' },
                        { id: 'listening', label: 'You' },
                        { id: 'scored', label: 'Report' },
                      ] as const
                    ).map((tab) => (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setPreviewMode(tab.id)}
                        className={`rounded px-2.5 py-1 font-medium transition-colors ${
                          previewMode === tab.id
                            ? 'bg-white/12 text-[#F3F1EC]'
                            : 'text-[#8F8C83] hover:text-[#D6D3CB]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-4 font-mono text-xs tabular-nums text-[#C5C2B9]">
                    <span>
                      {activeSample.wpm} <span className="text-[#7A7770]">WPM</span>
                    </span>
                    <span>
                      {activeSample.fillers} <span className="text-[#7A7770]">fillers/m</span>
                    </span>
                  </div>
                </div>
              </div>
              <p className="mt-3 text-right text-xs text-slate-500">
                Interactive sample preview — switch tracks or playback states above.
              </p>
            </div>
          </div>
        </section>
        {/* How it works — open hairline columns, no box soup */}
        <section id="how-it-works" className="border-t border-slate-200 py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-xl">
              <h2 className="font-display-serif text-3xl font-medium tracking-tight text-slate-950 sm:text-4xl">
                Four steps from sign-in to scored feedback.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-600">
                No subscription tier and no typing drills. Connect a Gemini API key once and start speaking.
              </p>
            </div>

            <div className="mt-14 grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((item) => (
                <article key={item.step} className="border-t border-slate-300 pt-5">
                  <span className="font-mono text-xs font-medium text-slate-500">
                    {item.step}
                  </span>
                  <h3 className="mt-3 text-base font-semibold leading-snug text-slate-950">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.body}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Studio Capabilities — asymmetric editorial bands */}
        <section id="studio" className="border-t border-slate-200 bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="max-w-xl">
              <h2 className="font-display-serif text-3xl font-medium tracking-tight text-slate-950 sm:text-4xl">
                Built around how spoken interviews actually go.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-slate-600">
                Live voice conversation paired with objective pacing metrics and reports you can revisit before the real call.
              </p>
            </div>

            <div className="mt-14 space-y-16">
              {/* Row 1: Voice Studio + Coach photo */}
              <div className="grid gap-10 border-t border-slate-200 pt-10 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-6">
                  <h3 className="text-xl font-semibold tracking-tight text-slate-950">
                    Low-latency voice studio with 6 voices
                  </h3>
                  <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-600">
                    Off-main-thread AudioWorklet capture keeps turn-taking natural. Think out loud, interrupt the interviewer mid-sentence, ask for a hint when stuck, and respond to real follow-ups.
                  </p>
                  <p className="mt-5 text-xs text-slate-500">
                    Voices: <span className="font-medium text-slate-800">{VOICES.join(', ')}</span>
                  </p>
                </div>
                <div className="lg:col-span-6">
                  <div className="overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                    {!coachImgFailed ? (
                      <img
                        src={coachPortraitImg}
                        alt="Calm interviewer listening in a quiet studio"
                        referrerPolicy="no-referrer"
                        onError={() => setCoachImgFailed(true)}
                        className="h-64 w-full object-cover object-top sm:h-72"
                      />
                    ) : (
                      <div className="flex h-64 items-center justify-center text-sm text-slate-500">
                        Live Voice Studio
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Row 2: Mock Loops + JD Prep side by side on open rules */}
              <div className="grid gap-12 border-t border-slate-200 pt-10 md:grid-cols-2">
                <div>
                  <h3 className="text-xl font-semibold tracking-tight text-slate-950">
                    Full loops of 2 to 5 rounds
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    Run sequential rounds from a track mix or a tailored JD deck. Completed rounds evaluate in the background while you keep going, ending with a combined packet.
                  </p>

                  <div className="mt-6">
                    <div className="flex items-center justify-between text-xs text-slate-600">
                      <span>Preview round count</span>
                      <div className="flex items-center gap-1">
                        {[2, 3, 4, 5].map((n) => (
                          <button
                            key={n}
                            type="button"
                            onClick={() => setDemoRounds(n)}
                            className={`h-7 w-7 rounded font-mono text-xs font-medium transition-colors ${
                              demoRounds === n
                                ? 'bg-slate-900 text-white'
                                : 'border border-slate-200 text-slate-600 hover:border-slate-400'
                            }`}
                          >
                            {n}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="mt-3 flex gap-1.5">
                      {Array.from({ length: demoRounds }).map((_, idx) => (
                        <div key={idx} className="flex-1 space-y-1">
                          <div
                            className="h-1.5 rounded-sm"
                            style={{
                              backgroundColor:
                                idx === 0
                                  ? 'var(--good)'
                                  : idx === 1
                                    ? 'var(--accent)'
                                    : 'var(--rule-strong)',
                            }}
                          />
                          <p className="font-mono text-[10px] text-slate-500">R{idx + 1}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="text-xl font-semibold tracking-tight text-slate-950">
                    Resume and job-description decks
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    Upload your resume alongside a target job description. Cadence parses both in memory, surfaces likely skill gaps, and builds a tailored question deck saved to your account.
                  </p>
                  <p className="mt-6 border-t border-slate-200 pt-4 text-xs text-slate-500">
                    PDF and Word (.docx) files are parsed in memory up to 5 MB and never stored as raw uploads.
                  </p>
                </div>
              </div>

              {/* Row 3: Progress Chart */}
              <div className="grid gap-10 border-t border-slate-200 pt-10 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-5">
                  <h3 className="text-xl font-semibold tracking-tight text-slate-950">
                    Measured pacing and score history
                  </h3>
                  <p className="mt-3 text-sm leading-relaxed text-slate-600">
                    Filter past sessions by track, timeframe, or keyword. Watch rubric scores across Clarity, Structure, Pacing, and Depth alongside your speaking rate against the 130-160 WPM target zone.
                  </p>
                </div>
                <div className="lg:col-span-7">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
                    <div className="mb-3 flex items-center justify-between text-xs text-slate-500">
                      <span>Sample score trajectory</span>
                      <span className="font-mono text-slate-700">130-160 WPM band</span>
                    </div>
                    <svg
                      viewBox="0 0 420 96"
                      className="h-24 w-full overflow-visible"
                      role="img"
                      aria-label="Sample upward interview score trajectory across a target band"
                    >
                      <rect x="0" y="24" width="420" height="30" fill="#1F6F54" fillOpacity="0.1" />
                      <line x1="0" y1="24" x2="420" y2="24" stroke="#9A968E" strokeDasharray="3 4" strokeWidth="0.8" />
                      <line x1="0" y1="54" x2="420" y2="54" stroke="#9A968E" strokeDasharray="3 4" strokeWidth="0.8" />
                      <path
                        d="M 8 76 L 76 64 L 144 66 L 212 49 L 280 41 L 348 33 L 412 22"
                        fill="none"
                        stroke="#C84B31"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {[
                        [8, 76],
                        [76, 64],
                        [144, 66],
                        [212, 49],
                        [280, 41],
                        [348, 33],
                        [412, 22],
                      ].map(([cx, cy], idx) => (
                        <circle
                          key={idx}
                          cx={cx}
                          cy={cy}
                          r={idx === 6 ? 4.2 : 3}
                          fill={idx === 6 ? '#C84B31' : '#FFFFFF'}
                          stroke="#C84B31"
                          strokeWidth="1.8"
                        />
                      ))}
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Track Explorer — clean list + single open detail pane */}
        <section id="tracks" className="border-t border-slate-200 py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
              <div>
                <h2 className="font-display-serif text-3xl font-medium tracking-tight text-slate-950 sm:text-4xl">
                  7 tracks across 4 levels.
                </h2>
                <p className="mt-2 text-sm text-slate-600">
                  Select a track to inspect a sample prompt and what interviewers listen for.
                </p>
              </div>
              <p className="text-xs text-slate-500">
                Levels: <span className="font-medium text-slate-800">Entry · Mid · Senior · Staff</span>
              </p>
            </div>

            <div className="mt-10 grid gap-10 lg:grid-cols-12 lg:items-start">
              <div className="divide-y divide-slate-200 border-y border-slate-200 lg:col-span-4">
                {TRACK_INDEX.map((track) => {
                  const active = track.id === activeExplorerTrack.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => setSelectedTrackId(track.id)}
                      className={`flex w-full items-center justify-between py-3.5 text-left transition-colors ${
                        active ? 'text-slate-950' : 'text-slate-600 hover:text-slate-950'
                      }`}
                    >
                      <span className={`text-sm ${active ? 'font-semibold' : 'font-medium'}`}>
                        {track.name}
                      </span>
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor: active ? 'var(--accent)' : 'transparent',
                        }}
                      />
                    </button>
                  );
                })}
              </div>

              <div key={activeExplorerTrack.id} className="lg:col-span-8">
                <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-slate-200 pb-4">
                  <div className="flex flex-wrap items-baseline gap-3">
                    <h3 className="font-display-serif text-2xl font-medium text-slate-950">
                      {activeExplorerTrack.name}
                    </h3>
                    <span className="text-xs text-slate-500">
                      {activeExplorerTrack.framework}
                    </span>
                  </div>
                  <span className="font-mono text-xs text-slate-500">
                    {activeExplorerTrack.target} target
                  </span>
                </div>

                <p className="mt-4 text-sm text-slate-600">{activeExplorerTrack.focus}</p>

                <blockquote className="mt-6 border-l-2 border-slate-900 pl-5 font-display-serif text-xl font-normal leading-snug text-slate-950">
                  &ldquo;{activeExplorerTrack.sample}&rdquo;
                </blockquote>

                <div className="mt-7">
                  <p className="text-xs font-semibold text-slate-800">
                    What interviewers listen for
                  </p>
                  <ul className="mt-3 space-y-2.5">
                    {activeExplorerTrack.cues.map((cue) => (
                      <li key={cue} className="flex items-start gap-2.5 text-sm text-slate-600">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                        <span>{cue}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-8">
                  <button
                    type="button"
                    onClick={onStartSignup}
                    className="cadence-primary inline-flex items-center gap-2 rounded-md px-4 py-2.5 text-sm font-medium"
                  >
                    Practice {activeExplorerTrack.name}
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Playbook */}
        <section id="playbook" className="border-t border-slate-200 bg-white py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="grid gap-12 lg:grid-cols-12 lg:items-start">
              <div className="lg:col-span-4">
                <h2 className="font-display-serif text-3xl font-medium tracking-tight text-slate-950 sm:text-4xl">
                  How to get the most out of it.
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-slate-600">
                  Rehearsing in your head hides pacing issues. Treat Cadence like a recording booth: isolate one habit, test it under follow-ups, and verify it sticks.
                </p>
                <p className="mt-6 border-t border-slate-200 pt-4 text-xs text-slate-500">
                  Shortcuts: press{' '}
                  <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-800">
                    M
                  </kbd>{' '}
                  to mute live, or{' '}
                  <kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-[11px] font-medium text-slate-800">
                    Esc
                  </kbd>{' '}
                  to close panels.
                </p>
              </div>

              <div className="divide-y divide-slate-200 border-y border-slate-200 lg:col-span-8">
                {PLAYBOOK_ITEMS.map((item) => (
                  <div key={item.number} className="grid gap-2 py-6 sm:grid-cols-12 sm:gap-6">
                    <span className="font-mono text-xs text-slate-500 sm:col-span-1 sm:pt-1">
                      {item.number}
                    </span>
                    <div className="sm:col-span-11">
                      <h3 className="text-base font-semibold text-slate-950">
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

        {/* Quiet Closing CTA */}
        <section className="border-t border-slate-200 py-20 lg:py-24">
          <div className="mx-auto max-w-6xl px-6">
            <div className="cadence-studio rounded-xl px-8 py-12 sm:px-12 lg:flex lg:items-center lg:justify-between lg:gap-12">
              <div className="max-w-xl">
                <h2 className="font-display-serif text-3xl font-medium tracking-tight text-[#F3F1EC] sm:text-4xl">
                  Ready to hear how your next interview sounds?
                </h2>
                <p className="mt-4 text-sm leading-relaxed text-[#C5C2B9]">
                  Create a free account and bring your own Gemini API key from{' '}
                  <a
                    href="https://aistudio.google.com/apikey"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-0.5 text-[#F3F1EC] underline decoration-white/30 underline-offset-4 hover:decoration-white"
                  >
                    Google AI Studio
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  . Your key stays in your browser and is never saved to the database.
                </p>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-3 lg:mt-0 lg:shrink-0">
                <button
                  type="button"
                  onClick={onStartSignup}
                  className="cadence-primary inline-flex items-center gap-2 rounded-md px-5 py-3 text-sm font-medium"
                >
                  Start practicing
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={onStartSignin}
                  className="cadence-studio-btn rounded-md px-5 py-3 text-sm font-medium"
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
            <span className="font-display-serif text-base font-medium text-slate-900">
              Cadence
            </span>
            <span className="text-xs text-slate-500">
              &copy; {new Date().getFullYear()}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
            <a href="#how-it-works" className="hover:text-slate-900">How it works</a>
            <a href="#studio" className="hover:text-slate-900">Studio</a>
            <a href="#tracks" className="hover:text-slate-900">Tracks</a>
            <a href="#playbook" className="hover:text-slate-900">Playbook</a>
            <a href="/privacy" onClick={(e) => handleLegalClick(e, 'privacy')} className="hover:text-slate-900">
              Privacy
            </a>
            <a href="/terms" onClick={(e) => handleLegalClick(e, 'terms')} className="hover:text-slate-900">
              Terms
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}
