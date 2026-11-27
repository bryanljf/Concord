import { describe, expect, it } from 'vitest';
import {
  JAM_BOT_IDENTITY,
  JAM_TRACK_NAME,
  VOICE_REMEMBERED_USERS_MAX,
  VOICE_TRACK_NAME,
} from '@concord/shared';
import {
  applyVoiceAction,
  audioCaptureConstraints,
  clampVoiceVolume,
  effectiveMicMuted,
  isVoicePublication,
  rememberVoiceVolume,
  toggleVoiceUserMute,
  voiceVolumeToGain,
  type VoiceSelfState,
} from './voice';

describe('isVoicePublication', () => {
  it('accepts a microphone track named concord:voice from a person', () => {
    expect(isVoicePublication('bryan', 'microphone', VOICE_TRACK_NAME)).toBe(true);
  });

  it('accepts the web identity (a person in the room)', () => {
    expect(isVoicePublication('bryan~web', 'microphone', VOICE_TRACK_NAME)).toBe(true);
  });

  it('rejects the jam bot, even under the microphone source', () => {
    expect(isVoicePublication(JAM_BOT_IDENTITY, 'microphone', JAM_TRACK_NAME)).toBe(false);
    expect(isVoicePublication(JAM_BOT_IDENTITY, 'microphone', VOICE_TRACK_NAME)).toBe(false);
  });

  it('rejects auxiliary identities', () => {
    expect(isVoicePublication('bryan~popout', 'microphone', VOICE_TRACK_NAME)).toBe(false);
    expect(isVoicePublication('bryan~pip', 'microphone', VOICE_TRACK_NAME)).toBe(false);
  });

  it('rejects other track names', () => {
    expect(isVoicePublication('bryan', 'microphone', JAM_TRACK_NAME)).toBe(false);
    expect(isVoicePublication('bryan', 'microphone', '')).toBe(false);
    expect(isVoicePublication('bryan', 'microphone', 'concord:voice2')).toBe(false);
  });

  it('rejects other sources', () => {
    expect(isVoicePublication('bryan', 'camera', VOICE_TRACK_NAME)).toBe(false);
    expect(isVoicePublication('bryan', 'screen_share', VOICE_TRACK_NAME)).toBe(false);
    expect(isVoicePublication('bryan', 'screen_share_audio', VOICE_TRACK_NAME)).toBe(false);
    expect(isVoicePublication('bryan', 'unknown', VOICE_TRACK_NAME)).toBe(false);
  });
});

describe('clampVoiceVolume', () => {
  it('keeps values inside 0-200 and rounds', () => {
    expect(clampVoiceVolume(0)).toBe(0);
    expect(clampVoiceVolume(200)).toBe(200);
    expect(clampVoiceVolume(-5)).toBe(0);
    expect(clampVoiceVolume(250)).toBe(200);
    expect(clampVoiceVolume(49.6)).toBe(50);
    expect(clampVoiceVolume(120.2)).toBe(120);
  });

  it('falls back to 100 for non-finite or non-number input', () => {
    expect(clampVoiceVolume(Number.NaN)).toBe(100);
    expect(clampVoiceVolume(Number.POSITIVE_INFINITY)).toBe(100);
    expect(clampVoiceVolume(Number.NEGATIVE_INFINITY)).toBe(100);
    expect(clampVoiceVolume('150')).toBe(100);
    expect(clampVoiceVolume(null)).toBe(100);
    expect(clampVoiceVolume(undefined)).toBe(100);
    expect(clampVoiceVolume({})).toBe(100);
  });
});

describe('voiceVolumeToGain', () => {
  it('maps the documented points', () => {
    expect(voiceVolumeToGain(0, false)).toBe(0);
    expect(voiceVolumeToGain(50, false)).toBeCloseTo(0.25, 10);
    expect(voiceVolumeToGain(100, false)).toBeCloseTo(1, 10);
    expect(voiceVolumeToGain(150, false)).toBeCloseTo(1.5, 10);
    expect(voiceVolumeToGain(200, false)).toBeCloseTo(2, 10);
  });

  it('is silent when muted, whatever the volume', () => {
    for (const v of [0, 50, 100, 150, 200]) expect(voiceVolumeToGain(v, true)).toBe(0);
  });

  it('is continuous around 100 % and monotonic over the whole range', () => {
    const jump = Math.abs(voiceVolumeToGain(100.001, false) - voiceVolumeToGain(99.999, false));
    expect(jump).toBeLessThan(0.001);
    let previous = -1;
    for (let v = 0; v <= 200; v += 1) {
      const gain = voiceVolumeToGain(v, false);
      expect(gain).toBeGreaterThanOrEqual(previous);
      previous = gain;
    }
  });
});

