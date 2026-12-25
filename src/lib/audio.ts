// Raw 16-bit PCM little-endian audio utilities for Gemini Live API.
// Input audio streamed to server MUST be 16kHz mono PCM; output audio from server is 24kHz mono PCM.

const TARGET_INPUT_RATE = 16000;
const OUTPUT_SAMPLE_RATE = 24000;

function resampleFloat32(
  input: Float32Array,
  fromRate: number,
  toRate: number
): Float32Array {
  if (fromRate === toRate) return input;
  const ratio = fromRate / toRate;
  const outputLength = Math.max(1, Math.round(input.length / ratio));
  const output = new Float32Array(outputLength);
  for (let i = 0; i < outputLength; i++) {
    const srcIndex = i * ratio;
    const low = Math.floor(srcIndex);
    const high = Math.min(input.length - 1, low + 1);
    const frac = srcIndex - low;
    output[i] = input[low] * (1 - frac) + input[high] * frac;
  }
  return output;
}

export function float32ToPcm16Base64(samples: Float32Array): string {
  const bytes = new Uint8Array(samples.length * 2);
  const view = new DataView(bytes.buffer);
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const clamped = s > 1 ? 1 : s < -1 ? -1 : s;
    view.setInt16(i * 2, clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff, true);
  }
  let binary = '';
  const chunkSize = 0x2000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const end = Math.min(i + chunkSize, bytes.length);
    for (let j = i; j < end; j++) {
      binary += String.fromCharCode(bytes[j]);
    }
  }
  return btoa(binary);
}

export function pcm16Base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const view = new DataView(bytes.buffer);
  const sampleCount = Math.floor(len / 2);
  const float32 = new Float32Array(sampleCount);
  for (let i = 0; i < sampleCount; i++) {
    float32[i] = view.getInt16(i * 2, true) / 0x8000;
  }
  return float32;
}

const WORKLET_CODE = `
class CadencePcmProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this._buffer = new Float32Array(1024);
    this._offset = 0;
  }
  process(inputs) {
    const input = inputs[0];
    if (!input || !input[0]) return true;
    const channel = input[0];
    let i = 0;
    while (i < channel.length) {
      const copy = Math.min(channel.length - i, this._buffer.length - this._offset);
      this._buffer.set(channel.subarray(i, i + copy), this._offset);
      this._offset += copy;
      i += copy;
      if (this._offset >= this._buffer.length) {
        const chunk = this._buffer.slice();
        this.port.postMessage(chunk, [chunk.buffer]);
        this._offset = 0;
      }
    }
    return true;
  }
}
registerProcessor('cadence-pcm-processor', CadencePcmProcessor);
`;

export class PcmPlayer {
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private nextStartTime = 0;
  private activeSources = new Set<AudioBufferSourceNode>();
  private onPlaybackChange?: (isPlaying: boolean) => void;

  constructor(onPlaybackChange?: (isPlaying: boolean) => void) {
    this.onPlaybackChange = onPlaybackChange;
  }

  public ensureContext(): AudioContext {
    if (!this.ctx || this.ctx.state === 'closed') {
      this.ctx = new AudioContext({ sampleRate: OUTPUT_SAMPLE_RATE });
      this.analyser = this.ctx.createAnalyser();
      this.analyser.fftSize = 128;
      this.analyser.smoothingTimeConstant = 0.78;
      this.analyser.connect(this.ctx.destination);
      this.nextStartTime = this.ctx.currentTime;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public playBase64Pcm(base64: string): void {
    const ctx = this.ensureContext();
    const samples = pcm16Base64ToFloat32(base64);
    if (samples.length === 0) return;

    const buffer = ctx.createBuffer(1, samples.length, OUTPUT_SAMPLE_RATE);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    if (this.analyser) {
      source.connect(this.analyser);
    } else {
      source.connect(ctx.destination);
    }

    const startAt = Math.max(ctx.currentTime + 0.015, this.nextStartTime);
    source.start(startAt);
    this.nextStartTime = startAt + buffer.duration;

    this.activeSources.add(source);
    this.onPlaybackChange?.(true);

    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0) {
        this.onPlaybackChange?.(false);
      }
    };
  }

  public getFrequencyLevels(binCount = 32): Uint8Array {
    const out = new Uint8Array(binCount);
    if (!this.analyser || this.activeSources.size === 0) return out;
    const raw = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(raw);
    for (let i = 0; i < binCount; i++) {
      out[i] = raw[Math.min(raw.length - 1, Math.floor((i / binCount) * raw.length))];
    }
    return out;
  }

