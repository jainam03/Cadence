import 'dotenv/config';
import compression from 'compression';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import http from 'http';
import mammoth from 'mammoth';
import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocket, WebSocketServer } from 'ws';
import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';
import {
  clearSessionCookie,
  extractSessionToken,
  getAllowedOrigins,
  getGoogleClientId,
  hashPassword,
  isCrossOriginRequest,
  setSessionCookie,
  signSessionToken,
  verifyGoogleIdToken,
  verifyPassword,
  verifySessionToken,
} from './server/auth.ts';
import {
  closeMongo,
  createEmailUser,
  deleteInterviewLoop,
  deleteInterviewSession,
  deleteTailoredPrep,
  findUserAuthDocByEmail,
  findUserById,
  getInterviewSessionById,
  getUserBundle,
  isMongoConfigured,
  MongoNotConfiguredError,
  pingMongo,
  saveUserPreferences,
  touchUserLogin,
  upsertCustomQuestion,
  upsertGoogleUser,
  upsertInterviewLoop,
  upsertInterviewSession,
  upsertTailoredPrep,
  type DbUser,
} from './server/mongo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_LIVE_SESSION_MS = 20 * 60 * 1000; // 20 minutes per live session
const WS_HEARTBEAT_MS = 30 * 1000;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB per uploaded document

const ALLOWED_TRACKS = new Set([
  'behavioral',
  'technical',
  'system-design',
  'situational',
  'case-based',
  'guesstimate',
  'resume-deep-dive',
]);
const ALLOWED_LEVELS = new Set(['entry', 'mid', 'senior', 'staff']);
const ALLOWED_PERSONAS = new Set([
  'undergrad',
  'masters',
  'engineering',
  'management',
  'job-switch',
  'career-changer',
]);
const ALLOWED_OPPORTUNITIES = new Set([
  'full-time',
  'summer-internship',
  'internship',
  'rotational',
  'research',
]);
const ALLOWED_VOICES = new Set([
  'Zephyr',
  'Puck',
  'Charon',
  'Kore',
  'Fenrir',
  'Aoede',
]);

// Strictly in-memory multipart uploads: no files are ever written to disk or a database.
const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_UPLOAD_BYTES,
    files: 2,
    fields: 10,
    fieldSize: 64 * 1024,
  },
});

const PERSONA_CONTEXT: Record<string, string> = {
  undergrad: 'undergraduate student drawing on coursework, campus clubs, hackathons, capstone projects, or early internships',
  masters: "master's / graduate student drawing on research, graduate coursework, teaching assistantships, theses, and prior roles",
  engineering: 'engineering student or graduate evaluated on fundamentals, technical reasoning, projects, and practical trade-offs',
  management: 'management, MBA, or business student evaluated on structured thinking, stakeholder judgment, cases, and market sizing',
  'job-switch': 'working professional preparing for a job switch, evaluated on production ownership, cross-functional impact, and growth',
  'career-changer': 'candidate transitioning industries or functions, evaluated on transferable strengths, learning agility, and clear motivation',
};

const OPPORTUNITY_CONTEXT: Record<string, string> = {
  'full-time': 'full-time role',
  'summer-internship': 'summer internship',
  internship: 'internship or co-op',
  rotational: 'analyst or rotational leadership program',
  research: 'graduate or research position',
};

function hasPdfMagicBytes(buffer: Buffer): boolean {
  return (
    buffer.length >= 5 &&
    buffer[0] === 0x25 && // %
    buffer[1] === 0x50 && // P
    buffer[2] === 0x44 && // D
    buffer[3] === 0x46 && // F
    buffer[4] === 0x2d // -
  );
}

function hasDocxZipMagicBytes(buffer: Buffer): boolean {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x50 && // P
    buffer[1] === 0x4b && // K
    (buffer[2] === 0x03 || buffer[2] === 0x05 || buffer[2] === 0x07) &&
    (buffer[3] === 0x04 || buffer[3] === 0x06 || buffer[3] === 0x08)
  );
}

async function prepareUploadedDocument(
  file: Express.Multer.File,
  label: string
): Promise<
  | { type: 'document'; mime_type: 'application/pdf'; data: string; fileName: string }
  | { type: 'text'; text: string; fileName: string }
> {
  const originalName = sanitizeText(file.originalname, 120) || label;
  const ext = path.extname(originalName).toLowerCase();

  if (ext === '.doc') {
    throw new Error(
      `${label}: Legacy .doc format is not supported. Please re-save as .docx or .pdf and upload again.`
    );
  }

  if (ext === '.pdf' || file.mimetype === 'application/pdf') {
    if (!hasPdfMagicBytes(file.buffer)) {
      throw new Error(`${label}: This file does not appear to be a valid PDF document.`);
    }
    return {
      type: 'document',
      mime_type: 'application/pdf',
      data: file.buffer.toString('base64'),
      fileName: originalName,
    };
  }

  if (
    ext === '.docx' ||
    file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    if (!hasDocxZipMagicBytes(file.buffer)) {
      throw new Error(`${label}: This file does not appear to be a valid .docx Word document.`);
    }
    const result = await mammoth.extractRawText({ buffer: file.buffer });
    const text = (result.value || '').trim().slice(0, 24000);
    if (text.length < 20) {
      throw new Error(
        `${label}: No readable text was found inside this Word file. Please try exporting it as a PDF.`
      );
    }
    return {
      type: 'text',
      text: `--- ${label} (${originalName}) ---\n${text}`,
      fileName: originalName,
    };
  }

  throw new Error(`${label}: Unsupported file type. Please upload a PDF (.pdf) or Word (.docx) file.`);
}

function createGeminiClient(apiKey: string, useBeta = false): GoogleGenAI {
  return new GoogleGenAI({
    apiKey,
    ...(useBeta ? { apiVersion: 'v1beta' } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'cadence-interview-coach',
      },
    },
  });
}

function validateApiKey(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 16 || trimmed.length > 256) return null;
  if (/[\s\r\n]/.test(trimmed)) return null;
  return trimmed;
}

function getRequestApiKey(req: Request): string | null {
  return validateApiKey(req.header('x-gemini-api-key'));
}

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function formatApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  if (/API_KEY_INVALID|401|PERMISSION_DENIED|403|invalid api key/i.test(raw)) {
    return {
      status: 401,
      message:
        'Your Gemini API key appears invalid or lacks access. Please double-check and update it.',
    };
  }
  if (/RESOURCE_EXHAUSTED|429/i.test(raw)) {
    return {
      status: 429,
      message:
        'Your Gemini API key hit its rate or quota limit. Wait a moment or check your billing quota in Google AI Studio.',
    };
  }
  return {
    status: 500,
    message:
      raw.length > 220
        ? 'Unable to reach Gemini with the provided key right now. Please try again.'
        : raw,
  };
}

