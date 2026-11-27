/**
 * Microphone processing chain for voice chat, as a livekit-client `TrackProcessor` (the processor
 * of the `concord:voice` publication) that also runs standalone (settings mic test).
 *
 * Graph, in its own 48 kHz context (RNNoise assumes 48 kHz; the room's context may run at 44.1):
 * source → [RNNoise | GTCRN worklet] → input gain → gate gain → MediaStreamDestination
 * (`processedTrack`), with an analyser after the input gain. Every ~15 ms the analyser level
 * feeds `stepGate` (voice activity) or `pttGateOpen` (push-to-talk) and the gate gain ramps to
 * 0 or 1. The WASM node is the only part rebuilt when the noise-suppression mode changes.
 */
import type { AudioProcessorOptions, Track, TrackProcessor } from 'livekit-client';
import type { NoiseSuppressionMode, VoiceInputMode } from '../../../preload/api';
import {
  SILENCE_DB,
  currentThresholdDb,
  initialGateState,
  levelToDb,
  pttGateOpen,
  stepGate,
  type GateState,
} from '../../lib/voiceGate';
import { loadWasmBinary, workletUrls, type WasmNode } from './assets';
import { startTicker } from './ticker';

export interface VoiceProcessorOptions {
  /** 'off' and 'standard' (the browser's own, set in the capture constraints) add no WASM node. */
  noiseSuppression: NoiseSuppressionMode;
  /** Input volume, 0–200 %. */
  inputVolume: number;
  mode: VoiceInputMode;
  /** Manual gate threshold in dB; null = automatic. */
  sensitivityDb: number | null;
  pttPressed: boolean;
  pttReleaseDelayMs: number;
}

export interface VoiceProcessor extends TrackProcessor<Track.Kind.Audio, AudioProcessorOptions> {
  /** Live changes; switching the noise-suppression mode is not glitch-free. */
  update(patch: Partial<VoiceProcessorOptions>): void;
  /** Level after the input volume and before the gate (`SILENCE_DB` when nothing). */
  levelDb(): number;
  /** Threshold in use (automatic or manual), for drawing on a meter. */
  thresholdDb(): number;
  /** Gate open: voice detected, or the key held (including its release delay). */
  transmitting(): boolean;
  onTransmittingChange(listener: (open: boolean) => void): () => void;
}

const SAMPLE_RATE = 48000;
const TICK_MS = 15;
const ANALYSER_FFT = 1024;
/** Gain ramp time constants (s): open fast so word onsets survive, close a bit softer. */
const GATE_OPEN_TAU = 0.005;
const GATE_CLOSE_TAU = 0.03;
const VOLUME_TAU = 0.02;

const wasmNodeOf = (mode: NoiseSuppressionMode): WasmNode | null =>
  mode === 'rnnoise' || mode === 'gtcrn' ? mode : null;

const workletsAdded = new WeakMap<BaseAudioContext, Map<WasmNode, Promise<void>>>();

type DestroyableNode = AudioWorkletNode & { destroy(): void };

async function createWasmNode(context: AudioContext, kind: WasmNode): Promise<DestroyableNode> {
  let added = workletsAdded.get(context);
  if (!added) workletsAdded.set(context, (added = new Map()));
  let module = added.get(kind);
  if (!module) added.set(kind, (module = context.audioWorklet.addModule(workletUrls[kind])));
  const [wasmBinary] = await Promise.all([loadWasmBinary(kind), module]);
  const lib = await import('@sapphi-red/web-noise-suppressor');
  const Node = kind === 'rnnoise' ? lib.RnnoiseWorkletNode : lib.GtcrnWorkletNode;
  return new Node(context, { maxChannels: 1, wasmBinary });
}

/** Warms the caches (WASM binary decode) so the first publish or mic test starts quickly. */
export async function preloadNoiseSuppression(mode: NoiseSuppressionMode): Promise<void> {
  const kind = wasmNodeOf(mode);
  if (kind) await Promise.all([loadWasmBinary(kind), import('@sapphi-red/web-noise-suppressor')]);
}