  public isPlaying(): boolean {
    return this.activeSources.size > 0;
  }

  public interrupt(): void {
    for (const source of this.activeSources) {
      try {
        source.stop();
      } catch {
        // Ignore already stopped nodes
      }
    }
    this.activeSources.clear();
    if (this.ctx) {
      this.nextStartTime = this.ctx.currentTime;
    }
    this.onPlaybackChange?.(false);
  }

  public dispose(): void {
    this.interrupt();
    if (this.ctx && this.ctx.state !== 'closed') {
      this.ctx.close().catch(() => {});
    }
    this.ctx = null;
    this.analyser = null;
  }
}

export interface MicStreamController {
  getFrequencyLevels: (binCount?: number) => Uint8Array;
  getLevel: () => number;
  stop: () => void;
}

export async function startMicCapture(options: {
  onChunk: (base64Pcm16k: string, rms: number) => void;
  isMuted: () => boolean;
}): Promise<MicStreamController> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const audioCtx = new AudioContext({ sampleRate: TARGET_INPUT_RATE });
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume().catch(() => {});
  }

  const source = audioCtx.createMediaStreamSource(stream);
  const analyser = audioCtx.createAnalyser();
  analyser.fftSize = 128;
  analyser.smoothingTimeConstant = 0.72;
  source.connect(analyser);

  const silentGain = audioCtx.createGain();
  silentGain.gain.value = 0;
  silentGain.connect(audioCtx.destination);

  let latestRms = 0;
  let stopped = false;

  const emitChunk = (raw: Float32Array) => {
    if (stopped) return;
    if (options.isMuted()) {
      latestRms = 0;
      return;
    }
    let sumSq = 0;
    for (let i = 0; i < raw.length; i++) {
      sumSq += raw[i] * raw[i];
    }
    latestRms = Math.sqrt(sumSq / raw.length);
    const resampled = resampleFloat32(raw, audioCtx.sampleRate, TARGET_INPUT_RATE);
    options.onChunk(float32ToPcm16Base64(resampled), latestRms);
  };

  let teardownNode: (() => void) | null = null;

  // Prefer off-main-thread AudioWorklet (~64ms chunks, zero UI stutter); fall back gracefully if unavailable
  if (typeof AudioWorkletNode !== 'undefined' && audioCtx.audioWorklet) {
    let blobUrl: string | null = null;
    try {
      const blob = new Blob([WORKLET_CODE], { type: 'application/javascript' });
      blobUrl = URL.createObjectURL(blob);
      await audioCtx.audioWorklet.addModule(blobUrl);
      const workletNode = new AudioWorkletNode(audioCtx, 'cadence-pcm-processor');
      workletNode.port.onmessage = (event: MessageEvent<Float32Array>) => {
        emitChunk(event.data);
      };
      source.connect(workletNode);
      workletNode.connect(silentGain);
      teardownNode = () => {
        workletNode.port.onmessage = null;
        try {
          workletNode.disconnect();
        } catch {
          // Ignore disconnect errors
        }
      };
    } catch {
      teardownNode = null;
    } finally {
      if (blobUrl) URL.revokeObjectURL(blobUrl);
    }
  }

  if (!teardownNode) {
    const processor = audioCtx.createScriptProcessor(2048, 1, 1);
    source.connect(processor);
    processor.connect(silentGain);
    processor.onaudioprocess = (event: AudioProcessingEvent) => {
      emitChunk(event.inputBuffer.getChannelData(0));
    };
    teardownNode = () => {
      processor.onaudioprocess = null;
      try {
        processor.disconnect();
      } catch {
        // Ignore disconnect errors
      }
    };
  }

  return {
    getFrequencyLevels: (binCount = 32) => {
      const out = new Uint8Array(binCount);
      if (stopped || options.isMuted()) return out;
      const raw = new Uint8Array(analyser.frequencyBinCount);
      analyser.getByteFrequencyData(raw);
      for (let i = 0; i < binCount; i++) {
        out[i] = raw[Math.min(raw.length - 1, Math.floor((i / binCount) * raw.length))];
      }
      return out;
    },
    getLevel: () => (stopped || options.isMuted() ? 0 : latestRms),
    stop: () => {
      stopped = true;
      teardownNode?.();
      try {
        source.disconnect();
        analyser.disconnect();
        silentGain.disconnect();
      } catch {
        // Ignore teardown disconnect errors
      }
      stream.getTracks().forEach((track) => track.stop());
      if (audioCtx.state !== 'closed') {
        audioCtx.close().catch(() => {});
      }
    },
  };
}
