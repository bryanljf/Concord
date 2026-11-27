import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const electronMock = vi.hoisted(() => ({
  userDataDir: '',
  encryptionAvailable: true,
}));

vi.mock('electron', () => ({
  app: { getPath: () => electronMock.userDataDir },
  safeStorage: {
    isEncryptionAvailable: () => electronMock.encryptionAvailable,
    encryptString: (text: string) => Buffer.from(`enc(${text})`, 'utf8'),
    decryptString: (buffer: Buffer) => {
      const text = buffer.toString('utf8');
      if (!text.startsWith('enc(')) throw new Error('not encrypted by us');
      return text.slice(4, -1);
    },
  },
}));

import {
  createSettingsStore,
  defaultSettings,
  sanitizePatch,
  sanitizeSettings,
  sanitizeUser,
  SettingsValidationError,
} from './settings';

let dir: string;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'concord-settings-'));
  electronMock.userDataDir = dir;
  electronMock.encryptionAvailable = true;
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function readStored(): Record<string, unknown> {
  return JSON.parse(readFileSync(join(dir, 'settings.json'), 'utf8')) as Record<string, unknown>;
}

describe('sanitizeSettings', () => {
  it('falls back to defaults per invalid or unknown field', () => {
    const { settings, rejected } = sanitizeSettings({
      serverUrl: 'ftp://nope',
      launchAtLogin: false,
      followDiscord: 'yes',
      shortcut: 'Alt+L',
      defaultQuality: 'ultra',
      codec: 'vp9',
      mutedRooms: ['jogos', 7, 'jogos'],
      mutedUsers: 'ana',
      audioOutputDeviceId: 'dev-1',
      trayNoticeShown: true,
      somethingElse: 1,
    });
    expect(settings).toEqual({
      ...defaultSettings(),
      launchAtLogin: false,
      shortcut: 'Alt+L',
      codec: 'vp9',
      mutedRooms: ['jogos'],
      audioOutputDeviceId: 'dev-1',
      trayNoticeShown: true,
    });
    expect(rejected).toEqual(['serverUrl', 'followDiscord', 'defaultQuality', 'mutedUsers']);
  });

  it('encodes on the CPU unless the GPU is chosen', () => {
    expect(defaultSettings().videoEncoder).toBe('cpu');
    expect(sanitizeSettings({ videoEncoder: 'gpu' }).settings.videoEncoder).toBe('gpu');
    expect(sanitizeSettings({ videoEncoder: 'nvenc' }).rejected).toEqual(['videoEncoder']);
  });

  it('reads the former quality presets as resolution × frame rate', () => {
    expect(sanitizeSettings({ defaultQuality: 'light' }).settings.defaultQuality).toBe('720p30');
    expect(sanitizeSettings({ defaultQuality: 'standard' }).settings.defaultQuality).toBe(
      '1080p30',
    );
    expect(sanitizeSettings({ defaultQuality: 'game' }).settings.defaultQuality).toBe('1080p60');
    expect(sanitizeSettings({ defaultQuality: '1440p15' }).settings.defaultQuality).toBe('1440p15');
    expect(defaultSettings().defaultQuality).toBe('1080p30');
  });

  it('returns defaults for non-objects', () => {
    expect(sanitizeSettings(null).settings).toEqual(defaultSettings());
    expect(sanitizeSettings([1]).settings).toEqual(defaultSettings());
  });
});

describe('camera and picture-in-picture settings', () => {
  it('has the documented defaults', () => {
    expect(defaultSettings()).toMatchObject({
      cameraDeviceId: null,
      pipAlwaysOnTop: true,
      pipLayout: 'vertical',
      pipTileWidth: 320,
      pipPosition: null,
    });
  });

  it('validates and normalises each field', () => {
    expect(
      sanitizePatch({
        cameraDeviceId: 'cam-1',
        pipAlwaysOnTop: false,
        pipLayout: 'horizontal',
        pipTileWidth: 480.6,
        pipPosition: { x: 10.4, y: -20.6 },
      }),
    ).toEqual({
      cameraDeviceId: 'cam-1',
      pipAlwaysOnTop: false,
      pipLayout: 'horizontal',
      pipTileWidth: 481,
      pipPosition: { x: 10, y: -21 },
    });
    expect(sanitizePatch({ cameraDeviceId: null, pipPosition: null })).toEqual({
      cameraDeviceId: null,
      pipPosition: null,
    });
    expect(sanitizePatch({ pipTileWidth: 120, pipPosition: { x: 0, y: 0, z: 1 } })).toEqual({
      pipTileWidth: 120,
      pipPosition: { x: 0, y: 0 },
    });
  });

  it('rejects bad values', () => {
    const bad: Record<string, unknown>[] = [
      { cameraDeviceId: 7 },
      { pipAlwaysOnTop: 'yes' },
      { pipLayout: 'grid' },
      { pipTileWidth: 119 },
      { pipTileWidth: 4001 },
      { pipTileWidth: Number.NaN },
      { pipTileWidth: Number.POSITIVE_INFINITY },
      { pipTileWidth: '320' },
      { pipPosition: { x: 1 } },
      { pipPosition: { x: 1, y: Number.NaN } },
      { pipPosition: [1, 2] },
      { pipPosition: 'top-right' },
    ];
    for (const patch of bad) expect(() => sanitizePatch(patch)).toThrow(SettingsValidationError);
  });

  it('resets invalid stored values to the defaults', () => {
    const { settings, rejected } = sanitizeSettings({
      pipTileWidth: 10_000,
      pipPosition: { x: 'a', y: 2 },
      pipLayout: 'horizontal',
    });
    expect(settings).toMatchObject({
      pipTileWidth: 320,
      pipPosition: null,
      pipLayout: 'horizontal',
    });
    expect(rejected).toEqual(['pipTileWidth', 'pipPosition']);
  });
});

