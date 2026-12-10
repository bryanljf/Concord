// Glass bong prop: stands on a table top in any room. One user at a time: walk to the approach point, ~3 s
// smoking animation (use pose, bubbles, ember, smoke in the chamber), exhale through the 'smoke' particle,
// then game.status.makeStoned(); 5 s cooldown. API: bongProp, installBong, drawBongDynamic.
import { INK, SHADOW, blit, createBuffer, dot, ellipse, vline } from '../../gfx/draw.js';
import { RAMPS, rampFrom } from '../../gfx/palette.js';

const hexc = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
const GLASS = rampFrom('#58c8d4');
const WATER = rampFrom('#2f86d0');
const BUD = rampFrom('#7fb04a');
const PISTIL = hexc('#ff9a3c');
const FROST = hexc('#f4fff0');
const COOLDOWN = 5, SMOKE_S = 3.0;
// buffer geometry (26x21, chamber centre on col 17, foot on row 18)
const NECK = { cx: 17, top: 4, water: 13, base: 17 };
const BOWL = { x: 6, y: 5 };
const BASE = { x: 17, y: 18 }; // buffer coords of the foot (prop x,y lands here)
const state = { prop: null, room: null, inUse: false, cooling: 0, stage: null, t: 0, smokeAt: 0, ember: 0, fill: 0, bubbles: [], startedAt: 0, rooms: [] };

/** Half-width of the glass chamber at bong-local row y (flared lip, slim neck, round belly). */
function chamberHW(y) {
  if (y <= 1) return 2;
  if (y <= 6) return 1;
  if (y === 7) return 2;
  if (y === 8) return 3;
  if (y <= 13) return 4;
  return y === 14 ? 3 : 2;
}

/** The bong itself (26x21 buffer, 2 px pad, a little contact shadow at the foot). */
export function makeBongSprite() {
  const b = createBuffer(26, 21);
  const g = createBuffer(26, 21);
  const cx = 15, d = (x, y, c) => dot(g, x + 2, y + 2, c);
  for (let k = 0; k <= 6; k++) { const x = 10 - k, y = 10 - Math.round(k * 0.5); d(x, y, GLASS[3]); d(x, y + 1, GLASS[2]); }
  for (let y = 3; y <= 6; y++) {
    const hw = y <= 4 ? 3 : y === 5 ? 2 : 1;
    for (let x = 4 - hw; x <= 4 + hw; x++) d(x, y, GLASS[x === 4 - hw ? 4 : x >= 4 + hw ? 2 : 3]);
  }
  d(2, 2, BUD[3]); d(3, 2, BUD[4]); d(4, 2, BUD[3]); d(5, 2, BUD[2]); d(3, 1, BUD[3]); d(4, 1, BUD[4]);
  d(5, 3, RAMPS.weed[1]); d(4, 3, PISTIL); d(2, 3, FROST);
  for (let y = 1; y <= 15; y++) {
    const hw = chamberHW(y), ramp = y >= 11 ? WATER : GLASS;
    for (let x = cx - hw; x <= cx + hw; x++) {
      const f = (x - (cx - hw)) / Math.max(1, hw * 2);
      let k = f < 0.2 ? 4 : f < 0.5 ? 3 : f < 0.85 ? 2 : 1;
      if (y >= 11 && (x + y) % 3 === 0) k = Math.max(1, k - 1);
      d(x, y, ramp[k]);
    }
  }
  for (let x = cx - 2; x <= cx + 2; x++) d(x, 1, GLASS[4]);
  for (let x = cx - 4; x <= cx + 4; x++) d(x, 11, [215, 245, 255, 255]);
  d(12, 10, GLASS[4]); d(12, 11, GLASS[4]); d(13, 12, GLASS[4]); d(13, 13, GLASS[3]);
  for (let x = cx - 1; x <= cx + 1; x++) d(x, 4, hexc('#c58bff'));
  d(cx - 4, 9, hexc('#ff8cd0')); d(cx + 4, 9, hexc('#ff8cd0'));
  vline(g, cx - 1 + 2, 3 + 2, 2, [255, 255, 255, 235]);
  vline(g, cx - 3 + 2, 9 + 2, 3, [255, 255, 255, 235]); d(cx - 2, 8, [255, 255, 255, 220]);
  d(cx + 1, 13, [230, 250, 255, 255]); d(cx + 2, 12, [230, 250, 255, 220]);
  ellipse(b, BASE.x, BASE.y + 1, 7, 2, SHADOW);
  for (let y = 0; y < 21; y++) for (let x = 0; x < 26; x++) {
    if (g.data[(y * 26 + x) * 4 + 3]) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < 26 && ny < 21 && g.data[(ny * 26 + nx) * 4 + 3]) { dot(b, x, y, INK); break; }
    }
  }
  blit(b, g, 0, 0);
  return b;
}