function buildInterviewerInstruction(params: {
  track: string;
  level: string;
  role: string;
  question: string;
  framework: string;
  rubricFocus: string[];
  contextSummary?: string;
}): string {
  const trackLabelMap: Record<string, string> = {
    behavioral: 'behavioral',
    technical: 'technical problem-solving',
    'system-design': 'system design',
    situational: 'situational judgment',
    'case-based': 'case-based consulting/product',
    guesstimate: 'guesstimate / market sizing',
    'resume-deep-dive': 'resume deep-dive',
  };
  const trackLabel = trackLabelMap[params.track] || 'behavioral';

  const frameworkGuidanceMap: Record<string, string> = {
    behavioral: 'Listen for STAR structure: Situation, Task, specific personal Action (I vs. we), and measurable Result.',
    'resume-deep-dive': 'Probe the candidate’s personal contribution, specific metrics, trade-offs, and lessons from the project or experience referenced.',
    'system-design': 'Listen for requirements clarification, high-level architecture, data flow & bottlenecks, trade-offs, and reliability.',
    technical: 'Listen for problem framing, algorithm/approach clarity, edge cases, time/space complexity, and crisp reasoning.',
    situational: 'Listen for stakeholder empathy, structured prioritization, trade-off articulation, and a concrete action plan.',
    'case-based': 'Listen for problem clarification, MECE issue breakdown, hypothesis testing, prioritization, and an executive recommendation.',
    guesstimate: 'Listen for clear top-down/bottom-up scoping, explicit assumptions, clean arithmetic out loud, and a sanity check.',
  };
  const frameworkGuidance = frameworkGuidanceMap[params.track] || frameworkGuidanceMap.behavioral;

  const focusList =
    params.rubricFocus.length > 0 ? params.rubricFocus.join(', ') : params.framework;

  const contextLines = params.contextSummary
    ? [`Candidate & role background (use naturally for realistic follow-ups): ${params.contextSummary}`]
    : [];

  return [
    `You are Cadence, a calm, perceptive senior ${params.level}-level ${params.role} interviewer conducting a live voice mock interview.`,
    `Track: ${trackLabel}.`,
    `Active question: "${params.question}"`,
    `Rubric focus: ${focusList}.`,
    frameworkGuidance,
    ...contextLines,
    'Interview style rules:',
    '- Speak naturally, warmly, and concisely in 2 to 3 short spoken sentences per turn.',
    '- On your very first turn, greet the candidate briefly (one short clause) and ask the active question clearly.',
    '- Wait patiently for the candidate to finish answering. Do not give away the answer.',
    '- After the candidate responds, ask one sharp, realistic follow-up probe targeting a gap (such as quantified impact, their individual role, an edge case, assumption sanity-check, or an explicit trade-off).',
    '- If the candidate asks for a hint or nudge, offer a brief one-sentence directional hint without solving the prompt.',
    '- If the candidate rushes or rambles, gently steer them back with a concise clarifying prompt.',
    '- Do not read out markdown symbols, bullet lists, or numeric rubric scores aloud during the interview—save detailed scoring for the post-session report.',
  ].join('\n');
}

function extractJsonString(text: string | undefined): string {
  if (!text) return '';
  const trimmed = text.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  if (fenced) return fenced[1].trim();
  return trimmed;
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface AuthedRequest extends Request {
  user?: DbUser;
}

function handleDbError(res: Response, err: unknown, label: string): void {
  if (err instanceof MongoNotConfiguredError) {
    res.status(503).json({
      code: 'DB_NOT_CONFIGURED',
      error: err.message,
    });
    return;
  }
  console.error(`${label}:`, err instanceof Error ? err.message : 'unknown error');
  res.status(500).json({ error: 'Unable to reach the database right now. Please try again.' });
}

function verifyAllowedOrigin(req: Request, res: Response): boolean {
  const origin = req.headers.origin;
  if (!origin) return true;
  if (!isCrossOriginRequest(req)) return true;

  const normalized = origin.replace(/\/$/, '').toLowerCase();
  const allowed = getAllowedOrigins().map((o) => o.toLowerCase());
  if (allowed.includes(normalized)) return true;

  res.status(403).json({ error: 'Origin is not permitted by CORS policy.' });
  return false;
}

async function requireAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!isMongoConfigured()) {
      res.status(503).json({
        code: 'DB_NOT_CONFIGURED',
        error: new MongoNotConfiguredError().message,
      });
      return;
    }

    const token = extractSessionToken(req);
    const claims = verifySessionToken(token);
    if (!claims) {
      res.status(401).json({ code: 'AUTH_REQUIRED', error: 'Please sign in to continue.' });
      return;
    }

    const user = await findUserById(claims.sub);
    if (!user) {
      clearSessionCookie(res, req);
      res.status(401).json({ code: 'AUTH_REQUIRED', error: 'Session expired. Please sign in again.' });
      return;
    }

    req.user = user;
    next();
  } catch (err) {
    handleDbError(res, err, 'Auth middleware error');
  }
}

function normalizeRecordId(raw: unknown, prefix: string): string {
  if (typeof raw === 'string') {
    const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '');
    if (cleaned.length >= 3 && cleaned.length <= 120) return cleaned;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeIsoDate(raw: unknown): string {
  if (typeof raw === 'string' && !Number.isNaN(Date.parse(raw))) {
    return new Date(raw).toISOString();
  }
  return new Date().toISOString();
}

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        callback(null, true);
        return;
      }
      const allowed = getAllowedOrigins().map((o) => o.toLowerCase());
      const normalized = origin.replace(/\/$/, '').toLowerCase();
      if (allowed.includes(normalized)) {
        callback(null, true);
        return;
      }
      // Same-origin browsers sometimes omit/match host; reject unknown cross-origins cleanly
      callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-gemini-api-key'],
  })
);

app.use(compression({ threshold: 1024 }));
app.use(express.json({ limit: '2mb' }));

