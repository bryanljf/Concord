import { describe, expect, it } from 'vitest';
import {
  AUTO_GATE_MARGIN_DB,
  AUTO_GATE_MAX_DB,
  AUTO_GATE_MIN_DB,
  SILENCE_DB,
  VOICE_GATE_HOLD_MS,
  autoThresholdDb,
  currentThresholdDb,
  initialGateState,
  levelToDb,
  pttGateOpen,
  stepGate,
  type GateState,
} from './voiceGate';

describe('constants', () => {
  it('matches the contract', () => {
    expect(VOICE_GATE_HOLD_MS).toBe(300);
    expect(AUTO_GATE_MARGIN_DB).toBe(12);
    expect(AUTO_GATE_MIN_DB).toBe(-65);
    expect(AUTO_GATE_MAX_DB).toBe(-25);
    expect(SILENCE_DB).toBe(-100);
  });
});

describe('levelToDb', () => {
  it('is 20*log10(rms)', () => {
    expect(levelToDb(1)).toBeCloseTo(0, 10);
    expect(levelToDb(0.1)).toBeCloseTo(-20, 10);
    expect(levelToDb(0.01)).toBeCloseTo(-40, 10);
  });

  it('maps silence and garbage to SILENCE_DB', () => {
    expect(levelToDb(0)).toBe(SILENCE_DB);
    expect(levelToDb(-1)).toBe(SILENCE_DB);
    expect(levelToDb(Number.NaN)).toBe(SILENCE_DB);
    expect(levelToDb(Number.POSITIVE_INFINITY)).toBe(SILENCE_DB);
  });

  it('never goes below SILENCE_DB', () => {
    expect(levelToDb(1e-12)).toBe(SILENCE_DB);
    expect(levelToDb(Number.MIN_VALUE)).toBe(SILENCE_DB);
  });
});

describe('initialGateState', () => {
  it('starts closed with a -60 dB floor', () => {
    expect(initialGateState()).toEqual({ open: false, lastLoudAt: null, noiseFloorDb: -60 });
  });

  it('returns a fresh object each time', () => {
    expect(initialGateState()).not.toBe(initialGateState());
  });
});

describe('autoThresholdDb', () => {
  it('is floor + margin inside the range', () => {
    expect(autoThresholdDb(-50)).toBe(-50 + AUTO_GATE_MARGIN_DB);
  });

  it('clamps to [MIN, MAX]', () => {
    expect(autoThresholdDb(-100)).toBe(AUTO_GATE_MIN_DB);
    expect(autoThresholdDb(-90)).toBe(AUTO_GATE_MIN_DB);
    expect(autoThresholdDb(0)).toBe(AUTO_GATE_MAX_DB);
    expect(autoThresholdDb(-20)).toBe(AUTO_GATE_MAX_DB);
  });
});

describe('currentThresholdDb', () => {
  it('uses the manual threshold when given', () => {
    expect(currentThresholdDb(initialGateState(), -42)).toBe(-42);
  });

  it('uses the automatic threshold when null', () => {
    const state: GateState = { open: false, lastLoudAt: null, noiseFloorDb: -50 };
    expect(currentThresholdDb(state, null)).toBe(autoThresholdDb(-50));
  });
});

