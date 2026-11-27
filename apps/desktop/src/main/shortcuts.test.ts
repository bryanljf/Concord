import { beforeEach, describe, expect, it, vi } from 'vitest';

const shortcutMock = vi.hoisted(() => ({
  registered: new Map<string, () => void>(),
  fail: new Set<string>(),
  throwOn: new Set<string>(),
}));

vi.mock('electron', () => ({
  globalShortcut: {
    register: (accelerator: string, callback: () => void) => {
      if (shortcutMock.throwOn.has(accelerator)) throw new Error('invalid accelerator');
      if (shortcutMock.fail.has(accelerator)) return false;
      shortcutMock.registered.set(accelerator, callback);
      return true;
    },
    unregister: (accelerator: string) => {
      shortcutMock.registered.delete(accelerator);
    },
  },
}));

vi.mock('./log', () => ({
  log: () => ({ debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() }),
}));

import { bindVoiceShortcuts } from './shortcuts';
import type { Settings } from '../preload/api';
import type { SettingsStore } from './settings';

type Listener = (next: Settings, previous: Settings) => void;

function fakeStore(initial: Pick<Settings, 'muteShortcut' | 'deafenShortcut'>) {
  let current = initial;
  const listeners = new Set<Listener>();
  const store = {
    get: () => current as Settings,
    onChange: (listener: Listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  } as unknown as SettingsStore;
  return {
    store,
    listeners,
    set(patch: Partial<Pick<Settings, 'muteShortcut' | 'deafenShortcut'>>) {
      const previous = current;
      current = { ...current, ...patch };
      for (const listener of [...listeners]) listener(current as Settings, previous as Settings);
    },
  };
}

beforeEach(() => {
  shortcutMock.registered.clear();
  shortcutMock.fail.clear();
  shortcutMock.throwOn.clear();
});

describe('bindVoiceShortcuts', () => {
  it('registers nothing for empty shortcuts', () => {
    const { store } = fakeStore({ muteShortcut: '', deafenShortcut: '  ' });
    bindVoiceShortcuts(store, vi.fn());
    expect(shortcutMock.registered.size).toBe(0);
  });

  it('registers both accelerators and maps them to actions', () => {
    const { store } = fakeStore({ muteShortcut: ' Ctrl+M ', deafenShortcut: 'Ctrl+D' });
    const onAction = vi.fn();
    bindVoiceShortcuts(store, onAction);
    shortcutMock.registered.get('Ctrl+M')?.();
    shortcutMock.registered.get('Ctrl+D')?.();
    expect(onAction.mock.calls).toEqual([['toggle_mute'], ['toggle_deafen']]);
  });

  it('re-registers only the shortcut that changed', () => {
    const fake = fakeStore({ muteShortcut: 'Ctrl+M', deafenShortcut: 'Ctrl+D' });
    bindVoiceShortcuts(fake.store, vi.fn());
    fake.set({ muteShortcut: 'Ctrl+N' });
    expect([...shortcutMock.registered.keys()].sort()).toEqual(['Ctrl+D', 'Ctrl+N']);
    fake.set({ deafenShortcut: '' });
    expect([...shortcutMock.registered.keys()]).toEqual(['Ctrl+N']);
  });

  it('survives a refused or invalid accelerator', () => {
    shortcutMock.fail.add('Ctrl+M');
    shortcutMock.throwOn.add('bogus');
    const fake = fakeStore({ muteShortcut: 'Ctrl+M', deafenShortcut: 'bogus' });
    expect(() => bindVoiceShortcuts(fake.store, vi.fn())).not.toThrow();
    expect(shortcutMock.registered.size).toBe(0);
    fake.set({ deafenShortcut: 'Ctrl+D' });
    expect([...shortcutMock.registered.keys()]).toEqual(['Ctrl+D']);
  });

  it('unbinds everything and stops following settings', () => {
    const fake = fakeStore({ muteShortcut: 'Ctrl+M', deafenShortcut: 'Ctrl+D' });
    const unbind = bindVoiceShortcuts(fake.store, vi.fn());
    unbind();
    expect(shortcutMock.registered.size).toBe(0);
    expect(fake.listeners.size).toBe(0);
    fake.set({ muteShortcut: 'Ctrl+X' });
    expect(shortcutMock.registered.size).toBe(0);
  });
});