describe('music settings', () => {
  it('plays the Jam chime by default', () => {
    expect(defaultSettings().musicSounds).toBe(true);
  });

  it('accepts only booleans', () => {
    expect(sanitizePatch({ musicSounds: false })).toEqual({ musicSounds: false });
    expect(() => sanitizePatch({ musicSounds: 'no' })).toThrow(SettingsValidationError);
    expect(() => sanitizePatch({ musicSounds: null })).toThrow(SettingsValidationError);
  });

  it('keeps the stored value and resets a broken one', () => {
    expect(sanitizeSettings({ musicSounds: false }).settings.musicSounds).toBe(false);
    const { settings, rejected } = sanitizeSettings({ musicSounds: 1 });
    expect(settings.musicSounds).toBe(true);
    expect(rejected).toEqual(['musicSounds']);
  });
});

describe('sidebar settings', () => {
  it('starts with the rooms sidebar expanded', () => {
    expect(defaultSettings().sidebarCollapsed).toBe(false);
  });

  it('accepts only booleans', () => {
    expect(sanitizePatch({ sidebarCollapsed: true })).toEqual({ sidebarCollapsed: true });
    expect(() => sanitizePatch({ sidebarCollapsed: 'yes' })).toThrow(SettingsValidationError);
    expect(() => sanitizePatch({ sidebarCollapsed: null })).toThrow(SettingsValidationError);
  });

  it('keeps the stored value, resets a broken one and fills it in for older files', () => {
    expect(sanitizeSettings({ sidebarCollapsed: true }).settings.sidebarCollapsed).toBe(true);
    const { settings, rejected } = sanitizeSettings({ sidebarCollapsed: 0 });
    expect(settings.sidebarCollapsed).toBe(false);
    expect(rejected).toEqual(['sidebarCollapsed']);
    expect(sanitizeSettings({ roomSounds: false }).settings.sidebarCollapsed).toBe(false);
  });
});

describe('sanitizePatch', () => {
  it('throws on unknown or invalid fields and keeps valid ones', () => {
    expect(sanitizePatch({ followDiscord: false, mutedUsers: ['ana'] })).toEqual({
      followDiscord: false,
      mutedUsers: ['ana'],
    });
    expect(() => sanitizePatch({ nope: 1 })).toThrow(SettingsValidationError);
    expect(() => sanitizePatch({ shortcut: 5 })).toThrow('Configuração inválida: shortcut.');
    expect(() => sanitizePatch('x')).toThrow(SettingsValidationError);
  });
});