describe('stepGate', () => {
  const T0 = 10_000;

  it('opens on a frame above the manual threshold', () => {
    const next = stepGate(initialGateState(), { levelDb: -20, now: T0, thresholdDb: -40 });
    expect(next.open).toBe(true);
    expect(next.lastLoudAt).toBe(T0);
  });

  it('stays closed on a quiet frame', () => {
    const next = stepGate(initialGateState(), { levelDb: -80, now: T0, thresholdDb: -40 });
    expect(next.open).toBe(false);
  });

  it('opens on a loud frame in automatic mode', () => {
    const next = stepGate(initialGateState(), { levelDb: -10, now: T0, thresholdDb: null });
    expect(next.open).toBe(true);
  });

  it('does not mutate the previous state', () => {
    const state = initialGateState();
    stepGate(state, { levelDb: -10, now: T0, thresholdDb: -40 });
    expect(state).toEqual(initialGateState());
  });

  it('stays open within the hold time after the last loud frame', () => {
    let s = stepGate(initialGateState(), { levelDb: -10, now: T0, thresholdDb: -40 });
    s = stepGate(s, { levelDb: -90, now: T0 + VOICE_GATE_HOLD_MS - 1, thresholdDb: -40 });
    expect(s.open).toBe(true);
  });

  it('closes after the hold time', () => {
    let s = stepGate(initialGateState(), { levelDb: -10, now: T0, thresholdDb: -40 });
    s = stepGate(s, { levelDb: -90, now: T0 + VOICE_GATE_HOLD_MS + 1, thresholdDb: -40 });
    expect(s.open).toBe(false);
  });

  it('a new loud frame during the hold extends it', () => {
    let s = stepGate(initialGateState(), { levelDb: -10, now: T0, thresholdDb: -40 });
    s = stepGate(s, { levelDb: -10, now: T0 + 200, thresholdDb: -40 });
    s = stepGate(s, { levelDb: -90, now: T0 + 200 + VOICE_GATE_HOLD_MS - 1, thresholdDb: -40 });
    expect(s.open).toBe(true);
  });

  it('respects a manual threshold: just below stays closed, just above opens', () => {
    const below = stepGate(initialGateState(), { levelDb: -40.5, now: T0, thresholdDb: -40 });
    const above = stepGate(initialGateState(), { levelDb: -39, now: T0, thresholdDb: -40 });
    expect(below.open).toBe(false);
    expect(above.open).toBe(true);
  });

  it('manual threshold ignores the noise floor', () => {
    // Automatic threshold from a -60 floor is -48: a -45 frame is loud in auto, quiet at -30.
    const auto = stepGate(initialGateState(), { levelDb: -45, now: T0, thresholdDb: null });
    const manual = stepGate(initialGateState(), { levelDb: -45, now: T0, thresholdDb: -30 });
    expect(auto.open).toBe(true);
    expect(manual.open).toBe(false);
  });

  it('noise floor falls fast toward quieter levels', () => {
    let s = initialGateState();
    s = stepGate(s, { levelDb: -90, now: T0, thresholdDb: null });
    s = stepGate(s, { levelDb: -90, now: T0 + 100, thresholdDb: null });
    expect(s.noiseFloorDb).toBeLessThan(-60);
    expect(s.noiseFloorDb).toBeGreaterThanOrEqual(SILENCE_DB);
  });

  it('noise floor rises slowly (at most ~3 dB per second)', () => {
    let s: GateState = { open: false, lastLoudAt: null, noiseFloorDb: -80 };
    const start = s.noiseFloorDb;
    let now = T0;
    s = stepGate(s, { levelDb: -30, now, thresholdDb: -10 });
    for (let i = 0; i < 20; i += 1) {
      now += 50; // 20 frames of 50 ms = 1 s
      s = stepGate(s, { levelDb: -30, now, thresholdDb: -10 });
    }
    const rise = s.noiseFloorDb - start;
    expect(rise).toBeGreaterThanOrEqual(0);
    expect(rise).toBeLessThanOrEqual(3.5);
  });

  it('noise floor falls faster than it rises', () => {
    const run = (from: number, level: number): number => {
      let s: GateState = { open: false, lastLoudAt: null, noiseFloorDb: from };
      let now = T0;
      s = stepGate(s, { levelDb: level, now, thresholdDb: -10 });
      for (let i = 0; i < 10; i += 1) {
        now += 50;
        s = stepGate(s, { levelDb: level, now, thresholdDb: -10 });
      }
      return Math.abs(s.noiseFloorDb - from);
    };
    expect(run(-60, -90)).toBeGreaterThan(run(-60, -30));
  });
});

describe('pttGateOpen', () => {
  it('is open while pressed', () => {
    expect(pttGateOpen(true, null, 1000, 200)).toBe(true);
    expect(pttGateOpen(true, 500, 1000, 200)).toBe(true);
  });

  it('is closed when never pressed', () => {
    expect(pttGateOpen(false, null, 1000, 200)).toBe(false);
  });

  it('stays open for the release delay after release, then closes', () => {
    expect(pttGateOpen(false, 1000, 1000, 200)).toBe(true);
    expect(pttGateOpen(false, 1000, 1199, 200)).toBe(true);
    expect(pttGateOpen(false, 1000, 1201, 200)).toBe(false);
    expect(pttGateOpen(false, 1000, 5000, 200)).toBe(false);
  });

  it('closes right after release with a zero delay', () => {
    expect(pttGateOpen(false, 1000, 1001, 0)).toBe(false);
  });
});
