import { describe, expect, it } from 'vitest';
import type { Settings } from '../preload/api';
import { memoryStorage } from './fakes';
import {
  createSettingsStore,
  defaultSettings,
  sanitizePatch,
  sanitizeSettings,
  SETTINGS_STORAGE_KEY,
  SettingsValidationError,
  type StorageLike,
} from './settings';

const ORIGIN = 'https://concord.test';

function stored(map: Map<string, string>): unknown {
  const raw = map.get(SETTINGS_STORAGE_KEY);
  return raw === undefined ? undefined : JSON.parse(raw);
}

describe('createSettingsStore', () => {
  it('starts from the desktop defaults with this origin as the server', () => {
    const { storage, map } = memoryStorage();
    const store = createSettingsStore({ serverUrl: ORIGIN, storage: () => storage });
    expect(store.get()).toEqual(defaultSettings(ORIGIN));
    expect(store.get().serverUrl).toBe(ORIGIN);
    // Nothing is written until something changes.
    expect(map.size).toBe(0);
  });

  it('persists the whole object on update and notifies listeners', () => {
    const { storage, map } = memoryStorage();
    const store = createSettingsStore({ serverUrl: ORIGIN, storage: () => storage });
    const seen: [Settings, Settings][] = [];
    store.onChange((next, previous) => seen.push([next, previous]));
    const next = store.update({ viewerSounds: false, mutedRooms: ['jogos', 'jogos'] });
    expect(next.viewerSounds).toBe(false);
    expect(next.mutedRooms).toEqual(['jogos']);
    expect(stored(map)).toEqual(next);
    expect(seen).toHaveLength(1);
    expect(seen[0]?.[0]).toBe(next);
    expect(seen[0]?.[1].viewerSounds).toBe(true);
  });

  it('restores a stored object, field by field, ignoring the stored server', () => {
    const { storage } = memoryStorage({
      [SETTINGS_STORAGE_KEY]: JSON.stringify({
        serverUrl: 'http://somewhere.else',
        codec: 'vp9',
        viewerSounds: false,
        defaultQuality: 'standard',
        pipTileWidth: 1,
        shortcut: 7,
        unknown: true,
      }),
    });
    const store = createSettingsStore({ serverUrl: ORIGIN, storage: () => storage });
    const settings = store.get();
    expect(settings.serverUrl).toBe(ORIGIN);
    expect(settings.codec).toBe('vp9');
    expect(settings.viewerSounds).toBe(false);
    // A former preset name reads as its resolution × fps.
    expect(settings.defaultQuality).toBe('1080p30');
    // Invalid values go back to their defaults; unknown keys are dropped.
    expect(settings.pipTileWidth).toBe(320);
    expect(settings.shortcut).toBe('CommandOrControl+Shift+L');
    expect('unknown' in settings).toBe(false);
  });

  it('keeps the origin as the server even when a patch sets another', () => {
    const { storage } = memoryStorage();
    const store = createSettingsStore({ serverUrl: ORIGIN, storage: () => storage });
    expect(store.update({ serverUrl: 'http://other' }).serverUrl).toBe(ORIGIN);
  });

  it('uses the defaults for corrupt or non-object entries', () => {
    for (const raw of ['{not json', '[]', '"text"', 'null']) {
      const { storage } = memoryStorage({ [SETTINGS_STORAGE_KEY]: raw });
      const store = createSettingsStore({ serverUrl: ORIGIN, storage: () => storage });
      expect(store.get()).toEqual(defaultSettings(ORIGIN));
    }
  });

  it('works without storage, or with one that throws', () => {
    const none = createSettingsStore({ serverUrl: ORIGIN, storage: () => null });
    expect(none.update({ roomSounds: false }).roomSounds).toBe(false);

    const throwing = createSettingsStore({
      serverUrl: ORIGIN,
      storage: () => {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
    expect(throwing.get()).toEqual(defaultSettings(ORIGIN));
    expect(throwing.update({ roomSounds: false }).roomSounds).toBe(false);

    const full: StorageLike = {
      getItem: () => null,
      setItem: () => {
        throw new DOMException('quota', 'QuotaExceededError');
      },
      removeItem: () => undefined,
    };
    const quota = createSettingsStore({ serverUrl: ORIGIN, storage: () => full });
    expect(quota.update({ musicSounds: false }).musicSounds).toBe(false);
    expect(quota.get().musicSounds).toBe(false);
  });

  it('rejects an invalid patch without changing anything', () => {
    const { storage, map } = memoryStorage();
    const store = createSettingsStore({ serverUrl: ORIGIN, storage: () => storage });
    expect(() => store.update({ codec: 'h265' } as unknown as Partial<Settings>)).toThrow(
      SettingsValidationError,
    );
    expect(() => store.update({ nope: 1 } as unknown as Partial<Settings>)).toThrow(
      'Configuração inválida: nope.',
    );
    expect(map.size).toBe(0);
    expect(store.get()).toEqual(defaultSettings(ORIGIN));
  });
});

describe('sanitizeSettings / sanitizePatch', () => {
  it('rejects everything that is not an object', () => {
    const base = defaultSettings(ORIGIN);
    expect(sanitizeSettings(null, base)).toEqual({ settings: base, rejected: ['*'] });
    expect(sanitizeSettings([], base).rejected).toEqual(['*']);
    expect(() => sanitizePatch('x')).toThrow(SettingsValidationError);
  });

  it('validates every field with the desktop rules', () => {
    const base = defaultSettings(ORIGIN);
    const { settings, rejected } = sanitizeSettings(
      {
        pipPosition: { x: 10.4, y: 20.6 },
        pipLayout: 'diagonal',
        audioOutputDeviceId: null,
        cameraDeviceId: 42,
        videoEncoder: 'gpu',
        mutedUsers: ['ana', 3, 'ana'],
      },
      base,
    );
    expect(settings.pipPosition).toEqual({ x: 10, y: 21 });
    expect(settings.pipLayout).toBe('vertical');
    expect(settings.audioOutputDeviceId).toBeNull();
    expect(settings.cameraDeviceId).toBeNull();
    expect(settings.videoEncoder).toBe('gpu');
    expect(settings.mutedUsers).toEqual(['ana']);
    // In the order the fields are declared.
    expect(rejected).toEqual(['cameraDeviceId', 'pipLayout']);
  });
});

describe('voice settings', () => {
  const base = defaultSettings(ORIGIN);
  const run = (patch: Record<string, unknown>) => sanitizeSettings(patch, base);

  it('has the voice defaults', () => {
    expect(base).toMatchObject({
      voiceInputDeviceId: null,
      voiceInputVolume: 100,
      voiceInputMode: 'voice_activity',
      voiceSensitivityDb: null,
      pushToTalkKey: null,
      pushToTalkReleaseDelayMs: 200,
      noiseSuppression: 'rnnoise',
      echoCancellation: true,
      autoGainControl: true,
      voiceMuted: false,
      voiceDeafened: false,
      voiceVolumes: {},
      voiceMutedUsers: [],
      muteShortcut: '',
      deafenShortcut: '',
      voiceSounds: true,
    });
  });

  it('accepts valid values and rounds numbers', () => {
    const { settings, rejected } = run({
      voiceInputDeviceId: 'mic-1',
      voiceInputVolume: 150.4,
      voiceInputMode: 'push_to_talk',
      voiceSensitivityDb: -42.6,
      pushToTalkReleaseDelayMs: 350.5,
      noiseSuppression: 'gtcrn',
      echoCancellation: false,
      autoGainControl: false,
      voiceMuted: true,
      voiceDeafened: true,
      muteShortcut: 'Ctrl+M',
      deafenShortcut: 'x'.repeat(64),
      voiceSounds: false,
    });
    expect(rejected).toEqual([]);
    expect(settings).toMatchObject({
      voiceInputDeviceId: 'mic-1',
      voiceInputVolume: 150,
      voiceInputMode: 'push_to_talk',
      voiceSensitivityDb: -43,
      pushToTalkReleaseDelayMs: 351,
      noiseSuppression: 'gtcrn',
      echoCancellation: false,
      autoGainControl: false,
      voiceMuted: true,
      voiceDeafened: true,
      muteShortcut: 'Ctrl+M',
      deafenShortcut: 'x'.repeat(64),
      voiceSounds: false,
    });
    expect(run({ voiceInputVolume: 0 }).settings.voiceInputVolume).toBe(0);
    expect(run({ voiceInputVolume: 200 }).settings.voiceInputVolume).toBe(200);
    expect(run({ voiceSensitivityDb: -100 }).settings.voiceSensitivityDb).toBe(-100);
    expect(run({ voiceSensitivityDb: 0 }).settings.voiceSensitivityDb).toBe(0);
    expect(run({ voiceSensitivityDb: null }).rejected).toEqual([]);
    expect(run({ voiceInputDeviceId: null }).rejected).toEqual([]);
  });

  it('rejects out-of-range or mistyped values, keeping the base', () => {
    for (const [key, values] of Object.entries({
      voiceInputVolume: [250, -1, Number.NaN, Infinity, '100', null],
      voiceSensitivityDb: [5, -101, Number.NaN, '-40'],
      pushToTalkReleaseDelayMs: [-1, 2001, Number.NaN, '200', null],
      voiceInputMode: ['toggle', 1, null],
      noiseSuppression: ['on', 'speex', true, null],
      voiceInputDeviceId: [5, {}],
      echoCancellation: ['true', 1],
      autoGainControl: [0, null],
      voiceMuted: ['no'],
      voiceDeafened: [1],
      voiceSounds: ['yes'],
      muteShortcut: ['x'.repeat(65), 3],
      deafenShortcut: ['x'.repeat(65), null],
    }) as [string, unknown[]][]) {
      for (const value of values) {
        const { settings, rejected } = run({ [key]: value });
        expect(rejected, `${key}=${String(value)}`).toEqual([key]);
        expect((settings as unknown as Record<string, unknown>)[key]).toEqual(
          (base as unknown as Record<string, unknown>)[key],
        );
      }
    }
  });

  it('accepts every noise suppression mode', () => {
    for (const mode of ['off', 'standard', 'rnnoise', 'gtcrn']) {
      expect(run({ noiseSuppression: mode }).settings.noiseSuppression).toBe(mode);
    }
  });

  it('validates the push-to-talk key shape and strips extra fields', () => {
    const ok = run({ pushToTalkKey: { vk: 0x56, code: 'KeyV', label: 'V', extra: 1 } });
    expect(ok.rejected).toEqual([]);
    expect(ok.settings.pushToTalkKey).toEqual({ vk: 0x56, code: 'KeyV', label: 'V' });
    expect(run({ pushToTalkKey: null }).rejected).toEqual([]);
    expect(run({ pushToTalkKey: { vk: 1, code: 'c', label: 'l' } }).rejected).toEqual([]);
    expect(run({ pushToTalkKey: { vk: 254, code: 'c', label: 'l' } }).rejected).toEqual([]);
    const bad: unknown[] = [
      { vk: 0x56, code: 'KeyV' },
      { vk: 0x56, label: 'V' },
      { code: 'KeyV', label: 'V' },
      { vk: 0, code: 'KeyV', label: 'V' },
      { vk: 255, code: 'KeyV', label: 'V' },
      { vk: 1.5, code: 'KeyV', label: 'V' },
      { vk: '86', code: 'KeyV', label: 'V' },
      { vk: 0x56, code: '', label: 'V' },
      { vk: 0x56, code: 'KeyV', label: '' },
      { vk: 0x56, code: 'c'.repeat(33), label: 'V' },
      { vk: 0x56, code: 'KeyV', label: 'l'.repeat(33) },
      'KeyV',
      42,
      [],
    ];
    for (const value of bad) {
      const result = run({ pushToTalkKey: value });
      expect(result.rejected, JSON.stringify(value)).toEqual(['pushToTalkKey']);
      expect(result.settings.pushToTalkKey).toBeNull();
    }
    const max = { vk: 10, code: 'c'.repeat(32), label: 'l'.repeat(32) };
    expect(run({ pushToTalkKey: max }).settings.pushToTalkKey).toEqual(max);
  });

  it('filters and rounds voiceVolumes', () => {
    const { settings, rejected } = run({
      voiceVolumes: {
        ana: 150.4,
        bia: 100,
        caio: 0,
        dani: 200,
        eva: 201,
        flavia: -1,
        gui: '50',
        hugo: Number.NaN,
        [''.padEnd(65, 'k')]: 50,
        '': 50,
        iris: 99.6,
        jose: 100.4,
      },
    });
    expect(rejected).toEqual([]);
    expect(settings.voiceVolumes).toEqual({ ana: 150, caio: 0, dani: 200 });
  });

  it('rejects a non-object voiceVolumes', () => {
    for (const value of [null, [], 'x', 5]) {
      const { settings, rejected } = run({ voiceVolumes: value });
      expect(rejected).toEqual(['voiceVolumes']);
      expect(settings.voiceVolumes).toEqual({});
    }
  });

  it('keeps the last 200 voiceVolumes', () => {
    const volumes: Record<string, number> = {};
    for (let i = 0; i < 250; i++) volumes[`u${i}`] = 50;
    const kept = run({ voiceVolumes: volumes }).settings.voiceVolumes;
    const keys = Object.keys(kept);
    expect(keys).toHaveLength(200);
    expect(keys[0]).toBe('u50');
    expect(keys[199]).toBe('u249');
  });

  it('dedupes voiceMutedUsers and keeps the last 200', () => {
    expect(run({ voiceMutedUsers: ['ana', 3, 'ana', 'bia'] }).settings.voiceMutedUsers).toEqual([
      'ana',
      'bia',
    ]);
    const many = Array.from({ length: 250 }, (_, i) => `u${i}`);
    const kept = run({ voiceMutedUsers: many }).settings.voiceMutedUsers;
    expect(kept).toHaveLength(200);
    expect(kept[0]).toBe('u50');
    expect(kept[199]).toBe('u249');
    const rejected = run({ voiceMutedUsers: 'ana' });
    expect(rejected.rejected).toEqual(['voiceMutedUsers']);
  });
});