/**
 * A bong standing on a table top; (x, y) = room-local point of its foot on the table surface.
 * approach = room-local floor point the player stands on, face = player direction while smoking.
 */
export function bongProp({ id = 'bong', x, y, approach, face = 'left', sortY, solid, hot }) {
  const ox = x - BASE.x, oy = y - BASE.y;
  return {
    id, x: ox, y: oy, sprite: makeBongSprite(), sortY: sortY ?? y + 2, ...(solid ? { solid } : {}),
    interact: { label: 'Fumar no bong', action: 'bong:use', x: ox + 4, y: oy + 1, w: 20, h: 19, radius: 30, ...(hot ?? {}) },
    bong: { approach: { ...approach }, face, ox, oy },
  };
}

function setLabel() {
  const label = state.inUse ? 'Bong em uso' : state.cooling > 0 ? 'Bong esfriando' : 'Fumar no bong';
  for (const r of state.rooms) for (const p of r.build?.props ?? []) if (p.bong && p.interact) p.interact.label = label;
}

function reset(game) {
  try { if (game.player) game.player.locked = false; } catch { /* ignore */ }
  Object.assign(state, { inUse: false, stage: null, fill: 0, ember: 0, cooling: COOLDOWN });
  state.bubbles.length = 0;
  setLabel();
}

function tick(game, dt) {
  const bg = state;
  if (bg.cooling > 0 && !bg.inUse) { bg.cooling = Math.max(0, bg.cooling - dt); if (bg.cooling === 0) setLabel(); }
  if (!bg.inUse) return;
  const pl = game.player, room = bg.room, ap = bg.prop.bong.approach, face = bg.prop.bong.face;
  const sgn = face === 'left' ? -1 : 1;
  try {
    bg.t += dt;
    if (Date.now() - bg.startedAt > 12000) { reset(game); return; } // wall-clock watchdog (stalled loop)
    if (bg.stage === 'walk') {
      const sx = room.x + ap.x, sy = room.y + ap.y;
      const near = Math.hypot(pl.x - sx, pl.y - sy) <= 2;
      if (near || bg.t > 3 || (!pl.target && bg.t > 0.15)) {
        if (!near) { pl.cancelWalk?.(); pl.x = sx; pl.y = sy; }
        pl.dir = face; pl.locked = true;
        pl.playAction?.('use', Math.round(SMOKE_S * 1000));
        bg.stage = 'smoke'; bg.t = 0; bg.smokeAt = 0;
      }
      return;
    }
    if (bg.stage !== 'smoke') { reset(game); return; }
    const t = bg.t, P = game.particles;
    pl.dir = face;
    // lean in toward the mouthpiece while inhaling, ease back on the exhale
    pl.x = room.x + ap.x + sgn * 6 * (t < 0.3 ? t / 0.3 * 0.2 : t < 1.9 ? 0.2 + 0.8 * Math.min(1, (t - 0.3) / 0.5) : t < 2.3 ? 1 : Math.max(0, 1 - (t - 2.3) / 0.6));
    const inh = t < 0.3 ? 0 : t < 1.9 ? (t - 0.3) / 1.6 : 1;
    bg.fill = t < 2.3 ? inh : Math.max(0, 1 - (t - 2.3) / 0.5);
    bg.ember = t > 0.15 && t < 2.1 ? 0.6 + 0.4 * Math.sin(t * 22) : 0;
    if (t > 0.3 && t < 1.9 && Math.random() < dt * 45) bg.bubbles.push({ x: NECK.cx - 2 + Math.random() * 4, y: NECK.base - 1 - Math.random() * 1.5, vy: 6 + Math.random() * 8, big: Math.random() < 0.4, ph: Math.random() * 6.28 });
    for (let i = bg.bubbles.length - 1; i >= 0; i--) { const b = bg.bubbles[i]; b.y -= b.vy * dt; if (b.y < NECK.water - 0.5) bg.bubbles.splice(i, 1); }
    if (t >= 2.3 && t < 2.9 && P?.emit) { // exhale: a big cloud rolling out of the mouth
      bg.smokeAt += dt;
      while (bg.smokeAt > 0.04) {
        bg.smokeAt -= 0.04;
        const mx = pl.x + sgn * 5, my = pl.y - 24;
        P.emit('smoke', mx + Math.random() * 2, my + (Math.random() - 0.5) * 3, { dx: sgn * 1.2, r0: 2.4 + Math.random() * 3 });
        if (Math.random() < 0.5) P.emit('smoke', mx + 1, my - 2, { dx: sgn * 0.5, r0: 2.4 + Math.random() * 2 });
      }
    }
    if (t >= SMOKE_S) {
      const st = game.status;
      if (st?.makeStoned) st.makeStoned();
      else if (st) {
        st.stonedUntil = Date.now() + 5 * 60 * 1000;
        pl.avatar?.setEffect?.('stoned', true);
        game.hud?.setStatus?.('stoned', 'Chapado 5:00');
        game.ui?.toast?.('Você ficou chapado');
      }
      reset(game);
    }
  } catch (e) { console.warn('[bong]', e); reset(game); }
}

