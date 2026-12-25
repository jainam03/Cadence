import { useEffect, useRef } from 'react';
import type { LiveConnectionState } from '../types';

interface CadenceVisualizerProps {
  connectionState: LiveConnectionState;
  getCoachLevels: (binCount: number) => Uint8Array;
  getMicLevels: (binCount: number) => Uint8Array;
  isMuted: boolean;
}

export function CadenceVisualizer({
  connectionState,
  getCoachLevels,
  getMicLevels,
  isMuted,
}: CadenceVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef(connectionState);
  const mutedRef = useRef(isMuted);

  stateRef.current = connectionState;
  mutedRef.current = isMuted;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const barCount = 44;
    const smoothed = new Float32Array(barCount);
    let rafId = 0;
    let frame = 0;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      canvas.width = Math.round(rect.width * dpr);
      canvas.height = Math.round(rect.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const draw = () => {
      frame += 1;
      const rect = canvas.getBoundingClientRect();
      const width = rect.width;
      const height = rect.height;

      if (width > 0 && height > 0) {
        ctx.clearRect(0, 0, width, height);

        const state = stateRef.current;
        const muted = mutedRef.current;
        const isCoachSpeaking = state === 'speaking';
        const isListening = state === 'listening';
        const isConnecting = state === 'connecting' || state === 'evaluating';

        const levels = isCoachSpeaking
          ? getCoachLevels(barCount)
          : isListening && !muted
            ? getMicLevels(barCount)
            : null;

        const gap = Math.max(3, Math.floor(width / (barCount * 3.1)));
        const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);
        const midY = height / 2;
        const maxBarHeight = height * 0.78;

        for (let i = 0; i < barCount; i++) {
          const distFromCenter = Math.abs(i - (barCount - 1) / 2) / ((barCount - 1) / 2);
          const envelope = Math.cos(distFromCenter * Math.PI * 0.46);

          let target = 0.08;
          if (levels) {
            // Mirror gently around the center for a calm symmetrical acoustic field
            const idx = Math.min(
              barCount - 1,
              Math.floor(Math.abs(i - (barCount - 1) / 2) * 1.45)
            );
            const rawNorm = levels[idx] / 255;
            target = Math.max(0.08, rawNorm * 1.15 * envelope);
          } else if (isConnecting) {
            const wave = Math.sin(frame * 0.08 + i * 0.35) * 0.5 + 0.5;
            target = (0.12 + wave * 0.28) * envelope;
          } else if (state === 'idle') {
            const breathe = Math.sin(frame * 0.025 + i * 0.18) * 0.5 + 0.5;
            target = (0.07 + breathe * 0.09) * envelope;
          } else if (muted) {
            target = 0.055;
          }

          smoothed[i] += (target - smoothed[i]) * 0.24;
          const barH = Math.max(4, smoothed[i] * maxBarHeight);
          const x = i * (barWidth + gap);
          const y = midY - barH / 2;

          if (isCoachSpeaking) {
            ctx.fillStyle = `rgba(29, 78, 216, ${0.42 + smoothed[i] * 0.55})`;
          } else if (isListening && !muted) {
            ctx.fillStyle = `rgba(5, 150, 105, ${0.38 + smoothed[i] * 0.58})`;
          } else if (isConnecting) {
            ctx.fillStyle = `rgba(71, 85, 105, ${0.28 + smoothed[i] * 0.4})`;
          } else {
            ctx.fillStyle = 'rgba(148, 163, 184, 0.48)';
          }

          const radius = Math.min(barWidth / 2, 3);
          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barH, radius);
          ctx.fill();
        }
      }

      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [getCoachLevels, getMicLevels]);

  return (
    <canvas
      ref={canvasRef}
      className="h-24 w-full"
      aria-label="Live voice cadence visualizer"
    />
  );
}
