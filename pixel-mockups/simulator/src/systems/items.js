// Consumables: inventory (max 5 slots, keys 1-5 select, F / `use` uses the selected one), drinks with
// several sips, the joint with puffs and the "stoned" status. Particles: sip, bubble, smoke, ember.
import { FRAME, pose } from '../character/rig.js';
import { itemSprites } from './itemSprites.js';

export const MAX_SLOTS = 5;
export const STONED_MS = 5 * 60 * 1000;
export const DRUNK_MS = 2 * 60 * 1000;
export const WIRED_MS = 2 * 60 * 1000;
export const USE_MS = 1200;
const VOMIT_S = 2.5;

/** Item definitions: uses = sips / puffs per unit. */
export const ITEM_DEFS = {
  beer: { id: 'beer', name: 'Cerveja', uses: 5, kind: 'drink', gone: 'Acabou a cerveja', fizz: [255, 240, 170] },
  water: { id: 'water', name: 'Água', uses: 3, kind: 'drink', gone: 'Acabou a água', fizz: [190, 226, 250] },
  redbull: { id: 'redbull', name: 'Red Bull', uses: 3, kind: 'drink', gone: 'Acabou o Red Bull', fizz: [200, 220, 255] },
  soda: { id: 'soda', name: 'Refrigerante', uses: 4, kind: 'drink', gone: 'Acabou o refrigerante', fizz: [255, 190, 190] },
  joint: { id: 'joint', name: 'Baseado', uses: 8, kind: 'smoke', gone: 'Acabou o baseado' },
  popcorn: { id: 'popcorn', name: 'Pipoca', uses: 6, kind: 'eat', gone: 'Acabou a pipoca' },
};

