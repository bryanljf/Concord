import { log } from './log';

/**
 * Global push-to-talk: the key is read with `GetAsyncKeyState`, so it works while a game has the
 * focus and the key (or mouse button) reaches no Concord window. Polling runs only while the
 * renderer is in a voice channel with push-to-talk as its mode and a key is chosen.
 */

const logger = log('push-to-talk');

/** Poll period: short enough that a tap does not feel late, cheap enough to leave on. */
const DEFAULT_INTERVAL_MS = 20;

/** `GetAsyncKeyState` sets the most significant bit while the key is down. */
const KEY_DOWN_BIT = 0x8000;

export interface KeyStateReader {
  /** True while the key with this Windows virtual-key code (or mouse button) is held. */
  isDown(vk: number): boolean;
}

/**
 * Binds `user32!GetAsyncKeyState` through koffi (an external dependency with a prebuilt binary,
 * required lazily like in `gpu-priority.ts`). Null off Windows or when it cannot be loaded.
 */
export function loadKeyStateReader(platform: string): KeyStateReader | null {
  if (platform !== 'win32') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const koffi = require('koffi') as typeof import('koffi');
    const user32 = koffi.load('user32.dll');
    const getAsyncKeyState = user32.func('int16 __stdcall GetAsyncKeyState(int vKey)');
    return {
      isDown: (vk) => ((getAsyncKeyState(vk) as number) & KEY_DOWN_BIT) !== 0,
    };
  } catch (err) {
    logger.warn('koffi could not be loaded; global push-to-talk is unavailable', err);
    return null;
  }
}

export interface PushToTalkPollerDeps {
  reader: KeyStateReader | null;
  /** Called only when the pressed state changes. */
  onChange(pressed: boolean): void;
  /** Defaults to 20 ms. */
  intervalMs?: number;
  setInterval?: (fn: () => void, ms: number) => unknown;
  clearInterval?: (handle: unknown) => void;
}

export interface PushToTalkPoller {
  /** The virtual-key code to watch, or null for none. */
  setKey(vk: number | null): void;
  /** Polls only while active (and a key is set). */
  setActive(active: boolean): void;
  dispose(): void;
}

export function createPushToTalkPoller(deps: PushToTalkPollerDeps): PushToTalkPoller {
  const { reader, onChange } = deps;
  const intervalMs = deps.intervalMs ?? DEFAULT_INTERVAL_MS;
  const startTimer = deps.setInterval ?? ((fn, ms) => setInterval(fn, ms));
  const stopTimer = deps.clearInterval ?? ((handle) => clearInterval(handle as NodeJS.Timeout));

  let key: number | null = null;
  let active = false;
  let disposed = false;
  let pressed = false;
  let timer: unknown = null;

  function emit(next: boolean): void {
    if (next === pressed) return;
    pressed = next;
    onChange(next);
  }

  function poll(): void {
    if (key === null || !reader) return;
    try {
      emit(reader.isDown(key));
    } catch (err) {
      logger.warn('could not read the key state; stopping', err);
      sync(true);
    }
  }

  /** Starts or stops the timer to match the state; `halt` forces it off (after a failure). */
  function sync(halt = false): void {
    const shouldRun = !halt && !disposed && active && key !== null && reader !== null;
    if (shouldRun && timer === null) {
      timer = startTimer(poll, intervalMs);
    } else if (!shouldRun && timer !== null) {
      stopTimer(timer);
      timer = null;
    }
    if (!shouldRun) emit(false);
  }

  return {
    setKey(vk) {
      if (vk === key) return;
      // A key held while it changes must not stay "pressed" for the old one.
      emit(false);
      key = vk;
      sync();
    },
    setActive(next) {
      if (next === active) return;
      active = next;
      sync();
    },
    dispose() {
      disposed = true;
      sync();
    },
  };
}
