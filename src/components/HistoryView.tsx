import { useMemo, useState } from 'react';
import { ArrowRight, FileDown, Layers, Loader2, Search, Trash2 } from 'lucide-react';
import { TRACK_LABELS } from '../data/questions';
import type { InterviewLoop, InterviewTrack, SavedSession } from '../types';

type MetricSeriesKey = 'overall' | 'clarity' | 'structure' | 'pacing' | 'depth';
type TimeWindow = 'last10' | '30d' | 'all';

interface HistoryViewProps {
  sessions: SavedSession[];
  loops: InterviewLoop[];
  onViewReport: (session: SavedSession) => void;
  onViewLoop: (loop: InterviewLoop) => void;
  onDeleteSession: (id: string) => void;
  onDeleteLoop: (id: string) => void;
  onEnsureFullSession: (session: SavedSession) => Promise<SavedSession>;
  onStartPractice: () => void;
}

const SERIES_LABELS: Record<MetricSeriesKey, string> = {
  overall: 'Overall',
  clarity: 'Clarity',
  structure: 'Structure',
  pacing: 'Pacing',
  depth: 'Depth',
};

function getSeriesValue(session: SavedSession, key: MetricSeriesKey): number {
  if (key === 'overall') return session.report.overallScore ?? 0;
  return session.report.dimensionScores?.[key]?.score ?? 0;
}