export function createVoiceProcessor(initial: VoiceProcessorOptions): VoiceProcessor {
  let options = { ...initial };
  let context: AudioContext | null = null;
  let source: MediaStreamAudioSourceNode | null = null;
  let wasmNode: DestroyableNode | null = null;
  /** Mode the chain was last (re)built for (the node itself may still be loading). */
  let builtMode: NoiseSuppressionMode | null = null;
  let inputGain: GainNode | null = null;
  let gateGain: GainNode | null = null;
  let analyser: AnalyserNode | null = null;
  let stopTicker: (() => void) | null = null;
  let samples: Float32Array<ArrayBuffer> | null = null;

  let gate: GateState = initialGateState();
  let level = SILENCE_DB;
  let open = false;
  let pttReleasedAt: number | null = null;
  /** Bumped on every chain rebuild / destroy so stale async work can tell it is obsolete. */
  let generation = 0;
  const listeners = new Set<(open: boolean) => void>();

  const volumeGain = (): number => Math.min(2, Math.max(0, options.inputVolume / 100));

  const setGate = (next: boolean): void => {
    if (next === open) return;
    open = next;
    for (const listener of [...listeners]) listener(next);
  };

  const tick = (): void => {
    if (!context || !analyser || !gateGain || !samples) return;
    analyser.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const value of samples) sum += value * value;
    level = levelToDb(Math.sqrt(sum / samples.length));
    const now = performance.now();
    if (options.mode === 'push_to_talk') {
      setGate(pttGateOpen(options.pttPressed, pttReleasedAt, now, options.pttReleaseDelayMs));
    } else {
      gate = stepGate(gate, { levelDb: level, now, thresholdDb: options.sensitivityDb });
      setGate(gate.open);
    }
    gateGain.gain.setTargetAtTime(
      open ? 1 : 0,
      context.currentTime,
      open ? GATE_OPEN_TAU : GATE_CLOSE_TAU,
    );
  };

  const releaseWasmNode = (): void => {
    if (!wasmNode) return;
    wasmNode.disconnect();
    wasmNode.destroy();
    wasmNode = null;
  };

  /** (Re)builds the optional WASM node between the source and the input gain. */
  const buildNoiseSuppression = async (): Promise<void> => {
    const ctx = context;
    if (!ctx || !inputGain) return;
    const mine = ++generation;
    builtMode = options.noiseSuppression;
    const kind = wasmNodeOf(builtMode);
    source?.disconnect();
    releaseWasmNode();
    if (!kind) {
      source?.connect(inputGain);
      return;
    }
    try {
      // The source stays disconnected until the node is ready: no unsuppressed audio leaks out.
      const node = await createWasmNode(ctx, kind);
      if (mine !== generation || !source || !inputGain) {
        node.destroy();
        return;
      }
      source.connect(node);
      node.connect(inputGain);
      wasmNode = node;
    } catch (err) {
      console.warn('Noise suppression unavailable, using the raw microphone.', err);
      if (mine === generation && inputGain) source?.connect(inputGain);
    }
  };

  const attachTrack = (track: MediaStreamTrack): void => {
    if (!context) return;
    source?.disconnect();
    source = context.createMediaStreamSource(new MediaStream([track]));
  };

  const processor: VoiceProcessor = {
    name: 'concord-voice',
    processedTrack: undefined,

    async init(opts) {
      if (context) await processor.destroy();
      const ctx = new AudioContext({ sampleRate: SAMPLE_RATE, latencyHint: 'interactive' });
      context = ctx;
      inputGain = ctx.createGain();
      inputGain.gain.value = volumeGain();
      gateGain = ctx.createGain();
      gateGain.gain.value = 0;
      analyser = ctx.createAnalyser();
      analyser.fftSize = ANALYSER_FFT;
      analyser.smoothingTimeConstant = 0;
      samples = new Float32Array(ANALYSER_FFT);
      const destination = ctx.createMediaStreamDestination();
      inputGain.connect(analyser);
      inputGain.connect(gateGain);
      gateGain.connect(destination);
      attachTrack(opts.track);
      gate = initialGateState();
      level = SILENCE_DB;
      processor.processedTrack = destination.stream.getAudioTracks()[0];
      stopTicker = startTicker(tick, TICK_MS);
      if (ctx.state !== 'running') await ctx.resume().catch(() => undefined);
      await buildNoiseSuppression();
    },

    async restart(opts) {
      if (!context || !inputGain) {
        await processor.init(opts);
        return;
      }
      attachTrack(opts.track);
      await buildNoiseSuppression();
    },

    async destroy() {
      generation++;
      stopTicker?.();
      stopTicker = null;
      source?.disconnect();
      releaseWasmNode();
      for (const node of [inputGain, gateGain, analyser]) node?.disconnect();
      processor.processedTrack?.stop();
      const ctx = context;
      context = source = inputGain = gateGain = analyser = samples = null;
      builtMode = null;
      processor.processedTrack = undefined;
      level = SILENCE_DB;
      setGate(false);
      listeners.clear();
      await ctx?.close().catch(() => undefined);
    },

    update(patch) {
      const before = options;
      options = { ...options, ...patch };
      if (before.pttPressed && !options.pttPressed) pttReleasedAt = performance.now();
      if (!before.pttPressed && options.pttPressed) pttReleasedAt = null;
      if (options.inputVolume !== before.inputVolume && context && inputGain) {
        inputGain.gain.setTargetAtTime(volumeGain(), context.currentTime, VOLUME_TAU);
      }
      if (options.noiseSuppression !== builtMode && context && inputGain) {
        void buildNoiseSuppression();
      }
    },

    levelDb: () => level,
    thresholdDb: () => currentThresholdDb(gate, options.sensitivityDb),
    transmitting: () => open,
    onTransmittingChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
  return processor;
}