describe('createSettingsStore', () => {
  it('uses <userData>/settings.json and starts from defaults', () => {
    const store = createSettingsStore();
    expect(store.filePath).toBe(join(dir, 'settings.json'));
    expect(store.get()).toEqual(defaultSettings());
    expect(store.getKey()).toBeNull();
    expect(store.getUser()).toBeNull();
    expect(existsSync(store.filePath)).toBe(false);
  });

  it('persists updates atomically and notifies listeners', () => {
    const store = createSettingsStore();
    const calls: [string, string][] = [];
    const unsubscribe = store.onChange((next, previous) => {
      calls.push([previous.shortcut, next.shortcut]);
    });
    const next = store.update({ shortcut: 'Alt+T', mutedRooms: ['filme'] });
    expect(next.shortcut).toBe('Alt+T');
    expect(store.get()).toBe(next);
    expect(calls).toEqual([['CommandOrControl+Shift+L', 'Alt+T']]);
    expect(readStored()).toMatchObject({ shortcut: 'Alt+T', mutedRooms: ['filme'] });
    expect(readdirSync(dir)).toEqual(['settings.json']);

    unsubscribe();
    store.update({ shortcut: 'Alt+U' });
    expect(calls).toHaveLength(1);

    const reloaded = createSettingsStore();
    expect(reloaded.get()).toEqual({
      ...defaultSettings(),
      shortcut: 'Alt+U',
      mutedRooms: ['filme'],
    });
  });

  it('rejects invalid patches without touching the file', () => {
    const store = createSettingsStore();
    expect(() => store.update({ codec: 'h265' as 'h264' })).toThrow(SettingsValidationError);
    expect(existsSync(store.filePath)).toBe(false);
  });

  it('repairs invalid fields and ignores unknown ones when loading', () => {
    writeFileSync(
      join(dir, 'settings.json'),
      JSON.stringify({ serverUrl: 'https://concord.example', launchAtLogin: 'no', foo: 1 }),
    );
    const store = createSettingsStore();
    expect(store.get()).toEqual({ ...defaultSettings(), serverUrl: 'https://concord.example' });
  });

  it('falls back to defaults when the file is not valid JSON', () => {
    writeFileSync(join(dir, 'settings.json'), '{ not json');
    expect(createSettingsStore().get()).toEqual(defaultSettings());
  });

  it('stores the key encrypted (never in plain text) and the user alongside', () => {
    const store = createSettingsStore();
    store.setKey('super-secret-key');
    store.setUser({ id: 'bryan', displayName: 'Bryan', admin: false });
    const stored = readStored();
    expect(JSON.stringify(stored)).not.toContain('super-secret-key');
    expect(Buffer.from(stored.encryptedKey as string, 'base64').toString('utf8')).toBe(
      'enc(super-secret-key)',
    );
    expect(stored.user).toEqual({ id: 'bryan', displayName: 'Bryan', admin: false });

    const reloaded = createSettingsStore();
    expect(reloaded.getKey()).toBe('super-secret-key');
    // Fields an older user record lacks come back as null after a reload.
    expect(reloaded.getUser()).toEqual({
      id: 'bryan',
      displayName: 'Bryan',
      admin: false,
      avatarUrl: null,
      discordName: null,
      nickname: null,
    });

    reloaded.clearKey();
    reloaded.setUser(null);
    expect(reloaded.getKey()).toBeNull();
    expect(readStored()).not.toHaveProperty('encryptedKey');
    expect(readStored()).not.toHaveProperty('user');
  });

  it('falls back to a plain: prefix when encryption is unavailable, and upgrades later', () => {
    electronMock.encryptionAvailable = false;
    const store = createSettingsStore();
    store.setKey('k1');
    expect(readStored().encryptedKey).toBe('plain:k1');
    expect(createSettingsStore().getKey()).toBe('k1');

    electronMock.encryptionAvailable = true;
    const upgraded = createSettingsStore();
    expect(upgraded.getKey()).toBe('k1');
    expect(readStored().encryptedKey).not.toBe('plain:k1');
    expect(createSettingsStore().getKey()).toBe('k1');
  });

  it('treats an undecryptable key as absent', () => {
    writeFileSync(
      join(dir, 'settings.json'),
      JSON.stringify({ encryptedKey: Buffer.from('garbage').toString('base64') }),
    );
    expect(createSettingsStore().getKey()).toBeNull();
  });
});

describe('sanitizeUser', () => {
  const avatarUrl = 'https://cdn.discordapp.com/avatars/123/abc.png';

  it('keeps avatarUrl, discordName and nickname', () => {
    const user = {
      id: 'bryan',
      displayName: 'Bryzinho',
      admin: true,
      avatarUrl,
      discordName: 'Bryan',
      nickname: 'Bryzinho',
    };
    expect(sanitizeUser({ ...user, secret: 'x' })).toEqual(user);
  });

  it('drops avatars outside cdn.discordapp.com and wrongly typed names', () => {
    expect(
      sanitizeUser({
        id: 'bryan',
        displayName: 'Bryan',
        avatarUrl: 'file:///C:/evil.png',
        discordName: ['Bryan'],
        nickname: false,
      }),
    ).toEqual({
      id: 'bryan',
      displayName: 'Bryan',
      admin: false,
      avatarUrl: null,
      discordName: null,
      nickname: null,
    });
    expect(sanitizeUser({ id: 'bryan' })).toBeNull();
    expect(sanitizeUser('bryan')).toBeNull();
  });

  it('round-trips the profile through settings.json', () => {
    const store = createSettingsStore();
    store.setKey('k');
    store.setUser({
      id: 'bryan',
      displayName: 'Bryzinho',
      admin: false,
      avatarUrl,
      discordName: 'Bryan',
      nickname: 'Bryzinho',
    });
    expect(createSettingsStore().getUser()).toEqual({
      id: 'bryan',
      displayName: 'Bryzinho',
      admin: false,
      avatarUrl,
      discordName: 'Bryan',
      nickname: 'Bryzinho',
    });
  });
});

describe('voice settings', () => {
  const base = defaultSettings();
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
