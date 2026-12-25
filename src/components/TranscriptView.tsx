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
        className="rounded-sm bg-amber-100 px-1 py-0.5 text-amber-900 font-medium"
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
        <p className="text-sm font-medium text-slate-700">
          Transcript appears once you start
        </p>
        <p className="mt-1.5 max-w-[230px] text-xs leading-relaxed text-slate-500">
          Both sides are transcribed live with filler words marked inline.
        </p>
      </div>
    );
  }

  return (
    <div className="cadence-scroll flex-1 divide-y divide-slate-200 overflow-y-auto px-5 py-2">
      {entries.map((entry) => {
        const elapsed =
          sessionStartMs !== null
            ? Math.max(0, Math.floor((entry.timestampMs - sessionStartMs) / 1000))
            : 0;
        const isInterviewer = entry.speaker === 'interviewer';
        return (
          <div
            key={entry.id}
            className="space-y-1 py-3.5"
          >
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span
                className={
                  isInterviewer
                    ? 'font-medium text-slate-700'
                    : 'font-semibold text-slate-950'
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
                  <span className="font-mono text-[11px] font-medium text-amber-800">
                    {entry.fillerHits} {entry.fillerHits === 1 ? 'filler' : 'fillers'}
                  </span>
                </>
              )}
            </div>
            <p
              className={`border-l-2 pl-3 text-sm leading-relaxed ${
                isInterviewer
                  ? 'border-slate-300 text-slate-600'
                  : 'border-[#0F6E7E] text-slate-900'
              }`}
            >
              {isInterviewer ? entry.text : renderHighlightedText(entry.text)}
            </p>
          </div>
        );
      })}

      {interimInterviewer.trim() && (
        <div className="space-y-1 py-3.5">
          <p className="text-xs font-medium text-slate-500">Interviewer…</p>
          <p className="border-l-2 border-dashed border-slate-300 pl-3 text-sm leading-relaxed text-slate-600">
            {interimInterviewer}
          </p>
        </div>
      )}

      {interimCandidate.trim() && (
        <div className="space-y-1 py-3.5">
          <p className="text-xs font-semibold text-slate-800">You…</p>
          <p className="border-l-2 border-dashed border-[#0F6E7E] pl-3 text-sm leading-relaxed text-slate-800">
            {renderHighlightedText(interimCandidate)}
          </p>
        </div>
      )}

      <div ref={bottomRef} />
    </div>
  );
}
