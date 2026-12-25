import { apiUrl } from './config';

const KEY_STORAGE_NAME = 'cadence_gemini_api_key';

export type StoredKeyState = {
  key: string;
  remember: boolean;
};

export function loadStoredApiKey(): StoredKeyState | null {
  try {
    const localVal = window.localStorage.getItem(KEY_STORAGE_NAME)?.trim();
    if (localVal) return { key: localVal, remember: true };
    const sessionVal = window.sessionStorage.getItem(KEY_STORAGE_NAME)?.trim();
    if (sessionVal) return { key: sessionVal, remember: false };
    return null;
  } catch {
    return null;
  }
}

export function saveStoredApiKey(rawKey: string, remember: boolean): void {
  const key = rawKey.trim();
  try {
    window.localStorage.removeItem(KEY_STORAGE_NAME);
    window.sessionStorage.removeItem(KEY_STORAGE_NAME);
    if (!key) return;
    if (remember) {
      window.localStorage.setItem(KEY_STORAGE_NAME, key);
    } else {
      window.sessionStorage.setItem(KEY_STORAGE_NAME, key);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

export function clearStoredApiKey(): void {
  try {
    window.localStorage.removeItem(KEY_STORAGE_NAME);
    window.sessionStorage.removeItem(KEY_STORAGE_NAME);
  } catch {
    // Ignore storage errors
  }
}

export function maskApiKey(key: string): string {
  const trimmed = key.trim();
  if (trimmed.length <= 10) return '••••••••';
  return `${trimmed.slice(0, 6)}••••••${trimmed.slice(-4)}`;
}

export async function verifyGeminiApiKey(
  rawKey: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const key = rawKey.trim();
  if (key.length < 16 || /\s/.test(key)) {
    return { ok: false, error: 'Please paste a valid Gemini API key without spaces.' };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 10000);

  try {
    const response = await fetch(apiUrl('/api/verify-key'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-gemini-api-key': key,
      },
      signal: controller.signal,
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok || !data.valid) {
      return {
        ok: false,
        error: data.error || 'Could not verify this Gemini API key.',
      };
    }
    return { ok: true };
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      return {
        ok: false,
        error: 'Verification timed out. Check your connection and try again.',
      };
    }
    return {
      ok: false,
      error: 'Unable to reach the server to verify your key. Please try again.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