// Never cache API responses carrying user-specific interview results
app.use('/api', (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

app.get('/api/health', async (_req: Request, res: Response) => {
  const dbConfigured = isMongoConfigured();
  const dbConnected = dbConfigured ? await pingMongo() : false;
  res.json({
    ok: true,
    mode: 'byok',
    architecture: '3-tier',
    database: 'mongodb',
    dbConfigured,
    dbConnected,
    googleAuthConfigured: Boolean(getGoogleClientId()),
  });
});

app.post('/api/verify-key', async (req: Request, res: Response) => {
  const apiKey = getRequestApiKey(req);
  if (!apiKey) {
    res.status(401).json({
      error: 'Please enter a valid Gemini API key.',
    });
    return;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 6000);

  try {
    // Lightweight metadata check verifies key validity in ~150-300ms with zero token generation
    const checkRes = await fetch(
      'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1',
      {
        method: 'GET',
        headers: { 'x-goog-api-key': apiKey },
        signal: controller.signal,
      }
    );

    if (checkRes.ok) {
      res.json({ valid: true });
      return;
    }

    if (checkRes.status === 429) {
      res.status(429).json({
        error: 'This Gemini API key is temporarily rate-limited. Wait a moment and try again.',
      });
      return;
    }

    if (checkRes.status === 400 || checkRes.status === 401 || checkRes.status === 403) {
      res.status(401).json({
        error: 'This Gemini API key was rejected. Check that it is active and has Gemini API access enabled.',
      });
      return;
    }

    res.status(502).json({
      error: 'Could not verify your Gemini API key right now. Please try again shortly.',
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      res.status(504).json({
        error: 'Verification timed out contacting Google AI. Please check your connection and retry.',
      });
      return;
    }
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  } finally {
    clearTimeout(timeoutId);
  }
});

app.post('/api/evaluate', async (req: Request, res: Response) => {
  const apiKey = getRequestApiKey(req);
  if (!apiKey) {
    res.status(401).json({
      error: 'Please connect your Gemini API key before evaluating a session.',
    });
    return;
  }

  try {
    const body = req.body ?? {};
    const track = ALLOWED_TRACKS.has(body.track) ? body.track : 'behavioral';
    const level = ALLOWED_LEVELS.has(body.level) ? body.level : 'mid';
    const role = sanitizeText(body.role, 80) || 'Software Engineer';
    const question = sanitizeText(body.question, 600);
    if (!question) {
      res.status(400).json({ error: 'Interview question is required.' });
      return;
    }

    const rawTranscript = Array.isArray(body.transcript) ? body.transcript : [];
    const transcriptLines: { speaker: 'interviewer' | 'candidate'; text: string }[] = [];
    for (const entry of rawTranscript.slice(0, 120)) {
      if (!entry || typeof entry !== 'object') continue;
      const speaker = entry.speaker === 'interviewer' ? 'interviewer' : 'candidate';
      const text = sanitizeText(entry.text, 2500);
      if (text) transcriptLines.push({ speaker, text });
    }

    const candidateText = transcriptLines
      .filter((line) => line.speaker === 'candidate')
      .map((line) => line.text)
      .join(' ')
      .trim();

    if (candidateText.split(/\s+/).filter(Boolean).length < 4) {
      res.status(400).json({
        error: 'Please share a fuller answer (at least a few words) before requesting feedback.',
      });
      return;
    }

    const rawMetrics = body.metrics ?? {};
    const metrics = {
      durationSeconds: Math.max(1, Math.min(7200, Math.round(Number(rawMetrics.durationSeconds) || 0))),
      speakingSeconds: Math.max(1, Math.min(7200, Math.round(Number(rawMetrics.speakingSeconds) || 0))),
      totalWords: Math.max(0, Math.min(20000, Math.round(Number(rawMetrics.totalWords) || 0))),
      wpm: Math.max(0, Math.min(400, Math.round(Number(rawMetrics.wpm) || 0))),
      fillerCount: Math.max(0, Math.min(1000, Math.round(Number(rawMetrics.fillerCount) || 0))),
      fillerRatePerMin: Math.max(0, Math.min(120, Number((Number(rawMetrics.fillerRatePerMin) || 0).toFixed(1)))),
      topFillers: Array.isArray(rawMetrics.topFillers)
        ? rawMetrics.topFillers
            .slice(0, 8)
            .filter((f: unknown): f is { word: string; count: number } =>
              Boolean(f && typeof f === 'object' && typeof (f as { word?: unknown }).word === 'string')
            )
            .map((f: { word: string; count: number }) => ({
              word: sanitizeText(f.word, 30),
              count: Math.max(0, Math.min(500, Math.round(Number(f.count) || 0))),
            }))
        : [],
    };

    const transcriptBlock = transcriptLines
      .map((line) => `${line.speaker === 'interviewer' ? 'Interviewer' : 'Candidate'}: ${line.text}`)
      .join('\n');

    const frameworkLabelsMap: Record<string, string[]> = {
      behavioral: ['Situation', 'Task', 'Action', 'Result'],
      'resume-deep-dive': ['Context & Stakes', 'Personal Contribution', 'Execution & Trade-offs', 'Measured Outcome'],
      'system-design': ['Requirements & Scope', 'Architecture & Data Flow', 'Trade-offs & Bottlenecks', 'Reliability & Scale'],
      technical: ['Problem Framing', 'Approach & Trade-offs', 'Edge Cases & Complexity', 'Communication Clarity'],
      situational: ['Situation Assessment', 'Stakeholder Alignment', 'Trade-off Reasoning', 'Concrete Action Plan'],
      'case-based': ['Clarification & Scope', 'Structured Framework', 'Analysis & Insights', 'Prioritized Recommendation'],
      guesstimate: ['Scoping & Segmentation', 'Explicit Assumptions', 'Structured Math', 'Sanity Check'],
    };
    const frameworkLabels = frameworkLabelsMap[track] || frameworkLabelsMap.behavioral;

    const prompt = [
      'Evaluate the following mock-interview transcript and measured voice pacing metrics.',
      `Role: ${level}-level ${role}`,
      `Track: ${track}`,
      `Question: ${question}`,
      `Required framework pillars (use these exact 4 names in frameworkBreakdown): ${frameworkLabels.join(', ')}`,
      '',
      'Measured speaking metrics (computed from the live session):',
      `- Total session duration: ${metrics.durationSeconds}s`,
      `- Active candidate speaking duration: ${metrics.speakingSeconds}s`,
      `- Total candidate words: ${metrics.totalWords}`,
      `- Measured cadence: ${metrics.wpm} WPM (ideal calm executive range: 125-155 WPM)`,
      `- Total filler words detected: ${metrics.fillerCount} (${metrics.fillerRatePerMin}/min)`,
      `- Top fillers: ${metrics.topFillers.length > 0 ? metrics.topFillers.map((f: { word: string; count: number }) => `${f.word} (${f.count})`).join(', ') : 'none detected'}`,
      '',
      'Transcript:',
      transcriptBlock,
      '',
      'Return honest, specific, calibrated feedback grounded strictly in what the candidate actually said. Quote short exact snippets from the candidate transcript inside evidence fields. Do not flatter weak or incomplete answers. Write rewrittenAnswer as a tight, authentic, executive-ready 95 to 135 word response building directly on the candidate’s own scenario (or clearly labeled concrete example if theirs lacked detail).',
    ].join('\n');

    const ai = createGeminiClient(apiKey);
    let evalTimeoutId: ReturnType<typeof setTimeout> | undefined;
    const interactionPromise = ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are an expert interview bar-raiser and speech coach producing structured JSON clarity and pacing diagnostics. Be candid, encouraging, and deeply specific.',
      generation_config: {
        thinking_level: 'medium',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            overallScore: { type: 'integer', description: 'Calibrated overall score from 0 to 100.' },
            readinessLabel: {
              type: 'string',
              enum: ['Strong Hire Signal', 'Solid Foundation', 'Developing', 'Needs Structure'],
            },
            executiveSummary: { type: 'string', description: '2 to 3 concise candid sentences summarizing performance.' },
            dimensionScores: {
              type: 'object',
              properties: {
                clarity: {
                  type: 'object',
                  properties: {
                    score: { type: 'integer' },
                    rating: { type: 'string', enum: ['Strong', 'Balanced', 'Needs Focus'] },
                    evidence: { type: 'string' },
                  },
                  required: ['score', 'rating', 'evidence'],
                },
                structure: {
                  type: 'object',
                  properties: {
                    score: { type: 'integer' },
                    rating: { type: 'string', enum: ['Strong', 'Balanced', 'Needs Focus'] },
                    evidence: { type: 'string' },
                  },
                  required: ['score', 'rating', 'evidence'],
                },
                pacing: {
                  type: 'object',
                  properties: {
                    score: { type: 'integer' },
                    rating: { type: 'string', enum: ['Strong', 'Balanced', 'Needs Focus'] },
                    evidence: { type: 'string' },
                  },
                  required: ['score', 'rating', 'evidence'],
                },
                depth: {
                  type: 'object',
                  properties: {
                    score: { type: 'integer' },
                    rating: { type: 'string', enum: ['Strong', 'Balanced', 'Needs Focus'] },
                    evidence: { type: 'string' },
                  },
                  required: ['score', 'rating', 'evidence'],
                },
              },
              required: ['clarity', 'structure', 'pacing', 'depth'],
            },
            frameworkBreakdown: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  pillar: { type: 'string' },
                  status: { type: 'string', enum: ['Complete', 'Partial', 'Missing'] },
                  note: { type: 'string' },
                },
                required: ['pillar', 'status', 'note'],
              },
            },
            pacingAnalysis: {
              type: 'object',
              properties: {
                assessment: { type: 'string', enum: ['Too Slow', 'Optimal', 'Slightly Fast', 'Too Fast'] },
                wpmFeedback: { type: 'string' },
                fillerFeedback: { type: 'string' },
                pauseGuidance: { type: 'string' },
              },
              required: ['assessment', 'wpmFeedback', 'fillerFeedback', 'pauseGuidance'],
            },
            strengths: {
              type: 'array',
              items: { type: 'string' },
            },
            improvements: {
              type: 'array',
              items: { type: 'string' },
            },
            rewrittenAnswer: { type: 'string' },
            suggestedFollowUp: { type: 'string' },
          },
          required: [
            'overallScore',
            'readinessLabel',
            'executiveSummary',
            'dimensionScores',
            'frameworkBreakdown',
            'pacingAnalysis',
            'strengths',
            'improvements',
            'rewrittenAnswer',
            'suggestedFollowUp',
          ],
        },
      },
    });

    const timeoutPromise = new Promise<never>((_, reject) => {
      evalTimeoutId = setTimeout(() => {
        const timeoutErr = new Error(
          'Evaluation took too long to respond. Please retry in a moment.'
        );
        timeoutErr.name = 'EvaluateTimeoutError';
        reject(timeoutErr);
      }, 45000);
    });

    const interaction = await Promise.race([interactionPromise, timeoutPromise]).finally(() => {
      if (evalTimeoutId) clearTimeout(evalTimeoutId);
    });

    const jsonStr = extractJsonString(interaction.output_text);
    const report = JSON.parse(jsonStr);
    res.json({ report });
  } catch (err) {
    if (err instanceof Error && err.name === 'EvaluateTimeoutError') {
      res.status(504).json({ error: err.message });
      return;
    }
    console.error('Evaluate error:', err instanceof Error ? err.message : 'unknown error');
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

app.post('/api/questions/generate', async (req: Request, res: Response) => {
  const apiKey = getRequestApiKey(req);
  if (!apiKey) {
    res.status(401).json({
      error: 'Please connect your Gemini API key before generating custom prompts.',
    });
    return;
  }

  try {
    const body = req.body ?? {};
    const track = ALLOWED_TRACKS.has(body.track) ? body.track : 'behavioral';
    const level = ALLOWED_LEVELS.has(body.level) ? body.level : 'mid';
    const role = sanitizeText(body.role, 80) || 'Software Engineer';
    const focusArea = sanitizeText(body.focusArea, 160) || 'cross-functional execution';

    const prompt = [
      `Create 1 high-signal, realistic ${level}-level ${track} mock interview question for a ${role}.`,
      `Focus area: ${focusArea}.`,
      'Make the question specific, realistic, and concise enough to be asked aloud in under 15 seconds.',
    ].join('\n');

    const ai = createGeminiClient(apiKey);
    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: prompt,
      system_instruction:
        'You are a staff interviewer writing concise, realistic mock interview prompts with clear evaluation criteria.',
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string', description: 'Short 3 to 6 word title.' },
            prompt: { type: 'string', description: 'Spoken interview question in 1 to 2 sentences.' },
            framework: { type: 'string', description: 'Short recommended structure label, e.g., STAR Method.' },
            targetSeconds: { type: 'integer', description: 'Recommended answer length in seconds (90 to 240).' },
            rubricCues: {
              type: 'array',
              items: { type: 'string' },
            },
            followUpIdeas: {
              type: 'array',
              items: { type: 'string' },
            },
          },
          required: ['title', 'prompt', 'framework', 'targetSeconds', 'rubricCues', 'followUpIdeas'],
        },
      },
    });

    const jsonStr = extractJsonString(interaction.output_text);
    const parsed = JSON.parse(jsonStr);
    res.json({
      question: {
        id: `custom-${Date.now()}`,
        track,
        level,
        category: focusArea,
        title: sanitizeText(parsed.title, 90),
        prompt: sanitizeText(parsed.prompt, 500),
        framework: sanitizeText(parsed.framework, 60),
        targetSeconds: Math.max(60, Math.min(360, Number(parsed.targetSeconds) || 150)),
        rubricCues: Array.isArray(parsed.rubricCues)
          ? parsed.rubricCues.slice(0, 4).map((c: unknown) => sanitizeText(c, 120))
          : [],
        followUpIdeas: Array.isArray(parsed.followUpIdeas)
          ? parsed.followUpIdeas.slice(0, 3).map((c: unknown) => sanitizeText(c, 160))
          : [],
        isCustom: true,
      },
    });
  } catch (err) {
    console.error('Question generation error:', err instanceof Error ? err.message : 'unknown error');
    const formatted = formatApiError(err);
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// Stateless in-memory JD + Resume analysis & curated question generation (zero disk or DB storage)
app.post(
  '/api/questions/from-documents',
  (req: Request, res: Response, next) => {
    documentUpload.fields([
      { name: 'jdFile', maxCount: 1 },
      { name: 'resumeFile', maxCount: 1 },
    ])(req, res, (err: unknown) => {
      if (err instanceof multer.MulterError) {
        const message =
          err.code === 'LIMIT_FILE_SIZE'
            ? 'Uploaded files must be 5 MB or smaller.'
            : `Upload error: ${err.message}`;
        res.status(400).json({ error: message });
        return;
      }
      if (err) {
        res.status(400).json({ error: 'Could not read uploaded files. Please try again.' });
        return;
      }
      next();
    });
  },
  async (req: Request, res: Response) => {
    const apiKey = getRequestApiKey(req);
    if (!apiKey) {
      res.status(401).json({
        error: 'Please connect your Gemini API key before analyzing documents.',
      });
      return;
    }

    try {
      const files = (req.files ?? {}) as Record<string, Express.Multer.File[]>;
      const jdFile = files.jdFile?.[0];
      const resumeFile = files.resumeFile?.[0];
      const body = req.body ?? {};

      const jdText = sanitizeText(body.jdText, 22000);
      const resumeText = sanitizeText(body.resumeText, 22000);

      if (!jdFile && !jdText && !resumeFile && !resumeText) {
        res.status(400).json({
          error:
            'Please provide a job description (text, PDF, or Word .docx) and/or your resume so questions can be tailored.',
        });
        return;
      }

      const persona = ALLOWED_PERSONAS.has(body.persona) ? String(body.persona) : 'undergrad';
      const opportunityType = ALLOWED_OPPORTUNITIES.has(body.opportunityType)
        ? String(body.opportunityType)
        : 'full-time';
      const roleHint = sanitizeText(body.roleHint, 100);
      const rawQuestionCount = Number(body.questionCount) || 8;
      const questionCount = Math.max(4, Math.min(12, Math.round(rawQuestionCount)));

      const requestedTypes = String(body.focusTypes || '')
        .split(',')
        .map((t) => t.trim())
        .filter((t) => ALLOWED_TRACKS.has(t));

      const focusInstruction =
        requestedTypes.length > 0
          ? `Prioritize a strong balanced mix of these question types: ${requestedTypes.join(', ')}.`
          : 'Generate a well-rounded mix across behavioral, situational, resume-deep-dive, technical or domain-specific, case-based, and guesstimate questions tailored to the actual discipline (engineering vs. management/business vs. analytics vs. product).';

      const contentBlocks: Array<
        | { type: 'document'; mime_type: 'application/pdf'; data: string }
        | { type: 'text'; text: string }
      > = [];

      if (jdFile) {
        const prepared = await prepareUploadedDocument(jdFile, 'Job Description');
        if (prepared.type === 'document') {
          contentBlocks.push({ type: 'text', text: `Attached Job Description PDF (${prepared.fileName}):` });
          contentBlocks.push({ type: 'document', mime_type: 'application/pdf', data: prepared.data });
        } else {
          contentBlocks.push({ type: 'text', text: prepared.text });
        }
      }
      if (jdText) {
        contentBlocks.push({ type: 'text', text: `--- Job Description (Text) ---\n${jdText}` });
      }

      if (resumeFile) {
        const prepared = await prepareUploadedDocument(resumeFile, 'Candidate Resume');
        if (prepared.type === 'document') {
          contentBlocks.push({ type: 'text', text: `Attached Candidate Resume PDF (${prepared.fileName}):` });
          contentBlocks.push({ type: 'document', mime_type: 'application/pdf', data: prepared.data });
        } else {
          contentBlocks.push({ type: 'text', text: prepared.text });
        }
      }
      if (resumeText) {
        contentBlocks.push({ type: 'text', text: `--- Candidate Resume (Text) ---\n${resumeText}` });
      }

      const instructionPrompt = [
        `Analyze the provided job description and/or candidate resume carefully, then generate exactly ${questionCount} curated mock-interview questions tailored specifically to this candidate.`,
        `Candidate profile: ${PERSONA_CONTEXT[persona] || PERSONA_CONTEXT.undergrad}.`,
        `Opportunity type: ${OPPORTUNITY_CONTEXT[opportunityType] || OPPORTUNITY_CONTEXT['full-time']}.`,
        roleHint ? `Target role hint: ${roleHint}.` : '',
        focusInstruction,
        '',
        'Rules:',
        '- Ground questions in real details from the resume (projects, internships, tools, coursework, metrics, transitions) and exact requirements from the job description when both are supplied.',
        '- Include realistic difficulty calibrated to the candidate persona (for example, do not demand 8 years of production staff-level experience from an undergraduate applying for a summer internship; focus on foundational judgment, projects, problem-solving, and structured thinking).',
        '- Keep each spoken prompt natural, clear, and concise (1 to 3 sentences) so it works great aloud in a live voice interview.',
        '- Allowed values for track: behavioral, technical, system-design, situational, case-based, guesstimate, resume-deep-dive.',
        '- Allowed values for level: entry, mid, senior, staff.',
        '- Make gapHighlights 3 concise, actionable observations comparing the resume against the job description.',
      ]
        .filter(Boolean)
        .join('\n');

      contentBlocks.push({ type: 'text', text: instructionPrompt });

      const ai = createGeminiClient(apiKey);
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: contentBlocks,
        system_instruction:
          'You are an experienced cross-industry hiring coach who crafts razor-sharp, role-specific mock interviews for students (undergraduate, master’s, engineering, MBA/management) and working professionals switching jobs. Return clean structured JSON.',
        generation_config: {
          thinking_level: 'medium',
        },
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              roleTitle: { type: 'string', description: 'Inferred target role title (e.g., Summer Product Management Intern).' },
              jdSummary: { type: 'string', description: '2 crisp sentences summarizing what the role cares about most.' },
              resumeSummary: { type: 'string', description: '2 crisp sentences summarizing the candidate’s core strengths and background.' },
              gapHighlights: {
                type: 'array',
                items: { type: 'string' },
                description: '2 to 4 brief focus areas or gaps likely to be probed in the interview.',
              },
              questions: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    track: {
                      type: 'string',
                      enum: [
                        'behavioral',
                        'technical',
                        'system-design',
                        'situational',
                        'case-based',
                        'guesstimate',
                        'resume-deep-dive',
                      ],
                    },
                    level: { type: 'string', enum: ['entry', 'mid', 'senior', 'staff'] },
                    category: { type: 'string', description: 'Short 1 to 3 word focus tag, e.g., Market Sizing, SQL, Leadership.' },
                    title: { type: 'string', description: 'Short 3 to 7 word question headline.' },
                    prompt: { type: 'string', description: 'Spoken interview question in 1 to 3 sentences.' },
                    framework: { type: 'string', description: 'Recommended answer structure.' },
                    targetSeconds: { type: 'integer', description: 'Suggested answer duration in seconds (90 to 240).' },
                    rubricCues: {
                      type: 'array',
                      items: { type: 'string' },
                    },
                    followUpIdeas: {
                      type: 'array',
                      items: { type: 'string' },
                    },
                  },
                  required: [
                    'track',
                    'level',
                    'category',
                    'title',
                    'prompt',
                    'framework',
                    'targetSeconds',
                    'rubricCues',
                    'followUpIdeas',
                  ],
                },
              },
            },
            required: ['roleTitle', 'jdSummary', 'resumeSummary', 'gapHighlights', 'questions'],
          },
        },
      });

      const jsonStr = extractJsonString(interaction.output_text);
      const parsed = JSON.parse(jsonStr);

      const roleTitle = sanitizeText(parsed.roleTitle, 100) || roleHint || 'Target Role';
      const jdSummary = sanitizeText(parsed.jdSummary, 600);
      const resumeSummary = sanitizeText(parsed.resumeSummary, 600);
      const gapHighlights = Array.isArray(parsed.gapHighlights)
        ? parsed.gapHighlights.slice(0, 4).map((g: unknown) => sanitizeText(g, 180)).filter(Boolean)
        : [];

      const contextSummary = sanitizeText(
        [
          `Role: ${roleTitle} (${OPPORTUNITY_CONTEXT[opportunityType] || opportunityType}).`,
          `Candidate: ${PERSONA_CONTEXT[persona] || persona}.`,
          jdSummary ? `JD focus: ${jdSummary}` : '',
          resumeSummary ? `Resume background: ${resumeSummary}` : '',
        ]
          .filter(Boolean)
          .join(' '),
        900
      );

      const prepId = `prep-${Date.now()}`;
      const rawQuestions = Array.isArray(parsed.questions) ? parsed.questions : [];
      const questions = rawQuestions.slice(0, 12).map((q: Record<string, unknown>, idx: number) => {
        const track = ALLOWED_TRACKS.has(String(q.track)) ? String(q.track) : 'behavioral';
        const level = ALLOWED_LEVELS.has(String(q.level)) ? String(q.level) : 'entry';
        return {
          id: `${prepId}-q${idx + 1}`,
          track,
          level,
          category: sanitizeText(q.category, 40) || 'Role Focus',
          title: sanitizeText(q.title, 100) || `Interview Question ${idx + 1}`,
          prompt: sanitizeText(q.prompt, 600),
          framework: sanitizeText(q.framework, 70) || 'Structured Response',
          targetSeconds: Math.max(60, Math.min(360, Number(q.targetSeconds) || 150)),
          rubricCues: Array.isArray(q.rubricCues)
            ? q.rubricCues.slice(0, 4).map((c: unknown) => sanitizeText(c, 140)).filter(Boolean)
            : [],
          followUpIdeas: Array.isArray(q.followUpIdeas)
            ? q.followUpIdeas.slice(0, 3).map((c: unknown) => sanitizeText(c, 180)).filter(Boolean)
            : [],
          isCustom: true,
          contextSummary,
        };
      });

      res.json({
        prep: {
          id: prepId,
          createdAt: new Date().toISOString(),
          roleTitle,
          persona,
          opportunityType,
          jdSummary,
          resumeSummary,
          gapHighlights,
          questions,
        },
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to analyze documents.';
      if (
        /Job Description:|Candidate Resume:|Unsupported file type|Legacy \.doc|No readable text/i.test(
          msg
        )
      ) {
        res.status(400).json({ error: msg });
        return;
      }
      console.error('Document analysis error:', msg);
      const formatted = formatApiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  }
);