/** Registers 'bong:use' (and the timeline on 'tick') once; works for a bong prop in any room. */
export function installBong(game) {
  if (game.__bongInstalled) return;
  game.__bongInstalled = true;
  state.rooms = game.map?.rooms ?? [];
  game.events?.on?.('tick', ({ dt }) => tick(game, dt));
  game.interactions.on('bong:use', (g, prop, rm) => {
    if (state.inUse || state.cooling > 0 || !prop?.bong) return;
    const room = rm ?? state.rooms.find((r) => r.build?.props?.includes(prop));
    if (!room) return;
    Object.assign(state, { prop, room, startedAt: Date.now(), inUse: true, stage: 'walk', t: 0, smokeAt: 0, fill: 0, ember: 0 });
    setLabel();
    try {
      const pl = g.player;
      if (pl.seated) pl.stand?.();
      pl.cancelWalk?.();
      const sx = room.x + prop.bong.approach.x, sy = room.y + prop.bong.approach.y;
      if (Math.hypot(pl.x - sx, pl.y - sy) > 2) pl.walkTo?.(sx, sy);
    } catch (e) {
      console.warn('[bong]', e);
      state.inUse = false; state.stage = null; setLabel();
    }
  });
}

/** Bubbles, chamber smoke and bowl ember for the bong props of `room` (draws on layer 'over' only). */
export function drawBongDynamic(game, room, layer, ctx) {
  if (layer !== 'over' || state.stage !== 'smoke' || state.room !== room || !state.prop) return;
  const t = game.time ?? 0, bg = state, { ox, oy } = bg.prop.bong, cx = NECK.cx;
  if (bg.fill > 0.02) {
    const top = NECK.water, h = Math.round((top - NECK.top) * Math.min(1, bg.fill * 1.15));
    for (let y = top - 1; y > top - 1 - h; y--) {
      const hw = chamberHW(y - 2), wob = Math.sin(t * 5 + y * 0.9) * 0.5;
      ctx.fillStyle = `rgba(238,238,250,${(0.78 + 0.15 * Math.sin(y * 0.7 + t * 3)).toFixed(3)})`;
      ctx.fillRect(ox + cx - hw + 1, oy + y, Math.max(1, hw * 2 - 1), 1);
      ctx.fillStyle = `rgba(120,120,145,${(0.5 * bg.fill).toFixed(3)})`;
      ctx.fillRect(ox + cx + Math.round(wob) + 1, oy + y, 1, 1);
    }
    ctx.fillStyle = `rgba(225,225,240,${(0.55 * bg.fill).toFixed(3)})`;
    for (let k = 0; k <= 6; k++) ctx.fillRect(ox + 12 - k, oy + 12 - Math.round(k * 0.5), 1, 1);
  }
  for (const b of bg.bubbles) {
    const x = Math.round(ox + b.x + Math.sin(t * 9 + b.ph) * 0.6), y = Math.round(oy + b.y);
    ctx.fillStyle = 'rgba(235,252,255,0.95)';
    if (b.big) { ctx.fillRect(x, y, 2, 2); ctx.fillStyle = 'rgba(70,150,210,0.9)'; ctx.fillRect(x + 1, y + 1, 1, 1); } else ctx.fillRect(x, y, 1, 1);
  }
  if (bg.ember > 0) {
    const e = bg.ember, bx = ox + BOWL.x, by = oy + BOWL.y - 1;
    ctx.fillStyle = `rgba(255,110,40,${(0.25 * e).toFixed(3)})`; ctx.fillRect(bx - 3, by - 2, 7, 5);
    ctx.fillStyle = `rgba(255,150,60,${(0.45 * e).toFixed(3)})`; ctx.fillRect(bx - 1, by - 1, 3, 2);
    ctx.fillStyle = `rgba(255,214,120,${(0.95 * e).toFixed(3)})`; ctx.fillRect(bx - 1, by - 1, 2, 1);
    ctx.fillStyle = `rgba(255,255,230,${e.toFixed(3)})`; ctx.fillRect(bx, by - 1, 1, 1);
  }
}
