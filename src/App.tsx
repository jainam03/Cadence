import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  FileUp,
  HelpCircle,
  KeyRound,
  Keyboard,
  Layers,
  Undo2,
  Loader2,
  Mic,
  MicOff,
  Radio,
  Send,
  Shuffle,
  Square,
  UserRound,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { ApiKeyGate } from './components/ApiKeyGate';
import { ApiKeyModal } from './components/ApiKeyModal';
import { AuthGate } from './components/AuthGate';
import { CadenceVisualizer } from './components/CadenceVisualizer';
import { LandingPage } from './components/LandingPage';
import { LegalPage } from './components/LegalPage';
import { ShortcutsModal } from './components/ShortcutsModal';
import { ThemeToggle } from './components/ThemeToggle';
import { ToastBar, type ToastItem } from './components/ToastBar';
import { TranscriptView } from './components/TranscriptView';

const FeedbackReportView = lazy(() =>
  import('./components/FeedbackReportView').then((m) => ({ default: m.FeedbackReportView }))
);
const HistoryView = lazy(() =>
  import('./components/HistoryView').then((m) => ({ default: m.HistoryView }))
);
const LoopSummaryView = lazy(() =>
  import('./components/LoopSummaryView').then((m) => ({ default: m.LoopSummaryView }))
);
const QuestionsView = lazy(() =>
  import('./components/QuestionsView').then((m) => ({ default: m.QuestionsView }))
);
const RubricView = lazy(() =>
  import('./components/RubricView').then((m) => ({ default: m.RubricView }))
);
const TailoredPrepView = lazy(() =>
  import('./components/TailoredPrepView').then((m) => ({ default: m.TailoredPrepView }))
);
import {
  CURATED_QUESTIONS,
  LEVEL_LABELS,
  STUDIO_IMAGES,
  TRACK_LABELS,
  VOICE_OPTIONS,
} from './data/questions';
import {
  clearStoredApiKey,
  loadStoredApiKey,
  saveStoredApiKey,
  type StoredKeyState,
} from './lib/apiKey';
import { PcmPlayer, startMicCapture, type MicStreamController } from './lib/audio';
import {
  analyzeFillers,
  classifyPace,
  computeSessionMetrics,
  formatDuration,
} from './lib/pacing';
import {
  deleteLoopFromServer,
  deleteSessionFromServer,
  deleteTailoredPrepFromServer,
  fetchAuthConfig,
  fetchCurrentUser,
  fetchSessionDetail,
  importLegacyDataToServer,
  saveCustomQuestionToServer,
  saveLoopToServer,
  savePreferencesToServer,
  saveSessionToServer,
  saveTailoredPrepToServer,
  type AuthConfig,
  type WorkspaceBundle,
  type WorkspaceUser,
} from './lib/backendApi';
import { apiUrl, wsUrl } from './lib/config';
import { useTheme } from './lib/theme';
import {
  loadCustomQuestions,
  loadSavedSessions,
  loadTailoredPreps,
  persistCustomQuestions,
  persistSessions,
  persistTailoredPreps,
} from './lib/storage';
import type {
  AppView,
  ExperienceLevel,
  FeedbackReport,
  InterviewLoop,
  InterviewQuestion,
  InterviewTrack,
  LiveConnectionState,
  SavedSession,
  TailoredPrepSession,
  TranscriptEntry,
  VoiceOption,
} from './types';

function deriveReadinessLabel(score: number): FeedbackReport['readinessLabel'] {
  if (score >= 82) return 'Strong Hire Signal';
  if (score >= 68) return 'Solid Foundation';
  if (score >= 52) return 'Developing';
  return 'Needs Structure';
}

interface ActiveLoopState {
  id: string;
  createdAt: string;
  title: string;
  sourceType: 'track' | 'tailored';
  track: InterviewTrack;
  level: ExperienceLevel;
  role: string;
  questions: InterviewQuestion[];
  currentIndex: number;
  roundSessions: SavedSession[];
  pendingCount: number;
}

