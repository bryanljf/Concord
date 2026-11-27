import { globalShortcut } from 'electron';
import type { VoiceShortcutAction } from '../preload/api';
import { log } from './log';
import type { SettingsStore } from './settings';

const logger = log('shortcuts');

/**
 * Registers the global "transmitir" shortcut from settings and follows changes to it. A failed
 * registration (invalid accelerator or taken by another app) is logged and otherwise ignored.
 */
export function bindGlobalShortcut(settings: SettingsStore, onTrigger: () => void): () => void {
  let current: string | null = null;

  function register(accelerator: string): void {
    if (current) {
      globalShortcut.unregister(current);
      current = null;
    }
    const trimmed = accelerator.trim();
    if (trimmed === '') {
      logger.info('no shortcut configured');
      return;
    }
    try {
      if (globalShortcut.register(trimmed, onTrigger)) {
        current = trimmed;
        logger.info(`registered ${trimmed}`);
      } else {
        logger.warn(`could not register ${trimmed} (already in use?)`);
      }
    } catch (err) {
      logger.warn(`invalid shortcut ${trimmed}`, err);
    }
  }

  register(settings.get().shortcut);
  const unsubscribe = settings.onChange((next, previous) => {
    if (next.shortcut !== previous.shortcut) register(next.shortcut);
  });
  return () => {
    unsubscribe();
    if (current) globalShortcut.unregister(current);
    current = null;
  };
}

/**
 * Registers the global mute and deafen accelerators from settings (empty = none) and follows
 * changes to them. Failures are logged and otherwise ignored, like `bindGlobalShortcut`.
 */
export function bindVoiceShortcuts(
  settings: SettingsStore,
  onAction: (action: VoiceShortcutAction) => void,
): () => void {
  const bindings: readonly {
    field: 'muteShortcut' | 'deafenShortcut';
    action: VoiceShortcutAction;
  }[] = [
    { field: 'muteShortcut', action: 'toggle_mute' },
    { field: 'deafenShortcut', action: 'toggle_deafen' },
  ];
  const registered = new Map<VoiceShortcutAction, string>();

  function unregister(action: VoiceShortcutAction): void {
    const accelerator = registered.get(action);
    if (accelerator === undefined) return;
    globalShortcut.unregister(accelerator);
    registered.delete(action);
  }

  function register(action: VoiceShortcutAction, accelerator: string): void {
    unregister(action);
    const trimmed = accelerator.trim();
    if (trimmed === '') return;
    try {
      if (globalShortcut.register(trimmed, () => onAction(action))) {
        registered.set(action, trimmed);
        logger.info(`registered ${trimmed} (${action})`);
      } else {
        logger.warn(`could not register ${trimmed} for ${action} (already in use?)`);
      }
    } catch (err) {
      logger.warn(`invalid shortcut ${trimmed} for ${action}`, err);
    }
  }

  for (const { field, action } of bindings) register(action, settings.get()[field]);
  const unsubscribe = settings.onChange((next, previous) => {
    for (const { field, action } of bindings) {
      if (next[field] !== previous[field]) register(action, next[field]);
    }
  });
  return () => {
    unsubscribe();
    for (const { action } of bindings) unregister(action);
  };
}
