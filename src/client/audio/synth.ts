/**
 * Procedural placeholder sounds (generated in code, no external audio).
 * Replaced automatically once real files are marked available in the manifest.
 */
import type { LoopId, SoundId } from './manager.ts';

let noiseCache: { ctx: BaseAudioContext; buf: AudioBuffer } | null = null;

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  if (noiseCache && noiseCache.ctx === ctx) return noiseCache.buf;
  const len = Math.floor(ctx.sampleRate * 1.5);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  // Simple LCG keeps the placeholder noise deterministic.
  let seed = 22222;
  for (let i = 0; i < len; i++) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    data[i] = (seed / 0xffffffff) * 2 - 1;
  }
  noiseCache = { ctx, buf };
  return buf;
}

type Tone = {
  type: OscillatorType;
  from: number;
  to?: number;
  start?: number;
  dur: number;
  gain: number;
};

function tone(ctx: AudioContext, out: AudioNode, t: Tone): void {
  const t0 = ctx.currentTime + (t.start ?? 0);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = t.type;
  osc.frequency.setValueAtTime(t.from, t0);
  if (t.to !== undefined) osc.frequency.exponentialRampToValueAtTime(t.to, t0 + t.dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(t.gain, t0 + 0.006);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + t.dur);
  osc.connect(g).connect(out);
  osc.start(t0);
  osc.stop(t0 + t.dur + 0.02);
  osc.onended = () => g.disconnect();
}

function noiseBurst(ctx: AudioContext, out: AudioNode, freq: number, q: number, dur: number, gain: number, start = 0): void {
  const t0 = ctx.currentTime + start;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(out);
  src.start(t0, 0, dur + 0.05);
  src.onended = () => g.disconnect();
}

export function synthOneShot(ctx: AudioContext, out: AudioNode, id: SoundId): void {
  switch (id) {
    case 'ui_click':
      tone(ctx, out, { type: 'sine', from: 1800, to: 1200, dur: 0.04, gain: 0.25 });
      break;
    case 'part_pickup':
      tone(ctx, out, { type: 'triangle', from: 880, to: 1320, dur: 0.07, gain: 0.3 });
      break;
    case 'part_place':
      tone(ctx, out, { type: 'sine', from: 240, to: 110, dur: 0.12, gain: 0.5 });
      noiseBurst(ctx, out, 1400, 1.2, 0.05, 0.25);
      break;
    case 'part_remove':
      tone(ctx, out, { type: 'triangle', from: 620, to: 280, dur: 0.09, gain: 0.3 });
      break;
    case 'run_start':
      noiseBurst(ctx, out, 2500, 2, 0.03, 0.3);
      tone(ctx, out, { type: 'square', from: 140, to: 320, dur: 0.28, gain: 0.08, start: 0.04 });
      tone(ctx, out, { type: 'sine', from: 660, to: 990, dur: 0.12, gain: 0.25, start: 0.2 });
      break;
    case 'wood_impact':
      tone(ctx, out, { type: 'sine', from: 320, to: 160, dur: 0.09, gain: 0.5 });
      noiseBurst(ctx, out, 900, 3, 0.06, 0.3);
      break;
    case 'metal_impact':
      tone(ctx, out, { type: 'sine', from: 2400, dur: 0.16, gain: 0.18 });
      tone(ctx, out, { type: 'sine', from: 3620, dur: 0.1, gain: 0.1 });
      break;
    case 'bumper_boing':
      tone(ctx, out, { type: 'sine', from: 170, to: 520, dur: 0.12, gain: 0.45 });
      tone(ctx, out, { type: 'sine', from: 520, to: 240, dur: 0.25, gain: 0.3, start: 0.1 });
      break;
    case 'target_success':
      tone(ctx, out, { type: 'triangle', from: 1046.5, dur: 0.22, gain: 0.35 });
      tone(ctx, out, { type: 'triangle', from: 1318.5, dur: 0.22, gain: 0.35, start: 0.11 });
      tone(ctx, out, { type: 'triangle', from: 1568, dur: 0.5, gain: 0.4, start: 0.22 });
      tone(ctx, out, { type: 'sine', from: 3136, dur: 0.4, gain: 0.08, start: 0.22 });
      break;
    case 'run_fail':
      tone(ctx, out, { type: 'triangle', from: 330, to: 140, dur: 0.35, gain: 0.35 });
      tone(ctx, out, { type: 'sine', from: 180, to: 150, dur: 0.25, gain: 0.25, start: 0.25 });
      break;
    case 'challenge_publish':
      noiseBurst(ctx, out, 600, 1, 0.08, 0.4);
      tone(ctx, out, { type: 'sine', from: 200, to: 90, dur: 0.12, gain: 0.5 });
      tone(ctx, out, { type: 'triangle', from: 1318.5, dur: 0.18, gain: 0.25, start: 0.12 });
      tone(ctx, out, { type: 'triangle', from: 1975.5, dur: 0.35, gain: 0.25, start: 0.22 });
      break;
    default:
      break;
  }
}

/** Starts a procedural loop; returns a stop function. */
export function synthLoop(ctx: AudioContext, out: AudioNode, id: LoopId): () => void {
  const nodes: AudioScheduledSourceNode[] = [];
  const noise = (type: BiquadFilterType, freq: number, gain: number) => {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer(ctx);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(f).connect(g).connect(out);
    src.start();
    nodes.push(src);
    return g;
  };
  const osc = (type: OscillatorType, freq: number, gain: number) => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = gain;
    o.connect(g).connect(out);
    o.start();
    nodes.push(o);
    return g;
  };
  const lfo = (target: AudioParam, rate: number, depth: number) => {
    const o = ctx.createOscillator();
    o.frequency.value = rate;
    const g = ctx.createGain();
    g.gain.value = depth;
    o.connect(g).connect(target);
    o.start();
    nodes.push(o);
  };
  switch (id) {
    case 'fan_loop':
      noise('bandpass', 700, 0.5);
      break;
    case 'gear_loop': {
      const g = noise('highpass', 3000, 0.15);
      lfo(g.gain, 14, 0.15);
      break;
    }
    case 'conveyor_loop':
      noise('lowpass', 380, 0.6);
      osc('sine', 90, 0.12);
      break;
    case 'magnet_hum_loop': {
      const g = osc('sine', 110, 0.12);
      osc('sine', 220, 0.05);
      lfo(g.gain, 3, 0.05);
      break;
    }
    case 'ball_roll_loop':
      noise('lowpass', 220, 0.6);
      break;
  }
  return () => {
    for (const n of nodes) n.stop();
  };
}
