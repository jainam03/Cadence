import crypto from 'crypto';
import { MongoClient, type Collection, type Db } from 'mongodb';

export type AuthProvider = 'email' | 'google';

export interface DbUser {
  id: string;
  email: string;
  displayName: string;
  authProviders: AuthProvider[];
  pictureUrl?: string | null;
  createdAt: string;
  lastLoginAt: string;
}

interface UserDoc extends DbUser {
  googleSub?: string;
  passwordHash?: string;
  passwordSalt?: string;
}

export interface DbPreferences {
  track: string;
  level: string;
  role: string;
  voiceName: string;
}

interface PreferenceDoc extends DbPreferences {
  userId: string;
  updatedAt: string;
}

interface RecordDoc {
  id: string;
  userId: string;
  createdAt: string;
  payload: Record<string, unknown>;
}

export class MongoNotConfiguredError extends Error {
  constructor() {
    super(
      'Database is not configured yet. Add MONGODB_URI to your environment variables to connect your MongoDB Atlas cluster.'
    );
    this.name = 'MongoNotConfiguredError';
  }
}

let clientPromise: Promise<MongoClient> | null = null;
let indexInitPromise: Promise<void> | null = null;

export function isMongoConfigured(): boolean {
  const uri = process.env.MONGODB_URI?.trim();
  return Boolean(uri && (uri.startsWith('mongodb://') || uri.startsWith('mongodb+srv://')));
}

function getDbName(): string {
  const configured = process.env.MONGODB_DB_NAME?.trim();
  if (configured) return configured;
  return 'cadence';
}

export async function getMongoDb(): Promise<Db> {
  if (!isMongoConfigured()) {
    throw new MongoNotConfiguredError();
  }

  if (!clientPromise) {
    const uri = process.env.MONGODB_URI!.trim();
    const client = new MongoClient(uri, {
      maxPoolSize: 10,
      minPoolSize: 0,
      serverSelectionTimeoutMS: 8000,
    });
    clientPromise = client.connect().catch((err) => {
      clientPromise = null;
      throw err;
    });
  }

  const client = await clientPromise;
  const db = client.db(getDbName());

  if (!indexInitPromise) {
    indexInitPromise = Promise.all([
      db.collection<UserDoc>('users').createIndex({ id: 1 }, { unique: true }),
      db.collection<UserDoc>('users').createIndex({ email: 1 }, { unique: true }),
      db
        .collection<UserDoc>('users')
        .createIndex({ googleSub: 1 }, { unique: true, sparse: true }),
      db
        .collection<PreferenceDoc>('user_preferences')
        .createIndex({ userId: 1 }, { unique: true }),
      db
        .collection<RecordDoc>('interview_sessions')
        .createIndex({ id: 1 }, { unique: true }),
      db
        .collection<RecordDoc>('interview_sessions')
        .createIndex({ userId: 1, createdAt: -1 }),
      db
        .collection<RecordDoc>('custom_questions')
        .createIndex({ id: 1 }, { unique: true }),
      db
        .collection<RecordDoc>('custom_questions')
        .createIndex({ userId: 1, createdAt: -1 }),
      db
        .collection<RecordDoc>('tailored_preps')
        .createIndex({ id: 1 }, { unique: true }),
      db
        .collection<RecordDoc>('tailored_preps')
        .createIndex({ userId: 1, createdAt: -1 }),
      db
        .collection<RecordDoc>('interview_loops')
        .createIndex({ id: 1 }, { unique: true }),
      db
        .collection<RecordDoc>('interview_loops')
        .createIndex({ userId: 1, createdAt: -1 }),
    ])
      .then(() => undefined)
      .catch((err) => {
        indexInitPromise = null;
        console.error(
          'MongoDB index creation warning:',
          err instanceof Error ? err.message : 'unknown error'
        );
      });
  }

  await indexInitPromise;
  return db;
}

export async function pingMongo(): Promise<boolean> {
  if (!isMongoConfigured()) return false;
  try {
    const db = await getMongoDb();
    await db.command({ ping: 1 });
    return true;
  } catch {
    return false;
  }
}

export async function closeMongo(): Promise<void> {
  if (!clientPromise) return;
  try {
    const client = await clientPromise;
    await client.close();
  } catch {
    // Ignore close errors during shutdown
  } finally {
    clientPromise = null;
  }
}

function toPublicUser(doc: UserDoc | null): DbUser | null {
  if (!doc) return null;
  return {
    id: doc.id,
    email: doc.email,
    displayName: doc.displayName,
    authProviders: Array.isArray(doc.authProviders) ? doc.authProviders : ['email'],
    pictureUrl: doc.pictureUrl ?? null,
    createdAt: doc.createdAt,
    lastLoginAt: doc.lastLoginAt,
  };
}

async function usersCol(): Promise<Collection<UserDoc>> {
  const db = await getMongoDb();
  return db.collection<UserDoc>('users');
}