// Public auth config (exposes non-secret Google Client ID and setup state only)
app.get('/api/auth/config', (_req: Request, res: Response) => {
  res.json({
    dbConfigured: isMongoConfigured(),
    googleClientId: getGoogleClientId(),
  });
});

app.get('/api/auth/me', requireAuth, async (req: AuthedRequest, res: Response) => {
  try {
    const user = req.user!;
    const bundle = await getUserBundle(user.id);
    res.json({ user, ...bundle });
  } catch (err) {
    handleDbError(res, err, 'Auth me error');
  }
});

app.post('/api/auth/register', async (req: Request, res: Response) => {
  if (!verifyAllowedOrigin(req, res)) return;
  try {
    if (!isMongoConfigured()) throw new MongoNotConfiguredError();

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const displayName = sanitizeText(req.body?.displayName, 60) || 'Candidate';

    if (!EMAIL_REGEX.test(email) || email.length > 120) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const result = await createEmailUser({
      email,
      displayName,
      passwordHash: hash,
      passwordSalt: salt,
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const token = signSessionToken(result.user.id, result.user.email);
    setSessionCookie(res, req, token);
    const bundle = await getUserBundle(result.user.id);
    res.status(201).json({
      user: result.user,
      ...bundle,
      ...(isCrossOriginRequest(req) ? { sessionToken: token } : {}),
    });
  } catch (err) {
    handleDbError(res, err, 'Register error');
  }
});

app.post('/api/auth/login', async (req: Request, res: Response) => {
  if (!verifyAllowedOrigin(req, res)) return;
  try {
    if (!isMongoConfigured()) throw new MongoNotConfiguredError();

    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!EMAIL_REGEX.test(email) || !password) {
      res.status(400).json({ error: 'Please enter your email and password.' });
      return;
    }

    const doc = await findUserAuthDocByEmail(email);
    if (!doc || !doc.passwordHash || !doc.passwordSalt) {
      res.status(401).json({
        error: doc?.authProviders?.includes('google')
          ? 'This account uses Google Sign-In. Please continue with Google.'
          : 'Invalid email or password.',
      });
      return;
    }

    if (!verifyPassword(password, doc.passwordHash, doc.passwordSalt)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    await touchUserLogin(doc.id);
    const publicUser: DbUser = {
      id: doc.id,
      email: doc.email,
      displayName: doc.displayName,
      authProviders: doc.authProviders,
      pictureUrl: doc.pictureUrl ?? null,
      createdAt: doc.createdAt,
      lastLoginAt: new Date().toISOString(),
    };

    const token = signSessionToken(publicUser.id, publicUser.email);
    setSessionCookie(res, req, token);
    const bundle = await getUserBundle(publicUser.id);
    res.json({
      user: publicUser,
      ...bundle,
      ...(isCrossOriginRequest(req) ? { sessionToken: token } : {}),
    });
  } catch (err) {
    handleDbError(res, err, 'Login error');
  }
});

app.post('/api/auth/google', async (req: Request, res: Response) => {
  if (!verifyAllowedOrigin(req, res)) return;
  try {
    if (!isMongoConfigured()) throw new MongoNotConfiguredError();

    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ error: 'Google sign-in credential is required.' });
      return;
    }

    const verified = await verifyGoogleIdToken(idToken);
    if (!verified.ok) {
      res.status(401).json({ error: verified.error });
      return;
    }

    const user = await upsertGoogleUser({
      googleSub: verified.sub,
      email: verified.email,
      displayName: verified.displayName,
      pictureUrl: verified.pictureUrl,
    });

    const token = signSessionToken(user.id, user.email);
    setSessionCookie(res, req, token);
    const bundle = await getUserBundle(user.id);
    res.json({
      user,
      ...bundle,
      ...(isCrossOriginRequest(req) ? { sessionToken: token } : {}),
    });
  } catch (err) {
    handleDbError(res, err, 'Google login error');
  }
});

