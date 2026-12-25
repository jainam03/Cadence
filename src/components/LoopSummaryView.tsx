import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  FileDown,
  Layers,
  Loader2,
} from 'lucide-react';
import { LEVEL_LABELS, TRACK_LABELS } from '../data/questions';
import type { InterviewLoop, SavedSession } from '../types';

interface LoopSummaryViewProps {
  loop: InterviewLoop;
  rounds: SavedSession[];
  onBack: () => void;
  onViewRound: (session: SavedSession) => void;
  onEnsureFullSession: (session: SavedSession) => Promise<SavedSession>;
  onStartNewLoop: () => void;
}

export function LoopSummaryView({
  loop,
  rounds,
  onBack,
  onViewRound,
  onEnsureFullSession,
  onStartNewLoop,
}: LoopSummaryViewProps) {
  const [exporting, setExporting] = useState(false);
  const [hydratedRounds, setHydratedRounds] = useState<SavedSession[]>(rounds);
  const [loadingInsights, setLoadingInsights] = useState(false);

  // Hydrate summary-only round records so cross-round strengths & gaps work even after reload
  useEffect(() => {
    setHydratedRounds(rounds);
    const missingDetails = rounds.some((r) => r.isSummaryOnly);
    if (!missingDetails) return;

    let cancelled = false;
    setLoadingInsights(true);
    Promise.all(rounds.map((r) => onEnsureFullSession(r)))
      .then((full) => {
        if (!cancelled) setHydratedRounds(full);
      })
      .finally(() => {
        if (!cancelled) setLoadingInsights(false);
      });
    return () => {
      cancelled = true;
    };
  }, [rounds, onEnsureFullSession]);

  const avgWpmList = hydratedRounds.filter((r) => r.metrics.wpm > 0);
  const avgWpm =
    avgWpmList.length > 0
      ? Math.round(
          avgWpmList.reduce((sum, r) => sum + r.metrics.wpm, 0) / avgWpmList.length
        )
      : 0;
  const totalFillers = hydratedRounds.reduce((sum, r) => sum + r.metrics.fillerCount, 0);

  const dimensionAverages = useMemo(() => {
    if (hydratedRounds.length === 0) return [];
    const keys = [
      ['clarity', 'Clarity'],
      ['structure', 'Structure'],
      ['pacing', 'Pacing'],
      ['depth', 'Depth'],
    ] as const;
    return keys.map(([key, label]) => {
      const sum = hydratedRounds.reduce(
        (acc, r) => acc + (r.report.dimensionScores?.[key]?.score ?? 0),
        0
      );
      return {
        key,
        label,
        score: Math.round(sum / hydratedRounds.length),
      };
    });
  }, [hydratedRounds]);

  const crossRoundInsights = useMemo(() => {
    const strengths: { roundNum: number; text: string }[] = [];
    const gaps: { roundNum: number; text: string }[] = [];
    hydratedRounds.forEach((r, idx) => {
      if (r.report.strengths?.[0]) {
        strengths.push({ roundNum: idx + 1, text: r.report.strengths[0] });
      }
      if (r.report.improvements?.[0]) {
        gaps.push({ roundNum: idx + 1, text: r.report.improvements[0] });
      }
    });
    return { strengths, gaps };
  }, [hydratedRounds]);

  const handleExportPdf = async () => {
    setExporting(true);
    try {
      const fullRounds = await Promise.all(hydratedRounds.map((r) => onEnsureFullSession(r)));
      const { downloadLoopPdf } = await import('../lib/pdfExport');
      downloadLoopPdf(loop, fullRounds);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 transition-colors hover:text-slate-900 whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Progress
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportPdf}
            disabled={exporting || hydratedRounds.length === 0}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileDown className="h-4 w-4" />
            )}
            Export Loop PDF
          </button>
          <button
            type="button"
            onClick={onStartNewLoop}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
          >
            Start Another Loop
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Loop Overview Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <Layers className="h-3.5 w-3.5 text-blue-700" />
              <span>Mock Interview Loop</span>
              <span aria-hidden="true">·</span>
              <span>{TRACK_LABELS[loop.track]}</span>
              <span aria-hidden="true">·</span>
              <span>{LEVEL_LABELS[loop.level]}</span>
              <span aria-hidden="true">·</span>
              <span>{loop.role}</span>
            </div>
            <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900 text-balance">
              {loop.title}
            </h1>
            <p className="text-sm text-slate-600">
              Completed {loop.completedRounds} of {loop.roundCount} scheduled rounds on{' '}
              {new Date(loop.createdAt).toLocaleDateString()}.
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50 px-6 py-4 text-center">
            <p className="text-xs text-slate-500">Aggregate Score</p>
            <p className="mt-1 font-mono text-3xl font-semibold text-slate-900 tabular-nums">
              {loop.aggregateScore}
              <span className="text-sm font-normal text-slate-400">/100</span>
            </p>
            <p className="mt-1 text-xs font-medium text-blue-700">{loop.aggregateReadiness}</p>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 border-t border-slate-100 pt-6 md:grid-cols-4">
          <div>
            <p className="text-xs text-slate-500">Rounds Completed</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {loop.completedRounds}/{loop.roundCount}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Average Pace</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {avgWpm > 0 ? `${avgWpm} WPM` : 'N/A'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Total Fillers</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {totalFillers}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Best Round</p>
            <p className="mt-1 font-mono text-xl font-semibold text-slate-900 tabular-nums">
              {hydratedRounds.length > 0
                ? `${Math.max(...hydratedRounds.map((r) => r.report.overallScore))}/100`
                : '—'}
            </p>
          </div>
        </div>

        {dimensionAverages.length > 0 && (
          <div className="mt-6 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2 lg:grid-cols-4">
            {dimensionAverages.map((dim) => (
              <div key={dim.key} className="space-y-1.5">
                <div className="flex items-baseline justify-between text-xs">
                  <span className="font-medium text-slate-600">{dim.label}</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {dim.score}/100
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className={`h-full rounded-full ${
                      dim.score >= 80
                        ? 'bg-emerald-600'
                        : dim.score >= 65
                          ? 'bg-blue-700'
                          : 'bg-amber-500'
                    }`}
                    style={{ width: `${Math.max(4, Math.min(100, dim.score))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Cross-Round Strengths & Gaps */}
      {(loadingInsights ||
        crossRoundInsights.strengths.length > 0 ||
        crossRoundInsights.gaps.length > 0) && (
        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Cross-Round Strengths
              </h2>
            </div>
            {loadingInsights ? (
              <div className="space-y-2.5">
                <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
              </div>
            ) : (
              <ul className="space-y-3 text-sm leading-relaxed text-slate-600">
                {crossRoundInsights.strengths.map((item) => (
                  <li key={item.roundNum} className="flex gap-2.5">
                    <span className="font-mono text-xs font-medium text-emerald-700 shrink-0 pt-0.5">
                      R{item.roundNum}
                    </span>
                    <span>{item.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex items-center gap-2">
              <AlertCircle className="h-4 w-4 text-amber-600" />
              <h2 className="font-display text-base font-semibold text-slate-900">
                Priority Gaps to Focus On
              </h2>
            </div>
            {loadingInsights ? (
              <div className="space-y-2.5">
                <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-5/6 animate-pulse rounded bg-slate-100" />
              </div>
            ) : (
              <ul className="space-y-3 text-sm leading-relaxed text-slate-600">
                {crossRoundInsights.gaps.map((item) => (
                  <li key={item.roundNum} className="flex gap-2.5">
                    <span className="font-mono text-xs font-medium text-amber-700 shrink-0 pt-0.5">
                      R{item.roundNum}
                    </span>
                    <span>{item.text}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}

      {/* Round-by-Round Comparison */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Round-by-Round Results
          </h2>
        </div>
        {hydratedRounds.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            Individual round reports are unavailable or were deleted.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {hydratedRounds.map((round, idx) => (
              <div
                key={round.id}
                className="flex flex-wrap items-center justify-between gap-4 px-6 py-5 transition-colors hover:bg-slate-50/60"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-medium text-slate-700">
                      Round {idx + 1}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{TRACK_LABELS[round.track]}</span>
                    <span aria-hidden="true">·</span>
                    <span>{round.report.readinessLabel}</span>
                  </div>
                  <p className="truncate font-medium text-slate-900">
                    {round.question.title}
                  </p>
                  {round.report.executiveSummary && (
                    <p className="line-clamp-2 max-w-3xl text-xs leading-relaxed text-slate-500">
                      {round.report.executiveSummary}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-6 shrink-0">
                  <div className="text-right">
                    <p className="font-mono text-lg font-semibold text-slate-900 tabular-nums">
                      {round.report.overallScore}
                      <span className="text-xs font-normal text-slate-400">/100</span>
                    </p>
                    <p className="font-mono text-xs text-slate-500 tabular-nums">
                      {round.metrics.wpm > 0 ? `${round.metrics.wpm} WPM` : 'N/A'} ·{' '}
                      {round.metrics.fillerCount} fillers
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onViewRound(round)}
                    className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-blue-700 transition-colors hover:border-blue-200 hover:bg-blue-50 whitespace-nowrap shrink-0"
                  >
                    View Report
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
