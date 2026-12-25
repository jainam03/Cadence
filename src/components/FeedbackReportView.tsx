import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileDown,
  MinusCircle,
} from 'lucide-react';
import { LEVEL_LABELS, TRACK_LABELS } from '../data/questions';
import { formatDuration } from '../lib/pacing';
import { exportSessionMarkdown } from '../lib/storage';
import type { DimensionEvaluation, SavedSession } from '../types';

interface FeedbackReportViewProps {
  session: SavedSession;
  onBack: () => void;
  onPracticeFollowUp: (promptText: string) => void;
}

function ratingColor(rating: DimensionEvaluation['rating']) {
  if (rating === 'Strong') return 'bg-emerald-600';
  if (rating === 'Balanced') return 'bg-blue-600';
  return 'bg-amber-500';
}

function ratingTextColor(rating: DimensionEvaluation['rating']) {
  if (rating === 'Strong') return 'text-emerald-700';
  if (rating === 'Balanced') return 'text-blue-700';
  return 'text-amber-700';
}

export function FeedbackReportView({
  session,
  onBack,
  onPracticeFollowUp,
}: FeedbackReportViewProps) {
  const [copied, setCopied] = useState(false);
  const { report, metrics, question } = session;

  const dimensions: { key: string; label: string; data: DimensionEvaluation }[] = [
    { key: 'clarity', label: 'Clarity', data: report.dimensionScores.clarity },
    { key: 'structure', label: 'Structure', data: report.dimensionScores.structure },
    { key: 'pacing', label: 'Pacing', data: report.dimensionScores.pacing },
    { key: 'depth', label: 'Technical & Content Depth', data: report.dimensionScores.depth },
  ];

  // Plot candidate WPM along 80–220 WPM range
  const minWpm = 80;
  const maxWpm = 220;
  const clampedWpm = Math.max(minWpm, Math.min(maxWpm, metrics.wpm || 135));
  const markerPct = ((clampedWpm - minWpm) / (maxWpm - minWpm)) * 100;
  const targetStartPct = ((125 - minWpm) / (maxWpm - minWpm)) * 100;
  const targetWidthPct = ((155 - 125) / (maxWpm - minWpm)) * 100;

  const handleCopyRewrite = async () => {
    try {
      await navigator.clipboard.writeText(report.rewrittenAnswer);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleDownloadPdf = async () => {
    const { downloadSessionPdf } = await import('../lib/pdfExport');
    downloadSessionPdf(session);
  };

  const handleDownloadMarkdown = () => {
    const markdown = exportSessionMarkdown(session);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `cadence-report-${session.question.id}.md`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-16">
      {/* Top Action Row */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Practice
        </button>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" />
            Markdown
          </button>
          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-900 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <FileDown className="h-4 w-4 text-blue-700" />
            Export PDF
          </button>
          <button
            type="button"
            onClick={() => onPracticeFollowUp(report.suggestedFollowUp)}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            Practice Follow-Up
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Hero Summary */}
      <section className="grid gap-8 rounded-2xl border border-slate-200 bg-white p-7 md:grid-cols-12 md:items-center">
        <div className="space-y-3 md:col-span-8">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>{TRACK_LABELS[session.track]}</span>
            <span aria-hidden="true">·</span>
            <span>{LEVEL_LABELS[session.level]}</span>
            <span aria-hidden="true">·</span>
            <span>{session.role}</span>
            <span aria-hidden="true">·</span>
            <span>{new Date(session.createdAt).toLocaleDateString()}</span>
          </div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 text-balance md:text-3xl">
            {question.title}
          </h1>
          <p className="max-w-2xl text-[15px] leading-relaxed text-slate-600">
            {report.executiveSummary}
          </p>
        </div>

        <div className="flex flex-col items-start justify-center border-t border-slate-100 pt-5 md:col-span-4 md:items-end md:border-l md:border-t-0 md:pl-8 md:pt-0">
          <p className="text-xs font-medium text-slate-500">Overall Score</p>
          <div className="mt-1 flex items-baseline gap-1.5">
            <span className="font-mono text-5xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {report.overallScore}
            </span>
            <span className="font-mono text-base text-slate-400 tabular-nums">/100</span>
          </div>
          <p className="mt-1.5 text-sm font-semibold text-blue-700">
            {report.readinessLabel}
          </p>
        </div>
      </section>

      {/* Measured Metrics Strip */}
      <section className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          {
            label: 'Cadence',
            value: metrics.wpm > 0 ? `${metrics.wpm} WPM` : 'N/A',
            sub: report.pacingAnalysis.assessment,
          },
          {
            label: 'Filler Words',
            value: `${metrics.fillerCount}`,
            sub: `${metrics.fillerRatePerMin} per min`,
          },
          {
            label: 'Speaking Time',
            value: formatDuration(metrics.speakingSeconds),
            sub: `of ${formatDuration(metrics.durationSeconds)} session`,
          },
          {
            label: 'Words Spoken',
            value: `${metrics.totalWords}`,
            sub: `Target ~${Math.round((question.targetSeconds / 60) * 140)} words`,
          },
        ].map((stat) => (
          <div
            key={stat.label}
            className="rounded-xl border border-slate-200 bg-white px-5 py-4"
          >
            <p className="text-xs text-slate-500">{stat.label}</p>
            <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {stat.value}
            </p>
            <p className="mt-0.5 text-xs text-slate-500">{stat.sub}</p>
          </div>
        ))}
      </section>

      {/* Rubric Matrix + Pacing Spectrum */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-7">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Rubric Dimensions
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Evidence-backed evaluation across clarity, structure, cadence, and depth.
            </p>
          </div>

          <div className="space-y-5 divide-y divide-slate-100">
            {dimensions.map((dim) => (
              <div key={dim.key} className="pt-4 first:pt-0">
                <div className="flex items-baseline justify-between gap-4">
                  <div className="flex items-baseline gap-2.5">
                    <span className="text-sm font-semibold text-slate-900">
                      {dim.label}
                    </span>
                    <span className={`text-xs font-medium ${ratingTextColor(dim.data.rating)}`}>
                      {dim.data.rating}
                    </span>
                  </div>
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {dim.data.score}/100
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${ratingColor(dim.data.rating)}`}
                    style={{ width: `${Math.max(4, Math.min(100, dim.data.score))}%` }}
                  />
                </div>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {dim.data.evidence}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="flex flex-col justify-between space-y-6 rounded-2xl border border-slate-200 bg-white p-6 lg:col-span-5">
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-lg font-semibold text-slate-900">
                Pacing Diagnostic
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Calm, executive delivery generally lands between 125 and 155 WPM.
              </p>
            </div>

            {/* Cadence Range Visualization */}
            <div className="pt-2">
              <div className="relative h-4 w-full rounded-full bg-slate-100">
                <div
                  className="absolute top-0 h-full rounded-full bg-emerald-200"
                  style={{ left: `${targetStartPct}%`, width: `${targetWidthPct}%` }}
                />
                {metrics.wpm > 0 && (
                  <div
                    className="absolute top-1/2 h-6 w-2 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-slate-900"
                    style={{ left: `${markerPct}%` }}
                    title={`Your pace: ${metrics.wpm} WPM`}
                  />
                )}
              </div>
              <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-slate-500 tabular-nums">
                <span>80</span>
                <span className="text-emerald-700 font-medium">125–155 optimal</span>
                <span>220 WPM</span>
              </div>
            </div>

            <div className="space-y-3 border-t border-slate-100 pt-4 text-sm text-slate-600">
              <p>
                <span className="font-semibold text-slate-900">Cadence: </span>
                {report.pacingAnalysis.wpmFeedback}
              </p>
              <p>
                <span className="font-semibold text-slate-900">Fillers: </span>
                {report.pacingAnalysis.fillerFeedback}
              </p>
              <p>
                <span className="font-semibold text-slate-900">Pause tip: </span>
                {report.pacingAnalysis.pauseGuidance}
              </p>
            </div>
          </div>

          {metrics.topFillers.length > 0 && (
            <div className="border-t border-slate-100 pt-4">
              <p className="text-xs font-medium text-slate-500">Most Frequent Fillers</p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-slate-700">
                {metrics.topFillers.map((filler) => (
                  <span key={filler.word} className="inline-flex items-baseline gap-1.5">
                    <span className="font-medium text-slate-900">“{filler.word}”</span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      ×{filler.count}
                    </span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Framework Breakdown */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="mb-5">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Structure Checklist · {question.framework}
          </h2>
        </div>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
          {report.frameworkBreakdown.map((item) => {
            const Icon =
              item.status === 'Complete'
                ? CheckCircle2
                : item.status === 'Partial'
                  ? MinusCircle
                  : AlertCircle;
            const statusClass =
              item.status === 'Complete'
                ? 'text-emerald-700'
                : item.status === 'Partial'
                  ? 'text-amber-700'
                  : 'text-red-700';

            return (
              <div
                key={item.pillar}
                className="flex flex-col space-y-2 border-t border-slate-200 pt-4"
              >
                <div className={`inline-flex items-center gap-1.5 text-xs font-semibold ${statusClass}`}>
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item.status}</span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900">{item.pillar}</h3>
                <p className="text-sm leading-relaxed text-slate-600">{item.note}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Strengths & Improvements */}
      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            What Worked Well
          </h2>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
            {report.strengths.map((item, idx) => (
              <li key={idx} className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-emerald-700 pt-0.5 tabular-nums">
                  0{idx + 1}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Highest-Leverage Next Steps
          </h2>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-slate-700">
            {report.improvements.map((item, idx) => (
              <li key={idx} className="flex gap-3">
                <span className="font-mono text-xs font-semibold text-blue-700 pt-0.5 tabular-nums">
                  0{idx + 1}
                </span>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* Polished Rewrite & Follow-up */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-slate-900">
              Tighter Model Rewrite
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              A concise, structured version anchored in your answer to practice aloud once more.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyRewrite}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy Script'}
          </button>
        </div>
        <p className="mt-5 max-w-4xl text-[15px] leading-relaxed text-slate-800">
          {report.rewrittenAnswer}
        </p>

        <div className="mt-6 flex flex-col justify-between gap-4 border-t border-slate-100 pt-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-medium text-slate-500">Recommended Follow-Up Prompt</p>
            <p className="mt-1 text-sm font-medium text-slate-900">
              {report.suggestedFollowUp}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onPracticeFollowUp(report.suggestedFollowUp)}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            Answer Next
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </section>
    </div>
  );
}