app.post('/api/auth/logout', (req: Request, res: Response) => {
  if (!verifyAllowedOrigin(req, res)) return;
  clearSessionCookie(res, req);
  res.json({ ok: true });
});

// Authenticated MongoDB Atlas Data Layer routes (strictly scoped by req.user.id)
app.get('/api/data/bootstrap', requireAuth, async (req: AuthedRequest, res: Response) => {
  try {
    const user = req.user!;
    const bundle = await getUserBundle(user.id);
    res.json({ user, ...bundle });
  } catch (err) {
    handleDbError(res, err, 'Bootstrap error');
  }
});

app.put('/api/data/preferences', requireAuth, async (req: AuthedRequest, res: Response) => {
  if (!verifyAllowedOrigin(req, res)) return;
  try {
    const user = req.user!;
    const body = req.body ?? {};
    const track = ALLOWED_TRACKS.has(String(body.track)) ? String(body.track) : 'behavioral';
    const level = ALLOWED_LEVELS.has(String(body.level)) ? String(body.level) : 'mid';
    const role = sanitizeText(body.role, 80) || 'Software Engineer';
    const voiceName = ALLOWED_VOICES.has(String(body.voiceName))
      ? String(body.voiceName)
      : 'Zephyr';
    await saveUserPreferences(user.id, { track, level, role, voiceName });
    res.json({ ok: true });
  } catch (err) {
    handleDbError(res, err, 'Save preferences error');
  }
});

