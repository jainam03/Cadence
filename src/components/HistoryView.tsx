import { ArrowRight, FileDown, Trash2 } from 'lucide-react';
import { TRACK_LABELS } from '../data/questions';
import { downloadSessionPdf } from '../lib/pdfExport';
import type { SavedSession } from '../types';

interface HistoryViewProps {
  sessions: SavedSession[];
  onViewReport: (session: SavedSession) => void;
  onDeleteSession: (id: string) => void;
  onStartPractice: () => void;
}

export function HistoryView({
  sessions,
  onViewReport,
  onDeleteSession,
  onStartPractice,
}: HistoryViewProps) {
  if (sessions.length === 0) {
    return (
      <div className="mx-auto max-w-4xl py-16">
        <div className="rounded-2xl border border-slate-200 bg-white px-8 py-16 text-center">
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            No completed sessions yet
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500">
            Complete a voice mock interview and select End &amp; Evaluate to save structured feedback reports and track your clarity and pacing progress over time.
          </p>
          <button
            type="button"
            onClick={onStartPractice}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            Start Your First Session
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  const avgScore = Math.round(
    sessions.reduce((sum, s) => sum + s.report.overallScore, 0) / sessions.length
  );
  const wpmSessions = sessions.filter((s) => s.metrics.wpm > 0);
  const avgWpm =
    wpmSessions.length > 0
      ? Math.round(wpmSessions.reduce((sum, s) => sum + s.metrics.wpm, 0) / wpmSessions.length)
      : 0;
  const avgFillerRate = (
    sessions.reduce((sum, s) => sum + s.metrics.fillerRatePerMin, 0) / sessions.length
  ).toFixed(1);

  // Chronological order for sparkline chart
  const ordered = [...sessions].reverse().slice(-12);
  const chartW = 600;
  const chartH = 120;
  const padX = 18;
  const padY = 18;
  const innerW = chartW - padX * 2;
  const innerH = chartH - padY * 2;

  const points = ordered.map((s, idx) => {
    const x =
      ordered.length === 1
        ? chartW / 2
        : padX + (idx / (ordered.length - 1)) * innerW;
    const y = padY + (1 - Math.max(0, Math.min(100, s.report.overallScore)) / 100) * innerH;
    return { x, y, score: s.report.overallScore, label: s.question.title };
  });

  const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Session History
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Synced to your account in the cloud database so your history persists across devices and redeploys.
          </p>
        </div>
        <button
          type="button"
          onClick={onStartPractice}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
        >
          New Session
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Aggregate Metrics */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-500">Sessions Completed</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {sessions.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-500">Average Score</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {avgScore}
            <span className="text-sm font-normal text-slate-400">/100</span>
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-500">Average Cadence</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {avgWpm > 0 ? `${avgWpm} WPM` : 'N/A'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-500">Fillers per Minute</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {avgFillerRate}
          </p>
        </div>
      </div>

      {/* Score Trend Chart */}
      {ordered.length >= 2 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Overall Score Trend
            </h2>
            <span className="text-xs text-slate-500">
              Last {ordered.length} evaluated sessions
            </span>
          </div>
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="h-32 w-full"
            role="img"
            aria-label="Overall interview score trend over time"
          >
            {[0, 50, 100].map((val) => {
              const y = padY + (1 - val / 100) * innerH;
              return (
                <line
                  key={val}
                  x1={padX}
                  x2={chartW - padX}
                  y1={y}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                  strokeDasharray={val === 50 ? '4 4' : undefined}
                />
              );
            })}
            <polyline
              fill="none"
              stroke="#1D4ED8"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polyline}
            />
            {points.map((p, idx) => (
              <g key={idx}>
                <circle cx={p.x} cy={p.y} r="4.5" fill="#1D4ED8" stroke="#FFFFFF" strokeWidth="2" />
                <text
                  x={p.x}
                  y={Math.max(11, p.y - 9)}
                  textAnchor="middle"
                  fill="#334155"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {p.score}
                </text>
              </g>
            ))}
          </svg>
        </section>
      )}

      {/* Sessions Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                <th className="px-6 py-3.5">Question</th>
                <th className="px-4 py-3.5">Track</th>
                <th className="px-4 py-3.5">Date</th>
                <th className="px-4 py-3.5 text-right">Score</th>
                <th className="px-4 py-3.5 text-right">Pace</th>
                <th className="px-4 py-3.5 text-right">Fillers</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sessions.map((session) => (
                <tr key={session.id} className="transition-colors hover:bg-slate-50/60">
                  <td className="max-w-xs px-6 py-4">
                    <p className="truncate font-medium text-slate-900">
                      {session.question.title}
                    </p>
                    <p className="truncate text-xs text-slate-500">{session.role}</p>
                  </td>
                  <td className="px-4 py-4 text-xs text-slate-600 whitespace-nowrap">
                    {TRACK_LABELS[session.track]}
                  </td>
                  <td className="px-4 py-4 font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                    {new Date(session.createdAt).toLocaleDateString()}
                  </td>
                  <td className="px-4 py-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                    {session.report.overallScore}
                  </td>
                  <td className="px-4 py-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {session.metrics.wpm > 0 ? `${session.metrics.wpm} WPM` : '—'}
                  </td>
                  <td className="px-4 py-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                    {session.metrics.fillerCount}
                  </td>
                  <td className="px-6 py-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => onViewReport(session)}
                        className="text-xs font-medium text-blue-700 hover:text-blue-900"
                      >
                        View Report
                      </button>
                      <button
                        type="button"
                        onClick={() => downloadSessionPdf(session)}
                        className="rounded p-1.5 text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-700"
                        title="Download PDF summary"
                        aria-label={`Download PDF report for ${session.question.title}`}
                      >
                        <FileDown className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteSession(session.id)}
                        className="rounded p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700"
                        aria-label={`Delete report for ${session.question.title}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
