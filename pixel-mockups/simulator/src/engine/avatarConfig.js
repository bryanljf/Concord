// game.avatarConfig: persisted in localStorage 'concord.pixel.avatar'; applying it updates the live avatar.
const KEY = 'concord.pixel.avatar';

export function loadSavedConfig(mod) {
  let saved = null;
  try { saved = JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { saved = null; }
  const fallback = mod?.DEFAULT_CONFIG ?? {};
  if (!saved) return fallback;
  try { return mod?.normalizeConfig ? mod.normalizeConfig(saved) : saved; } catch (e) { console.warn('[avatar] saved config invalid, using default', e); return fallback; }
}

export function createAvatarConfig(game, mod, initial) {
  let cfg = initial;
  return {
    get: () => cfg,
    set(next) {
      try { cfg = mod?.normalizeConfig ? mod.normalizeConfig(next) : next; } catch (e) { console.warn('[avatar] invalid config', e); return; }
      try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch { /* storage unavailable */ }
      try { game.player?.avatar?.setConfig(cfg); } catch (e) { console.warn('[avatar] setConfig failed', e); }
      game.events.emit('avatar:changed', cfg);
    },
  };
}