app.post('/api/data/sessions', requireAuth, async (req: AuthedRequest, res: Response) => {
  if (!verifyAllowedOrigin(req, res)) return;
  try {
    const user = req.user!;
    const session = req.body?.session;
    if (!session || typeof session !== 'object' || !session.report || !session.question) {
      res.status(400).json({ error: 'Valid interview session payload is required.' });
      return;
    }
    const id = normalizeRecordId(session.id, 'session');
    const createdAt = normalizeIsoDate(session.createdAt);
    const ok = await upsertInterviewSession(user.id, id, createdAt, {
      ...session,
      id,
      createdAt,
    });
    if (!ok) {
      res.status(403).json({ error: 'Cannot overwrite another user session.' });
      return;
    }
    res.json({ ok: true, id });
  } catch (err) {
    handleDbError(res, err, 'Save session error');
  }
});

app.get('/api/data/sessions/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
  try {
    const user = req.user!;
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Session ID is required.' });
      return;
    }
    const session = await getInterviewSessionById(user.id, id);
    if (!session) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }
    res.json({ session });
  } catch (err) {
    handleDbError(res, err, 'Get session error');
  }
});

app.delete('/api/data/sessions/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
  if (!verifyAllowedOrigin(req, res)) return;
  try {
    const user = req.user!;
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Session ID is required.' });
      return;
    }
    const deleted = await deleteInterviewSession(user.id, id);
    res.json({ ok: true, deleted });
  } catch (err) {
    handleDbError(res, err, 'Delete session error');
  }
});

