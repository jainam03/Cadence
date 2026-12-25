import { jsPDF } from 'jspdf';
import { LEVEL_LABELS, TRACK_LABELS } from '../data/questions';
import { formatDuration } from './pacing';
import type { InterviewLoop, SavedSession } from '../types';

const PAGE_W = 210; // A4 width mm
const PAGE_H = 297; // A4 height mm
const MARGIN = 18;
const CONTENT_W = PAGE_W - MARGIN * 2;
const BOTTOM_LIMIT = PAGE_H - 18;

const COLORS = {
  ink: [15, 23, 42] as [number, number, number],
  slate: [71, 85, 105] as [number, number, number],
  muted: [100, 116, 139] as [number, number, number],
  border: [226, 232, 240] as [number, number, number],
  surface: [248, 250, 252] as [number, number, number],
  blue: [29, 78, 216] as [number, number, number],
  emerald: [5, 150, 105] as [number, number, number],
  emeraldSoft: [209, 250, 229] as [number, number, number],
  amber: [217, 119, 6] as [number, number, number],
  red: [220, 38, 38] as [number, number, number],
};

function sanitizeFileSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48) || 'session'
  );
}

export function downloadSessionPdf(session: SavedSession): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  const { report, metrics, question } = session;
  let y = MARGIN;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > BOTTOM_LIMIT) {
      doc.addPage();
      y = MARGIN;
    }
  };

  const drawRule = () => {
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.25);
    doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  };

  const writeWrapped = (
    text: string,
    x: number,
    maxWidth: number,
    lineHeight: number,
    fontSize: number,
    color: [number, number, number],
    fontStyle: 'normal' | 'bold' | 'italic' = 'normal'
  ) => {
    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text || '', maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight + 1);
      doc.text(line, x, y);
      y += lineHeight;
    }
  };

  // Header brand stripe
  doc.setFillColor(...COLORS.blue);
  doc.rect(0, 0, PAGE_W, 3.2, 'F');

  // Brand + metadata row
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...COLORS.ink);
  doc.text('Cadence', MARGIN, y + 3);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.muted);
  const dateLabel = new Date(session.createdAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  doc.text(`Interview Feedback Report  ·  ${dateLabel}`, PAGE_W - MARGIN, y + 3, {
    align: 'right',
  });

  y += 10;
  drawRule();
  y += 8;

  // Title + Score block
  const scoreBoxW = 42;
  const titleW = CONTENT_W - scoreBoxW - 6;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.muted);
  doc.text(
    `${TRACK_LABELS[session.track]}  ·  ${LEVEL_LABELS[session.level]}  ·  ${session.role}`,
    MARGIN,
    y
  );

  // Overall Score Box (right aligned)
  const boxX = PAGE_W - MARGIN - scoreBoxW;
  const boxY = y - 4;
  doc.setFillColor(...COLORS.surface);
  doc.setDrawColor(...COLORS.border);
  doc.roundedRect(boxX, boxY, scoreBoxW, 24, 2.5, 2.5, 'FD');
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.muted);
  doc.text('OVERALL SCORE', boxX + scoreBoxW / 2, boxY + 6, { align: 'center' });
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.setTextColor(...COLORS.ink);
  doc.text(`${report.overallScore}`, boxX + scoreBoxW / 2 - 4, boxY + 15.5, {
    align: 'right',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.muted);
  doc.text('/100', boxX + scoreBoxW / 2 - 3, boxY + 15.5);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.blue);
  doc.text(report.readinessLabel, boxX + scoreBoxW / 2, boxY + 21, {
    align: 'center',
  });

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(...COLORS.ink);
  const titleLines = doc.splitTextToSize(question.title, titleW) as string[];
  for (const line of titleLines) {
    doc.text(line, MARGIN, y);
    y += 6.2;
  }

  y = Math.max(y + 1, boxY + 27);

  // Executive Summary
  writeWrapped(report.executiveSummary, MARGIN, CONTENT_W, 4.7, 9.5, COLORS.slate);
  y += 4;

  // Measured Metrics Grid (4 cards)
  ensureSpace(22);
  const gap = 3;
  const cardW = (CONTENT_W - gap * 3) / 4;
  const statItems = [
    {
      label: 'CADENCE',
      value: metrics.wpm > 0 ? `${metrics.wpm} WPM` : 'N/A',
      sub: report.pacingAnalysis.assessment,
    },
    {
      label: 'FILLER WORDS',
      value: `${metrics.fillerCount}`,
      sub: `${metrics.fillerRatePerMin} per min`,
    },
    {
      label: 'SPEAKING TIME',
      value: formatDuration(metrics.speakingSeconds),
      sub: `of ${formatDuration(metrics.durationSeconds)} total`,
    },
    {
      label: 'WORDS SPOKEN',
      value: `${metrics.totalWords}`,
      sub: `Target ~${Math.round((question.targetSeconds / 60) * 140)}`,
    },
  ];

  statItems.forEach((item, idx) => {
    const x = MARGIN + idx * (cardW + gap);
    doc.setFillColor(...COLORS.surface);
    doc.setDrawColor(...COLORS.border);
    doc.roundedRect(x, y, cardW, 18, 2, 2, 'FD');
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.8);
    doc.setTextColor(...COLORS.muted);
    doc.text(item.label, x + 3.5, y + 5.2);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...COLORS.ink);
    doc.text(item.value, x + 3.5, y + 11.4);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...COLORS.muted);
    doc.text(item.sub, x + 3.5, y + 15.5);
  });
  y += 24;

  // Question Prompt Box
  ensureSpace(20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.muted);
  doc.text('QUESTION ASKED', MARGIN, y);
  y += 4.5;
  writeWrapped(question.prompt, MARGIN, CONTENT_W, 4.5, 9.2, COLORS.ink, 'italic');
  y += 4;
  drawRule();
  y += 7;

  // Rubric Dimensions
  ensureSpace(18);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.ink);
  doc.text('Rubric Dimensions', MARGIN, y);
  y += 6;

  const dimensions = [
    { label: 'Clarity', data: report.dimensionScores.clarity },
    { label: 'Structure', data: report.dimensionScores.structure },
    { label: 'Pacing', data: report.dimensionScores.pacing },
    { label: 'Technical & Content Depth', data: report.dimensionScores.depth },
  ];

  for (const dim of dimensions) {
    ensureSpace(20);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.ink);
    doc.text(dim.label, MARGIN, y);

    const ratingCol =
      dim.data.rating === 'Strong'
        ? COLORS.emerald
        : dim.data.rating === 'Balanced'
          ? COLORS.blue
          : COLORS.amber;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...ratingCol);
    doc.text(`${dim.data.rating}  ·  ${dim.data.score}/100`, PAGE_W - MARGIN, y, {
      align: 'right',
    });

    y += 2.2;
    doc.setFillColor(241, 245, 249);
    doc.roundedRect(MARGIN, y, CONTENT_W, 2.6, 1.3, 1.3, 'F');
    doc.setFillColor(...ratingCol);
    const fillW = Math.max(2, (Math.max(0, Math.min(100, dim.data.score)) / 100) * CONTENT_W);
    doc.roundedRect(MARGIN, y, fillW, 2.6, 1.3, 1.3, 'F');

    y += 6;
    writeWrapped(dim.data.evidence, MARGIN, CONTENT_W, 4.1, 8.6, COLORS.slate);
    y += 3.5;
  }

  y += 2;
  drawRule();
  y += 7;

  // Pacing Diagnostic Vector Bar
  ensureSpace(34);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.ink);
  doc.text(`Pacing Diagnostic · ${report.pacingAnalysis.assessment}`, MARGIN, y);
  y += 6;

  // Bar 80-220 WPM
  const barY = y;
  const minWpm = 80;
  const maxWpm = 220;
  doc.setFillColor(241, 245, 249);
  doc.roundedRect(MARGIN, barY, CONTENT_W, 4, 2, 2, 'F');
  const optStart = ((125 - minWpm) / (maxWpm - minWpm)) * CONTENT_W;
  const optWidth = ((155 - 125) / (maxWpm - minWpm)) * CONTENT_W;
  doc.setFillColor(...COLORS.emeraldSoft);
  doc.roundedRect(MARGIN + optStart, barY, optWidth, 4, 2, 2, 'F');

  if (metrics.wpm > 0) {
    const clamped = Math.max(minWpm, Math.min(maxWpm, metrics.wpm));
    const markerX = MARGIN + ((clamped - minWpm) / (maxWpm - minWpm)) * CONTENT_W;
    doc.setFillColor(...COLORS.ink);
    doc.rect(markerX - 0.8, barY - 1.2, 1.6, 6.4, 'F');
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.muted);
  doc.text('80 WPM', MARGIN, barY + 7.5);
  doc.setTextColor(...COLORS.emerald);
  doc.text('125–155 optimal', MARGIN + optStart + optWidth / 2, barY + 7.5, {
    align: 'center',
  });
  doc.setTextColor(...COLORS.muted);
  doc.text('220 WPM', PAGE_W - MARGIN, barY + 7.5, { align: 'right' });

  y = barY + 12;
  writeWrapped(`Cadence: ${report.pacingAnalysis.wpmFeedback}`, MARGIN, CONTENT_W, 4.2, 8.8, COLORS.slate);
  y += 1.5;
  writeWrapped(`Fillers: ${report.pacingAnalysis.fillerFeedback}`, MARGIN, CONTENT_W, 4.2, 8.8, COLORS.slate);
  y += 1.5;
  writeWrapped(`Pause Guidance: ${report.pacingAnalysis.pauseGuidance}`, MARGIN, CONTENT_W, 4.2, 8.8, COLORS.slate);
  y += 4;
  drawRule();
  y += 7;

  // Framework Checklist
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.ink);
  doc.text(`Structure Checklist · ${question.framework}`, MARGIN, y);
  y += 6;

  for (const pillar of report.frameworkBreakdown) {
    ensureSpace(14);
    const statusColor =
      pillar.status === 'Complete'
        ? COLORS.emerald
        : pillar.status === 'Partial'
          ? COLORS.amber
          : COLORS.red;

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.8);
    doc.setTextColor(...COLORS.ink);
    doc.text(pillar.pillar, MARGIN, y);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.8);
    doc.setTextColor(...statusColor);
    doc.text(pillar.status.toUpperCase(), PAGE_W - MARGIN, y, { align: 'right' });

    y += 4.1;
    writeWrapped(pillar.note, MARGIN, CONTENT_W, 4.0, 8.5, COLORS.slate);
    y += 2.5;
  }

  y += 2;
  drawRule();
  y += 7;

  // Strengths & Priority Improvements
  ensureSpace(24);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.ink);
  doc.text('What Worked Well', MARGIN, y);
  y += 5.5;
  report.strengths.forEach((s, i) => {
    writeWrapped(`${i + 1}.  ${s}`, MARGIN, CONTENT_W, 4.3, 8.8, COLORS.slate);
    y += 1.5;
  });

  y += 4;
  ensureSpace(20);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.ink);
  doc.text('Highest-Leverage Next Steps', MARGIN, y);
  y += 5.5;
  report.improvements.forEach((item, i) => {
    writeWrapped(`${i + 1}.  ${item}`, MARGIN, CONTENT_W, 4.3, 8.8, COLORS.slate);
    y += 1.5;
  });

  y += 4;
  drawRule();
  y += 7;

  // Model Rewrite
  ensureSpace(26);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.ink);
  doc.text('Tighter Model Rewrite', MARGIN, y);
  y += 5.5;
  writeWrapped(report.rewrittenAnswer, MARGIN, CONTENT_W, 4.5, 9.0, COLORS.ink);

  y += 5;
  ensureSpace(16);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.blue);
  doc.text('RECOMMENDED FOLLOW-UP', MARGIN, y);
  y += 4.5;
  writeWrapped(report.suggestedFollowUp, MARGIN, CONTENT_W, 4.3, 9.0, COLORS.slate, 'italic');

  // Optional condensed transcript section on a fresh page if substantive
  if (session.transcript.length > 0) {
    doc.addPage();
    y = MARGIN;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(...COLORS.ink);
    doc.text('Session Transcript', MARGIN, y);
    y += 6;
    drawRule();
    y += 6;

    for (const entry of session.transcript) {
      ensureSpace(12);
      const isInterviewer = entry.speaker === 'interviewer';
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8);
      doc.setTextColor(...(isInterviewer ? COLORS.blue : COLORS.ink));
      doc.text(isInterviewer ? 'INTERVIEWER' : 'CANDIDATE', MARGIN, y);
      y += 4;
      writeWrapped(entry.text, MARGIN, CONTENT_W, 4.2, 8.6, COLORS.slate);
      y += 3;
    }
  }

  // Stamp clean page numbers across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.muted);
    doc.text(`Cadence · Live Voice Mock-Interview Coach`, MARGIN, PAGE_H - 9);
    doc.text(`Page ${p} of ${totalPages}`, PAGE_W - MARGIN, PAGE_H - 9, {
      align: 'right',
    });
  }

  doc.save(`cadence-report-${sanitizeFileSlug(question.title)}.pdf`);
}