function createId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export default function App() {
  const [legalPath, setLegalPath] = useState<'privacy' | 'terms' | null>(() => {
    const p = window.location.pathname.replace(/\/$/, '').toLowerCase();
    if (p === '/privacy') return 'privacy';
    if (p === '/terms') return 'terms';
    return null;
  });

  useEffect(() => {
    const onPopState = () => {
      const p = window.location.pathname.replace(/\/$/, '').toLowerCase();
      if (p === '/privacy') setLegalPath('privacy');
      else if (p === '/terms') setLegalPath('terms');
      else setLegalPath(null);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const [storedKey, setStoredKey] = useState<StoredKeyState | null>(() =>
    loadStoredApiKey()
  );
  const { toggleTheme } = useTheme();
  const [keyModalOpen, setKeyModalOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [confirmCancelLoop, setConfirmCancelLoop] = useState(false);
  const [questionHistory, setQuestionHistory] = useState<InterviewQuestion[]>([]);
  const [toast, setToast] = useState<ToastItem | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const pendingDeletesRef = useRef<Map<string, number>>(new Map());

  const showToast = useCallback((item: Omit<ToastItem, 'id'>, durationMs = 4200) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToast({ ...item, id });
    toastTimerRef.current = window.setTimeout(() => {
      setToast((curr) => (curr?.id === id ? null : curr));
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  useEffect(() => {
    const timers = pendingDeletesRef.current;
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);
  const [workspaceUser, setWorkspaceUser] = useState<WorkspaceUser | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null);
  const [authConfigError, setAuthConfigError] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [showAuthGate, setShowAuthGate] = useState(false);
  const [authInitialMode, setAuthInitialMode] = useState<'login' | 'register'>('login');
  const [legacyImportAvailable, setLegacyImportAvailable] = useState(false);
  const [importingLegacy, setImportingLegacy] = useState(false);
  const hydratedRef = useRef(false);
  const prefSaveTimerRef = useRef<number | null>(null);

  const [view, setView] = useState<AppView>('practice');
  const [customQuestions, setCustomQuestions] = useState<InterviewQuestion[]>([]);
  const [tailoredPreps, setTailoredPreps] = useState<TailoredPrepSession[]>([]);
  const [sessions, setSessions] = useState<SavedSession[]>([]);
  const [loops, setLoops] = useState<InterviewLoop[]>([]);
  const [activeReport, setActiveReport] = useState<SavedSession | null>(null);
  const [activeLoopSummary, setActiveLoopSummary] = useState<InterviewLoop | null>(null);
  const [loadingReport, setLoadingReport] = useState(false);

  // Mock Interview Loop setup & active runner state
  const [practiceMode, setPracticeMode] = useState<'single' | 'loop'>('single');
  const [loopCount, setLoopCount] = useState<number>(3);
  const [loopSource, setLoopSource] = useState<string>('track');
  const [activeLoop, setActiveLoop] = useState<ActiveLoopState | null>(null);
  const activeLoopRef = useRef<ActiveLoopState | null>(null);
  activeLoopRef.current = activeLoop;
  const loopEvalPromisesRef = useRef<Promise<SavedSession | null>[]>([]);
  const [evalPhase, setEvalPhase] = useState(0);
  const [failedEvalSnapshot, setFailedEvalSnapshot] = useState<{
    question: InterviewQuestion;
    trackValue: InterviewTrack;
    levelValue: ExperienceLevel;
    roleValue: string;
    voiceValue: VoiceOption['id'];
    transcriptEntries: TranscriptEntry[];
    elapsedSec: number;
    speakingSec: number;
  } | null>(null);

  const allQuestions = useMemo(
    () => [...customQuestions, ...CURATED_QUESTIONS],
    [customQuestions]
  );

  // Studio configuration state
  const [track, setTrack] = useState<InterviewTrack>('behavioral');
  const [level, setLevel] = useState<ExperienceLevel>('mid');
  const [role, setRole] = useState('Software Engineer');
  const [voiceName, setVoiceName] = useState<VoiceOption['id']>('Zephyr');
  const [selectedQuestion, setSelectedQuestion] = useState<InterviewQuestion>(
    CURATED_QUESTIONS[0]
  );
  const [showCues, setShowCues] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Live session state
  const [connectionState, setConnectionState] = useState<LiveConnectionState>('idle');
  const [isMuted, setIsMuted] = useState(false);
  const [micAvailable, setMicAvailable] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [interimCandidate, setInterimCandidate] = useState('');
  const [interimInterviewer, setInterimInterviewer] = useState('');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [speakingSeconds, setSpeakingSeconds] = useState(0);
  const [textDraft, setTextDraft] = useState('');

  // Mutable refs for audio/WebSocket callbacks (prevents stale closures)
  const wsRef = useRef<WebSocket | null>(null);
  const micRef = useRef<MicStreamController | null>(null);
  const playerRef = useRef<PcmPlayer | null>(null);
  const isMutedRef = useRef(false);
  const stateRef = useRef<LiveConnectionState>('idle');
  const sessionStartMsRef = useRef<number | null>(null);
  const speakingMsRef = useRef(0);
  const lastAudioActiveRef = useRef<number>(0);
  const interimCandidateRef = useRef('');
  const interimInterviewerRef = useRef('');
  const transcriptRef = useRef<TranscriptEntry[]>([]);
  const elapsedRef = useRef(0);

  isMutedRef.current = isMuted;
  stateRef.current = connectionState;
  transcriptRef.current = transcript;
  elapsedRef.current = elapsedSeconds;

  const isLive =
    connectionState === 'connecting' ||
    connectionState === 'listening' ||
    connectionState === 'speaking';

  const commitTurn = useCallback(
    (speaker: 'interviewer' | 'candidate', rawText: string) => {
      const text = rawText.trim();
      if (!text) return;
      const fillerHits =
        speaker === 'candidate' ? analyzeFillers(text).total : undefined;
      const entry: TranscriptEntry = {
        id: createId(speaker),
        speaker,
        text,
        timestampMs: Date.now(),
        fillerHits,
      };
      setTranscript((prev) => {
        const next = [...prev, entry];
        transcriptRef.current = next;
        return next;
      });
    },
    []
  );

  const flushCandidate = useCallback(() => {
    const text = interimCandidateRef.current;
    if (text.trim()) {
      interimCandidateRef.current = '';
      setInterimCandidate('');
      commitTurn('candidate', text);
    }
  }, [commitTurn]);

  const flushInterviewer = useCallback(() => {
    const text = interimInterviewerRef.current;
    if (text.trim()) {
      interimInterviewerRef.current = '';
      setInterimInterviewer('');
      commitTurn('interviewer', text);
    }
  }, [commitTurn]);

  const getCoachLevels = useCallback((binCount: number) => {
    return playerRef.current?.getFrequencyLevels(binCount) ?? new Uint8Array(binCount);
  }, []);

  const getMicLevels = useCallback((binCount: number) => {
    return micRef.current?.getFrequencyLevels(binCount) ?? new Uint8Array(binCount);
  }, []);

  const teardownMedia = useCallback(() => {
    if (micRef.current) {
      micRef.current.stop();
      micRef.current = null;
    }
    if (playerRef.current) {
      playerRef.current.interrupt();
    }
    if (wsRef.current) {
      try {
        if (wsRef.current.readyState === WebSocket.OPEN) {
          wsRef.current.send(JSON.stringify({ type: 'stop' }));
        }
        wsRef.current.close();
      } catch {
        // Ignore teardown errors
      }
      wsRef.current = null;
    }
  }, []);

  // Ensure PcmPlayer disposal on unmount
  useEffect(() => {
    return () => {
      teardownMedia();
      playerRef.current?.dispose();
    };
  }, [teardownMedia]);

  const applyWorkspaceBundle = useCallback((bundle: WorkspaceBundle) => {
    setWorkspaceUser(bundle.user);
    setSessions(bundle.sessions);
    setLoops(Array.isArray(bundle.loops) ? bundle.loops : []);
    setCustomQuestions(bundle.customQuestions);
    setTailoredPreps(bundle.tailoredPreps);
    if (bundle.preferences) {
      setTrack(bundle.preferences.track);
      setLevel(bundle.preferences.level);
      setRole(bundle.preferences.role);
      setVoiceName(bundle.preferences.voiceName);
    }

    const cloudEmpty =
      bundle.sessions.length === 0 &&
      bundle.customQuestions.length === 0 &&
      bundle.tailoredPreps.length === 0;
    if (cloudEmpty) {
      const hasLegacy =
        loadSavedSessions().length > 0 ||
        loadCustomQuestions().length > 0 ||
        loadTailoredPreps().length > 0;
      setLegacyImportAvailable(hasLegacy);
    } else {
      setLegacyImportAvailable(false);
    }
    hydratedRef.current = true;
  }, []);

  const checkAuthAndLoad = useCallback(async () => {
    setAuthChecking(true);
    setAuthConfigError(null);
    try {
      const cfg = await fetchAuthConfig();
      setAuthConfig(cfg);
      if (!cfg.dbConfigured) {
        setWorkspaceUser(null);
        hydratedRef.current = false;
        return;
      }
      try {
        const bundle = await fetchCurrentUser();
        applyWorkspaceBundle(bundle);
      } catch {
        setWorkspaceUser(null);
        hydratedRef.current = false;
      }
    } catch (err) {
      setAuthConfigError(
        err instanceof Error
          ? err.message
          : 'Unable to reach the Cadence API server. Check VITE_API_BASE_URL and server status.'
      );
      setWorkspaceUser(null);
      hydratedRef.current = false;
    } finally {
      setAuthChecking(false);
    }
  }, [applyWorkspaceBundle]);

  useEffect(() => {
    checkAuthAndLoad();
  }, [checkAuthAndLoad]);

  const handleImportLegacyData = useCallback(async () => {
    setImportingLegacy(true);
    setErrorMessage(null);
    try {
      const migrated = await importLegacyDataToServer({
        sessions: loadSavedSessions(),
        customQuestions: loadCustomQuestions(),
        tailoredPreps: loadTailoredPreps(),
      });
      applyWorkspaceBundle(migrated);
      setLegacyImportAvailable(false);
      persistSessions([]);
      persistCustomQuestions([]);
      persistTailoredPreps([]);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to import previous local sessions.'
      );
    } finally {
      setImportingLegacy(false);
    }
  }, [applyWorkspaceBundle]);

  // Debounce-persist studio configuration defaults to MongoDB Atlas
  useEffect(() => {
    if (!hydratedRef.current) return;
    if (prefSaveTimerRef.current !== null) {
      window.clearTimeout(prefSaveTimerRef.current);
    }
    prefSaveTimerRef.current = window.setTimeout(() => {
      savePreferencesToServer({
        track,
        level,
        role: role.trim() || 'Software Engineer',
        voiceName,
      }).catch(() => {
        // Silently ignore transient preference sync failures
      });
    }, 450);

    return () => {
      if (prefSaveTimerRef.current !== null) {
        window.clearTimeout(prefSaveTimerRef.current);
      }
    };
  }, [level, role, track, voiceName]);

  // Live session timer
  useEffect(() => {
    if (!isLive) return;
    const interval = window.setInterval(() => {
      if (sessionStartMsRef.current !== null) {
        setElapsedSeconds(
          Math.floor((Date.now() - sessionStartMsRef.current) / 1000)
        );
      }
      setSpeakingSeconds(Math.round(speakingMsRef.current / 1000));
    }, 500);
    return () => window.clearInterval(interval);
  }, [isLive]);

  // Cycle phased evaluation status cues while grading runs
  useEffect(() => {
    if (connectionState !== 'evaluating') {
      setEvalPhase(0);
      return;
    }
    const t1 = window.setTimeout(() => setEvalPhase(1), 2200);
    const t2 = window.setTimeout(() => setEvalPhase(2), 5200);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [connectionState]);

  // Error prevention: warn before leaving tab during an active live session or loop
  useEffect(() => {
    if (!isLive && !activeLoop) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [activeLoop, isLive]);

  // Universal usability: full keyboard shortcuts + Escape reversal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setKeyModalOpen(false);
        setAccountModalOpen(false);
        setShortcutsOpen(false);
        setConfirmCancelLoop(false);
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || (e.target as HTMLElement | null)?.isContentEditable) {
        return;
      }
      const key = e.key.toLowerCase();
      if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }
      if (!workspaceUser || !storedKey?.key) return;
      if (key === 'm' && isLive) {
        e.preventDefault();
        setIsMuted((prev) => {
          const next = !prev;
          showToast({ message: next ? 'Microphone muted' : 'Microphone unmuted', tone: 'info' }, 2200);
          return next;
        });
      } else if (key === 't') {
        e.preventDefault();
        toggleTheme();
      } else if (key === 'k') {
        e.preventDefault();
        setKeyModalOpen(true);
      } else if (key === 'c' && view === 'practice' && !activeReport) {
        e.preventDefault();
        setShowCues((prev) => !prev);
      } else if (key === 's' && view === 'practice' && !isLive && !activeReport && connectionState !== 'evaluating') {
        e.preventDefault();
        document.getElementById('cadence-shuffle-btn')?.click();
      } else if (key === '1') {
        e.preventDefault();
        setActiveReport(null);
        setView('practice');
      } else if (key === '2') {
        e.preventDefault();
        setView('tailored');
      } else if (key === '3') {
        e.preventDefault();
        setView('questions');
      } else if (key === '4') {
        e.preventDefault();
        setView('history');
      } else if (key === '5') {
        e.preventDefault();
        setView('rubric');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeReport, connectionState, isLive, showToast, storedKey?.key, toggleTheme, view, workspaceUser]);

  const ensureFullSession = useCallback(async (session: SavedSession): Promise<SavedSession> => {
    if (!session.isSummaryOnly) return session;
    try {
      const { session: full } = await fetchSessionDetail(session.id);
      setSessions((prev) => prev.map((s) => (s.id === full.id ? full : s)));
      return full;
    } catch {
      return session;
    }
  }, []);

  const openSessionReport = useCallback(
    async (session: SavedSession) => {
      setActiveLoopSummary(null);
      setView('practice');
      setActiveReport(session);
      if (session.isSummaryOnly) {
        setLoadingReport(true);
        const full = await ensureFullSession(session);
        setActiveReport(full);
        setLoadingReport(false);
      }
    },
    [ensureFullSession]
  );

  const evaluateTranscriptSnapshot = useCallback(
    async (params: {
      question: InterviewQuestion;
      trackValue: InterviewTrack;
      levelValue: ExperienceLevel;
      roleValue: string;
      voiceValue: VoiceOption['id'];
      transcriptEntries: TranscriptEntry[];
      elapsedSec: number;
      speakingSec: number;
      loopId?: string;
      roundIndex?: number;
    }): Promise<SavedSession> => {
      const metrics = computeSessionMetrics(
        params.transcriptEntries,
        params.elapsedSec,
        params.speakingSec
      );
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 45000);
      try {
        const response = await fetch(apiUrl('/api/evaluate'), {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-gemini-api-key': storedKey?.key ?? '',
          },
          body: JSON.stringify({
            track: params.trackValue,
            level: params.levelValue,
            role: params.roleValue.trim() || 'Software Engineer',
            question: params.question.prompt,
            transcript: params.transcriptEntries.map((entry) => ({
              speaker: entry.speaker,
              text: entry.text,
            })),
            metrics,
          }),
          signal: controller.signal,
        });
        const data = await response.json().catch(() => ({}));
        if (response.status === 401) {
          setKeyModalOpen(true);
          throw new Error(data.error || 'Please check your Gemini API key.');
        }
        if (!response.ok || !data.report) {
          throw new Error(data.error || 'Evaluation failed.');
        }
        return {
          id: createId('session'),
          createdAt: new Date().toISOString(),
          track: params.trackValue,
          level: params.levelValue,
          role: params.roleValue.trim() || 'Software Engineer',
          voiceName: params.voiceValue,
          question: params.question,
          transcript: params.transcriptEntries,
          metrics,
          report: data.report,
          ...(params.loopId ? { loopId: params.loopId, roundIndex: params.roundIndex } : {}),
        };
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          throw new Error('Evaluation timed out after 45 seconds. Please try again.');
        }
        throw err;
      } finally {
        window.clearTimeout(timeoutId);
      }
    },
    [storedKey]
  );

  const startSession = useCallback(async (overrideQuestion?: InterviewQuestion) => {
    const targetQuestion = overrideQuestion ?? selectedQuestion;
    const targetTrack = overrideQuestion ? overrideQuestion.track : track;
    const targetLevel = overrideQuestion ? overrideQuestion.level : level;
    if (!storedKey?.key) {
      setKeyModalOpen(true);
      return;
    }
    setErrorMessage(null);
    setActiveReport(null);
    setView('practice');

    setTranscript([]);
    transcriptRef.current = [];
    setInterimCandidate('');
    setInterimInterviewer('');
    interimCandidateRef.current = '';
    interimInterviewerRef.current = '';
    setElapsedSeconds(0);
    setSpeakingSeconds(0);
    speakingMsRef.current = 0;
    lastAudioActiveRef.current = 0;
    sessionStartMsRef.current = Date.now();
    setConnectionState('connecting');

    if (!playerRef.current) {
      playerRef.current = new PcmPlayer((playing) => {
        if (stateRef.current === 'connecting' || stateRef.current === 'evaluating' || stateRef.current === 'idle' || stateRef.current === 'error') {
          return;
        }
        setConnectionState(playing ? 'speaking' : 'listening');
      });
    }
    playerRef.current.ensureContext();

    // Start microphone capture (gracefully allow text-only if blocked)
    let micOk = true;
    try {
      micRef.current = await startMicCapture({
        isMuted: () => isMutedRef.current,
        onChunk: (base64, rms) => {
          if (rms > 0.018 && !playerRef.current?.isPlaying()) {
            const now = Date.now();
            if (lastAudioActiveRef.current > 0 && now - lastAudioActiveRef.current < 900) {
              speakingMsRef.current += now - lastAudioActiveRef.current;
            } else {
              speakingMsRef.current += 180;
            }
            lastAudioActiveRef.current = now;
          }
          if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
            wsRef.current.send(JSON.stringify({ type: 'audio', data: base64 }));
          }
        },
      });
    } catch {
      micOk = false;
      setMicAvailable(false);
    }
    if (micOk) setMicAvailable(true);

    const ws = new WebSocket(wsUrl('/live'));
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: 'start',
          apiKey: storedKey.key,
          config: {
            track: targetTrack,
            level: targetLevel,
            role: role.trim() || 'Software Engineer',
            voiceName,
            question: targetQuestion.prompt,
            framework: targetQuestion.framework,
            rubricFocus: targetQuestion.rubricCues,
            contextSummary: targetQuestion.contextSummary || '',
          },
        })
      );
    };

    ws.onmessage = (event) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(event.data);
      } catch {
        return;
      }

      if (msg.type === 'ready') {
        setConnectionState('listening');
        return;
      }

      if (msg.type === 'audio' && typeof msg.data === 'string') {
        playerRef.current?.playBase64Pcm(msg.data);
        return;
      }

      if (msg.type === 'outputTranscript' && typeof msg.text === 'string') {
        if (interimCandidateRef.current.trim()) {
          flushCandidate();
        }
        interimInterviewerRef.current += msg.text;
        setInterimInterviewer(interimInterviewerRef.current);
        return;
      }

      if (msg.type === 'inputTranscript' && typeof msg.text === 'string') {
        if (interimInterviewerRef.current.trim()) {
          flushInterviewer();
        }
        interimCandidateRef.current += msg.text;
        setInterimCandidate(interimCandidateRef.current);
        return;
      }

      if (msg.type === 'interrupted') {
        playerRef.current?.interrupt();
        flushInterviewer();
        setConnectionState('listening');
        return;
      }

      if (msg.type === 'turnComplete') {
        flushInterviewer();
        flushCandidate();
        if (!playerRef.current?.isPlaying() && stateRef.current !== 'evaluating') {
          setConnectionState('listening');
        }
        return;
      }

      if (msg.type === 'error' && typeof msg.message === 'string') {
        setErrorMessage(msg.message);
        if (msg.code === 'KEY_REQUIRED' || msg.code === 'INVALID_KEY') {
          setKeyModalOpen(true);
        }
        teardownMedia();
        setConnectionState('error');
        return;
      }

      if (msg.type === 'closed') {
        flushInterviewer();
        flushCandidate();
        if (stateRef.current !== 'evaluating' && stateRef.current !== 'error') {
          setConnectionState('idle');
        }
      }
    };

    ws.onerror = () => {
      setErrorMessage('Could not connect to the live voice session. Please try again.');
      teardownMedia();
      setConnectionState('error');
    };

    ws.onclose = () => {
      if (stateRef.current === 'connecting') {
        setConnectionState('error');
        setErrorMessage('The live voice connection closed unexpectedly.');
      }
    };
  }, [
    flushCandidate,
    flushInterviewer,
    level,
    role,
    selectedQuestion,
    storedKey,
    teardownMedia,
    track,
    voiceName,
  ]);

  const buildLoopQuestions = useCallback((): {
    sourceType: 'track' | 'tailored';
    title: string;
    questions: InterviewQuestion[];
  } | null => {
    if (loopSource !== 'track') {
      const prep = tailoredPreps.find((p) => p.id === loopSource);
      if (prep && prep.questions.length > 0) {
        const picked = prep.questions.slice(0, loopCount);
        return {
          sourceType: 'tailored',
          title: `${prep.roleTitle || 'Tailored'} Mock Loop`,
          questions: picked,
        };
      }
    }
    const trackPool = allQuestions.filter((q) => q.track === track);
    const otherPool = allQuestions.filter((q) => q.track !== track);
    const merged = [...trackPool, ...otherPool];
    const unique: InterviewQuestion[] = [];
    const seen = new Set<string>();
    for (const q of merged) {
      if (seen.has(q.id)) continue;
      seen.add(q.id);
      unique.push(q);
      if (unique.length >= loopCount) break;
    }
    if (unique.length === 0) return null;
    return {
      sourceType: 'track',
      title: `${TRACK_LABELS[track]} Mock Loop (${unique.length} Rounds)`,
      questions: unique,
    };
  }, [allQuestions, loopCount, loopSource, tailoredPreps, track]);

  const handleStartPracticeClick = useCallback(() => {
    if (practiceMode === 'loop' && !activeLoopRef.current) {
      const built = buildLoopQuestions();
      if (!built || built.questions.length < 2) {
        setErrorMessage('Add at least two questions to start a mock interview loop.');
        return;
      }
      const newLoop: ActiveLoopState = {
        id: createId('loop'),
        createdAt: new Date().toISOString(),
        title: built.title,
        sourceType: built.sourceType,
        track,
        level,
        role: role.trim() || 'Software Engineer',
        questions: built.questions,
        currentIndex: 0,
        roundSessions: [],
        pendingCount: 0,
      };
      loopEvalPromisesRef.current = [];
      setActiveLoop(newLoop);
      activeLoopRef.current = newLoop;
      setSelectedQuestion(built.questions[0]);
      setTrack(built.questions[0].track);
      setLevel(built.questions[0].level);
      void startSession(built.questions[0]);
      return;
    }
    void startSession();
  }, [buildLoopQuestions, level, practiceMode, role, startSession, track]);

  const handleEndAndEvaluate = useCallback(async () => {
    flushInterviewer();
    flushCandidate();
    teardownMedia();

    const finalTranscript = [...transcriptRef.current];
    const finalCandidateWords = finalTranscript
      .filter((t) => t.speaker === 'candidate')
      .map((t) => t.text)
      .join(' ')
      .trim()
      .split(/\s+/)
      .filter(Boolean).length;

    const currentLoop = activeLoopRef.current;

    // Loop mode: advance rounds while evaluating in the background, or finalize loop summary
    if (currentLoop) {
      const isLastRound = currentLoop.currentIndex >= currentLoop.questions.length - 1;
      const roundIdx = currentLoop.currentIndex;
      const roundQuestion = currentLoop.questions[roundIdx];
      const elapsedSnap = elapsedRef.current;
      const speakingSnap = Math.round(speakingMsRef.current / 1000);

      setErrorMessage(null);

      if (finalCandidateWords >= 4) {
        setActiveLoop((prev) =>
          prev ? { ...prev, pendingCount: prev.pendingCount + 1 } : prev
        );
        const evalPromise = evaluateTranscriptSnapshot({
          question: roundQuestion,
          trackValue: roundQuestion.track,
          levelValue: roundQuestion.level,
          roleValue: currentLoop.role,
          voiceValue: voiceName,
          transcriptEntries: finalTranscript,
          elapsedSec: elapsedSnap,
          speakingSec: speakingSnap,
          loopId: currentLoop.id,
          roundIndex: roundIdx,
        })
          .then((saved) => {
            setSessions((prev) => [saved, ...prev]);
            saveSessionToServer(saved).catch(() => {});
            setActiveLoop((prev) =>
              prev
                ? {
                    ...prev,
                    roundSessions: [...prev.roundSessions, saved],
                    pendingCount: Math.max(0, prev.pendingCount - 1),
                  }
                : prev
            );
            return saved;
          })
          .catch((err) => {
            setErrorMessage(
              err instanceof Error
                ? `Round ${roundIdx + 1} evaluation failed: ${err.message}`
                : `Round ${roundIdx + 1} evaluation failed.`
            );
            setActiveLoop((prev) =>
              prev ? { ...prev, pendingCount: Math.max(0, prev.pendingCount - 1) } : prev
            );
            return null;
          });
        loopEvalPromisesRef.current.push(evalPromise);
      }

      if (!isLastRound) {
        const nextIdx = roundIdx + 1;
        const nextQ = currentLoop.questions[nextIdx];
        setActiveLoop((prev) => (prev ? { ...prev, currentIndex: nextIdx } : prev));
        setSelectedQuestion(nextQ);
        setTrack(nextQ.track);
        setLevel(nextQ.level);
        setTranscript([]);
        setInterimCandidate('');
        setInterimInterviewer('');
        setElapsedSeconds(0);
        setSpeakingSeconds(0);
        setConnectionState('idle');
        return;
      }

      setConnectionState('evaluating');
      const results = await Promise.all(loopEvalPromisesRef.current);
      const validRounds = results
        .filter((s): s is SavedSession => Boolean(s))
        .sort((a, b) => (a.roundIndex ?? 0) - (b.roundIndex ?? 0));

      loopEvalPromisesRef.current = [];
      setActiveLoop(null);
      activeLoopRef.current = null;
      setConnectionState('idle');

      if (validRounds.length === 0) {
        setErrorMessage(
          'No rounds had enough spoken answer to evaluate. Try practicing a full response in each round.'
        );
        return;
      }

      const aggregateScore = Math.round(
        validRounds.reduce((sum, s) => sum + s.report.overallScore, 0) / validRounds.length
      );
      const summary: InterviewLoop = {
        id: currentLoop.id,
        createdAt: currentLoop.createdAt,
        title: currentLoop.title,
        sourceType: currentLoop.sourceType,
        track: currentLoop.track,
        level: currentLoop.level,
        role: currentLoop.role,
        roundCount: currentLoop.questions.length,
        completedRounds: validRounds.length,
        roundSessionIds: validRounds.map((s) => s.id),
        roundTitles: validRounds.map((s) => s.question.title),
        roundScores: validRounds.map((s) => s.report.overallScore),
        aggregateScore,
        aggregateReadiness: deriveReadinessLabel(aggregateScore),
      };

      setLoops((prev) => [summary, ...prev]);
      saveLoopToServer(summary).catch((err) => {
        setErrorMessage(
          err instanceof Error
            ? `Loop summary ready, but failed to sync to database: ${err.message}`
            : 'Loop summary ready, but failed to sync to database.'
        );
      });
      setActiveLoopSummary(summary);
      setView('history');
      return;
    }

    if (finalCandidateWords < 4) {
      setConnectionState('idle');
      setErrorMessage(
        'Session ended before enough spoken answer was captured. Practice a full response to generate feedback.'
      );
      return;
    }

    setErrorMessage(null);
    setConnectionState('evaluating');
    const snapshot = {
      question: selectedQuestion,
      trackValue: track,
      levelValue: level,
      roleValue: role,
      voiceValue: voiceName,
      transcriptEntries: finalTranscript,
      elapsedSec: elapsedRef.current,
      speakingSec: Math.round(speakingMsRef.current / 1000),
    };

    try {
      const saved = await evaluateTranscriptSnapshot(snapshot);
      setFailedEvalSnapshot(null);

      setSessions((prev) => [saved, ...prev]);
      saveSessionToServer(saved).catch((err) => {
        setErrorMessage(
          err instanceof Error
            ? `Report ready, but failed to sync to database: ${err.message}`
            : 'Report ready, but failed to sync to database.'
        );
      });
      setActiveReport(saved);
      setConnectionState('idle');
    } catch (err) {
      setFailedEvalSnapshot(snapshot);
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to generate structured feedback.'
      );
      setConnectionState('error');
    }
  }, [
    evaluateTranscriptSnapshot,
    flushCandidate,
    flushInterviewer,
    level,
    role,
    selectedQuestion,
    teardownMedia,
    track,
    voiceName,
  ]);

  const handleRetryEvaluation = useCallback(async () => {
    if (!failedEvalSnapshot) return;
    setErrorMessage(null);
    setConnectionState('evaluating');
    try {
      const saved = await evaluateTranscriptSnapshot(failedEvalSnapshot);
      setFailedEvalSnapshot(null);
      setSessions((prev) => [saved, ...prev]);
      saveSessionToServer(saved).catch((err) => {
        setErrorMessage(
          err instanceof Error
            ? `Report ready, but failed to sync to database: ${err.message}`
            : 'Report ready, but failed to sync to database.'
        );
      });
      setActiveReport(saved);
      setConnectionState('idle');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Unable to generate structured feedback.'
      );
      setConnectionState('error');
    }
  }, [evaluateTranscriptSnapshot, failedEvalSnapshot]);

  const handleSendText = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = textDraft.trim();
    if (!cleaned || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;

    flushInterviewer();
    commitTurn('candidate', cleaned);
    // Estimate speaking duration cleanly for typed input
    const wordCount = cleaned.split(/\s+/).filter(Boolean).length;
    speakingMsRef.current += Math.round((wordCount / 140) * 60 * 1000);
    setSpeakingSeconds(Math.round(speakingMsRef.current / 1000));

    wsRef.current.send(JSON.stringify({ type: 'text', text: cleaned }));
    setTextDraft('');
  };

  const handleAskHint = () => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    flushCandidate();
    playerRef.current?.interrupt();
    wsRef.current.send(
      JSON.stringify({
        type: 'text',
        text: 'Could you give me one short, directional hint on what to focus on next without giving away the answer?',
      })
    );
    showToast({ message: 'Hint requested', detail: 'Listening for the coach response…', tone: 'info' }, 2600);
  };

  const handleInterruptCoach = () => {
    playerRef.current?.interrupt();
    flushInterviewer();
    setConnectionState('listening');
    showToast({ message: 'Coach paused — go ahead and speak', tone: 'info' }, 2400);
  };

  const pickNextQuestion = (preferredTrack?: InterviewTrack) => {
    const pool = allQuestions.filter((q) =>
      preferredTrack ? q.track === preferredTrack : q.track === track
    );
    const candidates = pool.filter((q) => q.id !== selectedQuestion.id);
    const list = candidates.length > 0 ? candidates : allQuestions;
    const next = list[Math.floor(Math.random() * list.length)];
    if (!next) return;

    const previous = selectedQuestion;
    setQuestionHistory((prev) => [previous, ...prev].slice(0, 8));
    setSelectedQuestion(next);
    setTrack(next.track);
    setLevel(next.level);
    if (!isLive) {
      showToast(
        {
          message: `Loaded: ${next.title}`,
          detail: `${TRACK_LABELS[next.track]} · ${LEVEL_LABELS[next.level]}`,
          tone: 'info',
          actionLabel: 'Undo',
          onAction: () => {
            setSelectedQuestion(previous);
            setTrack(previous.track);
            setLevel(previous.level);
            setQuestionHistory((h) => h.slice(1));
          },
        },
        4800
      );
    }

    if (isLive && wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      flushInterviewer();
      flushCandidate();
      playerRef.current?.interrupt();
      wsRef.current.send(
        JSON.stringify({
          type: 'switch_question',
          track: next.track,
          level: next.level,
          role: role.trim() || 'Software Engineer',
          question: next.prompt,
          framework: next.framework,
        })
      );
    }
  };

  const handleSelectQuestion = (question: InterviewQuestion) => {
    setSelectedQuestion(question);
    setTrack(question.track);
    setLevel(question.level);
    setActiveReport(null);
    setView('practice');
    setErrorMessage(null);
  };

  const handlePracticeFollowUp = (promptText: string) => {
    const followUp: InterviewQuestion = {
      id: createId('followup'),
      track,
      level,
      category: 'Follow-Up',
      title: `Follow-Up: ${selectedQuestion.title}`,
      prompt: promptText,
      framework: selectedQuestion.framework,
      targetSeconds: 120,
      rubricCues: selectedQuestion.rubricCues,
      followUpIdeas: [],
      isCustom: true,
    };
    setSelectedQuestion(followUp);
    setActiveReport(null);
    setTranscript([]);
    setInterimCandidate('');
    setInterimInterviewer('');
    setElapsedSeconds(0);
    setSpeakingSeconds(0);
    setView('practice');
  };

  const handleAddCustomQuestion = (question: InterviewQuestion) => {
    setCustomQuestions((prev) => [question, ...prev]);
    saveCustomQuestionToServer(question).catch((err) => {
      setErrorMessage(
        err instanceof Error
          ? `Unable to save custom question to cloud database: ${err.message}`
          : 'Unable to save custom question to cloud database.'
      );
    });
    setSelectedQuestion(question);
    setTrack(question.track);
    setLevel(question.level);
    showToast({
      message: 'Custom question saved',
      detail: `${question.title} is ready in Practice`,
      tone: 'success',
    });
  };

  const handleDeleteSession = (id: string) => {
    const target = sessions.find((s) => s.id === id);
    if (!target) return;
    setSessions((prev) => prev.filter((s) => s.id !== id));
    if (activeReport?.id === id) setActiveReport(null);

    const key = `session:${id}`;
    const timer = window.setTimeout(() => {
      pendingDeletesRef.current.delete(key);
      deleteSessionFromServer(id).catch((err) => {
        setSessions((prev) => (prev.some((s) => s.id === target.id) ? prev : [target, ...prev]));
        setErrorMessage(
          err instanceof Error
            ? `Unable to remove session from database: ${err.message}`
            : 'Unable to remove session from database.'
        );
      });
    }, 7000);
    pendingDeletesRef.current.set(key, timer);

    showToast(
      {
        message: 'Session removed',
        detail: target.question.title,
        tone: 'warn',
        actionLabel: 'Undo',
        onAction: () => {
          const t = pendingDeletesRef.current.get(key);
          if (t !== undefined) {
            window.clearTimeout(t);
            pendingDeletesRef.current.delete(key);
          }
          setSessions((prev) => (prev.some((s) => s.id === target.id) ? prev : [target, ...prev]));
        },
      },
      7000
    );
  };

  const handleDeleteLoop = (id: string) => {
    const target = loops.find((l) => l.id === id);
    if (!target) return;
    setLoops((prev) => prev.filter((l) => l.id !== id));
    if (activeLoopSummary?.id === id) setActiveLoopSummary(null);

    const key = `loop:${id}`;
    const timer = window.setTimeout(() => {
      pendingDeletesRef.current.delete(key);
      deleteLoopFromServer(id).catch((err) => {
        setLoops((prev) => (prev.some((l) => l.id === target.id) ? prev : [target, ...prev]));
        setErrorMessage(
          err instanceof Error
            ? `Unable to remove loop from database: ${err.message}`
            : 'Unable to remove loop from database.'
        );
      });
    }, 7000);
    pendingDeletesRef.current.set(key, timer);

    showToast(
      {
        message: 'Mock loop removed',
        detail: target.title,
        tone: 'warn',
        actionLabel: 'Undo',
        onAction: () => {
          const t = pendingDeletesRef.current.get(key);
          if (t !== undefined) {
            window.clearTimeout(t);
            pendingDeletesRef.current.delete(key);
          }
          setLoops((prev) => (prev.some((l) => l.id === target.id) ? prev : [target, ...prev]));
        },
      },
      7000
    );
  };

  // Compute live pacing telemetry from actual transcript + active speaking time
  const liveMetrics = useMemo(() => {
    const combined: TranscriptEntry[] = interimCandidate.trim()
      ? [
          ...transcript,
          {
            id: 'interim',
            speaker: 'candidate',
            text: interimCandidate,
            timestampMs: Date.now(),
          },
        ]
      : transcript;
    return computeSessionMetrics(combined, elapsedSeconds, speakingSeconds);
  }, [elapsedSeconds, interimCandidate, speakingSeconds, transcript]);

  const paceBadge = classifyPace(liveMetrics.wpm);
  const selectedVoice = VOICE_OPTIONS.find((v) => v.id === voiceName) ?? VOICE_OPTIONS[0];

  const statusDisplay = (() => {
    switch (connectionState) {
      case 'connecting':
        return {
          label: 'Connecting live voice…',
          tone: 'text-slate-600',
          icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />,
        };
      case 'speaking':
        return {
          label: 'Interviewer speaking',
          tone: 'text-blue-700',
          icon: <Volume2 className="h-3.5 w-3.5" />,
        };
      case 'listening':
        return isMuted
          ? {
              label: 'Microphone muted',
              tone: 'text-slate-500',
              icon: <MicOff className="h-3.5 w-3.5" />,
            }
          : {
              label: micAvailable ? 'Listening to you' : 'Ready (typed mode)',
              tone: 'text-emerald-700',
              icon: <Radio className="h-3.5 w-3.5" />,
            };
      case 'evaluating': {
        const phases = [
          'Analyzing transcript…',
          'Scoring structure & depth…',
          'Finalizing feedback…',
        ];
        return {
          label: phases[Math.min(evalPhase, phases.length - 1)],
          tone: 'text-blue-700',
          icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />,
        };
      }
      case 'error':
        return {
          label: 'Session interrupted',
          tone: 'text-red-700',
          icon: <AlertTriangle className="h-3.5 w-3.5" />,
        };
      default:
        return {
          label: 'Ready when you are',
          tone: 'text-slate-500',
          icon: <Mic className="h-3.5 w-3.5" />,
        };
    }
  })();

  const paceToneClass =
    paceBadge.tone === 'nominal'
      ? 'text-emerald-700'
      : paceBadge.tone === 'warn'
        ? 'text-amber-700'
        : paceBadge.tone === 'alert'
          ? 'text-red-700'
          : 'text-slate-500';

  const handleKeyConnected = (key: string, remember: boolean) => {
    saveStoredApiKey(key, remember);
    setStoredKey({ key, remember });
    setErrorMessage(null);
    showToast({
      message: 'Gemini API key connected',
      detail: remember ? 'Saved in this browser' : 'Active for this tab only',
      tone: 'success',
    });
  };

  const handleDisconnectKey = () => {
    teardownMedia();
    clearStoredApiKey();
    setStoredKey(null);
    setKeyModalOpen(false);
    setConnectionState('idle');
    setErrorMessage(null);
    showToast({ message: 'API key disconnected', tone: 'info' });
  };

  const handleSignedOut = () => {
    teardownMedia();
    setWorkspaceUser(null);
    setSessions([]);
    setLoops([]);
    setCustomQuestions([]);
    setTailoredPreps([]);
    setActiveReport(null);
    setActiveLoopSummary(null);
    setActiveLoop(null);
    activeLoopRef.current = null;
    loopEvalPromisesRef.current = [];
    setAccountModalOpen(false);
    setShowAuthGate(false);
    setLegacyImportAvailable(false);
    hydratedRef.current = false;
    setConnectionState('idle');
    setErrorMessage(null);
  };

  if (legalPath) {
    return (
      <LegalPage
        page={legalPath}
        onBack={() => {
          window.history.pushState({}, '', '/');
          setLegalPath(null);
        }}
      />
    );
  }

  if (authChecking) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8FA] text-slate-600">
        <div className="flex items-center gap-2.5 text-sm font-medium">
          <Loader2 className="h-4 w-4 animate-spin text-blue-700" />
          <span>Loading Cadence…</span>
        </div>
      </div>
    );
  }

  if (!workspaceUser) {
    if (!showAuthGate) {
      return (
        <LandingPage
          onStartSignup={() => {
            setAuthInitialMode('register');
            setShowAuthGate(true);
          }}
          onStartSignin={() => {
            setAuthInitialMode('login');
            setShowAuthGate(true);
          }}
          onOpenLegal={(page) => {
            window.history.pushState({}, '', `/${page}`);
            setLegalPath(page);
          }}
        />
      );
    }

    return (
      <AuthGate
        authConfig={authConfig}
        configError={authConfigError}
        initialMode={authInitialMode}
        onBackToHome={() => setShowAuthGate(false)}
        onAuthenticated={(bundle) => applyWorkspaceBundle(bundle)}
        onRetryConfig={checkAuthAndLoad}
      />
    );
  }

  if (!storedKey?.key) {
    return <ApiKeyGate onKeyVerified={handleKeyConnected} />;
  }

  return (
    <div className="cadence-shell min-h-screen">
      <a
        href="#cadence-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-md focus:bg-[#141413] focus:px-4 focus:py-2 focus:text-xs focus:font-medium focus:text-white"
      >
        Skip to main content
      </a>
      <header className="cadence-header sticky top-0 z-30 border-b">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-6">
          <button
            type="button"
            onClick={() => {
              setActiveReport(null);
              setView('practice');
            }}
            className="flex items-center gap-2 font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            <span className="cadence-brand-mark" aria-hidden="true">C</span>
            <span className="font-display-serif text-xl font-medium">Cadence</span>
          </button>

          <nav className="hidden items-center gap-6 text-sm font-medium md:flex" aria-label="Main navigation">
            {(
              [
                { id: 'practice', label: 'Practice' },
                { id: 'tailored', label: 'JD & Resume' },
                { id: 'questions', label: 'Questions' },
                { id: 'history', label: 'Progress' },
                { id: 'rubric', label: 'Rubric' },
              ] as const
            ).map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    if (item.id === 'practice') setActiveReport(null);
                    setView(item.id);
                  }}
                  className={`cadence-nav-item px-3 py-2 transition-colors whitespace-nowrap shrink-0 ${
                    active ? 'text-slate-900' : 'text-slate-500 hover:text-slate-900'
                  }`}
                  data-active={active}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShortcutsOpen(true)}
              title="Keyboard shortcuts (?)"
              aria-label="Open keyboard shortcuts"
              className="cadence-theme-toggle hidden h-9 w-9 items-center justify-center rounded-md md:inline-flex shrink-0"
            >
              <Keyboard className="h-3.5 w-3.5" />
            </button>
            <ThemeToggle compact />
            <button
              type="button"
              onClick={() => setKeyModalOpen(true)}
              title="Manage Gemini API key"
              className="cadence-theme-toggle hidden h-9 items-center gap-1.5 rounded-md px-3 text-xs font-medium md:inline-flex whitespace-nowrap shrink-0"
            >
              <KeyRound className="h-3.5 w-3.5" />
              API Key
            </button>
            <button
              type="button"
              onClick={() => setAccountModalOpen(true)}
              title="Account settings"
              className="cadence-theme-toggle hidden h-9 items-center gap-1.5 rounded-md px-3 text-xs font-medium md:inline-flex whitespace-nowrap shrink-0"
            >
              <UserRound className="h-3.5 w-3.5 text-slate-500" />
              {workspaceUser.displayName.split(' ')[0] || 'Account'}
            </button>
            {isLive ? (
              <button
                type="button"
                onClick={handleEndAndEvaluate}
                className="inline-flex h-9 items-center gap-2 rounded-md bg-slate-950 px-3.5 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                {activeLoop && activeLoop.currentIndex < activeLoop.questions.length - 1
                  ? 'Next Round'
                  : activeLoop
                    ? 'Finish Loop'
                    : 'End & Evaluate'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleStartPracticeClick}
                disabled={connectionState === 'evaluating'}
                className="cadence-primary inline-flex h-9 items-center gap-2 rounded-md px-3.5 text-xs font-medium disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                {connectionState === 'evaluating' ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Mic className="h-3.5 w-3.5" />
                )}
                {connectionState === 'evaluating'
                  ? 'Evaluating…'
                  : activeLoop
                    ? `Start Round ${activeLoop.currentIndex + 1}`
                    : 'Start Session'}
              </button>
            )}
          </div>
        </div>

        {/* Compact mobile tab row */}
        <nav
          className="flex items-center justify-around border-t border-slate-100 px-2 py-2 text-xs font-medium md:hidden"
          aria-label="Mobile navigation"
        >
          {(
            [
              { id: 'practice', label: 'Practice' },
              { id: 'tailored', label: 'JD & Resume' },
              { id: 'questions', label: 'Questions' },
              { id: 'history', label: 'Progress' },
              { id: 'rubric', label: 'Rubric' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                if (item.id === 'practice') setActiveReport(null);
                setView(item.id);
              }}
              className={`rounded-md px-3 py-1.5 whitespace-nowrap shrink-0 ${
                view === item.id ? 'bg-blue-50 text-blue-800' : 'text-slate-600'
              }`}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setAccountModalOpen(true)}
            className="rounded-md px-3 py-1.5 text-slate-600 whitespace-nowrap shrink-0"
          >
            {workspaceUser.displayName.split(' ')[0] || 'Account'}
          </button>
          <button
            type="button"
            onClick={() => setKeyModalOpen(true)}
            className="rounded-md px-3 py-1.5 text-slate-600 whitespace-nowrap shrink-0"
          >
            API Key
          </button>
        </nav>
      </header>

      <main id="cadence-main" className="mx-auto max-w-[1380px] px-4 py-5 sm:px-6 lg:px-8">
        <Suspense
          fallback={
            <div className="mx-auto max-w-6xl space-y-4 py-10">
              <div className="h-8 w-48 animate-pulse rounded-lg bg-slate-200/80" />
              <div className="h-32 w-full animate-pulse rounded-2xl bg-slate-200/60" />
              <div className="h-64 w-full animate-pulse rounded-2xl bg-slate-200/50" />
            </div>
          }
        >
        {view === 'practice' && activeReport ? (
          loadingReport ? (
            <div className="mx-auto max-w-6xl space-y-4 py-12">
              <div className="h-8 w-56 animate-pulse rounded-lg bg-slate-200/80" />
              <div className="h-48 w-full animate-pulse rounded-2xl bg-slate-200/60" />
            </div>
          ) : (
            <FeedbackReportView
              session={activeReport}
              onBack={() => setActiveReport(null)}
              onPracticeFollowUp={handlePracticeFollowUp}
            />
          )
        ) : view === 'practice' ? (
          <div className="space-y-6">
            {/* Inline Error Notice */}
            {errorMessage && (
              <div
                role="alert"
                className="flex items-start justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-5 py-3.5 text-sm text-red-800"
              >
                <div className="flex items-start gap-2.5">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <span>{errorMessage}</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 shrink-0">
                  {failedEvalSnapshot ? (
                    <button
                      type="button"
                      onClick={() => void handleRetryEvaluation()}
                      className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-800 whitespace-nowrap shrink-0"
                    >
                      Retry Evaluation
                    </button>
                  ) : (
                    connectionState === 'error' && (
                      <button
                        type="button"
                        onClick={() => void startSession()}
                        className="rounded-md bg-red-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-red-800 whitespace-nowrap shrink-0"
                      >
                        Retry Connection
                      </button>
                    )
                  )}
                  <button
                    type="button"
                    onClick={() => setKeyModalOpen(true)}
                    className="text-xs font-semibold text-red-800 hover:underline whitespace-nowrap shrink-0"
                  >
                    Update API Key
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setErrorMessage(null);
                      setFailedEvalSnapshot(null);
                    }}
                    className="text-xs font-medium text-red-700 hover:underline whitespace-nowrap shrink-0"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {/* Mic Permission Fallback Notice */}
            {!micAvailable && isLive && (
              <div className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-5 py-3 text-xs text-amber-900">
                <MicOff className="h-4 w-4 shrink-0 text-amber-700" />
                <span>
                  Microphone access is unavailable. You can still hear your coach and type your answers in the transcript deck on the right.
                </span>
              </div>
            )}

            {/* Active Mock Loop Progress Bar */}
            {activeLoop && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 px-5 py-3 text-xs text-blue-950">
                <div className="flex flex-wrap items-center gap-2">
                  <Layers className="h-4 w-4 text-blue-700" />
                  <span className="font-semibold">
                    Round {activeLoop.currentIndex + 1} of {activeLoop.questions.length}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeLoop.title}</span>
                  {activeLoop.roundSessions.length > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-medium text-emerald-800">
                        {activeLoop.roundSessions.length} graded
                      </span>
                    </>
                  )}
                  {activeLoop.pendingCount > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-blue-700">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        Grading {activeLoop.pendingCount} round{activeLoop.pendingCount > 1 ? 's' : ''}…
                      </span>
                    </>
                  )}
                </div>
                {confirmCancelLoop ? (
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-medium text-slate-800">Discard loop?</span>
                    <button
                      type="button"
                      onClick={() => setConfirmCancelLoop(false)}
                      className="rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      Keep going
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        teardownMedia();
                        loopEvalPromisesRef.current = [];
                        setActiveLoop(null);
                        activeLoopRef.current = null;
                        setConfirmCancelLoop(false);
                        setConnectionState('idle');
                        showToast({ message: 'Mock loop cancelled', tone: 'info' });
                      }}
                      className="rounded bg-red-700 px-2 py-1 text-xs font-medium text-white hover:bg-red-800"
                    >
                      Discard
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (activeLoop.roundSessions.length > 0 || activeLoop.pendingCount > 0 || isLive) {
                        setConfirmCancelLoop(true);
                      } else {
                        teardownMedia();
                        loopEvalPromisesRef.current = [];
                        setActiveLoop(null);
                        activeLoopRef.current = null;
                        setConnectionState('idle');
                        showToast({ message: 'Mock loop cancelled', tone: 'info' });
                      }
                    }}
                    className="font-medium text-blue-800 hover:underline whitespace-nowrap"
                  >
                    Cancel Loop
                  </button>
                )}
              </div>
            )}

            {/* Pre-session workspace configuration strip */}
            {!isLive && connectionState !== 'evaluating' && !activeLoop && (
              <section className="cadence-surface flex flex-col gap-4 rounded-lg px-5 py-4 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-0.5">
                    <button
                      type="button"
                      onClick={() => setPracticeMode('single')}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        practiceMode === 'single'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Single
                    </button>
                    <button
                      type="button"
                      onClick={() => setPracticeMode('loop')}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                        practiceMode === 'loop'
                          ? 'bg-white text-slate-900 shadow-sm'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Full Loop
                    </button>
                  </div>

                  {practiceMode === 'loop' && (
                    <>
                      <select
                        aria-label="Number of loop rounds"
                        value={loopCount}
                        onChange={(e) => setLoopCount(Number(e.target.value))}
                        className="rounded-lg border border-blue-200 bg-blue-50/50 px-2.5 py-2 text-xs font-medium text-blue-900"
                      >
                        {[2, 3, 4, 5].map((n) => (
                          <option key={n} value={n}>
                            {n} Rounds
                          </option>
                        ))}
                      </select>
                      {tailoredPreps.length > 0 && (
                        <select
                          aria-label="Loop question source"
                          value={loopSource}
                          onChange={(e) => setLoopSource(e.target.value)}
                          className="max-w-[180px] rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-slate-700"
                        >
                          <option value="track">Source: Track Mix</option>
                          {tailoredPreps.map((p) => (
                            <option key={p.id} value={p.id}>
                              Prep: {p.roleTitle || 'Tailored'}
                            </option>
                          ))}
                        </select>
                      )}
                    </>
                  )}
                  <select
                    aria-label="Interview format"
                    value={track}
                    onChange={(e) => {
                      const nextTrack = e.target.value as InterviewTrack;
                      setTrack(nextTrack);
                      const match = allQuestions.find((q) => q.track === nextTrack);
                      if (match) setSelectedQuestion(match);
                    }}
                    className="cadence-control rounded-md px-3 py-2 text-xs font-medium text-slate-800"
                  >
                    {(
                      [
                        'behavioral',
                        'technical',
                        'system-design',
                        'situational',
                        'case-based',
                        'guesstimate',
                        'resume-deep-dive',
                      ] as const
                    ).map((t) => (
                      <option key={t} value={t}>
                        {TRACK_LABELS[t]}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setView('tailored')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50/70 px-3 py-2 text-xs font-medium text-blue-800 transition-colors hover:bg-blue-100/70 whitespace-nowrap shrink-0"
                  >
                    <FileUp className="h-3.5 w-3.5" />
                    Upload JD / Resume
                  </button>

                  <select
                    aria-label="Experience level"
                    value={level}
                    onChange={(e) => setLevel(e.target.value as ExperienceLevel)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                  >
                    {(['entry', 'mid', 'senior', 'staff'] as const).map((lvl) => (
                      <option key={lvl} value={lvl}>
                        {LEVEL_LABELS[lvl]}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    aria-label="Target role"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    placeholder="Target role"
                    maxLength={60}
                    className="w-44 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400"
                  />

                  <select
                    aria-label="Interviewer voice"
                    value={voiceName}
                    onChange={(e) => setVoiceName(e.target.value as VoiceOption['id'])}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700"
                  >
                    {VOICE_OPTIONS.map((v) => (
                      <option key={v.id} value={v.id}>
                        Voice: {v.label} ({v.tone})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {questionHistory.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        const [prev, ...rest] = questionHistory;
                        if (!prev) return;
                        setQuestionHistory(rest);
                        setSelectedQuestion(prev);
                        setTrack(prev.track);
                        setLevel(prev.level);
                      }}
                      title="Return to previous question"
                      className="cadence-secondary inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-xs font-medium whitespace-nowrap"
                    >
                      <Undo2 className="h-3.5 w-3.5" />
                      Previous
                    </button>
                  )}
                  <button
                    id="cadence-shuffle-btn"
                    type="button"
                    onClick={() => pickNextQuestion(track)}
                    title="Shuffle to another question (S)"
                    className="cadence-secondary inline-flex items-center justify-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap"
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                    Shuffle
                    <kbd className="hidden rounded border border-slate-300 px-1 py-0.5 font-mono text-[10px] text-slate-500 sm:inline">
                      S
                    </kbd>
                  </button>
                </div>
              </section>
            )}

            {/* Two-Zone Sandbox Stage */}
            <div className="grid gap-5 lg:grid-cols-12 lg:items-stretch">
              {/* Left Stage (~60% width) */}
              <section data-state={connectionState} className="cadence-studio flex min-h-[620px] flex-col justify-between rounded-xl p-6 sm:p-8 lg:col-span-8">
                <div className="space-y-6">
                  {/* Coach Header */}
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
                    <div className="flex items-center gap-3.5">
                      {!avatarFailed ? (
                        <img
                          src={STUDIO_IMAGES.coach}
                          alt="Mock interviewer coach portrait"
                          referrerPolicy="no-referrer"
                          onError={() => setAvatarFailed(true)}
                          className="h-11 w-11 rounded-full border-2 border-white/20 object-cover object-top shrink-0 shadow-md"
                        />
                      ) : (
                        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-500">
                          <UserRound className="h-5 w-5" />
                        </div>
                      )}
                      <div>
                        <p className="font-display text-sm font-semibold text-white">
                          {selectedVoice.label} · Mock Interviewer
                        </p>
                        <p className="text-xs text-slate-400">
                          {TRACK_LABELS[track]} · {LEVEL_LABELS[level]} · {selectedQuestion.framework}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5">
                      <div className="flex items-center gap-2 font-mono text-xs text-[#C5C2B9] tabular-nums">
                        <span>{formatDuration(elapsedSeconds)}</span>
                        <span aria-hidden="true" className="text-[#6B6860]">/</span>
                        <span className="text-[#8F8C83]">{formatDuration(selectedQuestion.targetSeconds)} target</span>
                      </div>
                      <div
                        className="h-1 w-32 overflow-hidden rounded-full bg-white/10"
                        role="progressbar"
                        aria-label="Elapsed answer time versus target"
                        aria-valuenow={Math.min(elapsedSeconds, selectedQuestion.targetSeconds)}
                        aria-valuemin={0}
                        aria-valuemax={selectedQuestion.targetSeconds}
                      >
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${Math.min(100, (elapsedSeconds / Math.max(1, selectedQuestion.targetSeconds)) * 100)}%`,
                            backgroundColor:
                              elapsedSeconds > selectedQuestion.targetSeconds
                                ? '#DF6247'
                                : elapsedSeconds >= selectedQuestion.targetSeconds * 0.85
                                  ? '#E2B354'
                                  : '#4FB38E',
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Active Prompt */}
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span>{selectedQuestion.category}</span>
                      <span aria-hidden="true">·</span>
                      <span>{selectedQuestion.title}</span>
                    </div>
                    <h1 className="font-display-serif text-2xl font-normal leading-snug tracking-tight text-[#F3F1EC] text-balance md:text-[32px]">
                      {selectedQuestion.prompt}
                    </h1>

                    <button
                      type="button"
                      onClick={() => setShowCues((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#E08A77] hover:text-[#F3F1EC]"
                    >
                      {showCues ? (
                        <ChevronUp className="h-3.5 w-3.5" />
                      ) : (
                        <ChevronDown className="h-3.5 w-3.5" />
                      )}
                      {showCues ? 'Hide rubric cues' : 'Show what interviewers listen for'}
                    </button>

                    {showCues && (
                      <ul className="space-y-1.5 border-t border-white/10 pt-3 text-xs leading-relaxed text-slate-300">
                        {selectedQuestion.rubricCues.map((cue, idx) => (
                          <li key={idx} className="flex gap-2.5">
                            <span className="font-mono text-slate-500 tabular-nums">
                              0{idx + 1}
                            </span>
                            <span>{cue}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>

                {/* Acoustic Visualizer Stage */}
                <div className="mt-8 border-y border-white/10 py-5">
                  <div className="mb-3 flex items-center justify-between text-xs">
                    <span className={`inline-flex items-center gap-1.5 font-medium ${statusDisplay.tone}`}>
                      {statusDisplay.icon}
                      {statusDisplay.label}
                    </span>
                    <span className="text-slate-400">
                      {connectionState === 'speaking'
                        ? 'Speak naturally anytime to interrupt'
                        : isLive
                          ? 'Real-time voice active'
                          : 'Live audio activates on Start'}
                    </span>
                  </div>

                  <CadenceVisualizer
                    connectionState={connectionState}
                    getCoachLevels={getCoachLevels}
                    getMicLevels={getMicLevels}
                    isMuted={isMuted}
                  />
                </div>

                {/* Stage Controls */}
                <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-5">
                  {!isLive ? (
                    <>
                      <p className="text-xs text-slate-400">
                        {practiceMode === 'loop' && !activeLoop
                          ? `Runs ${loopCount} sequential live voice rounds with background evaluation and a combined summary.`
                          : 'Speak out loud as in a real interview. Press M to mute anytime.'}
                      </p>
                      <button
                        type="button"
                        onClick={handleStartPracticeClick}
                        disabled={connectionState === 'evaluating'}
                        className="cadence-primary inline-flex items-center gap-2 rounded-md px-5 py-2.5 text-sm font-medium disabled:opacity-60 whitespace-nowrap shrink-0"
                      >
                        {connectionState === 'evaluating' ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Mic className="h-4 w-4" />
                        )}
                        {connectionState === 'evaluating'
                          ? ['Analyzing transcript…', 'Scoring structure…', 'Finalizing feedback…'][
                              Math.min(evalPhase, 2)
                            ]
                          : activeLoop
                            ? `Start Round ${activeLoop.currentIndex + 1}`
                            : practiceMode === 'loop'
                              ? `Start ${loopCount}-Round Loop`
                              : 'Start Voice Interview'}
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setIsMuted((prev) => !prev)}
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            isMuted
                              ? 'border-amber-400/50 bg-amber-500/20 text-amber-200'
                              : 'cadence-studio-btn'
                          }`}
                        >
                          {isMuted ? (
                            <MicOff className="h-3.5 w-3.5" />
                          ) : (
                            <Mic className="h-3.5 w-3.5" />
                          )}
                          {isMuted ? 'Unmute' : 'Mute'}
                        </button>

                        {connectionState === 'speaking' && (
                          <button
                            type="button"
                            onClick={handleInterruptCoach}
                            className="cadence-studio-btn inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0"
                          >
                            <VolumeX className="h-3.5 w-3.5" />
                            Interrupt
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={handleAskHint}
                          className="cadence-studio-btn inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0"
                        >
                          <HelpCircle className="h-3.5 w-3.5" />
                          Ask Hint
                        </button>

                        <button
                          type="button"
                          onClick={() => pickNextQuestion(track)}
                          className="cadence-studio-btn inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0"
                        >
                          <Shuffle className="h-3.5 w-3.5" />
                          Next Question
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleEndAndEvaluate}
                        className="inline-flex items-center gap-2 rounded-md bg-white px-4 py-2 text-xs font-medium text-slate-950 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" />
                        {activeLoop && activeLoop.currentIndex < activeLoop.questions.length - 1
                          ? 'Next Round'
                          : activeLoop
                            ? 'Finish Loop'
                            : 'End & Evaluate'}
                      </button>
                    </>
                  )}
                </div>
              </section>

              {/* Right Live Pacing & Transcript Deck (~40% width) */}
              <aside className="cadence-surface flex max-h-[620px] flex-col overflow-hidden rounded-xl lg:col-span-4">
                {/* Live Cadence Readout */}
                <div className="border-b border-[#DFE3DA] bg-[#F8F9F6] px-5 py-4">
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">Cadence</p>
                      <p className="mt-0.5 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                        {liveMetrics.wpm > 0 ? liveMetrics.wpm : '—'}
                        {liveMetrics.wpm > 0 && (
                          <span className="ml-1 text-[11px] font-normal text-slate-500">
                            WPM
                          </span>
                        )}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">Fillers</p>
                      <p className="mt-0.5 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                        {liveMetrics.fillerCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">Words</p>
                      <p className="mt-0.5 font-mono text-xl font-semibold text-slate-900 tabular-nums">
                        {liveMetrics.totalWords}
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1.5">
                    <div className="relative h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                      <div
                        className="absolute inset-y-0 bg-emerald-400/35"
                        style={{ left: '38%', width: '26%' }}
                        title="Optimal zone: 130–160 WPM"
                      />
                      {liveMetrics.wpm > 0 && (
                        <div
                          className="absolute top-1/2 h-3.5 w-1 -translate-x-1/2 -translate-y-1/2 rounded-sm bg-[#C84B31] transition-all duration-300"
                          style={{
                            left: `${Math.min(96, Math.max(4, ((liveMetrics.wpm - 80) / 140) * 100))}%`,
                          }}
                        />
                      )}
                    </div>
                    <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                      <span>80</span>
                      <span className="text-emerald-700">130–160 WPM sweet spot</span>
                      <span>220</span>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-200/70 pt-2 text-xs">
                    <span className={`font-medium ${paceToneClass}`}>{paceBadge.label}</span>
                    <span className="truncate text-slate-500">{paceBadge.hint}</span>
                  </div>
                </div>

                {/* Transcript Pane */}
                <TranscriptView
                  entries={transcript}
                  interimCandidate={interimCandidate}
                  interimInterviewer={interimInterviewer}
                  sessionStartMs={sessionStartMsRef.current}
                />

                {/* Optional Typed Answer Input */}
                <form
                  onSubmit={handleSendText}
                  className="flex items-center gap-2 border-t border-slate-200 bg-white px-4 py-3"
                >
                  <input
                    type="text"
                    value={textDraft}
                    onChange={(e) => setTextDraft(e.target.value)}
                    disabled={!isLive}
                    placeholder={
                      isLive
                        ? 'Or type a quick answer or note…'
                        : 'Start a session to speak or type'
                    }
                    className="flex-1 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 disabled:opacity-60"
                  />
                  <button
                    type="submit"
                    disabled={!isLive || !textDraft.trim()}
                    aria-label="Send message to interviewer"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white transition-colors hover:bg-slate-800 disabled:opacity-40 shrink-0"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </button>
                </form>
              </aside>
            </div>
          </div>
        ) : null}

        {view === 'tailored' && (
          <TailoredPrepView
            apiKey={storedKey.key}
            preps={tailoredPreps}
            onPrepCreated={(prep) => {
              setTailoredPreps((prev) => [prep, ...prev]);
              saveTailoredPrepToServer(prep).catch((err) => {
                setErrorMessage(
                  err instanceof Error
                    ? `Unable to save prep deck to cloud database: ${err.message}`
                    : 'Unable to save prep deck to cloud database.'
                );
              });
              if (prep.roleTitle) setRole(prep.roleTitle);
              showToast({
                message: 'Prep deck saved',
                detail: `${prep.questions.length} tailored questions ready`,
                tone: 'success',
              });
            }}
            onDeletePrep={(id) => {
              const target = tailoredPreps.find((p) => p.id === id);
              if (!target) return;
              setTailoredPreps((prev) => prev.filter((p) => p.id !== id));
              const key = `prep:${id}`;
              const timer = window.setTimeout(() => {
                pendingDeletesRef.current.delete(key);
                deleteTailoredPrepFromServer(id).catch((err) => {
                  setTailoredPreps((prev) => (prev.some((p) => p.id === target.id) ? prev : [target, ...prev]));
                  setErrorMessage(
                    err instanceof Error
                      ? `Unable to delete prep deck from cloud database: ${err.message}`
                      : 'Unable to delete prep deck from cloud database.'
                  );
                });
              }, 7000);
              pendingDeletesRef.current.set(key, timer);
              showToast(
                {
                  message: 'Prep deck removed',
                  detail: target.roleTitle || 'Tailored deck',
                  tone: 'warn',
                  actionLabel: 'Undo',
                  onAction: () => {
                    const t = pendingDeletesRef.current.get(key);
                    if (t !== undefined) {
                      window.clearTimeout(t);
                      pendingDeletesRef.current.delete(key);
                    }
                    setTailoredPreps((prev) => (prev.some((p) => p.id === target.id) ? prev : [target, ...prev]));
                  },
                },
                7000
              );
            }}
            onPracticeQuestion={(question) => {
              handleSelectQuestion(question);
              if (question.contextSummary) {
                const matchedPrep = tailoredPreps.find((p) =>
                  p.questions.some((item) => item.id === question.id)
                );
                if (matchedPrep?.roleTitle) setRole(matchedPrep.roleTitle);
              }
            }}
            onOpenKeyModal={() => setKeyModalOpen(true)}
          />
        )}

        {view === 'questions' && (
          <QuestionsView
            apiKey={storedKey.key}
            questions={allQuestions}
            onSelectQuestion={handleSelectQuestion}
            onAddCustomQuestion={handleAddCustomQuestion}
            onOpenKeyModal={() => setKeyModalOpen(true)}
          />
        )}

        {view === 'history' && activeLoopSummary && (
          <LoopSummaryView
            loop={activeLoopSummary}
            rounds={activeLoopSummary.roundSessionIds
              .map((id) => sessions.find((s) => s.id === id))
              .filter((s): s is SavedSession => Boolean(s))}
            onBack={() => setActiveLoopSummary(null)}
            onViewRound={(session) => void openSessionReport(session)}
            onEnsureFullSession={ensureFullSession}
            onStartNewLoop={() => {
              setActiveLoopSummary(null);
              setActiveReport(null);
              setPracticeMode('loop');
              setView('practice');
            }}
          />
        )}

        {view === 'history' && !activeLoopSummary && (
          <HistoryView
            sessions={sessions}
            loops={loops}
            onViewReport={(session) => void openSessionReport(session)}
            onViewLoop={(loop) => setActiveLoopSummary(loop)}
            onDeleteSession={handleDeleteSession}
            onDeleteLoop={handleDeleteLoop}
            onEnsureFullSession={ensureFullSession}
            onStartPractice={() => {
              setActiveReport(null);
              setView('practice');
            }}
          />
        )}

        {view === 'rubric' && <RubricView />}
        </Suspense>
      </main>

      {keyModalOpen && (
        <ApiKeyModal
          currentKey={storedKey.key}
          currentRemember={storedKey.remember}
          onClose={() => setKeyModalOpen(false)}
          onUpdateKey={handleKeyConnected}
          onDisconnect={handleDisconnectKey}
        />
      )}

      {legacyImportAvailable && (
        <div className="fixed bottom-5 left-1/2 z-40 flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-center justify-between gap-4 rounded-xl border border-blue-200 bg-white px-4 py-3 text-xs text-slate-700 shadow-lg">
          <span>
            We found previous practice data saved in this browser. Import it into your cloud account?
          </span>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setLegacyImportAvailable(false)}
              className="rounded-md px-2.5 py-1.5 font-medium text-slate-500 hover:bg-slate-100"
            >
              Skip
            </button>
            <button
              type="button"
              disabled={importingLegacy}
              onClick={handleImportLegacyData}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-3 py-1.5 font-semibold text-white hover:bg-blue-800 disabled:opacity-60 whitespace-nowrap"
            >
              {importingLegacy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Import Data
            </button>
          </div>
        </div>
      )}

      {accountModalOpen && (
        <AccountModal
          user={workspaceUser}
          sessionCount={sessions.length}
          prepCount={tailoredPreps.length}
          customQuestionCount={customQuestions.length}
          onClose={() => setAccountModalOpen(false)}
          onSignedOut={handleSignedOut}
        />
      )}

      {shortcutsOpen && <ShortcutsModal onClose={() => setShortcutsOpen(false)} />}

      <ToastBar toast={toast} onDismiss={dismissToast} />
    </div>
  );
}