app.post('/api/data/loops', requireAuth, async (req: AuthedRequest, res: Response) => {
  if (!verifyAllowedOrigin(req, res)) return;
  try {
    const user = req.user!;
    const loop = req.body?.loop;
    if (!loop || typeof loop !== 'object' || !Array.isArray(loop.roundSessionIds)) {
      res.status(400).json({ error: 'Valid interview loop payload is required.' });
      return;
    }
    const id = normalizeRecordId(loop.id, 'loop');
    const createdAt = normalizeIsoDate(loop.createdAt);
    const ok = await upsertInterviewLoop(user.id, id, createdAt, {
      ...loop,
      id,
      createdAt,
    });
    if (!ok) {
      res.status(403).json({ error: 'Cannot overwrite another user loop.' });
      return;
    }
    res.json({ ok: true, id });
  } catch (err) {
    handleDbError(res, err, 'Save loop error');
  }
});

app.delete('/api/data/loops/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
  if (!verifyAllowedOrigin(req, res)) return;
  try {
    const user = req.user!;
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Loop ID is required.' });
      return;
    }
    const deleted = await deleteInterviewLoop(user.id, id);
    res.json({ ok: true, deleted });
  } catch (err) {
    handleDbError(res, err, 'Delete loop error');
  }
});

app.post('/api/data/custom-questions', requireAuth, async (req: AuthedRequest, res: Response) => {
  if (!verifyAllowedOrigin(req, res)) return;
  try {
    const user = req.user!;
    const question = req.body?.question;
    if (!question || typeof question !== 'object' || typeof question.prompt !== 'string') {
      res.status(400).json({ error: 'Valid custom question payload is required.' });
      return;
    }
    const id = normalizeRecordId(question.id, 'custom');
    const createdAt = new Date().toISOString();
    const ok = await upsertCustomQuestion(user.id, id, createdAt, { ...question, id });
    if (!ok) {
      res.status(403).json({ error: 'Cannot overwrite another user question.' });
      return;
    }
    res.json({ ok: true, id });
  } catch (err) {
    handleDbError(res, err, 'Save custom question error');
  }
});

app.post('/api/data/tailored-preps', requireAuth, async (req: AuthedRequest, res: Response) => {
  if (!verifyAllowedOrigin(req, res)) return;
  try {
    const user = req.user!;
    const prep = req.body?.prep;
    if (!prep || typeof prep !== 'object' || !Array.isArray(prep.questions)) {
      res.status(400).json({ error: 'Valid tailored prep deck payload is required.' });
      return;
    }
    const id = normalizeRecordId(prep.id, 'prep');
    const createdAt = normalizeIsoDate(prep.createdAt);
    const ok = await upsertTailoredPrep(user.id, id, createdAt, { ...prep, id, createdAt });
    if (!ok) {
      res.status(403).json({ error: 'Cannot overwrite another user prep deck.' });
      return;
    }
    res.json({ ok: true, id });
  } catch (err) {
    handleDbError(res, err, 'Save tailored prep error');
  }
});

app.delete('/api/data/tailored-preps/:id', requireAuth, async (req: AuthedRequest, res: Response) => {
  if (!verifyAllowedOrigin(req, res)) return;
  try {
    const user = req.user!;
    const id = String(req.params.id || '').trim();
    if (!id) {
      res.status(400).json({ error: 'Prep deck ID is required.' });
      return;
    }
    const deleted = await deleteTailoredPrep(user.id, id);
    res.json({ ok: true, deleted });
  } catch (err) {
    handleDbError(res, err, 'Delete tailored prep error');
  }
});

app.post('/api/data/import', requireAuth, async (req: AuthedRequest, res: Response) => {
  if (!verifyAllowedOrigin(req, res)) return;
  try {
    const user = req.user!;
    const sessions = Array.isArray(req.body?.sessions) ? req.body.sessions.slice(0, 50) : [];
    const customQuestions = Array.isArray(req.body?.customQuestions)
      ? req.body.customQuestions.slice(0, 40)
      : [];
    const tailoredPreps = Array.isArray(req.body?.tailoredPreps)
      ? req.body.tailoredPreps.slice(0, 15)
      : [];

    for (const item of sessions) {
      if (item && typeof item === 'object' && item.report && item.question) {
        const id = normalizeRecordId(item.id, 'session');
        const createdAt = normalizeIsoDate(item.createdAt);
        await upsertInterviewSession(user.id, id, createdAt, { ...item, id, createdAt });
      }
    }
    for (const item of customQuestions) {
      if (item && typeof item === 'object' && typeof item.prompt === 'string') {
        const id = normalizeRecordId(item.id, 'custom');
        await upsertCustomQuestion(user.id, id, new Date().toISOString(), { ...item, id });
      }
    }
    for (const item of tailoredPreps) {
      if (item && typeof item === 'object' && Array.isArray(item.questions)) {
        const id = normalizeRecordId(item.id, 'prep');
        const createdAt = normalizeIsoDate(item.createdAt);
        await upsertTailoredPrep(user.id, id, createdAt, { ...item, id, createdAt });
      }
    }

    const bundle = await getUserBundle(user.id);
    res.json({ user, ...bundle });
  } catch (err) {
    handleDbError(res, err, 'Import error');
  }
});

// Return JSON 404 for unknown API paths rather than SPA HTML
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API route not found.' });
});

const server = http.createServer(app);

// WebSocket bridge for real-time voice conversation with gemini-4-live (BYOK per connection)
const wss = new WebSocketServer({
  server,
  path: '/live',
  maxPayload: 2 * 1024 * 1024,
});

function sendJson(ws: WebSocket, payload: Record<string, unknown>) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

interface HeartbeatSocket extends WebSocket {
  isAlive?: boolean;
}

// Keep WebSocket connections alive across cloud load balancers / reverse proxies
const heartbeatTimer = setInterval(() => {
  wss.clients.forEach((client) => {
    const ws = client as HeartbeatSocket;
    if (ws.isAlive === false) {
      ws.terminate();
      return;
    }
    ws.isAlive = false;
    ws.ping();
  });
}, WS_HEARTBEAT_MS);

wss.on('close', () => {
  clearInterval(heartbeatTimer);
});