async function prefsCol(): Promise<Collection<PreferenceDoc>> {
  const db = await getMongoDb();
  return db.collection<PreferenceDoc>('user_preferences');
}

async function recordsCol(
  name: 'interview_sessions' | 'custom_questions' | 'tailored_preps' | 'interview_loops'
): Promise<Collection<RecordDoc>> {
  const db = await getMongoDb();
  return db.collection<RecordDoc>(name);
}

export async function findUserById(id: string): Promise<DbUser | null> {
  const col = await usersCol();
  const doc = await col.findOne({ id });
  return toPublicUser(doc);
}

export async function findUserAuthDocByEmail(email: string): Promise<UserDoc | null> {
  const col = await usersCol();
  return col.findOne({ email: email.trim().toLowerCase() });
}

export async function createEmailUser(params: {
  email: string;
  displayName: string;
  passwordHash: string;
  passwordSalt: string;
}): Promise<{ ok: true; user: DbUser } | { ok: false; status: number; error: string }> {
  const col = await usersCol();
  const email = params.email.trim().toLowerCase();
  const existing = await col.findOne({ email });
  if (existing) {
    if (existing.authProviders?.includes('google') && !existing.passwordHash) {
      return {
        ok: false,
        status: 409,
        error: 'This email is already linked to Google Sign-In. Please continue with Google.',
      };
    }
    return {
      ok: false,
      status: 409,
      error: 'An account with this email already exists. Try signing in instead.',
    };
  }

  const now = new Date().toISOString();
  const doc: UserDoc = {
    id: `usr-${crypto.randomUUID()}`,
    email,
    displayName: params.displayName.trim() || 'Candidate',
    authProviders: ['email'],
    passwordHash: params.passwordHash,
    passwordSalt: params.passwordSalt,
    pictureUrl: null,
    createdAt: now,
    lastLoginAt: now,
  };

  await col.insertOne(doc);
  await saveUserPreferences(doc.id, {
    track: 'behavioral',
    level: 'mid',
    role: 'Software Engineer',
    voiceName: 'Zephyr',
  });

  return { ok: true, user: toPublicUser(doc)! };
}

export async function upsertGoogleUser(params: {
  googleSub: string;
  email: string;
  displayName: string;
  pictureUrl?: string | null;
}): Promise<DbUser> {
  const col = await usersCol();
  const email = params.email.trim().toLowerCase();
  const now = new Date().toISOString();

  const bySub = await col.findOne({ googleSub: params.googleSub });
  if (bySub) {
    await col.updateOne(
      { id: bySub.id },
      {
        $set: {
          displayName: params.displayName || bySub.displayName,
          pictureUrl: params.pictureUrl ?? bySub.pictureUrl ?? null,
          lastLoginAt: now,
        },
      }
    );
    const updated = await col.findOne({ id: bySub.id });
    return toPublicUser(updated)!;
  }

  // Link Google Sign-In to an existing verified email account seamlessly
  const byEmail = await col.findOne({ email });
  if (byEmail) {
    const providers = Array.from(
      new Set<AuthProvider>([...(byEmail.authProviders ?? ['email']), 'google'])
    );
    await col.updateOne(
      { id: byEmail.id },
      {
        $set: {
          googleSub: params.googleSub,
          authProviders: providers,
          pictureUrl: params.pictureUrl ?? byEmail.pictureUrl ?? null,
          lastLoginAt: now,
        },
      }
    );
    const updated = await col.findOne({ id: byEmail.id });
    return toPublicUser(updated)!;
  }

  const doc: UserDoc = {
    id: `usr-${crypto.randomUUID()}`,
    email,
    displayName: params.displayName.trim() || email.split('@')[0] || 'Candidate',
    authProviders: ['google'],
    googleSub: params.googleSub,
    pictureUrl: params.pictureUrl ?? null,
    createdAt: now,
    lastLoginAt: now,
  };

  await col.insertOne(doc);
  await saveUserPreferences(doc.id, {
    track: 'behavioral',
    level: 'mid',
    role: 'Software Engineer',
    voiceName: 'Zephyr',
  });

  return toPublicUser(doc)!;
}

export async function touchUserLogin(userId: string): Promise<void> {
  const col = await usersCol();
  await col.updateOne({ id: userId }, { $set: { lastLoginAt: new Date().toISOString() } });
}

export async function getUserPreferences(userId: string): Promise<DbPreferences> {
  const col = await prefsCol();
  const doc = await col.findOne({ userId });
  return {
    track: typeof doc?.track === 'string' ? doc.track : 'behavioral',
    level: typeof doc?.level === 'string' ? doc.level : 'mid',
    role: typeof doc?.role === 'string' ? doc.role : 'Software Engineer',
    voiceName: typeof doc?.voiceName === 'string' ? doc.voiceName : 'Zephyr',
  };
}

