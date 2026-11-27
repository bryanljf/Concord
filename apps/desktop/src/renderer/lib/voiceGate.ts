/**
 * Pure logic of the microphone gate (voice activity detection by level) and its meter.
 * `audio/voice/voiceProcessor.ts` feeds it one analysis frame every ~15 ms.
 */

/** The gate stays open this long after the last loud frame. */
export const VOICE_GATE_HOLD_MS = 300;
/** Automatic threshold = noise floor + this margin, clamped to [AUTO_GATE_MIN_DB, AUTO_GATE_MAX_DB]. */
export const AUTO_GATE_MARGIN_DB = 12;
export const AUTO_GATE_MIN_DB = -65;
export const AUTO_GATE_MAX_DB = -25;
/** Level reported for digital silence (and the floor of every dB value here). */
export const SILENCE_DB = -100;

/** The floor follows quieter frames at this fraction of the distance per frame (fast)… */
const FLOOR_FALL_RATE = 0.25;
/** …and rises by this many dB per frame (~3 dB/s at the 15 ms frame rate). */
const FLOOR_RISE_DB = 0.045;
const INITIAL_FLOOR_DB = -60;

export function levelToDb(rms: number): number {
  if (!Number.isFinite(rms) || rms <= 0) return SILENCE_DB;
  return Math.max(SILENCE_DB, 20 * Math.log10(rms));
}

export interface GateState {
  open: boolean;
  /** Timestamp (ms) of the last frame above the threshold; null before the first one. */
  lastLoudAt: number | null;
  /** Estimated background noise level in dB. */
  noiseFloorDb: number;
}

export function initialGateState(): GateState {
  return { open: false, lastLoudAt: null, noiseFloorDb: INITIAL_FLOOR_DB };
}

export function autoThresholdDb(noiseFloorDb: number): number {
  return Math.min(AUTO_GATE_MAX_DB, Math.max(AUTO_GATE_MIN_DB, noiseFloorDb + AUTO_GATE_MARGIN_DB));
}

/** Threshold in use: the manual one, or the automatic one derived from the noise floor. */
export function currentThresholdDb(state: GateState, thresholdDb: number | null): number {
  return thresholdDb ?? autoThresholdDb(state.noiseFloorDb);
}

/** One analysis frame. `thresholdDb` null = automatic. */
export function stepGate(
  state: GateState,
  frame: { levelDb: number; now: number; thresholdDb: number | null },
): GateState {
  const { levelDb, now, thresholdDb } = frame;
  const noiseFloorDb =
    levelDb < state.noiseFloorDb
      ? state.noiseFloorDb + (levelDb - state.noiseFloorDb) * FLOOR_FALL_RATE
      : Math.min(levelDb, state.noiseFloorDb + FLOOR_RISE_DB);
  const next: GateState = { ...state, noiseFloorDb };
  if (levelDb > currentThresholdDb(next, thresholdDb)) {
    return { ...next, open: true, lastLoudAt: now };
  }
  if (next.open && (next.lastLoudAt === null || now - next.lastLoudAt >= VOICE_GATE_HOLD_MS)) {
    return { ...next, open: false };
  }
  return next;
}

/** Push-to-talk: open while pressed, and for `releaseDelayMs` after `releasedAt`. */
export function pttGateOpen(
  pressed: boolean,
  releasedAt: number | null,
  now: number,
  releaseDelayMs: number,
): boolean {
  if (pressed) return true;
  return releasedAt !== null && now - releasedAt < releaseDelayMs;
}
