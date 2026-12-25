import type { InterviewQuestion, SavedSession, TailoredPrepSession } from '../types';

const SESSIONS_KEY = 'cadence_sessions_v1';
const CUSTOM_QUESTIONS_KEY = 'cadence_custom_questions_v1';
const TAILORED_PREPS_KEY = 'cadence_tailored_preps_v1';

export function loadSavedSessions(): SavedSession[] {
  try {
    const raw = window.localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is SavedSession =>
        Boolean(item && typeof item.id === 'string' && item.report && item.question)
    );
  } catch {
    return [];
  }
}

export function persistSessions(sessions: SavedSession[]): void {
  try {
    window.localStorage.setItem(SESSIONS_KEY, JSON.stringify(sessions.slice(0, 50)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadCustomQuestions(): InterviewQuestion[] {
  try {
    const raw = window.localStorage.getItem(CUSTOM_QUESTIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is InterviewQuestion =>
        Boolean(item && typeof item.id === 'string' && typeof item.prompt === 'string')
    );
  } catch {
    return [];
  }
}

export function persistCustomQuestions(questions: InterviewQuestion[]): void {
  try {
    window.localStorage.setItem(CUSTOM_QUESTIONS_KEY, JSON.stringify(questions.slice(0, 40)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadTailoredPreps(): TailoredPrepSession[] {
  try {
    const raw = window.localStorage.getItem(TAILORED_PREPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is TailoredPrepSession =>
        Boolean(item && typeof item.id === 'string' && Array.isArray(item.questions))
    );
  } catch {
    return [];
  }
}

export function persistTailoredPreps(preps: TailoredPrepSession[]): void {
  try {
    window.localStorage.setItem(TAILORED_PREPS_KEY, JSON.stringify(preps.slice(0, 10)));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function exportSessionMarkdown(session: SavedSession): string {
  const { report, metrics, question } = session;
  const lines = [
    `# Cadence Interview Report — ${question.title}`,
    '',
    `- **Date:** ${new Date(session.createdAt).toLocaleString()}`,
    `- **Track:** ${session.track} · **Level:** ${session.level} · **Role:** ${session.role}`,
    `- **Overall Score:** ${report.overallScore}/100 (${report.readinessLabel})`,
    `- **Measured Pace:** ${metrics.wpm} WPM · **Duration:** ${metrics.durationSeconds}s · **Fillers:** ${metrics.fillerCount}`,
    '',
    `## Prompt`,
    question.prompt,
    '',
    `## Summary`,
    report.executiveSummary,
    '',
    `## Dimension Scores`,
    `- **Clarity:** ${report.dimensionScores.clarity.score}/100 (${report.dimensionScores.clarity.rating}) — ${report.dimensionScores.clarity.evidence}`,
    `- **Structure:** ${report.dimensionScores.structure.score}/100 (${report.dimensionScores.structure.rating}) — ${report.dimensionScores.structure.evidence}`,
    `- **Pacing:** ${report.dimensionScores.pacing.score}/100 (${report.dimensionScores.pacing.rating}) — ${report.dimensionScores.pacing.evidence}`,
    `- **Depth:** ${report.dimensionScores.depth.score}/100 (${report.dimensionScores.depth.rating}) — ${report.dimensionScores.depth.evidence}`,
    '',
    `## Framework Breakdown`,
    ...report.frameworkBreakdown.map(
      (item) => `- **${item.pillar}** [${item.status}]: ${item.note}`
    ),
    '',
    `## Pacing Analysis (${report.pacingAnalysis.assessment})`,
    `- ${report.pacingAnalysis.wpmFeedback}`,
    `- ${report.pacingAnalysis.fillerFeedback}`,
    `- ${report.pacingAnalysis.pauseGuidance}`,
    '',
    `## Strengths`,
    ...report.strengths.map((s) => `- ${s}`),
    '',
    `## Priority Improvements`,
    ...report.improvements.map((i) => `- ${i}`),
    '',
    `## Polished Rewrite`,
    report.rewrittenAnswer,
    '',
    `## Suggested Follow-Up`,
    report.suggestedFollowUp,
    '',
    `## Session Transcript`,
    ...session.transcript.map(
      (entry) => `**${entry.speaker === 'interviewer' ? 'Interviewer' : 'Candidate'}:** ${entry.text}`
    ),
  ];
  return lines.join('\n');
}
