import { useRef, useState } from 'react';
import { apiUrl } from '../lib/config';
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  FileText,
  Loader2,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  LEVEL_LABELS,
  OPPORTUNITY_OPTIONS,
  PERSONA_OPTIONS,
  TRACK_LABELS,
} from '../data/questions';
import type {
  CandidatePersona,
  InterviewQuestion,
  InterviewTrack,
  OpportunityType,
  TailoredPrepSession,
} from '../types';

interface TailoredPrepViewProps {
  apiKey: string;
  preps: TailoredPrepSession[];
  onPrepCreated: (prep: TailoredPrepSession) => void;
  onDeletePrep: (id: string) => void;
  onPracticeQuestion: (question: InterviewQuestion) => void;
  onOpenKeyModal: () => void;
}

const ALL_FOCUS_TYPES: InterviewTrack[] = [
  'behavioral',
  'technical',
  'situational',
  'case-based',
  'guesstimate',
  'system-design',
  'resume-deep-dive',
];

const MAX_CLIENT_BYTES = 5 * 1024 * 1024;

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function validateClientFile(file: File): string | null {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.doc')) {
    return 'Legacy .doc files are not supported. Please re-save as .docx or .pdf.';
  }
  if (!lower.endsWith('.pdf') && !lower.endsWith('.docx')) {
    return 'Please choose a PDF (.pdf) or Microsoft Word (.docx) file.';
  }
  if (file.size > MAX_CLIENT_BYTES) {
    return 'Files must be 5 MB or smaller.';
  }
  return null;
}