export function downloadLoopPdf(loop: InterviewLoop, rounds: SavedSession[]): void {
  const doc = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' });
  let y = MARGIN;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > BOTTOM_LIMIT) {
      doc.addPage();
      y = MARGIN;
    }
  };

  const drawRule = () => {
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.25);
    doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  };

  const writeWrapped = (
    text: string,
    x: number,
    maxWidth: number,
    lineHeight: number,
    fontSize: number,
    color: [number, number, number],
    fontStyle: 'normal' | 'bold' | 'italic' = 'normal'
  ) => {
    doc.setFont('helvetica', fontStyle);
    doc.setFontSize(fontSize);
    doc.setTextColor(...color);
    const lines = doc.splitTextToSize(text || '', maxWidth) as string[];
    for (const line of lines) {
      ensureSpace(lineHeight + 1);
      doc.text(line, x, y);
      y += lineHeight;
    }
  };

  doc.setFillColor(...COLORS.blue);
  doc.rect(0, 0, PAGE_W, 3.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(...COLORS.ink);
  doc.text('Cadence', MARGIN, y + 3);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.muted);
  const dateLabel = new Date(loop.createdAt).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  doc.text(`Mock Interview Loop Summary  ·  ${dateLabel}`, PAGE_W - MARGIN, y + 3, {
    align: 'right',
  });

  y += 10;
  drawRule();
  y += 8;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.muted);
  doc.text(
    `${TRACK_LABELS[loop.track]}  ·  ${LEVEL_LABELS[loop.level]}  ·  ${loop.role}  ·  ${loop.completedRounds} of ${loop.roundCount} rounds`,
    MARGIN,
    y
  );

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...COLORS.ink);
  doc.text(loop.title, MARGIN, y);

  y += 7;
  doc.setFillColor(...COLORS.surface);
  doc.setDrawColor(...COLORS.border);
  doc.roundedRect(MARGIN, y, CONTENT_W, 18, 2, 2, 'FD');

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(...COLORS.muted);
  doc.text('OVERALL LOOP SCORE', MARGIN + 5, y + 6);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(...COLORS.ink);
  doc.text(`${loop.aggregateScore}/100`, MARGIN + 5, y + 13);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...COLORS.blue);
  doc.text(loop.aggregateReadiness, PAGE_W - MARGIN - 5, y + 11, { align: 'right' });

  y += 26;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.ink);
  doc.text('Round-by-Round Breakdown', MARGIN, y);
  y += 6;

  rounds.forEach((r, idx) => {
    ensureSpace(34);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.ink);
    doc.text(`Round ${idx + 1}: ${r.question.title}`, MARGIN, y);
    doc.setTextColor(...COLORS.blue);
    doc.text(`${r.report.overallScore}/100`, PAGE_W - MARGIN, y, { align: 'right' });

    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.muted);
    doc.text(
      `${TRACK_LABELS[r.track]}  ·  ${r.metrics.wpm > 0 ? `${r.metrics.wpm} WPM` : 'N/A'}  ·  ${r.metrics.fillerCount} fillers  ·  ${r.report.readinessLabel}`,
      MARGIN,
      y
    );

    y += 4.5;
    if (r.report.executiveSummary) {
      writeWrapped(r.report.executiveSummary, MARGIN, CONTENT_W, 4.1, 8.5, COLORS.slate);
    }
    if (r.report.strengths.length > 0) {
      y += 1.2;
      writeWrapped(`Strength: ${r.report.strengths[0]}`, MARGIN, CONTENT_W, 3.9, 8.2, COLORS.emerald);
    }
    if (r.report.improvements.length > 0) {
      y += 1;
      writeWrapped(`Next Focus: ${r.report.improvements[0]}`, MARGIN, CONTENT_W, 3.9, 8.2, COLORS.amber);
    }
    y += 4;
    drawRule();
    y += 6;
  });

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...COLORS.muted);
    doc.text('Cadence · Live Voice Mock-Interview Coach', MARGIN, PAGE_H - 9);
    doc.text(`Page ${p} of ${totalPages}`, PAGE_W - MARGIN, PAGE_H - 9, {
      align: 'right',
    });
  }

  doc.save(`cadence-loop-${sanitizeFileSlug(loop.title)}.pdf`);
}
