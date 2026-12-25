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

    const barCount = 48;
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
        const maxBarHeight = height * 0.82;

        // Analog VU center hairline
        ctx.fillStyle = 'rgba(243, 241, 236, 0.12)';
        ctx.fillRect(0, midY - 0.5, width, 1);

        for (let i = 0; i < barCount; i++) {
          const distFromCenter = Math.abs(i - (barCount - 1) / 2) / ((barCount - 1) / 2);
          const envelope = Math.cos(distFromCenter * Math.PI * 0.45);

          let target = 0.08;
          if (levels) {
            const idx = Math.min(
              barCount - 1,
              Math.floor(Math.abs(i - (barCount - 1) / 2) * 1.45)
            );
            const rawNorm = levels[idx] / 255;
            target = Math.max(0.08, rawNorm * 1.18 * envelope);
          } else if (isConnecting) {
            const wave = Math.sin(frame * 0.09 + i * 0.34) * 0.5 + 0.5;
            target = (0.14 + wave * 0.3) * envelope;
          } else if (state === 'idle') {
            const waveA = Math.sin(frame * 0.025 + i * 0.22) * 0.5 + 0.5;
            const waveB = Math.sin(frame * 0.015 - i * 0.14) * 0.5 + 0.5;
            target = (0.08 + (waveA * 0.6 + waveB * 0.4) * 0.14) * envelope;
          } else if (muted) {
            target = 0.055;
          }

          smoothed[i] += (target - smoothed[i]) * 0.25;
          const barH = Math.max(3, smoothed[i] * maxBarHeight);
          const x = i * (barWidth + gap);
          const y = midY - barH / 2;

          if (isCoachSpeaking) {
            ctx.fillStyle = `rgba(223, 98, 71, ${Math.min(1, 0.55 + smoothed[i] * 0.45)})`;
          } else if (isListening && !muted) {
            ctx.fillStyle = `rgba(79, 179, 142, ${Math.min(1, 0.52 + smoothed[i] * 0.48)})`;
          } else if (isConnecting) {
            ctx.fillStyle = `rgba(214, 211, 203, ${0.32 + smoothed[i] * 0.45})`;
          } else if (muted) {
            ctx.fillStyle = 'rgba(226, 179, 84, 0.48)';
          } else {
            ctx.fillStyle = `rgba(184, 180, 170, ${0.26 + smoothed[i] * 0.45})`;
          }

          ctx.beginPath();
          ctx.roundRect(x, y, barWidth, barH, 1.5);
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
