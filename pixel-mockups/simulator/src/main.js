// Concord Pixel runtime: builds the `game` object (see CONTRACT.md), loads rooms/avatar/systems, runs the loop.
import { createEvents, createSprites, createParticles, createInput } from './engine/core.js';
import { createUi } from './engine/ui.js';
import { createHud } from './engine/hud.js';
import { createInteractions } from './engine/interact.js';
import { createPlayer } from './engine/player.js';
import { createPlaceholderAvatar } from './engine/placeholder.js';
import { createAvatarConfig, loadSavedConfig } from './engine/avatarConfig.js';
import { render, VIEW } from './engine/render.js';
import { loadMap, WORLD } from './world/map.js';

export { ensureCss } from './engine/ui.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d', { alpha: false });
const stage = document.getElementById('stage');

// ---- integer scaling ----
function resize() {
  const s = Math.max(1, Math.floor(Math.min(window.innerWidth / VIEW.w, window.innerHeight / VIEW.h)));
  stage.style.width = `${VIEW.w * s}px`;
  stage.style.height = `${VIEW.h * s}px`;
}
window.addEventListener('resize', resize);
resize();

const game = {
  time: 0, dt: 0,
  view: { x: 0, y: 0, w: VIEW.w, h: VIEW.h },
  debug: { on: false, minimap: false },
  currentRoom: null,
  canvas,
};
game.events = createEvents();
game.sprites = createSprites();
game.particles = createParticles();
game.ui = createUi(document.getElementById('ui'));
game.hud = createHud(game);
game.input = createInput(canvas, (cx, cy) => {
  const r = canvas.getBoundingClientRect();
  return { x: game.view.x + ((cx - r.left) / r.width) * VIEW.w, y: game.view.y + ((cy - r.top) / r.height) * VIEW.h };
});
window.game = game; // handy for debugging / smoke tests

async function tryImport(path) {
  try { return await import(path); } catch (e) { console.warn(`[boot] ${path} unavailable:`, e?.message ?? e); return null; }
}

async function boot() {
  game.map = await loadMap(game.sprites);
  game.interactions = createInteractions(game);

  const avatarMod = await tryImport('./character/avatar.js');
  const config = loadSavedConfig(avatarMod);
  let avatar;
  try {
    if (!avatarMod?.createAvatar) throw new Error('createAvatar missing');
    avatar = avatarMod.createAvatar(config);
    avatar.frame('down', 'idle', 0); // fail early if the avatar is broken
  } catch (e) {
    console.warn('[boot] avatar unavailable, using placeholder:', e?.message ?? e);
    avatar = createPlaceholderAvatar(config);
  }
  game.avatarConfig = createAvatarConfig(game, avatarMod, config);
  game.player = createPlayer(game, avatar, { x: 640, y: 392 });

  // systems, in contract order; then each room's install
  for (const name of ['items', 'music', 'streams', 'weather', 'phone']) {
    const m = await tryImport(`./systems/${name}.js`);
    try { m?.install?.(game); } catch (e) { console.warn(`[boot] systems/${name} install failed:`, e); }
  }
  for (const room of game.map.rooms) {
    try { room.module.install?.(game, room); } catch (e) { console.warn(`[boot] install(${room.id}) failed:`, e); }
  }
  try { await document.fonts?.load('10px PixelUI'); await document.fonts?.load('20px PixelTitle'); } catch { /* fonts optional */ }

  const first = game.map.roomAt(game.player.x, game.player.y);
  game.currentRoom = first?.id ?? null;
  game.events.emit('room:enter', { id: game.currentRoom, prev: null });
  requestAnimationFrame(loop);
}

// ---- start overlay (WebAudio needs a user gesture) ----
let started = false;
const startEl = document.getElementById('start');
function start() {
  if (started) return;
  started = true;
  startEl.classList.add('hidden');
  game.input.clear();
  game.events.emit('audio:unlock');
}
document.getElementById('start-btn').addEventListener('click', start);
window.addEventListener('keydown', (e) => { if (!started && (e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); start(); } });

