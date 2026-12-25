import type { FillerStat, SessionMetrics, TranscriptEntry } from '../types';

export const FILLER_PATTERNS: { label: string; regex: RegExp }[] = [
  { label: 'um', regex: /\bum+\b/gi },
  { label: 'uh', regex: /\buh+\b/gi },
  { label: 'er', regex: /\ber+\b/gi },
  { label: 'you know', regex: /\byou know\b/gi },
  { label: 'like', regex: /\blike\b/gi },
  { label: 'kind of', regex: /\bkind of\b/gi },
  { label: 'sort of', regex: /\bsort of\b/gi },
  { label: 'basically', regex: /\bbasically\b/gi },
  { label: 'actually', regex: /\bactually\b/gi },
  { label: 'literally', regex: /\bliterally\b/gi },
  { label: 'i mean', regex: /\bi mean\b/gi },
];

export const HIGHLIGHT_FILLER_REGEX =
  /(\b(?:um+|uh+|er+|like|basically|actually|literally)\b|\b(?:you know|kind of|sort of|i mean)\b)/gi;

export function countWords(text: string): number {
  const cleaned = text.trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function analyzeFillers(text: string): { total: number; stats: FillerStat[] } {
  const counts = new Map<string, number>();
  let total = 0;

  for (const { label, regex } of FILLER_PATTERNS) {
    regex.lastIndex = 0;
    const matches = text.match(regex);
    if (matches && matches.length > 0) {
      counts.set(label, matches.length);
      total += matches.length;
    }
  }

  const stats = Array.from(counts.entries())
    .map(([word, count]) => ({ word, count }))
    .sort((a, b) => b.count - a.count);

  return { total, stats };
}

export function computeSessionMetrics(
  transcript: TranscriptEntry[],
  durationSeconds: number,
  speakingSeconds: number
): SessionMetrics {
  const candidateText = transcript
    .filter((entry) => entry.speaker === 'candidate')
    .map((entry) => entry.text)
    .join(' ');

  const totalWords = countWords(candidateText);
  const effectiveSpeakingSeconds = Math.max(
    speakingSeconds,
    totalWords > 0 ? Math.max(4, Math.round(totalWords / 2.6)) : 0
  );
  const safeDuration = Math.max(durationSeconds, effectiveSpeakingSeconds, 1);

  const wpm =
    effectiveSpeakingSeconds > 0 && totalWords > 0
      ? Math.min(280, Math.round((totalWords / effectiveSpeakingSeconds) * 60))
      : 0;

  const { total: fillerCount, stats: topFillers } = analyzeFillers(candidateText);
  const fillerRatePerMin =
    effectiveSpeakingSeconds > 0
      ? Number(((fillerCount / effectiveSpeakingSeconds) * 60).toFixed(1))
      : 0;

  return {
    durationSeconds: safeDuration,
    speakingSeconds: effectiveSpeakingSeconds,
    totalWords,
    wpm,
    fillerCount,
    fillerRatePerMin,
    topFillers,
  };
}

export function classifyPace(wpm: number): {
  label: string;
  tone: 'neutral' | 'nominal' | 'warn' | 'alert';
  hint: string;
} {
  if (wpm === 0) {
    return {
      label: 'Waiting for speech',
      tone: 'neutral',
      hint: 'Target 125–155 words per minute',
    };
  }
  if (wpm < 110) {
    return {
      label: 'Measured pace',
      tone: 'warn',
      hint: 'Slightly slow — aim to keep momentum between points',
    };
  }
  if (wpm <= 160) {
    return {
      label: 'Balanced pace',
      tone: 'nominal',
      hint: 'Right inside the calm, persuasive cadence zone',
    };
  }
  if (wpm <= 185) {
    return {
      label: 'Slightly fast',
      tone: 'warn',
      hint: 'Insert a half-second pause after key takeaways',
    };
  }
  return {
    label: 'Rushing',
    tone: 'alert',
    hint: 'Slow down slightly so the interviewer absorbs nuance',
  };
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