const rnd = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const opt = (p, k, d) => p[k] ?? p.opts?.[k] ?? d;
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a)).toFixed(3)})`;

/** Filled pixel disc (rows of fillRect) so puffs stay chunky. */
function disc(ctx, cx, cy, r) {
  cx = Math.round(cx); cy = Math.round(cy); r = Math.max(1, Math.round(r));
  for (let j = -r; j <= r; j++) {
    const half = Math.floor(Math.sqrt(r * r + 0.5 - j * j));
    ctx.fillRect(cx - half, cy + j, half * 2 + 1, 1);
  }
}

function defineParticles(game) {
  const P = game.particles;
  if (!P?.define) return;
  const tickT = (p, dt) => { p.t = (p.t ?? 0) + dt; return p.t; };

  // Crumbs / kernels: small bits that hop and fall (opts: vx, vy, color).
  P.define('crumb', {
    life: 0.7,
    update(p, dt) {
      if (p.cvx === undefined) { p.cvx = opt(p, 'vx', rnd(-18, 18)); p.cvy = opt(p, 'vy', -rnd(18, 36)); p.col = opt(p, 'color', pick([[255, 240, 176], [255, 226, 130], [255, 252, 226]])); }
      tickT(p, dt);
      p.cvy += 160 * dt; p.x += p.cvx * dt; p.y += p.cvy * dt;
    },
    draw(ctx, p) { ctx.fillStyle = rgba(p.col ?? [255, 240, 176], Math.min(1, 1.8 - (p.t ?? 0) / 0.5)); ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1); if ((p.t ?? 0) < 0.3) ctx.fillRect(Math.round(p.x) + 1, Math.round(p.y), 1, 1); },
  });

  // Little electric sparks around the feet while wired.
  P.define('spark', {
    life: 0.45,
    update(p, dt) {
      if (p.svx === undefined) { p.svx = rnd(-14, 14); p.svy = -rnd(8, 22); p.cc = Math.random() < 0.5; }
      tickT(p, dt); p.x += p.svx * dt; p.y += p.svy * dt; p.svy += 40 * dt;
    },
    draw(ctx, p) {
      const a = Math.max(0, 1 - (p.t ?? 0) / 0.45), x = Math.round(p.x), y = Math.round(p.y);
      ctx.fillStyle = rgba(p.cc ? [255, 238, 90] : [120, 220, 255], a);
      ctx.fillRect(x, y, 1, 1);
      if (a > 0.5) { ctx.fillRect(x - 1, y, 3, 1); ctx.fillRect(x, y - 1, 1, 3); ctx.fillStyle = rgba([255, 255, 255], a); ctx.fillRect(x, y, 1, 1); }
    },
  });

  // Vomit: blobs thrown from the mouth to the floor (opts: tx, ty = landing, dur) with a parabolic arc.
  P.define('vomit', {
    life: 0.5,
    update(p, dt) {
      if (p.sx === undefined) { p.sx = p.x; p.sy = p.y; p.dur = opt(p, 'dur', rnd(0.32, 0.5)); p.life = p.dur; p.sz = Math.random() < 0.4 ? 2 : 1; }
      tickT(p, dt);
      const k = Math.min(1, p.t / p.dur);
      p.x = p.sx + (p.tx - p.sx) * k;
      p.y = p.sy + (p.ty - p.sy) * k - Math.sin(k * Math.PI) * 6;
    },
    draw(ctx, p) {
      const x = Math.round(p.x), y = Math.round(p.y);
      ctx.fillStyle = rgba([92, 140, 40], 1); ctx.fillRect(x, y, p.sz ?? 1, p.sz ?? 1);
      ctx.fillStyle = rgba([168, 206, 70], 1); ctx.fillRect(x, y, 1, 1);
    },
  });

  // Puddle on the floor: grows for ~1.2 s, stays, then fades out over the last 5 s of its 20 s life.
  P.define('puddle', {
    life: 20,
    update(p, dt) { tickT(p, dt); if (p.blobs === undefined) p.blobs = Array.from({ length: 7 }, () => ({ x: rnd(-9, 9), y: rnd(-3, 3), r: rnd(1.5, 3.2) })); },
    draw(ctx, p) {
      const t = p.t ?? 0, grow = Math.min(1, t / 1.2), fade = t > 15 ? Math.max(0, 1 - (t - 15) / 5) : 1;
      const px = Math.round(p.x), py = Math.round(p.y);
      const ell = (rx, ry, col, a) => { ctx.fillStyle = rgba(col, a * fade); ctx.beginPath(); ctx.ellipse(px, py, Math.max(0.5, rx * grow), Math.max(0.5, ry * grow), 0, 0, Math.PI * 2); ctx.fill(); };
      ell(12, 5, [30, 56, 14], 0.9);
      ell(10, 4, [96, 142, 40], 0.95);
      for (const b of p.blobs ?? []) { ctx.fillStyle = rgba([150, 196, 62], 0.9 * fade); disc(ctx, px + b.x * grow, py + b.y * grow, b.r * 0.5 * grow + 0.5); }
      ctx.fillStyle = rgba([210, 232, 120], 0.75 * fade); ctx.fillRect(px - 4, py - 2, Math.round(3 * grow), 1);
      ctx.fillStyle = rgba([226, 196, 90], 0.8 * fade); ctx.fillRect(px + 3, py + 1, 1, 1); ctx.fillRect(px - 6, py, 1, 1);
    },
  });

  // Soft gray smoke: rises, spreads, slows down, fades.
  P.define('smoke', {
    life: 2.4,
    update(p, dt) {
      if (p.mvx === undefined) {
        const dx = opt(p, 'dx', 0);
        p.mvx = dx * rnd(5, 13) + rnd(-4, 4);
        p.mvy = -rnd(9, 17);
        p.ph = rnd(0, 6.28);
        p.r0 = opt(p, 'r0', rnd(1.2, 2));
        p.dur = 2.4;
      }
      const t = tickT(p, dt);
      p.mvx *= 1 - 0.5 * dt;
      p.mvy *= 1 - 0.35 * dt;
      p.x += (p.mvx + Math.sin(t * 2.4 + p.ph) * 5) * dt;
      p.y += p.mvy * dt;
    },
    draw(ctx, p, age) {
      const t = p.t ?? age ?? 0, k = Math.min(1, t / (p.dur ?? 2.4));
      const a = (1 - k) ** 1.3;
      const r = (p.r0 ?? 1.5) + k * 5.2;
      ctx.fillStyle = rgba([132, 132, 146], 0.42 * a);
      disc(ctx, p.x, p.y, r);
      ctx.fillStyle = rgba([208, 208, 222], 0.55 * a);
      disc(ctx, p.x - 1, p.y - 1, Math.max(1, r - 1.6));
      ctx.fillStyle = rgba([240, 240, 250], 0.4 * a);
      disc(ctx, p.x - 1.5, p.y - 1.5, Math.max(1, r - 3.2));
    },
  });

  // Glowing ember at the mouth during a puff.
  P.define('ember', {
    life: 0.9,
    update(p, dt) { tickT(p, dt); },
    draw(ctx, p, age) {
      const t = p.t ?? age ?? 0, k = Math.min(1, t / 0.9);
      const fade = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
      const fl = 0.75 + 0.25 * Math.sin(t * 38);
      ctx.fillStyle = rgba([255, 110, 40], 0.2 * fade * fl);
      disc(ctx, p.x, p.y, 4);
      ctx.fillStyle = rgba([255, 150, 60], 0.35 * fade * fl);
      disc(ctx, p.x, p.y, 2);
      ctx.fillStyle = rgba([255, 214, 120], 0.95 * fade);
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
      ctx.fillStyle = rgba([255, 122, 46], 0.9 * fade * fl);
      ctx.fillRect(Math.round(p.x) - 1, Math.round(p.y), 1, 1);
    },
  });

  // A few droplets spraying off a sip.
  P.define('sip', {
    life: 0.7,
    update(p, dt) {
      if (!p.drops) {
        const dx = opt(p, 'dx', 0);
        p.col = opt(p, 'color', [190, 226, 250]);
        p.drops = Array.from({ length: 4 }, () => ({ x: 0, y: 0, vx: dx * rnd(4, 14) + rnd(-10, 10), vy: -rnd(14, 30) }));
      }
      tickT(p, dt);
      for (const d of p.drops) { d.vy += 90 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
    },
    draw(ctx, p, age) {
      const t = p.t ?? age ?? 0, a = Math.max(0, 1 - t / 0.7);
      ctx.fillStyle = rgba(p.col ?? [190, 226, 250], a);
      for (const d of p.drops ?? []) ctx.fillRect(Math.round(p.x + d.x), Math.round(p.y + d.y), 1, 1);
    },
  });

  // Fizz bubbles rising and wobbling.
  P.define('bubble', {
    life: 1.2,
    update(p, dt) {
      if (p.bx === undefined) {
        p.col = opt(p, 'color', [255, 255, 255]);
        p.bs = Array.from({ length: 3 }, () => ({ x: rnd(-5, 5), y: rnd(-2, 4), vy: -rnd(10, 22), ph: rnd(0, 6.28), big: Math.random() < 0.4 }));
        p.bx = 1;
      }
      tickT(p, dt);
      for (const b of p.bs) b.y += b.vy * dt;
    },
    draw(ctx, p, age) {
      const t = p.t ?? age ?? 0, a = Math.max(0, 1 - t / 1.2);
      for (const b of p.bs ?? []) {
        const x = Math.round(p.x + b.x + Math.sin(t * 6 + b.ph)), y = Math.round(p.y + b.y);
        ctx.fillStyle = rgba(p.col ?? [255, 255, 255], 0.75 * a);
        if (b.big) { ctx.fillRect(x, y, 2, 2); ctx.fillStyle = rgba([255, 255, 255], a); ctx.fillRect(x, y, 1, 1); }
        else ctx.fillRect(x, y, 1, 1);
      }
    },
  });
}

/** World position of the player's mouth (and the direction to blow toward). */
function mouthPos(game) {
  const pl = game.player;
  const dir = pl.dir ?? 'down';
  const P = pose(dir, 'use', 1);
  let cx, cy;
  if (P.mouth) { cx = P.mouth.x + P.mouth.w / 2; cy = P.mouth.y + 1; } else { cx = P.head.x + P.head.w / 2; cy = P.head.y - 1; }
  if (dir === 'left') cx = FRAME.w - cx;
  return { x: pl.x - FRAME.originX + cx, y: pl.y - FRAME.originY + cy, dx: dir === 'right' ? 1 : dir === 'left' ? -1 : 0 };
}

const fmt = (ms) => {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
const drawNeeded = () => pick([3, 4, 5]);
const randInt = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

export function install(game) {
  defineParticles(game);

  const pending = []; // { at (game.time s), fn }
  const later = (sec, fn) => pending.push({ at: (game.time ?? 0) + sec, fn });
  let busyUntil = 0;

  const status = (game.status = {
    stonedUntil: 0, puffs: 0, puffsNeeded: drawNeeded(),
    drunkUntil: 0, beers: 0, beersNeeded: randInt(3, 6),
    wiredUntil: 0, redbulls: 0, redbullsNeeded: randInt(2, 3),
    speedMultiplier() {
      const now = Date.now();
      return (now < status.drunkUntil ? 0.8 : 1) * (now < status.wiredUntil ? 1.2 : 1);
    },
    makeStoned() { goStoned(); },
    makeDrunk() { goDrunk(); },
  });
  let vomit = null; // { t, nextSpit, puddle }
  let sparkT = 0;
  const inv = (game.inventory = {
    items: [],
    selected: -1,
    max: MAX_SLOTS,
    /** Adds one unit; false when the bag is full or the id is unknown. */
    add(id) {
      const def = ITEM_DEFS[id];
      if (!def || inv.items.length >= MAX_SLOTS) return false;
      inv.items.push({ id, name: def.name, icon: itemSprites(id).icon, uses: def.uses, maxUses: def.uses });
      game.events?.emit?.('inventory:changed', { items: inv.items });
      return true;
    },
    /** Selects slot i (the same slot again deselects); an empty slot does nothing. */
    select(i) {
      if (i === -1 || i === inv.selected) inv.selected = -1;
      else if (i >= 0 && i < inv.items.length) inv.selected = i;
      else return;
      applyHeld();
      game.events?.emit?.('inventory:changed', { items: inv.items });
    },
    /** One sip / puff of the selected item. Returns true if it started. */
    useSelected() {
      const item = inv.items[inv.selected];
      if (!item || item.finishing) return false;
      if ((game.time ?? 0) < busyUntil || game.ui?.isOpen?.()) return false;
      const def = ITEM_DEFS[item.id];
      busyUntil = (game.time ?? 0) + USE_MS / 1000;
      game.player.playAction?.('use', USE_MS);
      item.uses -= 1;
      // every 5 beer sips count as one beer, wherever they came from (half-finished cans add up too)
      if (item.id === 'beer') {
        status.beerSips = (status.beerSips ?? 0) + 1;
        if (status.beerSips % 5 === 0) later(USE_MS / 1000, beerEmptied);
      }
      if (def.kind === 'smoke') puff(item, def);
      else if (def.kind === 'eat') eat(item, def);
      else sip(item, def);
      if (item.uses <= 0) {
        item.finishing = true; // stays in hand until the animation ends
        later(USE_MS / 1000, () => {
          inv.remove(item); game.ui?.toast?.(def.gone);
          if (item.id === 'redbull') redbullEmptied();
        });
      }
      return true;
    },
    /** Removes an item object, an index or the first unit with that id. */
    remove(ref) {
      const idx = typeof ref === 'number' ? ref : typeof ref === 'string' ? inv.items.findIndex((x) => x.id === ref) : inv.items.indexOf(ref);
      if (idx < 0 || idx >= inv.items.length) return false;
      inv.items.splice(idx, 1);
      if (inv.selected === idx) inv.selected = -1;
      else if (inv.selected > idx) inv.selected -= 1;
      applyHeld();
      game.events?.emit?.('inventory:changed', { items: inv.items });
      return true;
    },
  });

  function applyHeld() {
    const av = game.player?.avatar;
    if (!av) return;
    const item = inv.items[inv.selected];
    av.setHeld?.(item ? itemSprites(item.id).held : null);
  }
  function applyEffects() {
    const av = game.player?.avatar, now = Date.now();
    av?.setEffect?.('stoned', now < status.stonedUntil);
    av?.setEffect?.('drunk', now < status.drunkUntil);
    av?.setEffect?.('wired', now < status.wiredUntil);
    av?.setEffect?.('sick', !!vomit);
  }

  function sip(item, def) {
    const col = def.fizz;
    later(0.45, () => {
      const m = mouthPos(game);
      game.particles?.emit?.('sip', m.x, m.y, { dx: m.dx, color: col });
      if (item.id !== 'water') game.particles?.emit?.('bubble', m.x, m.y - 2, { color: col });
    });
  }

  function puff(item) {
    // inhale: the ember glows at the mouth; exhale: puffs of smoke
    later(0.35, () => {
      const m = mouthPos(game);
      game.particles?.emit?.('ember', m.x + m.dx * 2, m.y, { dx: m.dx });
    });
    for (let k = 0; k < 4; k++) {
      later(0.75 + k * 0.1, () => {
        const m = mouthPos(game);
        game.particles?.emit?.('smoke', m.x + rnd(-1, 1), m.y + rnd(-1, 0), { dx: m.dx, r0: 1.2 + k * 0.4 });
      });
    }
    later(0.8, () => {
      if (Date.now() < status.stonedUntil) return;
      status.puffs += 1;
      if (status.puffs >= status.puffsNeeded) goStoned();
    });
  }

  function eat() {
    // hand to mouth at ~0.5 s: a few crumbs fall and kernels hop
    later(0.5, () => {
      const m = mouthPos(game);
      for (let k = 0; k < 5; k++) game.particles?.emit?.('crumb', m.x + rnd(-2, 2), m.y + 1, { vx: rnd(-16, 16) + m.dx * 8, vy: -rnd(8, 26) });
    });
  }

  // ---- status effects ------------------------------------------------------------------------------
  function goStoned() {
    status.stonedUntil = Date.now() + STONED_MS;
    applyEffects();
    game.ui?.toast?.('Você ficou chapado');
    updateChips(true);
  }
  function endStoned() {
    status.stonedUntil = 0;
    status.puffs = 0;
    status.puffsNeeded = drawNeeded();
    applyEffects();
    game.ui?.toast?.('O efeito passou');
  }
  function goDrunk() {
    status.drunkUntil = Date.now() + DRUNK_MS;
    status.beers = 0; // from now on, 2 more beers = vomit
    applyEffects();
    game.ui?.toast?.('Você ficou bêbado');
    updateChips(true);
  }
  function endDrunk() {
    status.drunkUntil = 0;
    status.beers = 0;
    status.beersNeeded = randInt(3, 6);
    applyEffects();
    game.ui?.toast?.('A bebedeira passou');
  }
  function goWired() {
    status.wiredUntil = Date.now() + WIRED_MS;
    status.redbulls = 0;
    status.redbullsNeeded = randInt(2, 3);
    applyEffects();
    game.ui?.toast?.('Você ficou elétrico');
    updateChips(true);
  }
  function endWired() {
    status.wiredUntil = 0;
    applyEffects();
    game.ui?.toast?.('O Red Bull bateu e passou');
  }
  function beerEmptied() {
    status.beers += 1;
    if (Date.now() < status.drunkUntil) { if (status.beers >= 2) startVomit(); return; }
    if (status.beers >= status.beersNeeded) goDrunk();
  }
  function redbullEmptied() {
    status.redbulls += 1;
    if (status.redbulls >= status.redbullsNeeded) goWired();
  }

  const CHIPS = [
    { key: 'stoned', field: 'stonedUntil', label: 'Chapado', end: endStoned },
    { key: 'drunk', field: 'drunkUntil', label: 'Bêbado', end: endDrunk },
    { key: 'wired', field: 'wiredUntil', label: 'Elétrico', end: endWired },
  ];
  const lastChip = {};
  function updateChips(force = false) {
    for (const c of CHIPS) {
      const until = status[c.field];
      if (!until) { if (lastChip[c.key]) { lastChip[c.key] = ''; game.hud?.setStatus?.(c.key, null); } continue; }
      const left = until - Date.now();
      if (left <= 0) { c.end(); lastChip[c.key] = ''; game.hud?.setStatus?.(c.key, null); continue; }
      const txt = `${c.label} ${fmt(left)}`;
      if (force || txt !== lastChip[c.key]) { lastChip[c.key] = txt; game.hud?.setStatus?.(c.key, txt); }
    }
  }

  // ---- vomit sequence (~2.5 s): locked, hunched and shaking, spits arcing to the floor, a puddle --------
  function startVomit() {
    if (vomit) return;
    vomit = { t: 0, nextSpit: 0.55, puddle: false };
    status.beers = 0;
    const pl = game.player;
    pl.stand?.();
    pl.locked = true;
    pl.playAction?.('use', VOMIT_S * 1000);
    applyEffects();
    game.ui?.toast?.('Eita… vomitou');
  }
  function stepVomit(dt) {
    const pl = game.player, v = vomit;
    v.t += dt;
    const t = v.t;
    // hunch (sinks a little) with a trembling that grows, easing back at the end
    const amp = t < VOMIT_S - 0.35 ? Math.min(1, t / 0.4) : Math.max(0, (VOMIT_S - t) / 0.35);
    pl.offset = { x: Math.round(Math.sin(t * 52) * 1.2 * amp), y: Math.round(amp * 1.2) };
    const dir = pl.dir ?? 'down';
    const dx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0, dy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;
    const fx = pl.x + dx * 15, fy = pl.y + dy * 9 + (dir === 'up' ? -2 : 1);
    if (t >= v.nextSpit && t < VOMIT_S - 0.4) {
      v.nextSpit += 0.09;
      const m = mouthPos(game);
      for (let k = 0; k < 2; k++) game.particles?.emit?.('vomit', m.x + dx * 2, m.y + 1, { tx: fx + rnd(-4, 4) + dx * rnd(0, 5), ty: fy + rnd(-2, 2), dur: rnd(0.3, 0.5) });
    }
    if (!v.puddle && t >= 0.9) { v.puddle = true; game.particles?.emit?.('puddle', fx, fy + 1); }
    if (t >= VOMIT_S) {
      pl.offset = { x: 0, y: 0 };
      pl.locked = false;
      vomit = null;
      applyEffects();
    }
  }

  // keys 1-5 / F are bound by the engine (select / useSelected)
  game.events?.on?.('tick', () => {
    const now = game.time ?? 0;
    for (let i = pending.length - 1; i >= 0; i--) {
      if (pending[i].at <= now) { const { fn } = pending[i]; pending.splice(i, 1); fn(); }
    }
    updateChips();
    const dt = Math.min(0.1, game.dt ?? 1 / 60);
    if (vomit) stepVomit(dt);
    // sparks around the feet while wired and walking
    if (Date.now() < status.wiredUntil && game.player?.moving) {
      sparkT -= dt;
      if (sparkT <= 0) {
        sparkT = rnd(0.05, 0.12);
        const pl = game.player;
        game.particles?.emit?.('spark', pl.x + rnd(-6, 6), pl.y - rnd(0, 14));
      }
    }
  });
  // a rebuilt avatar (editor) loses its held item / effect: reapply
  game.events?.on?.('avatar:changed', () => { applyHeld(); applyEffects(); });
  game.events?.on?.('player:ready', () => { applyHeld(); applyEffects(); });
}