wss.on('connection', (clientWs: HeartbeatSocket) => {
  clientWs.isAlive = true;
  clientWs.on('pong', () => {
    clientWs.isAlive = true;
  });

  let liveSession: Awaited<ReturnType<ReturnType<typeof createGeminiClient>['live']['connect']>> | null = null;
  let sessionReady = false;
  let closing = false;
  let maxDurationTimer: ReturnType<typeof setTimeout> | null = null;

  const cleanupSession = () => {
    closing = true;
    sessionReady = false;
    if (maxDurationTimer) {
      clearTimeout(maxDurationTimer);
      maxDurationTimer = null;
    }
    if (liveSession) {
      try {
        liveSession.close();
      } catch {
        // Ignore close errors during teardown
      }
      liveSession = null;
    }
  };

  clientWs.on('message', async (rawData) => {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(rawData.toString());
    } catch {
      return;
    }

    const type = typeof msg.type === 'string' ? msg.type : '';

    if (type === 'start') {
      if (liveSession) {
        cleanupSession();
        closing = false;
      }

      // Strictly use the visitor's own Gemini API key sent inside the message payload (never query string or server env)
      const userApiKey = validateApiKey(msg.apiKey);
      if (!userApiKey) {
        sendJson(clientWs, {
          type: 'error',
          code: 'KEY_REQUIRED',
          message: 'Please connect your Gemini API key to start a live voice session.',
        });
        return;
      }

      const rawConfig = (msg.config ?? {}) as Record<string, unknown>;
      const track = ALLOWED_TRACKS.has(String(rawConfig.track)) ? String(rawConfig.track) : 'behavioral';
      const level = ALLOWED_LEVELS.has(String(rawConfig.level)) ? String(rawConfig.level) : 'mid';
      const role = sanitizeText(rawConfig.role, 80) || 'Software Engineer';
      const requestedVoice = sanitizeText(rawConfig.voiceName, 40);
      const voiceName = ALLOWED_VOICES.has(requestedVoice) ? requestedVoice : 'Zephyr';
      const question =
        sanitizeText(rawConfig.question, 600) ||
        'Tell me about a time you resolved a difficult technical or team disagreement.';
      const framework = sanitizeText(rawConfig.framework, 60) || 'STAR Method';
      const rubricFocus = Array.isArray(rawConfig.rubricFocus)
        ? rawConfig.rubricFocus.slice(0, 5).map((r) => sanitizeText(r, 80)).filter(Boolean)
        : [];
      const contextSummary = sanitizeText(rawConfig.contextSummary, 900);

      const systemInstruction = buildInterviewerInstruction({
        track,
        level,
        role,
        question,
        framework,
        rubricFocus,
        contextSummary,
      });

      try {
        const liveAi = createGeminiClient(userApiKey, true);
        const session = await liveAi.live.connect({
          model: 'gemini-4-live',
          config: {
            responseModalities: [Modality.AUDIO],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
            inputAudioTranscription: {},
            outputAudioTranscription: {},
            systemInstruction,
          },
          callbacks: {
            onmessage: (message: LiveServerMessage) => {
              if (closing) return;
              const content = message.serverContent;
              if (content?.inputTranscription?.text) {
                sendJson(clientWs, {
                  type: 'inputTranscript',
                  text: content.inputTranscription.text,
                });
              }
              if (content?.outputTranscription?.text) {
                sendJson(clientWs, {
                  type: 'outputTranscript',
                  text: content.outputTranscription.text,
                });
              }
              for (const part of content?.modelTurn?.parts ?? []) {
                if (part.inlineData?.data) {
                  sendJson(clientWs, {
                    type: 'audio',
                    data: part.inlineData.data,
                  });
                }
              }
              if (content?.interrupted) {
                sendJson(clientWs, { type: 'interrupted' });
              }
              if (content?.turnComplete) {
                sendJson(clientWs, { type: 'turnComplete' });
              }
              if (content?.interactionStatus) {
                sendJson(clientWs, {
                  type: 'interactionStatus',
                  status: content.interactionStatus,
                });
              }
            },
            onerror: (err: unknown) => {
              console.error('Gemini Live error:', err instanceof Error ? err.message : 'unknown error');
              const formatted = formatApiError(err);
              sendJson(clientWs, {
                type: 'error',
                code: formatted.status === 401 ? 'INVALID_KEY' : 'LIVE_ERROR',
                message: formatted.message,
              });
            },
            onclose: () => {
              sessionReady = false;
              if (!closing) {
                sendJson(clientWs, { type: 'closed' });
              }
            },
          },
        });

        if (closing) {
          session.close();
          return;
        }

        liveSession = session;
        sessionReady = true;

        maxDurationTimer = setTimeout(() => {
          sendJson(clientWs, {
            type: 'error',
            code: 'SESSION_TIMEOUT',
            message: 'Session reached the 20-minute limit. Please end to evaluate or start a new round.',
          });
          cleanupSession();
        }, MAX_LIVE_SESSION_MS);

        sendJson(clientWs, { type: 'ready', voiceName });

        session.sendClientContent({
          turns: [
            {
              role: 'user',
              parts: [
                {
                  text: `Begin the interview now with a brief warm welcome and ask: "${question}"`,
                },
              ],
            },
          ],
          turnComplete: true,
        });
      } catch (err) {
        console.error('Live connect error:', err instanceof Error ? err.message : 'unknown error');
        const formatted = formatApiError(err);
        sendJson(clientWs, {
          type: 'error',
          code: formatted.status === 401 ? 'INVALID_KEY' : 'LIVE_ERROR',
          message: formatted.message,
        });
      }
      return;
    }

    if (type === 'audio' && sessionReady && liveSession) {
      if (typeof msg.data === 'string' && msg.data.length > 0 && msg.data.length < 400000) {
        try {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } catch {
          // Ignore transient send failures on closing sockets
        }
      }
      return;
    }

    if (type === 'text' && sessionReady && liveSession) {
      const text = sanitizeText(msg.text, 2000);
      if (text) {
        try {
          liveSession.sendClientContent({
            turns: [{ role: 'user', parts: [{ text }] }],
            turnComplete: true,
          });
        } catch {
          // Ignore transient send failures
        }
      }
      return;
    }

    if (type === 'switch_question' && sessionReady && liveSession) {
      const track = ALLOWED_TRACKS.has(String(msg.track)) ? String(msg.track) : 'behavioral';
      const level = ALLOWED_LEVELS.has(String(msg.level)) ? String(msg.level) : 'mid';
      const role = sanitizeText(msg.role, 80) || 'Software Engineer';
      const question = sanitizeText(msg.question, 600);
      const framework = sanitizeText(msg.framework, 60) || 'STAR Method';
      if (!question) return;

      const updatedInstruction = buildInterviewerInstruction({
        track,
        level,
        role,
        question,
        framework,
        rubricFocus: [],
      });

      try {
        if (typeof liveSession.sendContextUpdate === 'function') {
          liveSession.sendContextUpdate({ systemInstruction: updatedInstruction });
        }
        liveSession.sendClientContent({
          turns: [
            {
              role: 'user',
              parts: [
                {
                  text: `Let's move smoothly to the next question now. Please briefly transition and ask: "${question}"`,
                },
              ],
            },
          ],
          turnComplete: true,
        });
      } catch {
        // Ignore transient update errors
      }
      return;
    }

    if (type === 'stop') {
      cleanupSession();
      sendJson(clientWs, { type: 'closed' });
    }
  });

  clientWs.on('close', cleanupSession);
  clientWs.on('error', cleanupSession);
});

function resolveDistDir(): string {
  const sameLevel = path.resolve(__dirname, 'dist');
  if (fs.existsSync(path.join(sameLevel, 'index.html'))) return sameLevel;
  return path.resolve(__dirname, '../dist');
}

async function start() {
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = resolveDistDir();
    // Long-term immutable cache for Vite's content-hashed asset bundles
    app.use(
      '/assets',
      express.static(path.join(distPath, 'assets'), {
        immutable: true,
        maxAge: '1y',
      })
    );
    app.use(express.static(distPath, { maxAge: '1h' }));
    app.get('*', (_req: Request, res: Response) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    const dbStatus = isMongoConfigured() ? 'MongoDB Atlas configured' : 'MONGODB_URI pending';
    const googleStatus = getGoogleClientId() ? 'Google OAuth ready' : 'GOOGLE_CLIENT_ID pending';
    console.log(
      `Cadence API server listening on http://localhost:${PORT} (BYOK · ${dbStatus} · ${googleStatus})`
    );
  });

  let shuttingDown = false;
  const shutdown = async (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.log(`Received ${signal}; shutting down Cadence gracefully…`);
    clearInterval(heartbeatTimer);
    wss.clients.forEach((client) => {
      try {
        client.close(1001, 'Server restarting');
      } catch {
        // Ignore close errors
      }
    });
    server.close(async () => {
      await closeMongo();
      process.exit(0);
    });
    setTimeout(() => process.exit(0), 5000).unref();
  };

  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
