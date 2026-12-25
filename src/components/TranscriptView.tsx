import { useEffect, useRef } from 'react';
import { HIGHLIGHT_FILLER_REGEX, formatDuration } from '../lib/pacing';
import type { TranscriptEntry } from '../types';

interface TranscriptViewProps {
  entries: TranscriptEntry[];
  interimCandidate: string;
  interimInterviewer: string;
  sessionStartMs: number | null;
}

function renderHighlightedText(text: string) {
  const parts = text.split(HIGHLIGHT_FILLER_REGEX);
  return parts.map((part, idx) => {
    const isFiller = idx % 2 === 1;
    if (!isFiller) return <span key={idx}>{part}</span>;
    return (
      <mark
        key={idx}
        className="rounded bg-amber-100 px-1 py-0.5 text-amber-900 font-medium"
        title="Detected filler word"
      >
        {part}
      </mark>
    );
  });
}

export function TranscriptView({
  entries,
  interimCandidate,
  interimInterviewer,
  sessionStartMs,
}: TranscriptViewProps) {
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [entries.length, interimCandidate, interimInterviewer]);

  const isEmpty =
    entries.length === 0 && !interimCandidate.trim() && !interimInterviewer.trim();

  if (isEmpty) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center px-6 py-10 text-center">
        <p className="text-sm font-medium text-slate-600">
          Your live transcript will appear here
        </p>
        <p className="mt-1.5 max-w-xs text-xs leading-relaxed text-slate-400">
          Start a session to speak naturally. Cadence transcribes both sides and gently highlights filler words as you answer.
        </p>
      </div>
    );
  }

  return (
    <div className="cadence-scroll flex-1 space-y-4 overflow-y-auto px-5 py-4">
      {entries.map((entry) => {
        const elapsed =
          sessionStartMs !== null
            ? Math.max(0, Math.floor((entry.timestampMs - sessionStartMs) / 1000))
            : 0;
        const isInterviewer = entry.speaker === 'interviewer';
        return (
          <div key={entry.id} className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span
                className={
                  isInterviewer
                    ? 'font-semibold text-blue-700'
                    : 'font-semibold text-slate-800'
                }
              >
                {isInterviewer ? 'Interviewer' : 'You'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-[11px]">
                {formatDuration(elapsed)}
              </span>
              {!isInterviewer && (entry.fillerHits ?? 0) > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-amber-700 font-medium">
                    {entry.fillerHits} {entry.fillerHits === 1 ? 'filler' : 'fillers'}
                  </span>
                </>
              )}
            </div>
            <p
              className={`text-sm leading-relaxed ${
                isInterviewer ? 'text-slate-600' : 'text-slate-900'
              }`}
            >
              {isInterviewer ? entry.text : renderHighlightedText(entry.text)}
            </p>
          </div>
        );
      })}

      {interimInterviewer.trim() && (
        <div className="space-y-1 opacity-85">
          <div className="flex items-center gap-2 text-xs text-blue-700">
            <span className="font-semibold">Interviewer</span>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">Speaking…</span>
          </div>
          <p className="text-sm leading-relaxed text-slate-600">{interimInterviewer}</p>
        </div>
      )}

      {interimCandidate.trim() && (
        <div className="space-y-1 opacity-90">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">You</span>
            <span aria-hidden="true">·</span>
            <span className="text-emerald-700">Listening…</span>
          </div>
          <p className="text-sm leading-relaxed text-slate-800">
            {renderHighlightedText(interimCandidate)}
          </p>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