// ---- loop ----
let last = performance.now(), fpsAcc = 0, fpsN = 0, fps = 0;
const INV_KEYS = ['1', '2', '3', '4', '5'];

function handleInput() {
  const p = game.player, input = game.input;
  const locked = p.locked || game.ui.isOpen() || p.busy;
  if (input.rawPressed('F3')) game.debug.on = !game.debug.on;
  if (input.rawPressed('KeyM')) game.debug.minimap = !game.debug.minimap;
  if (locked) { input.takeClick(); return; }

  INV_KEYS.forEach((k, i) => { if (input.pressed(k)) { try { game.inventory?.select?.(i); } catch (e) { console.warn(e); } } });
  if (input.pressed('use')) { try { game.inventory?.useSelected?.(); } catch (e) { console.warn(e); } }

  const near = game.interactions.nearest();
  if (input.pressed('interact') && near) game.interactions.trigger(near);

  const click = input.takeClick();
  if (click) {
    const hs = game.interactions.atPoint(click.x, click.y);
    if (hs) {
      if (hs.dist <= (hs.clickRadius ?? game.interactions.CLICK_RANGE)) game.interactions.trigger(hs);
      else { game.ui.toast('Chegue mais perto'); p.walkTo(Math.max(0, hs.rect.x + hs.rect.w / 2), hs.rect.y + hs.rect.h + 8); }
    } else p.walkTo(click.x, click.y);
  }
}

function loop(now) {
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  game.dt = dt;
  game.time += dt;
  fpsAcc += dt; fpsN++;
  if (fpsAcc >= 0.5) { fps = Math.round(fpsN / fpsAcc); fpsAcc = 0; fpsN = 0; }

  const p = game.player;
  if (started) { handleInput(); } else game.input.takeClick();
  p.update(started ? dt : 0);

  // camera frames the player's room on any axis where it fits the view (so a room's back wall, TV
  // and DJ booth are never cut off), follows the player otherwise; clamped to the world, integer
  // coords keep pixels crisp
  const here = game.map.roomAt(p.x, p.y);
  let cx = p.x - VIEW.w / 2, cy = p.y - 24 - VIEW.h / 2;
  if (here && here.w <= VIEW.w) cx = here.x + here.w / 2 - VIEW.w / 2;
  if (here && here.h <= VIEW.h) cy = here.y + here.h / 2 - VIEW.h / 2;
  const tx = Math.max(0, Math.min(WORLD.w - VIEW.w, cx));
  const ty = Math.max(0, Math.min(WORLD.h - VIEW.h, cy));
  const k = Math.min(1, dt * 10);
  game.view.x = Math.round(game.view.x + (tx - game.view.x) * k);
  game.view.y = Math.round(game.view.y + (ty - game.view.y) * k);

  const room = game.map.roomAt(p.x, p.y);
  const id = room?.id ?? game.currentRoom;
  if (id !== game.currentRoom) { const prev = game.currentRoom; game.currentRoom = id; game.events.emit('room:enter', { id, prev }); }

  game.events.emit('tick', { dt });
  for (const r of game.map.rooms) {
    if (!r.module.update) continue;
    try { r.module.update(game, r, dt); } catch (e) { if (!r._updWarned) { r._updWarned = true; console.warn(`[loop] update(${r.id}) failed`, e); } }
  }
  game.particles.update(dt);

  const near = started && !p.locked && !game.ui.isOpen() ? game.interactions.nearest() : null;
  let prompt = null;
  if (near) prompt = { label: near.label, sx: near.rect.x + near.rect.w / 2 - game.view.x, sy: near.rect.y - game.view.y };
  render(game, ctx, {
    roomName: game.map.room(game.currentRoom)?.name,
    prompt,
    debug: game.debug.on ? `${fps} fps  ${Math.round(p.x)},${Math.round(p.y)}  ${game.particles.count}p` : null,
  });

  game.input.endFrame();
  requestAnimationFrame(loop);
}

boot().catch((e) => { console.error('[boot] fatal', e); document.body.insertAdjacentHTML('beforeend', `<pre style="position:fixed;top:0;left:0;color:#f88;z-index:999">${String(e?.stack ?? e)}</pre>`); });
