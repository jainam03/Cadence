import type {
  ExperienceLevel,
  InterviewLoop,
  InterviewQuestion,
  InterviewTrack,
  SavedSession,
  TailoredPrepSession,
  VoiceOption,
} from '../types';
import { apiUrl, IS_CROSS_ORIGIN_API } from './config';

const CROSS_ORIGIN_TOKEN_KEY = 'cadence_auth_token_xorigin';

export interface WorkspaceUser {
  id: string;
  email: string;
  displayName: string;
  authProviders: ('email' | 'google')[];
  pictureUrl?: string | null;
  createdAt: string;
  lastLoginAt: string;
}

export interface WorkspacePreferences {
  track: InterviewTrack;
  level: ExperienceLevel;
  role: string;
  voiceName: VoiceOption['id'];
}

export interface WorkspaceBundle {
  user: WorkspaceUser;
  preferences: WorkspacePreferences;
  sessions: SavedSession[];
  customQuestions: InterviewQuestion[];
  tailoredPreps: TailoredPrepSession[];
  loops?: InterviewLoop[];
  sessionToken?: string;
}

export interface AuthConfig {
  dbConfigured: boolean;
  googleClientId: string | null;
}

export class ApiError extends Error {
  status: number;
  code?: string;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }
}

function getCrossOriginToken(): string | null {
  if (!IS_CROSS_ORIGIN_API) return null;
  try {
    return window.sessionStorage.getItem(CROSS_ORIGIN_TOKEN_KEY);
  } catch {
    return null;
  }
}

function setCrossOriginToken(token: string | null): void {
  if (!IS_CROSS_ORIGIN_API) return;
  try {
    if (token) {
      window.sessionStorage.setItem(CROSS_ORIGIN_TOKEN_KEY, token);
    } else {
      window.sessionStorage.removeItem(CROSS_ORIGIN_TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const bearer = getCrossOriginToken();
  const res = await fetch(apiUrl(path), {
    credentials: 'include',
    ...init,
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      ...(init.headers ?? {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(
      typeof data?.error === 'string' ? data.error : 'Unable to reach workspace API.',
      res.status,
      typeof data?.code === 'string' ? data.code : undefined
    );
  }
  return data as T;
}

function captureSessionToken(bundle: WorkspaceBundle): WorkspaceBundle {
  if (bundle.sessionToken) {
    setCrossOriginToken(bundle.sessionToken);
  }
  return bundle;
}

export function fetchAuthConfig(): Promise<AuthConfig> {
  return requestJson<AuthConfig>('/api/auth/config');
}

export function fetchCurrentUser(): Promise<WorkspaceBundle> {
  return requestJson<WorkspaceBundle>('/api/auth/me');
}

export async function registerAccountApi(payload: {
  email: string;
  password: string;
  displayName: string;
}): Promise<WorkspaceBundle> {
  const bundle = await requestJson<WorkspaceBundle>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return captureSessionToken(bundle);
}

export async function loginAccountApi(payload: {
  email: string;
  password: string;
}): Promise<WorkspaceBundle> {
  const bundle = await requestJson<WorkspaceBundle>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  return captureSessionToken(bundle);
}

export async function loginWithGoogleApi(idToken: string): Promise<WorkspaceBundle> {
  const bundle = await requestJson<WorkspaceBundle>('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify({ idToken }),
  });
  return captureSessionToken(bundle);
}

export async function logoutAccountApi(): Promise<{ ok: boolean }> {
  try {
    return await requestJson<{ ok: boolean }>('/api/auth/logout', {
      method: 'POST',
    });
  } finally {
    setCrossOriginToken(null);
  }
}

export function savePreferencesToServer(
  preferences: WorkspacePreferences
): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/data/preferences', {
    method: 'PUT',
    body: JSON.stringify(preferences),
  });
}

export function saveSessionToServer(session: SavedSession): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/data/sessions', {
    method: 'POST',
    body: JSON.stringify({ session }),
  });
}

export function fetchSessionDetail(id: string): Promise<{ session: SavedSession }> {
  return requestJson<{ session: SavedSession }>(
    `/api/data/sessions/${encodeURIComponent(id)}`
  );
}

export function deleteSessionFromServer(id: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(`/api/data/sessions/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function saveLoopToServer(loop: InterviewLoop): Promise<{ ok: boolean; id: string }> {
  return requestJson<{ ok: boolean; id: string }>('/api/data/loops', {
    method: 'POST',
    body: JSON.stringify({ loop }),
  });
}

export function deleteLoopFromServer(id: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(`/api/data/loops/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function saveCustomQuestionToServer(
  question: InterviewQuestion
): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/data/custom-questions', {
    method: 'POST',
    body: JSON.stringify({ question }),
  });
}

export function saveTailoredPrepToServer(
  prep: TailoredPrepSession
): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>('/api/data/tailored-preps', {
    method: 'POST',
    body: JSON.stringify({ prep }),
  });
}

export function deleteTailoredPrepFromServer(id: string): Promise<{ ok: boolean }> {
  return requestJson<{ ok: boolean }>(`/api/data/tailored-preps/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function importLegacyDataToServer(payload: {
  sessions: SavedSession[];
  customQuestions: InterviewQuestion[];
  tailoredPreps: TailoredPrepSession[];
}): Promise<WorkspaceBundle> {
  return requestJson<WorkspaceBundle>('/api/data/import', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}
