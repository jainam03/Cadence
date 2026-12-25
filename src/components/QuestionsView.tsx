import { useMemo, useState } from 'react';
import { apiUrl } from '../lib/config';
import { ArrowRight, Loader2, Mic, Search } from 'lucide-react';
import { LEVEL_LABELS, STUDIO_IMAGES, TRACK_LABELS } from '../data/questions';
import type { ExperienceLevel, InterviewQuestion, InterviewTrack } from '../types';

interface QuestionsViewProps {
  apiKey: string;
  questions: InterviewQuestion[];
  onSelectQuestion: (question: InterviewQuestion) => void;
  onAddCustomQuestion: (question: InterviewQuestion) => void;
  onOpenKeyModal: () => void;
}

export function QuestionsView({
  apiKey,
  questions,
  onSelectQuestion,
  onAddCustomQuestion,
  onOpenKeyModal,
}: QuestionsViewProps) {
  const [search, setSearch] = useState('');
  const [trackFilter, setTrackFilter] = useState<'all' | InterviewTrack>('all');
  const [levelFilter, setLevelFilter] = useState<'all' | ExperienceLevel>('all');
  const [imgFailed, setImgFailed] = useState(false);

  // Custom question generator state
  const [genTrack, setGenTrack] = useState<InterviewTrack>('behavioral');
  const [genLevel, setGenLevel] = useState<ExperienceLevel>('mid');
  const [genRole, setGenRole] = useState('Software Engineer');
  const [genFocus, setGenFocus] = useState('');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return questions.filter((q) => {
      if (trackFilter !== 'all' && q.track !== trackFilter) return false;
      if (levelFilter !== 'all' && q.level !== levelFilter) return false;
      if (!query) return true;
      return (
        q.title.toLowerCase().includes(query) ||
        q.prompt.toLowerCase().includes(query) ||
        q.category.toLowerCase().includes(query)
      );
    });
  }, [questions, search, trackFilter, levelFilter]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setGenError(null);
    setGenerating(true);
    try {
      const response = await fetch(apiUrl('/api/questions/generate'), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-gemini-api-key': apiKey,
        },
        body: JSON.stringify({
          track: genTrack,
          level: genLevel,
          role: genRole.trim() || 'Software Engineer',
          focusArea: genFocus.trim() || 'decision-making under constraints',
        }),
      });
      const data = await response.json();
      if (response.status === 401) {
        onOpenKeyModal();
        throw new Error(data.error || 'Please check your Gemini API key.');
      }
      if (!response.ok || !data.question) {
        throw new Error(data.error || 'Could not generate a custom question.');
      }
      onAddCustomQuestion(data.question);
      setGenFocus('');
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Unable to generate question.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-16">
      {/* Studio Banner */}
      <section className="cadence-rise relative overflow-hidden rounded-[22px] border border-slate-800 bg-slate-950">
        {!imgFailed ? (
          <img
            src={STUDIO_IMAGES.desk}
            alt="Minimalist interview recording studio desk with broadcast microphone"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="h-52 w-full object-cover object-center opacity-85 sm:h-60"
          />
        ) : (
          <div className="flex h-52 w-full items-center justify-center bg-gradient-to-br from-slate-800 to-slate-900 sm:h-60">
            <Mic className="h-10 w-10 text-slate-400" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-950/60 to-slate-950/25" />
        <div className="absolute inset-0 flex flex-col justify-center px-8 py-6">
          <p className="text-xs font-medium text-slate-300">Question Library</p>
          <h1 className="mt-1.5 max-w-xl font-display text-2xl font-semibold tracking-tight text-white text-balance sm:text-3xl">
            Curated prompts across behavioral, technical, and system design tracks
          </h1>
          <p className="mt-2 max-w-lg text-sm text-slate-200">
            Choose any prompt to enter the live voice studio immediately, or generate a role-specific scenario tailored to your next interview.
          </p>
        </div>
      </section>

      {/* Custom Question Generator */}
      <section className="cadence-surface rounded-[18px] p-6">
        <div className="flex flex-col justify-between gap-2 md:flex-row md:items-baseline">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Generate a Custom Scenario
          </h2>
          <p className="text-xs text-slate-500">
            Tailored question saved to your local library with rubric cues
          </p>
        </div>

        <form onSubmit={handleGenerate} className="mt-4 grid gap-3 md:grid-cols-12">
          <select
            aria-label="Question track"
            value={genTrack}
            onChange={(e) => setGenTrack(e.target.value as InterviewTrack)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 md:col-span-2"
          >
            <option value="behavioral">Behavioral</option>
            <option value="technical">Technical</option>
            <option value="system-design">System Design</option>
            <option value="situational">Situational</option>
            <option value="case-based">Case-Based</option>
            <option value="guesstimate">Guesstimate</option>
            <option value="resume-deep-dive">Resume Deep-Dive</option>
          </select>

          <select
            aria-label="Experience level"
            value={genLevel}
            onChange={(e) => setGenLevel(e.target.value as ExperienceLevel)}
            className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-800 md:col-span-2"
          >
            <option value="entry">Entry</option>
            <option value="mid">Mid-Level</option>
            <option value="senior">Senior</option>
            <option value="staff">Staff</option>
          </select>

          <input
            type="text"
            aria-label="Target role"
            placeholder="Target role (e.g., Frontend Engineer)"
            value={genRole}
            onChange={(e) => setGenRole(e.target.value)}
            maxLength={80}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 md:col-span-3"
          />

          <input
            type="text"
            aria-label="Topic or focus area"
            placeholder="Focus (e.g., stakeholder pushback, payments retry)"
            value={genFocus}
            onChange={(e) => setGenFocus(e.target.value)}
            maxLength={140}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 md:col-span-3"
          />

          <button
            type="submit"
            disabled={generating}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-60 whitespace-nowrap shrink-0 md:col-span-2"
          >
            {generating ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {generating ? 'Creating…' : 'Create Prompt'}
          </button>
        </form>

        {genError && (
          <p className="mt-3 text-xs font-medium text-red-700" role="alert">
            {genError}
          </p>
        )}
      </section>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1">
          {(
            [
              'all',
              'behavioral',
              'technical',
              'system-design',
              'situational',
              'case-based',
              'guesstimate',
              'resume-deep-dive',
            ] as const
          ).map((track) => (
            <button
              key={track}
              type="button"
              onClick={() => setTrackFilter(track)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                trackFilter === track
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {track === 'all' ? 'All Tracks' : TRACK_LABELS[track]}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <select
            aria-label="Filter by level"
            value={levelFilter}
            onChange={(e) => setLevelFilter(e.target.value as 'all' | ExperienceLevel)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">All Levels</option>
            <option value="entry">Entry</option>
            <option value="mid">Mid-Level</option>
            <option value="senior">Senior</option>
            <option value="staff">Staff</option>
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              placeholder="Search questions…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-52 rounded-lg border border-slate-200 bg-white py-2 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 sm:w-64"
            />
          </div>
        </div>
      </div>

      {/* Question Cards Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-medium text-slate-700">No matching questions found.</p>
          <p className="mt-1 text-xs text-slate-500">
            Clear your filters or create a custom prompt above.
          </p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filtered.map((q) => (
            <article
              key={q.id}
              className="cadence-surface flex flex-col justify-between rounded-[18px] p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#BCC5B7]"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span className="font-medium text-slate-700">{TRACK_LABELS[q.track]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{LEVEL_LABELS[q.level]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{q.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">
                    {Math.round(q.targetSeconds / 60 * 10) / 10} min
                  </span>
                </div>
                <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
                  {q.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">{q.prompt}</p>
              </div>

              <div className="mt-5 flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
                <span className="text-xs text-slate-500">{q.framework}</span>
                <button
                  type="button"
                  onClick={() => onSelectQuestion(q)}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 transition-colors hover:text-blue-900 whitespace-nowrap shrink-0"
                >
                  Practice Question
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
