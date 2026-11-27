import { describe, expect, it, vi } from 'vitest';
import { createPushToTalkPoller, loadKeyStateReader, type KeyStateReader } from './push-to-talk';

const VK = 0x56;

function setup(options: { reader?: KeyStateReader | null; intervalMs?: number } = {}) {
  const down = new Set<number>();
  const reader: KeyStateReader | null =
    options.reader === undefined ? { isDown: (vk) => down.has(vk) } : options.reader;
  const changes: boolean[] = [];
  let tick: (() => void) | null = null;
  const setIntervalFake = vi.fn((fn: () => void, ...rest: [number]) => {
    void rest;
    tick = fn;
    return 'handle';
  });
  const clearIntervalFake = vi.fn((...args: [unknown]) => {
    void args;
    tick = null;
  });
  const poller = createPushToTalkPoller({
    reader,
    onChange: (pressed) => changes.push(pressed),
    setInterval: setIntervalFake,
    clearInterval: clearIntervalFake,
    ...(options.intervalMs === undefined ? {} : { intervalMs: options.intervalMs }),
  });
  return {
    poller,
    down,
    changes,
    setIntervalFake,
    clearIntervalFake,
    tick: () => tick?.(),
    polling: () => tick !== null,
  };
}

describe('createPushToTalkPoller', () => {
  it('does not poll while inactive or without a key', () => {
    const t = setup();
    expect(t.polling()).toBe(false);
    t.poller.setKey(VK);
    expect(t.polling()).toBe(false);
    t.poller.setKey(null);
    t.poller.setActive(true);
    expect(t.polling()).toBe(false);
    expect(t.setIntervalFake).not.toHaveBeenCalled();
  });

  it('never polls with a null reader', () => {
    const t = setup({ reader: null });
    t.poller.setKey(VK);
    t.poller.setActive(true);
    expect(t.setIntervalFake).not.toHaveBeenCalled();
    expect(t.changes).toEqual([]);
  });

  it('polls every 20 ms by default and honors intervalMs', () => {
    const a = setup();
    a.poller.setKey(VK);
    a.poller.setActive(true);
    expect(a.setIntervalFake).toHaveBeenCalledTimes(1);
    expect(a.setIntervalFake.mock.calls[0]?.[1]).toBe(20);
    const b = setup({ intervalMs: 50 });
    b.poller.setKey(VK);
    b.poller.setActive(true);
    expect(b.setIntervalFake.mock.calls[0]?.[1]).toBe(50);
  });

  it('emits true on press and false on release, only on change', () => {
    const t = setup();
    t.poller.setKey(VK);
    t.poller.setActive(true);
    t.tick();
    t.tick();
    expect(t.changes).toEqual([]);
    t.down.add(VK);
    t.tick();
    t.tick();
    expect(t.changes).toEqual([true]);
    t.down.delete(VK);
    t.tick();
    t.tick();
    expect(t.changes).toEqual([true, false]);
  });

  it('ignores other keys', () => {
    const t = setup();
    t.poller.setKey(VK);
    t.poller.setActive(true);
    t.down.add(0x41);
    t.tick();
    expect(t.changes).toEqual([]);
  });

  it('emits false once when deactivated while pressed, and stops polling', () => {
    const t = setup();
    t.poller.setKey(VK);
    t.poller.setActive(true);
    t.down.add(VK);
    t.tick();
    t.poller.setActive(false);
    expect(t.changes).toEqual([true, false]);
    expect(t.polling()).toBe(false);
    expect(t.clearIntervalFake).toHaveBeenCalledTimes(1);
    t.poller.setActive(false);
    expect(t.changes).toEqual([true, false]);
  });

  it('emits false once when the key changes while pressed', () => {
    const t = setup();
    t.poller.setKey(VK);
    t.poller.setActive(true);
    t.down.add(VK);
    t.tick();
    t.poller.setKey(0x42);
    expect(t.changes).toEqual([true, false]);
    t.tick();
    expect(t.changes).toEqual([true, false]);
    t.poller.setKey(null);
    expect(t.polling()).toBe(false);
    expect(t.changes).toEqual([true, false]);
  });

  it('emits false once on dispose while pressed', () => {
    const t = setup();
    t.poller.setKey(VK);
    t.poller.setActive(true);
    t.down.add(VK);
    t.tick();
    t.poller.dispose();
    expect(t.changes).toEqual([true, false]);
    expect(t.polling()).toBe(false);
    t.poller.dispose();
    expect(t.changes).toEqual([true, false]);
  });

  it('does not emit on dispose when not pressed', () => {
    const t = setup();
    t.poller.setKey(VK);
    t.poller.setActive(true);
    t.poller.dispose();
    expect(t.changes).toEqual([]);
  });

  it('resumes after reactivation, with a still-held key emitting true again', () => {
    const t = setup();
    t.poller.setKey(VK);
    t.poller.setActive(true);
    t.down.add(VK);
    t.tick();
    t.poller.setActive(false);
    t.poller.setActive(true);
    expect(t.polling()).toBe(true);
    t.tick();
    expect(t.changes).toEqual([true, false, true]);
    t.down.delete(VK);
    t.tick();
    expect(t.changes).toEqual([true, false, true, false]);
  });
});

describe('loadKeyStateReader', () => {
  it('returns null off Windows', () => {
    expect(loadKeyStateReader('linux')).toBeNull();
    expect(loadKeyStateReader('darwin')).toBeNull();
  });

  it.runIf(process.platform === 'win32')(
    'returns a reader or null on Windows, never throws',
    () => {
      const reader = loadKeyStateReader('win32');
      if (reader) expect(typeof reader.isDown(0x56)).toBe('boolean');
      else expect(reader).toBeNull();
    },
  );
});