export async function saveUserPreferences(
  userId: string,
  prefs: DbPreferences
): Promise<void> {
  const col = await prefsCol();
  await col.updateOne(
    { userId },
    {
      $set: {
        track: prefs.track,
        level: prefs.level,
        role: prefs.role,
        voiceName: prefs.voiceName,
        updatedAt: new Date().toISOString(),
      },
      $setOnInsert: { userId },
    },
    { upsert: true }
  );
}

async function listRecords(
  collection: 'interview_sessions' | 'custom_questions' | 'tailored_preps' | 'interview_loops',
  userId: string,
  limit: number
): Promise<Record<string, unknown>[]> {
  const col = await recordsCol(collection);
  const docs = await col
    .find({ userId })
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();
  return docs.map((d) => d.payload);
}

async function listSessionSummaries(
  userId: string,
  limit: number
): Promise<Record<string, unknown>[]> {
  const col = await recordsCol('interview_sessions');
  const docs = await col
    .find(
      { userId },
      {
        projection: {
          _id: 0,
          'payload.id': 1,
          'payload.createdAt': 1,
          'payload.track': 1,
          'payload.level': 1,
          'payload.role': 1,
          'payload.voiceName': 1,
          'payload.loopId': 1,
          'payload.roundIndex': 1,
          'payload.question.id': 1,
          'payload.question.track': 1,
          'payload.question.level': 1,
          'payload.question.category': 1,
          'payload.question.title': 1,
          'payload.question.prompt': 1,
          'payload.question.framework': 1,
          'payload.question.targetSeconds': 1,
          'payload.metrics': 1,
          'payload.report.overallScore': 1,
          'payload.report.readinessLabel': 1,
          'payload.report.executiveSummary': 1,
          'payload.report.dimensionScores': 1,
          'payload.report.pacingAnalysis.assessment': 1,
        },
      }
    )
    .sort({ createdAt: -1 })
    .limit(limit)
    .toArray();

  return docs.map((d) => {
    const p = (d.payload ?? {}) as Record<string, unknown>;
    const report = (p.report ?? {}) as Record<string, unknown>;
    return {
      ...p,
      transcript: [],
      report: {
        ...report,
        frameworkBreakdown: [],
        strengths: [],
        improvements: [],
        rewrittenAnswer: '',
        suggestedFollowUp: '',
      },
      isSummaryOnly: true,
    };
  });
}

export async function getUserBundle(userId: string) {
  const [preferences, sessions, customQuestions, tailoredPreps, loops] = await Promise.all([
    getUserPreferences(userId),
    listSessionSummaries(userId, 100),
    listRecords('custom_questions', userId, 60),
    listRecords('tailored_preps', userId, 20),
    listRecords('interview_loops', userId, 40),
  ]);
  return { preferences, sessions, customQuestions, tailoredPreps, loops };
}

export async function getInterviewSessionById(
  userId: string,
  id: string
): Promise<Record<string, unknown> | null> {
  const col = await recordsCol('interview_sessions');
  const doc = await col.findOne({ id, userId }, { projection: { _id: 0, payload: 1 } });
  return doc ? doc.payload : null;
}

async function upsertScopedRecord(
  collection: 'interview_sessions' | 'custom_questions' | 'tailored_preps' | 'interview_loops',
  userId: string,
  id: string,
  createdAt: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  const col = await recordsCol(collection);
  try {
    // Single-trip atomic upsert: the unique index on { id } rejects cross-user overwrites with code 11000
    await col.updateOne(
      { id, userId },
      {
        $set: { payload },
        $setOnInsert: { id, userId, createdAt },
      },
      { upsert: true }
    );
    return true;
  } catch (err: unknown) {
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code?: number }).code === 11000
    ) {
      return false;
    }
    throw err;
  }
}

export function upsertInterviewSession(
  userId: string,
  id: string,
  createdAt: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  return upsertScopedRecord('interview_sessions', userId, id, createdAt, payload);
}

export async function deleteInterviewSession(
  userId: string,
  id: string
): Promise<boolean> {
  const col = await recordsCol('interview_sessions');
  const res = await col.deleteOne({ id, userId });
  return res.deletedCount > 0;
}

export function upsertCustomQuestion(
  userId: string,
  id: string,
  createdAt: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  return upsertScopedRecord('custom_questions', userId, id, createdAt, payload);
}

export function upsertTailoredPrep(
  userId: string,
  id: string,
  createdAt: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  return upsertScopedRecord('tailored_preps', userId, id, createdAt, payload);
}

export async function deleteTailoredPrep(userId: string, id: string): Promise<boolean> {
  const col = await recordsCol('tailored_preps');
  const res = await col.deleteOne({ id, userId });
  return res.deletedCount > 0;
}

export function upsertInterviewLoop(
  userId: string,
  id: string,
  createdAt: string,
  payload: Record<string, unknown>
): Promise<boolean> {
  return upsertScopedRecord('interview_loops', userId, id, createdAt, payload);
}

export async function deleteInterviewLoop(userId: string, id: string): Promise<boolean> {
  const col = await recordsCol('interview_loops');
  const res = await col.deleteOne({ id, userId });
  return res.deletedCount > 0;
}