describe('audioCaptureConstraints', () => {
  const base = {
    voiceInputDeviceId: null,
    noiseSuppression: 'off',
    echoCancellation: true,
    autoGainControl: true,
  } as const;

  it('omits deviceId when null and pins mono 48 kHz', () => {
    const c = audioCaptureConstraints(base);
    expect(c.deviceId).toBeUndefined();
    expect('deviceId' in c).toBe(false);
    expect(c.channelCount).toBe(1);
    expect(c.sampleRate).toBe(48000);
  });

  it('requests the chosen device exactly', () => {
    expect(audioCaptureConstraints({ ...base, voiceInputDeviceId: 'abc' }).deviceId).toEqual({
      exact: 'abc',
    });
  });

  it('turns the browser noise suppression on only in standard mode', () => {
    const standard = audioCaptureConstraints({ ...base, noiseSuppression: 'standard' });
    expect(standard.noiseSuppression).toBe(true);
    for (const mode of ['off', 'rnnoise', 'gtcrn'] as const) {
      const c = audioCaptureConstraints({ ...base, noiseSuppression: mode });
      expect(c.noiseSuppression).toBe(false);
    }
  });

  it('passes echo cancellation and auto gain through', () => {
    const on = audioCaptureConstraints(base);
    expect(on.echoCancellation).toBe(true);
    expect(on.autoGainControl).toBe(true);
    const off = audioCaptureConstraints({
      ...base,
      echoCancellation: false,
      autoGainControl: false,
    });
    expect(off.echoCancellation).toBe(false);
    expect(off.autoGainControl).toBe(false);
  });
});

describe('rememberVoiceVolume', () => {
  it('stores a clamped volume in a new object', () => {
    const map = Object.freeze({ ana: 80 });
    const next = rememberVoiceVolume(map, 'bia', 250);
    expect(next).toEqual({ ana: 80, bia: 200 });
    expect(next).not.toBe(map);
    expect(map).toEqual({ ana: 80 });
  });

  it('removes the entry at 100 %', () => {
    expect(rememberVoiceVolume({ ana: 80, bia: 120 }, 'ana', 100)).toEqual({ bia: 120 });
    expect(rememberVoiceVolume({ ana: 80 }, 'zed', 100)).toEqual({ ana: 80 });
    expect(rememberVoiceVolume({ ana: 80 }, 'ana', 100.2)).toEqual({});
  });

  it('moves a re-set key to the end', () => {
    const next = rememberVoiceVolume({ ana: 80, bia: 120, cai: 30 }, 'ana', 90);
    expect(Object.keys(next)).toEqual(['bia', 'cai', 'ana']);
    expect(next['ana']).toBe(90);
  });

  it('keeps only the last VOICE_REMEMBERED_USERS_MAX entries', () => {
    let map: Record<string, number> = {};
    for (let i = 0; i < VOICE_REMEMBERED_USERS_MAX + 5; i += 1) {
      map = rememberVoiceVolume(map, `u${i}`, 50);
    }
    const keys = Object.keys(map);
    expect(keys).toHaveLength(VOICE_REMEMBERED_USERS_MAX);
    expect(keys[0]).toBe('u5');
    expect(keys[keys.length - 1]).toBe(`u${VOICE_REMEMBERED_USERS_MAX + 4}`);
    expect(map['u0']).toBeUndefined();
  });
});

describe('toggleVoiceUserMute', () => {
  it('adds at the end, then removes', () => {
    const added = toggleVoiceUserMute(['ana'], 'bia');
    expect(added).toEqual(['ana', 'bia']);
    expect(toggleVoiceUserMute(added, 'ana')).toEqual(['bia']);
  });

  it('does not mutate the input', () => {
    const list = Object.freeze(['ana']);
    const next = toggleVoiceUserMute(list, 'bia');
    expect(next).not.toBe(list);
    expect(list).toEqual(['ana']);
  });

  it('keeps only the last VOICE_REMEMBERED_USERS_MAX entries', () => {
    let list: string[] = [];
    for (let i = 0; i < VOICE_REMEMBERED_USERS_MAX + 3; i += 1) {
      list = toggleVoiceUserMute(list, `u${i}`);
    }
    expect(list).toHaveLength(VOICE_REMEMBERED_USERS_MAX);
    expect(list[0]).toBe('u3');
    expect(list[list.length - 1]).toBe(`u${VOICE_REMEMBERED_USERS_MAX + 2}`);
  });
});

describe('applyVoiceAction', () => {
  const s = (muted: boolean, deafened: boolean): VoiceSelfState => ({ muted, deafened });

  it('toggle_mute flips muted when not deafened', () => {
    expect(applyVoiceAction(s(false, false), 'toggle_mute')).toEqual(s(true, false));
    expect(applyVoiceAction(s(true, false), 'toggle_mute')).toEqual(s(false, false));
  });

  it('toggle_deafen flips deafened and keeps muted', () => {
    expect(applyVoiceAction(s(false, false), 'toggle_deafen')).toEqual(s(false, true));
    expect(applyVoiceAction(s(true, false), 'toggle_deafen')).toEqual(s(true, true));
    expect(applyVoiceAction(s(true, true), 'toggle_deafen')).toEqual(s(true, false));
    expect(applyVoiceAction(s(false, true), 'toggle_deafen')).toEqual(s(false, false));
  });

  it('toggle_mute while deafened undeafens and unmutes', () => {
    expect(applyVoiceAction(s(false, true), 'toggle_mute')).toEqual(s(false, false));
    expect(applyVoiceAction(s(true, true), 'toggle_mute')).toEqual(s(false, false));
  });

  it('does not mutate the input', () => {
    const state = Object.freeze(s(false, false));
    expect(applyVoiceAction(state, 'toggle_mute')).not.toBe(state);
    expect(state).toEqual(s(false, false));
  });
});

describe('effectiveMicMuted', () => {
  it('is muted or deafened', () => {
    expect(effectiveMicMuted({ muted: false, deafened: false })).toBe(false);
    expect(effectiveMicMuted({ muted: true, deafened: false })).toBe(true);
    expect(effectiveMicMuted({ muted: false, deafened: true })).toBe(true);
    expect(effectiveMicMuted({ muted: true, deafened: true })).toBe(true);
  });
});