export function TailoredPrepView({
  apiKey,
  preps,
  onPrepCreated,
  onDeletePrep,
  onPracticeQuestion,
  onOpenKeyModal,
}: TailoredPrepViewProps) {
  const [persona, setPersona] = useState<CandidatePersona>('undergrad');
  const [opportunityType, setOpportunityType] =
    useState<OpportunityType>('summer-internship');
  const [roleHint, setRoleHint] = useState('');
  const [questionCount, setQuestionCount] = useState(8);
  const [selectedFocus, setSelectedFocus] = useState<InterviewTrack[]>([]);

  // JD state
  const [jdMode, setJdMode] = useState<'text' | 'file'>('text');
  const [jdText, setJdText] = useState('');
  const [jdFile, setJdFile] = useState<File | null>(null);
  const jdInputRef = useRef<HTMLInputElement | null>(null);

  // Resume state
  const [resumeMode, setResumeMode] = useState<'file' | 'text'>('file');
  const [resumeText, setResumeText] = useState('');
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const resumeInputRef = useRef<HTMLInputElement | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Active deck inspection
  const [activePrepId, setActivePrepId] = useState<string | null>(
    preps[0]?.id ?? null
  );
  const [trackFilter, setTrackFilter] = useState<'all' | InterviewTrack>('all');
  const [expandedCueId, setExpandedCueId] = useState<string | null>(null);

  const activePrep = preps.find((p) => p.id === activePrepId) ?? preps[0] ?? null;

  const toggleFocusType = (type: InterviewTrack) => {
    setSelectedFocus((prev) =>
      prev.includes(type) ? prev.filter((item) => item !== type) : [...prev, type]
    );
  };

  const handleFilePick = (
    file: File | undefined,
    setter: (f: File | null) => void
  ) => {
    if (!file) return;
    const validationError = validateClientFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setter(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const hasJd =
      (jdMode === 'file' && jdFile !== null) ||
      (jdMode === 'text' && jdText.trim().length > 0);
    const hasResume =
      (resumeMode === 'file' && resumeFile !== null) ||
      (resumeMode === 'text' && resumeText.trim().length > 0);

    if (!hasJd && !hasResume) {
      setError(
        'Upload or paste a job description and/or your resume to generate tailored questions.'
      );
      return;
    }

    const formData = new FormData();
    formData.append('persona', persona);
    formData.append('opportunityType', opportunityType);
    formData.append('roleHint', roleHint.trim());
    formData.append('questionCount', String(questionCount));
    formData.append('focusTypes', selectedFocus.join(','));

    if (jdMode === 'file' && jdFile) {
      formData.append('jdFile', jdFile);
    } else if (jdText.trim()) {
      formData.append('jdText', jdText.trim());
    }

    if (resumeMode === 'file' && resumeFile) {
      formData.append('resumeFile', resumeFile);
    } else if (resumeText.trim()) {
      formData.append('resumeText', resumeText.trim());
    }

    setLoading(true);
    try {
      const response = await fetch(apiUrl('/api/questions/from-documents'), {
        method: 'POST',
        headers: {
          'x-gemini-api-key': apiKey,
        },
        body: formData,
      });
      const data = await response.json().catch(() => ({}));
      if (response.status === 401) {
        onOpenKeyModal();
        throw new Error(data.error || 'Please check your Gemini API key.');
      }
      if (!response.ok || !data.prep) {
        throw new Error(data.error || 'Could not analyze the uploaded documents.');
      }

      onPrepCreated(data.prep);
      setActivePrepId(data.prep.id);
      setTrackFilter('all');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to craft questions right now.'
      );
    } finally {
      setLoading(false);
    }
  };

  const filteredQuestions = activePrep
    ? activePrep.questions.filter(
        (q) => trackFilter === 'all' || q.track === trackFilter
      )
    : [];

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-16">
      {/* Header */}
      <section className="cadence-surface flex flex-col justify-between gap-4 rounded-[18px] px-6 py-5 md:flex-row md:items-end">
        <div className="space-y-1.5">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 md:text-3xl">
            Tailored Prep from Your Resume &amp; JD
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-slate-600">
            Designed for undergraduate and master’s students, engineering or management tracks, summer internships, and job switchers. Upload a job description and resume to craft realistic practice questions across any format.
          </p>
        </div>
        <div className="inline-flex items-start gap-2 text-xs text-slate-500 md:max-w-xs">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
          <span>
            Files are processed in memory and discarded immediately—nothing is stored on the server.
          </span>
        </div>
      </section>

      {/* Builder Form */}
      <form
        onSubmit={handleSubmit}
        className="cadence-surface cadence-rise space-y-6 rounded-[20px] p-6 sm:p-7"
      >
        {/* Profile Row */}
        <div className="grid gap-4 md:grid-cols-12">
          <div className="space-y-1.5 md:col-span-4">
            <label htmlFor="prep-persona" className="block text-xs font-semibold text-slate-700">
              Your Background
            </label>
            <select
              id="prep-persona"
              value={persona}
              onChange={(e) => setPersona(e.target.value as CandidatePersona)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900"
            >
              {PERSONA_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 md:col-span-3">
            <label htmlFor="prep-opportunity" className="block text-xs font-semibold text-slate-700">
              Opportunity Type
            </label>
            <select
              id="prep-opportunity"
              value={opportunityType}
              onChange={(e) => setOpportunityType(e.target.value as OpportunityType)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900"
            >
              {OPPORTUNITY_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5 md:col-span-3">
            <label htmlFor="prep-role" className="block text-xs font-semibold text-slate-700">
              Target Role (Optional)
            </label>
            <input
              id="prep-role"
              type="text"
              value={roleHint}
              onChange={(e) => setRoleHint(e.target.value)}
              maxLength={100}
              placeholder="e.g., Product Analyst, SDE Intern"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 placeholder:text-slate-400"
            />
          </div>

          <div className="space-y-1.5 md:col-span-2">
            <label htmlFor="prep-count" className="block text-xs font-semibold text-slate-700">
              Questions
            </label>
            <select
              id="prep-count"
              value={questionCount}
              onChange={(e) => setQuestionCount(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900"
            >
              <option value={6}>6 questions</option>
              <option value={8}>8 questions</option>
              <option value={10}>10 questions</option>
              <option value={12}>12 questions</option>
            </select>
          </div>
        </div>

        {/* Dual Document Inputs */}
        <div className="grid gap-6 md:grid-cols-2">
          {/* Job Description */}
          <div className="flex flex-col space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-900">
                Job Description
              </span>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setJdMode('text')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    jdMode === 'text'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Paste Text
                </button>
                <button
                  type="button"
                  onClick={() => setJdMode('file')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    jdMode === 'file'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Upload PDF / Word
                </button>
              </div>
            </div>

            {jdMode === 'text' ? (
              <textarea
                aria-label="Paste job description"
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                rows={6}
                placeholder="Paste the job posting, responsibilities, qualifications, or internship description here…"
                className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400"
              />
            ) : (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-5 py-8 text-center">
                <input
                  ref={jdInputRef}
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="hidden"
                  onChange={(e) => handleFilePick(e.target.files?.[0], setJdFile)}
                />
                {jdFile ? (
                  <div className="flex w-full max-w-sm items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-left">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-blue-700" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {jdFile.name}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {formatBytes(jdFile.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setJdFile(null);
                        if (jdInputRef.current) jdInputRef.current.value = '';
                      }}
                      aria-label="Remove job description file"
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <Upload className="h-6 w-6 text-slate-400" />
                    <p className="mt-2 text-sm font-medium text-slate-700">
                      Upload Job Description
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      PDF (.pdf) or Word (.docx) · max 5 MB
                    </p>
                    <button
                      type="button"
                      onClick={() => jdInputRef.current?.click()}
                      className="mt-4 rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Choose File
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Candidate Resume */}
          <div className="flex flex-col space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-900">
                Your Resume / CV
              </span>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => setResumeMode('file')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    resumeMode === 'file'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Upload PDF / Word
                </button>
                <button
                  type="button"
                  onClick={() => setResumeMode('text')}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    resumeMode === 'text'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Paste Text
                </button>
              </div>
            </div>

            {resumeMode === 'file' ? (
              <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-slate-50/60 px-5 py-8 text-center">
                <input
                  ref={resumeInputRef}
                  type="file"
                  accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                  className="hidden"
                  onChange={(e) => handleFilePick(e.target.files?.[0], setResumeFile)}
                />
                {resumeFile ? (
                  <div className="flex w-full max-w-sm items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-left">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileText className="h-4 w-4 shrink-0 text-blue-700" />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-900">
                          {resumeFile.name}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500 tabular-nums">
                          {formatBytes(resumeFile.size)}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setResumeFile(null);
                        if (resumeInputRef.current) resumeInputRef.current.value = '';
                      }}
                      aria-label="Remove resume file"
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ) : (
                  <>
                    <Upload className="h-6 w-6 text-slate-400" />
                    <p className="mt-2 text-sm font-medium text-slate-700">
                      Upload Your Resume
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      PDF (.pdf) or Word (.docx) · max 5 MB
                    </p>
                    <button
                      type="button"
                      onClick={() => resumeInputRef.current?.click()}
                      className="mt-4 rounded-lg border border-slate-200 bg-white px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Choose File
                    </button>
                  </>
                )}
              </div>
            ) : (
              <textarea
                aria-label="Paste resume text"
                value={resumeText}
                onChange={(e) => setResumeText(e.target.value)}
                rows={6}
                placeholder="Paste your education, projects, internships, work experience, and skills here…"
                className="w-full flex-1 resize-y rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400"
              />
            )}
          </div>
        </div>

        {/* Question Format Preferences */}
        <div className="space-y-2.5 border-t border-slate-100 pt-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <span className="text-xs font-semibold text-slate-700">
              Question Styles to Emphasize
            </span>
            <span className="text-xs text-slate-500">
              {selectedFocus.length === 0
                ? 'Leave unselected for an automatic balanced mix'
                : `${selectedFocus.length} selected`}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {ALL_FOCUS_TYPES.map((type) => {
              const active = selectedFocus.includes(type);
              return (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleFocusType(type)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-blue-700 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {TRACK_LABELS[type]}
                </button>
              );
            })}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-800"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
            <span>{error}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-5">
          <p className="text-xs text-slate-500">
            Provide both documents for the sharpest resume-vs-JD gap questions, or either one alone.
          </p>
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Analyzing &amp; Crafting…
              </>
            ) : (
              <>
                Craft Interview Questions
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </form>

      {/* Saved / Generated Prep Decks */}
      {preps.length > 0 && activePrep && (
        <section className="space-y-6">
          {/* Deck Selector when multiple preps exist */}
          {preps.length > 1 && (
            <div className="flex flex-wrap items-center gap-2">
              {preps.map((prep) => (
                <button
                  key={prep.id}
                  type="button"
                  onClick={() => {
                    setActivePrepId(prep.id);
                    setTrackFilter('all');
                  }}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    prep.id === activePrep.id
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {prep.roleTitle}
                </button>
              ))}
            </div>
          )}

          {/* Prep Overview */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                  <span>
                    {PERSONA_OPTIONS.find((p) => p.id === activePrep.persona)?.label}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {OPPORTUNITY_OPTIONS.find((o) => o.id === activePrep.opportunityType)?.label}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{new Date(activePrep.createdAt).toLocaleDateString()}</span>
                </div>
                <h2 className="mt-1 font-display text-xl font-semibold text-slate-900">
                  {activePrep.roleTitle}
                </h2>
              </div>

              <button
                type="button"
                onClick={() => {
                  onDeletePrep(activePrep.id);
                  if (activePrepId === activePrep.id) {
                    setActivePrepId(null);
                  }
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-red-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Set
              </button>
            </div>

            <div className="mt-5 grid gap-6 md:grid-cols-3">
              <div>
                <p className="text-xs font-semibold text-slate-900">Role Focus</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {activePrep.jdSummary || 'Generated from your uploaded resume profile.'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">Candidate Snapshot</p>
                <p className="mt-1 text-sm leading-relaxed text-slate-600">
                  {activePrep.resumeSummary || 'Tailored directly to the target role description.'}
                </p>
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-900">
                  Likely Probes &amp; Gaps
                </p>
                <ul className="mt-1.5 space-y-1.5 text-xs leading-relaxed text-slate-600">
                  {activePrep.gapHighlights.map((gap, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="font-mono text-slate-400 tabular-nums">
                        0{idx + 1}
                      </span>
                      <span>{gap}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>

          {/* Filter Strip for Generated Questions */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1 w-fit">
            <button
              type="button"
              onClick={() => setTrackFilter('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                trackFilter === 'all'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All ({activePrep.questions.length})
            </button>
            {ALL_FOCUS_TYPES.filter((type) =>
              activePrep.questions.some((q) => q.track === type)
            ).map((type) => (
              <button
                key={type}
                type="button"
                onClick={() => setTrackFilter(type)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  trackFilter === type
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {TRACK_LABELS[type]}
              </button>
            ))}
          </div>

          {/* Generated Question Cards */}
          <div className="grid gap-5 md:grid-cols-2">
            {filteredQuestions.map((q) => {
              const showCues = expandedCueId === q.id;
              return (
                <article
                  key={q.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-blue-700">
                        {TRACK_LABELS[q.track]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{LEVEL_LABELS[q.level]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{q.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">
                        {Math.round((q.targetSeconds / 60) * 10) / 10} min
                      </span>
                    </div>
                    <h3 className="mt-2 font-display text-lg font-semibold text-slate-900">
                      {q.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-slate-700">
                      {q.prompt}
                    </p>

                    <button
                      type="button"
                      onClick={() => setExpandedCueId(showCues ? null : q.id)}
                      className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-900"
                    >
                      {showCues ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                      {showCues ? 'Hide rubric cues' : 'View rubric cues'}
                    </button>

                    {showCues && (
                      <ul className="mt-2 space-y-1 border-t border-slate-100 pt-2.5 text-xs leading-relaxed text-slate-600">
                        {q.rubricCues.map((cue, idx) => (
                          <li key={idx} className="flex gap-2">
                            <span className="font-mono text-slate-400 tabular-nums">
                              0{idx + 1}
                            </span>
                            <span>{cue}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-4 border-t border-slate-100 pt-4">
                    <span className="text-xs text-slate-500">{q.framework}</span>
                    <button
                      type="button"
                      onClick={() => onPracticeQuestion(q)}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 transition-colors hover:text-blue-900 whitespace-nowrap shrink-0"
                    >
                      Practice Out Loud
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
