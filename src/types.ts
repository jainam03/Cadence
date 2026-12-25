export type InterviewTrack =
  | 'behavioral'
  | 'technical'
  | 'system-design'
  | 'situational'
  | 'case-based'
  | 'guesstimate'
  | 'resume-deep-dive';

export type ExperienceLevel = 'entry' | 'mid' | 'senior' | 'staff';

export type CandidatePersona =
  | 'undergrad'
  | 'masters'
  | 'engineering'
  | 'management'
  | 'job-switch'
  | 'career-changer';

export type OpportunityType =
  | 'full-time'
  | 'summer-internship'
  | 'internship'
  | 'rotational'
  | 'research';

export type AppView = 'practice' | 'tailored' | 'questions' | 'history' | 'rubric';

export type VoiceOption = {
  id: 'Zephyr' | 'Puck' | 'Charon' | 'Kore' | 'Fenrir' | 'Aoede';
  label: string;
  tone: string;
};

export interface InterviewQuestion {
  id: string;
  track: InterviewTrack;
  level: ExperienceLevel;
  category: string;
  title: string;
  prompt: string;
  framework: string;
  targetSeconds: number;
  rubricCues: string[];
  followUpIdeas: string[];
  isCustom?: boolean;
  contextSummary?: string;
}

export interface TailoredPrepSession {
  id: string;
  createdAt: string;
  roleTitle: string;
  persona: CandidatePersona;
  opportunityType: OpportunityType;
  resumeSummary: string;
  jdSummary: string;
  gapHighlights: string[];
  questions: InterviewQuestion[];
}

export interface TranscriptEntry {
  id: string;
  speaker: 'interviewer' | 'candidate';
  text: string;
  timestampMs: number;
  fillerHits?: number;
}

export interface FillerStat {
  word: string;
  count: number;
}

export interface SessionMetrics {
  durationSeconds: number;
  speakingSeconds: number;
  totalWords: number;
  wpm: number;
  fillerCount: number;
  fillerRatePerMin: number;
  topFillers: FillerStat[];
}

export interface DimensionEvaluation {
  score: number;
  rating: 'Strong' | 'Balanced' | 'Needs Focus';
  evidence: string;
}

export interface FrameworkPillar {
  pillar: string;
  status: 'Complete' | 'Partial' | 'Missing';
  note: string;
}

export interface FeedbackReport {
  overallScore: number;
  readinessLabel: 'Strong Hire Signal' | 'Solid Foundation' | 'Developing' | 'Needs Structure';
  executiveSummary: string;
  dimensionScores: {
    clarity: DimensionEvaluation;
    structure: DimensionEvaluation;
    pacing: DimensionEvaluation;
    depth: DimensionEvaluation;
  };
  frameworkBreakdown: FrameworkPillar[];
  pacingAnalysis: {
    assessment: 'Too Slow' | 'Optimal' | 'Slightly Fast' | 'Too Fast';
    wpmFeedback: string;
    fillerFeedback: string;
    pauseGuidance: string;
  };
  strengths: string[];
  improvements: string[];
  rewrittenAnswer: string;
  suggestedFollowUp: string;
}

export interface SavedSession {
  id: string;
  createdAt: string;
  track: InterviewTrack;
  level: ExperienceLevel;
  role: string;
  voiceName: string;
  question: InterviewQuestion;
  transcript: TranscriptEntry[];
  metrics: SessionMetrics;
  report: FeedbackReport;
  loopId?: string;
  roundIndex?: number;
  isSummaryOnly?: boolean;
}

export interface InterviewLoop {
  id: string;
  createdAt: string;
  title: string;
  sourceType: 'track' | 'tailored';
  track: InterviewTrack;
  level: ExperienceLevel;
  role: string;
  roundCount: number;
  completedRounds: number;
  roundSessionIds: string[];
  roundTitles: string[];
  roundScores: number[];
  aggregateScore: number;
  aggregateReadiness: FeedbackReport['readinessLabel'];
}

export type LiveConnectionState =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'speaking'
  | 'evaluating'
  | 'error';