export function HistoryView({
  sessions,
  loops,
  onViewReport,
  onViewLoop,
  onDeleteSession,
  onDeleteLoop,
  onEnsureFullSession,
  onStartPractice,
}: HistoryViewProps) {
  const [trackFilter, setTrackFilter] = useState<'all' | InterviewTrack>('all');
  const [timeWindow, setTimeWindow] = useState<TimeWindow>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeMetric, setActiveMetric] = useState<MetricSeriesKey>('overall');
  const [paceChartMode, setPaceChartMode] = useState<'wpm' | 'fillers'>('wpm');
  const [hoveredScoreIdx, setHoveredScoreIdx] = useState<number | null>(null);
  const [hoveredPaceIdx, setHoveredPaceIdx] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmDeleteLoopId, setConfirmDeleteLoopId] = useState<string | null>(null);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const availableTracks = useMemo(() => {
    const set = new Set<InterviewTrack>();
    for (const s of sessions) set.add(s.track);
    return Array.from(set);
  }, [sessions]);

  const filteredSessions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const cutoffMs = timeWindow === '30d' ? Date.now() - 30 * 24 * 60 * 60 * 1000 : 0;

    let list = sessions.filter((s) => {
      if (trackFilter !== 'all' && s.track !== trackFilter) return false;
      if (cutoffMs > 0 && new Date(s.createdAt).getTime() < cutoffMs) return false;
      if (q) {
        const hay = `${s.question.title} ${s.role} ${TRACK_LABELS[s.track]}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (timeWindow === 'last10') {
      list = list.slice(0, 10);
    }
    return list;
  }, [sessions, trackFilter, timeWindow, searchQuery]);

  const ordered = useMemo(
    () => [...filteredSessions].reverse().slice(-16),
    [filteredSessions]
  );

  const stats = useMemo(() => {
    if (filteredSessions.length === 0) {
      return { avgScore: 0, avgWpm: 0, avgFillerRate: '0.0', scoreDelta: 0 };
    }
    const avgScore = Math.round(
      filteredSessions.reduce((sum, s) => sum + s.report.overallScore, 0) /
        filteredSessions.length
    );
    const wpmSessions = filteredSessions.filter((s) => s.metrics.wpm > 0);
    const avgWpm =
      wpmSessions.length > 0
        ? Math.round(
            wpmSessions.reduce((sum, s) => sum + s.metrics.wpm, 0) / wpmSessions.length
          )
        : 0;
    const avgFillerRate = (
      filteredSessions.reduce((sum, s) => sum + s.metrics.fillerRatePerMin, 0) /
      filteredSessions.length
    ).toFixed(1);

    let scoreDelta = 0;
    if (ordered.length >= 2) {
      scoreDelta =
        ordered[ordered.length - 1].report.overallScore - ordered[0].report.overallScore;
    }
    return { avgScore, avgWpm, avgFillerRate, scoreDelta };
  }, [filteredSessions, ordered]);

  const trackBreakdown = useMemo(() => {
    const map = new Map<
      InterviewTrack,
      { track: InterviewTrack; count: number; scoreSum: number; wpmSum: number; wpmCount: number }
    >();
    for (const s of sessions) {
      const existing = map.get(s.track) ?? {
        track: s.track,
        count: 0,
        scoreSum: 0,
        wpmSum: 0,
        wpmCount: 0,
      };
      existing.count += 1;
      existing.scoreSum += s.report.overallScore;
      if (s.metrics.wpm > 0) {
        existing.wpmSum += s.metrics.wpm;
        existing.wpmCount += 1;
      }
      map.set(s.track, existing);
    }
    return Array.from(map.values())
      .map((item) => ({
        track: item.track,
        count: item.count,
        avgScore: Math.round(item.scoreSum / item.count),
        avgWpm: item.wpmCount > 0 ? Math.round(item.wpmSum / item.wpmCount) : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [sessions]);

  const handleQuickPdf = async (session: SavedSession) => {
    setExportingId(session.id);
    try {
      const full = await onEnsureFullSession(session);
      const { downloadSessionPdf } = await import('../lib/pdfExport');
      downloadSessionPdf(full);
    } finally {
      setExportingId(null);
    }
  };

  if (sessions.length === 0) {
    return (
      <div className="mx-auto max-w-4xl py-16">
        <div className="rounded-2xl border border-slate-200 bg-white px-8 py-16 text-center">
          <h1 className="font-display text-2xl font-semibold text-slate-900">
            No completed sessions yet
          </h1>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-slate-500">
            Complete a voice mock interview and select End &amp; Evaluate to unlock trend charts for clarity, pacing, filler rate, and loop readiness.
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

  // Score chart geometry
  const scoreW = 640;
  const scoreH = 176;
  const sPadL = 36;
  const sPadR = 20;
  const sPadT = 20;
  const sPadB = 26;
  const sInnerW = scoreW - sPadL - sPadR;
  const sInnerH = scoreH - sPadT - sPadB;

  const scorePoints = ordered.map((s, idx) => {
    const val = Math.max(0, Math.min(100, getSeriesValue(s, activeMetric)));
    const x = ordered.length === 1 ? sPadL + sInnerW / 2 : sPadL + (idx / (ordered.length - 1)) * sInnerW;
    const y = sPadT + (1 - val / 100) * sInnerH;
    return {
      x,
      y,
      val,
      title: s.question.title,
      date: new Date(s.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    };
  });
  const scorePolyline = scorePoints.map((p) => `${p.x},${p.y}`).join(' ');

  // Pacing (WPM) & Filler Rate chart geometry
  const paceW = 640;
  const paceH = 176;
  const minWpm = 80;
  const maxWpm = 220;
  const optimalTopY = sPadT + (1 - (160 - minWpm) / (maxWpm - minWpm)) * sInnerH;
  const optimalBotY = sPadT + (1 - (130 - minWpm) / (maxWpm - minWpm)) * sInnerH;

  const pacePoints = ordered.map((s, idx) => {
    const rawWpm = s.metrics.wpm || 0;
    const clampedWpm = Math.max(minWpm, Math.min(maxWpm, rawWpm || 130));
    const x = ordered.length === 1 ? sPadL + sInnerW / 2 : sPadL + (idx / (ordered.length - 1)) * sInnerW;
    const y = sPadT + (1 - (clampedWpm - minWpm) / (maxWpm - minWpm)) * sInnerH;
    return {
      x,
      y,
      wpm: rawWpm,
      fillerRate: s.metrics.fillerRatePerMin,
      title: s.question.title,
      date: new Date(s.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    };
  });
  const pacePolyline = pacePoints
    .filter((p) => p.wpm > 0)
    .map((p) => `${p.x},${p.y}`)
    .join(' ');

  const maxFillerRate = Math.max(
    6,
    Math.ceil(Math.max(...ordered.map((s) => s.metrics.fillerRatePerMin || 0), 0) + 1)
  );
  const fillerPoints = ordered.map((s, idx) => {
    const rate = Math.max(0, s.metrics.fillerRatePerMin || 0);
    const x =
      ordered.length === 1 ? sPadL + sInnerW / 2 : sPadL + (idx / (ordered.length - 1)) * sInnerW;
    const y = sPadT + (1 - Math.min(maxFillerRate, rate) / maxFillerRate) * sInnerH;
    return {
      x,
      y,
      wpm: s.metrics.wpm || 0,
      fillerRate: Number(rate.toFixed(1)),
      title: s.question.title,
      date: new Date(s.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
    };
  });
  const fillerPolyline = fillerPoints.map((p) => `${p.x},${p.y}`).join(' ');
  const fillerGoalY = sPadT + (1 - Math.min(2, maxFillerRate) / maxFillerRate) * sInnerH;
  const fillerGoalBotY = sPadT + sInnerH;

  const hoveredScore = hoveredScoreIdx !== null ? scorePoints[hoveredScoreIdx] : null;
  const hoveredPace =
    hoveredPaceIdx !== null
      ? paceChartMode === 'wpm'
        ? pacePoints[hoveredPaceIdx]
        : fillerPoints[hoveredPaceIdx]
      : null;

  return (
    <div className="mx-auto max-w-6xl space-y-8 pb-16">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Progress Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track clarity, pacing, filler rate, and mock interview loop scores over time.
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

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1">
            {(
              [
                ['last10', 'Last 10'],
                ['30d', '30 Days'],
                ['all', 'All Time'],
              ] as [TimeWindow, string][]
            ).map(([val, label]) => (
              <button
                key={val}
                type="button"
                onClick={() => setTimeWindow(val)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  timeWindow === val
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <select
            value={trackFilter}
            onChange={(e) => setTrackFilter(e.target.value as 'all' | InterviewTrack)}
            aria-label="Filter by interview track"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
          >
            <option value="all">All Tracks</option>
            {availableTracks.map((t) => (
              <option key={t} value={t}>
                {TRACK_LABELS[t]}
              </option>
            ))}
          </select>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search question or role…"
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-xs text-slate-800 placeholder:text-slate-400"
          />
        </div>
      </div>

      {/* Aggregate KPI Strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-500">Sessions Shown</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {filteredSessions.length}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-500">Average Score</p>
          <div className="mt-1 flex items-baseline gap-2">
            <p className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {stats.avgScore}
              <span className="text-sm font-normal text-slate-400">/100</span>
            </p>
            {ordered.length >= 2 && stats.scoreDelta !== 0 && (
              <span
                className={`font-mono text-xs font-medium tabular-nums ${
                  stats.scoreDelta > 0 ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                {stats.scoreDelta > 0 ? '+' : ''}
                {stats.scoreDelta}
              </span>
            )}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-500">Average Pace</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {stats.avgWpm > 0 ? `${stats.avgWpm} WPM` : 'N/A'}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white px-5 py-4">
          <p className="text-xs text-slate-500">Fillers per Minute</p>
          <p className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {stats.avgFillerRate}
          </p>
        </div>
      </div>

      {/* Trend Charts Grid */}
      {ordered.length >= 2 && (
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Score & Dimension Trajectory */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  Score Trajectory
                </h2>
                <p className="text-xs text-slate-500">
                  {SERIES_LABELS[activeMetric]} across {ordered.length} sessions
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                {(Object.keys(SERIES_LABELS) as MetricSeriesKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setActiveMetric(key)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                      activeMetric === key
                        ? 'bg-white text-slate-900 shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {SERIES_LABELS[key]}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <svg
                viewBox={`0 0 ${scoreW} ${scoreH}`}
                className="h-44 w-full overflow-visible"
                role="img"
                aria-label={`${SERIES_LABELS[activeMetric]} score trend over time`}
                onMouseLeave={() => setHoveredScoreIdx(null)}
              >
                {[0, 50, 100].map((val) => {
                  const y = sPadT + (1 - val / 100) * sInnerH;
                  return (
                    <g key={val}>
                      <line
                        x1={sPadL}
                        x2={scoreW - sPadR}
                        y1={y}
                        y2={y}
                        stroke="#E2E8F0"
                        strokeWidth="1"
                        strokeDasharray={val === 50 ? '4 4' : undefined}
                      />
                      <text
                        x={sPadL - 8}
                        y={y + 3}
                        textAnchor="end"
                        fill="#64748B"
                        fontSize="10"
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        {val}
                      </text>
                    </g>
                  );
                })}
                <polyline
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={scorePolyline}
                />
                {scorePoints.map((p, idx) => (
                  <g key={idx}>
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r={hoveredScoreIdx === idx ? '6' : '4'}
                      fill="#1D4ED8"
                      stroke="#FFFFFF"
                      strokeWidth="2"
                    />
                    <circle
                      cx={p.x}
                      cy={p.y}
                      r="14"
                      fill="transparent"
                      className="cursor-pointer"
                      tabIndex={0}
                      onMouseEnter={() => setHoveredScoreIdx(idx)}
                      onFocus={() => setHoveredScoreIdx(idx)}
                      onBlur={() => setHoveredScoreIdx(null)}
                      aria-label={`${p.date}: ${p.title} scored ${p.val}`}
                    />
                  </g>
                ))}
                <text
                  x={sPadL}
                  y={scoreH - 6}
                  fill="#64748B"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {scorePoints[0]?.date}
                </text>
                <text
                  x={scoreW - sPadR}
                  y={scoreH - 6}
                  textAnchor="end"
                  fill="#64748B"
                  fontSize="10"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {scorePoints[scorePoints.length - 1]?.date}
                </text>
              </svg>

              {hoveredScore && (
                <div className="pointer-events-none mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-600">
                  <span className="truncate pr-3">
                    <span className="font-mono text-slate-500">{hoveredScore.date}</span> ·{' '}
                    {hoveredScore.title}
                  </span>
                  <span className="font-mono font-semibold text-blue-700 tabular-nums shrink-0">
                    {hoveredScore.val}/100
                  </span>
                </div>
              )}
            </div>
          </section>

          {/* Speaking Cadence & Filler Rate */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-base font-semibold text-slate-900">
                  {paceChartMode === 'wpm' ? 'Speaking Pace' : 'Filler Rate Trend'}
                </h2>
                <p className="text-xs text-slate-500">
                  {paceChartMode === 'wpm'
                    ? 'Shaded band marks the 130–160 WPM optimal zone'
                    : 'Shaded band marks the target ≤ 2.0 fillers per minute'}
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setPaceChartMode('wpm');
                    setHoveredPaceIdx(null);
                  }}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    paceChartMode === 'wpm'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pace (WPM)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPaceChartMode('fillers');
                    setHoveredPaceIdx(null);
                  }}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                    paceChartMode === 'fillers'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Fillers/min
                </button>
              </div>
            </div>

            <div className="relative">
              {paceChartMode === 'wpm' ? (
                <svg
                  viewBox={`0 0 ${paceW} ${paceH}`}
                  className="h-44 w-full overflow-visible"
                  role="img"
                  aria-label="Speaking pace in words per minute over time"
                  onMouseLeave={() => setHoveredPaceIdx(null)}
                >
                  <rect
                    x={sPadL}
                    y={optimalTopY}
                    width={sInnerW}
                    height={Math.max(4, optimalBotY - optimalTopY)}
                    fill="#DCFCE7"
                    opacity="0.7"
                  />
                  {[80, 150, 220].map((val) => {
                    const y = sPadT + (1 - (val - minWpm) / (maxWpm - minWpm)) * sInnerH;
                    return (
                      <g key={val}>
                        <line
                          x1={sPadL}
                          x2={paceW - sPadR}
                          y1={y}
                          y2={y}
                          stroke="#E2E8F0"
                          strokeWidth="1"
                        />
                        <text
                          x={sPadL - 8}
                          y={y + 3}
                          textAnchor="end"
                          fill="#64748B"
                          fontSize="10"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}
                  {pacePolyline && (
                    <polyline
                      fill="none"
                      stroke="#0F172A"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={pacePolyline}
                    />
                  )}
                  {pacePoints.map((p, idx) =>
                    p.wpm > 0 ? (
                      <g key={idx}>
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={hoveredPaceIdx === idx ? '6' : '4'}
                          fill={p.wpm >= 130 && p.wpm <= 160 ? '#16A34A' : '#D97706'}
                          stroke="#FFFFFF"
                          strokeWidth="2"
                        />
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r="14"
                          fill="transparent"
                          className="cursor-pointer"
                          tabIndex={0}
                          onMouseEnter={() => setHoveredPaceIdx(idx)}
                          onFocus={() => setHoveredPaceIdx(idx)}
                          onBlur={() => setHoveredPaceIdx(null)}
                          aria-label={`${p.date}: ${p.wpm} WPM and ${p.fillerRate} fillers per minute`}
                        />
                      </g>
                    ) : null
                  )}
                  <text
                    x={sPadL}
                    y={paceH - 6}
                    fill="#64748B"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {pacePoints[0]?.date}
                  </text>
                  <text
                    x={paceW - sPadR}
                    y={paceH - 6}
                    textAnchor="end"
                    fill="#64748B"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {pacePoints[pacePoints.length - 1]?.date}
                  </text>
                </svg>
              ) : (
                <svg
                  viewBox={`0 0 ${paceW} ${paceH}`}
                  className="h-44 w-full overflow-visible"
                  role="img"
                  aria-label="Filler words per minute over time"
                  onMouseLeave={() => setHoveredPaceIdx(null)}
                >
                  <rect
                    x={sPadL}
                    y={fillerGoalY}
                    width={sInnerW}
                    height={Math.max(4, fillerGoalBotY - fillerGoalY)}
                    fill="#DCFCE7"
                    opacity="0.7"
                  />
                  {[0, Math.round(maxFillerRate / 2), maxFillerRate].map((val) => {
                    const y = sPadT + (1 - val / maxFillerRate) * sInnerH;
                    return (
                      <g key={val}>
                        <line
                          x1={sPadL}
                          x2={paceW - sPadR}
                          y1={y}
                          y2={y}
                          stroke="#E2E8F0"
                          strokeWidth="1"
                        />
                        <text
                          x={sPadL - 8}
                          y={y + 3}
                          textAnchor="end"
                          fill="#64748B"
                          fontSize="10"
                          fontFamily="IBM Plex Mono, monospace"
                        >
                          {val}
                        </text>
                      </g>
                    );
                  })}
                  <polyline
                    fill="none"
                    stroke="#0F172A"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={fillerPolyline}
                  />
                  {fillerPoints.map((p, idx) => (
                    <g key={idx}>
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r={hoveredPaceIdx === idx ? '6' : '4'}
                        fill={p.fillerRate <= 2 ? '#16A34A' : p.fillerRate <= 4 ? '#D97706' : '#DC2626'}
                        stroke="#FFFFFF"
                        strokeWidth="2"
                      />
                      <circle
                        cx={p.x}
                        cy={p.y}
                        r="14"
                        fill="transparent"
                        className="cursor-pointer"
                        tabIndex={0}
                        onMouseEnter={() => setHoveredPaceIdx(idx)}
                        onFocus={() => setHoveredPaceIdx(idx)}
                        onBlur={() => setHoveredPaceIdx(null)}
                        aria-label={`${p.date}: ${p.fillerRate} fillers per minute`}
                      />
                    </g>
                  ))}
                  <text
                    x={sPadL}
                    y={paceH - 6}
                    fill="#64748B"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {fillerPoints[0]?.date}
                  </text>
                  <text
                    x={paceW - sPadR}
                    y={paceH - 6}
                    textAnchor="end"
                    fill="#64748B"
                    fontSize="10"
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {fillerPoints[fillerPoints.length - 1]?.date}
                  </text>
                </svg>
              )}

              {hoveredPace && (
                <div className="pointer-events-none mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-xs text-slate-600">
                  <span className="truncate pr-3">
                    <span className="font-mono text-slate-500">{hoveredPace.date}</span> ·{' '}
                    {hoveredPace.title}
                  </span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                    {hoveredPace.wpm > 0 ? `${hoveredPace.wpm} WPM · ` : ''}
                    {hoveredPace.fillerRate} fillers/min
                  </span>
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {/* Track Breakdown */}
      {trackBreakdown.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Performance by Track
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {trackBreakdown.map((row) => (
              <div
                key={row.track}
                className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5 text-sm"
              >
                <button
                  type="button"
                  onClick={() =>
                    setTrackFilter(trackFilter === row.track ? 'all' : row.track)
                  }
                  className="font-medium text-slate-800 hover:text-blue-700"
                >
                  {TRACK_LABELS[row.track]}
                </button>
                <div className="flex items-center gap-6 font-mono text-xs text-slate-600 tabular-nums">
                  <span>{row.count} sessions</span>
                  <span>{row.avgWpm > 0 ? `${row.avgWpm} WPM` : 'N/A'}</span>
                  <div className="flex items-center gap-2">
                    <div className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-slate-100 sm:block">
                      <div
                        className="h-full rounded-full bg-blue-700"
                        style={{ width: `${Math.max(4, Math.min(100, row.avgScore))}%` }}
                      />
                    </div>
                    <span className="w-10 text-right font-semibold text-slate-900">
                      {row.avgScore}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Completed Mock Interview Loops */}
      {loops.length > 0 && (
        <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-200 px-6 py-4">
            <Layers className="h-4 w-4 text-blue-700" />
            <h2 className="font-display text-base font-semibold text-slate-900">
              Mock Interview Loops
            </h2>
          </div>
          <div className="divide-y divide-slate-100">
            {loops.map((loop) => (
              <div
                key={loop.id}
                className="flex flex-wrap items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-slate-50/60"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-slate-900">{loop.title}</p>
                  <p className="text-xs text-slate-500">
                    {TRACK_LABELS[loop.track]} · {loop.completedRounds}/{loop.roundCount} rounds ·{' '}
                    {new Date(loop.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <span className="font-mono text-sm font-semibold text-slate-900 tabular-nums">
                    {loop.aggregateScore}/100
                  </span>
                  <button
                    type="button"
                    onClick={() => onViewLoop(loop)}
                    className="text-xs font-medium text-blue-700 hover:text-blue-900 whitespace-nowrap"
                  >
                    View Summary
                  </button>
                  {confirmDeleteLoopId === loop.id ? (
                    <div className="inline-flex items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteLoop(loop.id);
                          setConfirmDeleteLoopId(null);
                        }}
                        className="font-medium text-red-700 hover:text-red-900"
                      >
                        Confirm
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteLoopId(null)}
                        className="text-slate-500 hover:text-slate-700"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteLoopId(loop.id)}
                      className="rounded p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700"
                      aria-label={`Delete loop ${loop.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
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
              {filteredSessions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-sm text-slate-500">
                    No sessions match your current filter.
                  </td>
                </tr>
              ) : (
                filteredSessions.map((session) => (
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
                          disabled={exportingId === session.id}
                          onClick={() => void handleQuickPdf(session)}
                          className="rounded p-1.5 text-slate-400 transition-colors hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
                          title="Download PDF summary"
                          aria-label={`Download PDF report for ${session.question.title}`}
                        >
                          {exportingId === session.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <FileDown className="h-3.5 w-3.5" />
                          )}
                        </button>
                        {confirmDeleteId === session.id ? (
                          <div className="inline-flex items-center gap-2 text-xs">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteSession(session.id);
                                setConfirmDeleteId(null);
                              }}
                              className="font-medium text-red-700 hover:text-red-900"
                            >
                              Confirm
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="text-slate-500 hover:text-slate-700"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(session.id)}
                            className="rounded p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700"
                            aria-label={`Delete report for ${session.question.title}`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
