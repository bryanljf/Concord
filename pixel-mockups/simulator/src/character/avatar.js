// Avatar compositor: config → 24x36 RGBA frames (Node + browser). Layers come from ./layers/*.js
// (each exports ITEMS); missing or broken modules never break the avatar.
import { createBuffer, outlineSilhouette, blit, flipX, dot, tone } from '../gfx/draw.js';
import { SKINS, rampFrom } from '../gfx/palette.js';
import { pose as rigPose, ORDER, DIRS, POSES, FRAME } from './rig.js';
import { drawBody, ALL_SKINS } from './layers/body.js';
import { ITEMS as EYES } from './layers/eyes.js';
import { ITEMS as HAIR } from './layers/hair.js';
import { ITEMS as BEARDS } from './layers/beards.js';

// --- catalog ----------------------------------------------------------------------------------------
const SLOT_ALIAS = { hoodie: 'top', tops: 'top', bottoms: 'bottom', accessories: 'accessory', hats: 'hat' };
const SLOTS = ['eyes', 'brows', 'face', 'hair', 'beard', 'hat', 'top', 'bottom', 'shoes', 'accessory'];

// ordered light -> dark
export const SKIN_LIST = [
  ['tone6', 'Porcelana'], ['tone7', 'Rosada'], ['tone1', 'Clara'], ['tone2', 'Média clara'], ['tone8', 'Dourada'],
  ['tone9', 'Oliva'], ['tone3', 'Morena'], ['tone10', 'Canela'], ['tone4', 'Marrom'], ['tone11', 'Mogno'],
  ['tone5', 'Escura'], ['tone12', 'Ébano'],
].map(([id, name]) => ({ id, name, ramp: ALL_SKINS[id] }));

/** CATALOG[slot] = ITEMS[] for every slot, plus CATALOG.skin (skin tones). */
export const CATALOG = { skin: SKIN_LIST };
for (const s of SLOTS) CATALOG[s] = [];
export const CATALOG_ERRORS = [];

function addItems(items, source) {
  for (const it of items ?? []) {
    const slot = SLOT_ALIAS[it.slot] ?? it.slot;
    if (!CATALOG[slot] || typeof it.draw !== 'function') {
      CATALOG_ERRORS.push(`${source}: bad item ${it?.id}`);
      continue;
    }
    CATALOG[slot].push({ ...it, slot });
  }
}
addItems(EYES, 'eyes'); addItems(HAIR, 'hair'); addItems(BEARDS, 'beards');
{
  const names = ['hats', 'accessories', 'tops', 'hoodies', 'dresses', 'jackets', 'bottoms', 'shoes', 'face', 'brows'];
  const results = await Promise.allSettled(names.map((n) => import(`./layers/${n}.js`)));
  results.forEach((r, i) => {
    if (r.status === 'fulfilled') addItems(r.value.ITEMS, names[i]);
    else CATALOG_ERRORS.push(`${names[i]}: ${r.reason?.message ?? r.reason}`);
  });
}
export const findItem = (slot, id) => CATALOG[slot]?.find((it) => it.id === id) ?? null;

// --- default config: "the comrade" ----------------------------------------------------------------
const Y = '#ffd633', O = '#d89a1c', _ = null;
// 10x5 hammer & sickle for the cap front
const EMBLEM = [
  [_, _, _, Y, Y, Y, _, _, _, _],
  [_, Y, _, _, _, _, Y, _, _, _],
  [Y, Y, Y, _, _, _, Y, _, _, _],
  [_, _, Y, Y, Y, Y, _, _, _, _],
  [_, Y, _, _, _, O, Y, _, _, _],
];
const W = '#f4f4f8';
// 8x7 white tick on the right leg (cols 4-7)
const TICK = [
  [_, _, _, _, _, _, _, W],
  [_, _, _, _, W, _, W, _],
  [_, _, _, _, _, W, _, _],
  [_, _, _, _, _, _, _, _],
  [_, _, _, _, _, _, _, _],
  [_, _, _, _, _, _, _, _],
  [_, _, _, _, _, _, _, _],
];

export const DEFAULT_CONFIG = {
  skin: 'tone2',
  eyes: { id: 'redondos', color: '#5a3820' },
  hair: { id: 'curto', color: '#4e301d' },
  brows: { id: 'grossas', color: '#3a2415' },
  face: [],
  beard: { id: 'bigode', color: '#2a160e' },
  hat: { id: 'cap', colors: { primary: '#c63a2f', secondary: '#a82d25' }, custom: { front: EMBLEM } },
  top: { id: 'hawaiian', colors: { primary: '#2ba5b6', secondary: '#f26d9a', tertiary: '#2f8f4e' }, custom: { front: null, back: null } },
  bottom: { id: 'shorts-custom', colors: { primary: '#1c1c24' }, custom: { front: TICK, back: null } },
  shoes: { id: 'sneakers', colors: { primary: '#f4f4f8', secondary: '#d8402f' }, custom: { front: null } },
  accessories: [],
};

const clone = (o) => JSON.parse(JSON.stringify(o));
const HEX = /^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/;
const colorOr = (c, d) => (typeof c === 'string' && HEX.test(c) ? c : d);

function normColors(item, colors) {
  const out = {};
  for (const c of item?.colors ?? []) out[c.key] = colorOr(colors?.[c.key], c.default);
  for (const [k, v] of Object.entries(colors ?? {})) if (!(k in out) && HEX.test(v)) out[k] = v;
  return out;
}
const isGrid = (g) => Array.isArray(g) && g.every(Array.isArray);
function normCustom(custom) {
  const out = {};
  for (const [k, v] of Object.entries(custom ?? {})) out[k] = isGrid(v) ? v : null;
  return out;
}
function normPiece(slot, v, fallbackFirst) {
  const items = CATALOG[slot];
  if (!v || typeof v !== 'object') return fallbackFirst && items.length ? normPiece(slot, { id: items[0].id }, false) : null;
  let item = findItem(slot, v.id);
  if (!item && items.length) {
    if (!fallbackFirst) return null;
    item = items[0];
  }
  const piece = { id: item?.id ?? v.id, colors: normColors(item, v.colors), custom: normCustom(v.custom) };
  if (typeof v.pattern === 'string') piece.pattern = v.pattern;
  return piece;
}
function itemColors(item, v) {
  const out = {};
  (item.colors ?? []).forEach((c, i) => { out[i === 0 ? 'color' : c.key] = colorOr(i === 0 ? v?.color : v?.[c.key], c.default); });
  return out;
}
function normSimple(slot, v, fallbackFirst) {
  const items = CATALOG[slot];
  if (!v || typeof v !== 'object') return fallbackFirst && items[0] ? { id: items[0].id, ...itemColors(items[0], {}) } : null;
  let item = findItem(slot, v.id);
  if (!item) {
    // an id saved by an older catalog: hair falls back to the default style, never to "bald"
    if (slot === 'hair') item = findItem('hair', DEFAULT_CONFIG.hair.id) ?? items[0];
    else if (!fallbackFirst || !items[0]) return slot === 'beard' || slot === 'brows' ? null : { id: v.id, color: colorOr(v.color, '#4e301d') };
    else item = items[0];
  }
  if (!item) return null;
  return { id: item.id, ...itemColors(item, v) };
}

/** Fills missing fields, drops unknown items, merges colors with each item's defaults. Always returns a fresh object. */
export function normalizeConfig(cfg) {
  const c = cfg && typeof cfg === 'object' ? cfg : DEFAULT_CONFIG;
  const D = DEFAULT_CONFIG;
  const out = {
    skin: ALL_SKINS[c.skin] ? c.skin : D.skin,
    eyes: normSimple('eyes', c.eyes ?? D.eyes, true),
    hair: normSimple('hair', 'hair' in c ? c.hair : D.hair, false),
    brows: normSimple('brows', 'brows' in c ? c.brows : D.brows, false),
    beard: normSimple('beard', c.beard, false),
    hat: normPiece('hat', c.hat, false),
    top: normPiece('top', c.top ?? D.top, true),
    bottom: normPiece('bottom', c.bottom ?? D.bottom, true),
    shoes: normPiece('shoes', c.shoes ?? D.shoes, true),
    accessories: [],
    face: [],
  };
  const seen = new Set();
  for (const a of Array.isArray(c.accessories) ? c.accessories : []) {
    const item = findItem('accessory', a?.id);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    out.accessories.push({ id: item.id, colors: normColors(item, a.colors) });
  }
  const seenF = new Set();
  for (const f of Array.isArray(c.face) ? c.face : []) {
    const item = findItem('face', f?.id);
    if (!item || seenF.has(item.id)) continue;
    seenF.add(item.id);
    out.face.push({ id: item.id, colors: normColors(item, f.colors) });
  }
  return clone(out);
}

// --- compositor -----------------------------------------------------------------------------------
const rampsOf = (colors) => Object.fromEntries(Object.entries(colors).map(([k, v]) => [k, rampFrom(v)]));

function buildEntries(cfg, effects) {
  const skin = ALL_SKINS[cfg.skin] ?? SKINS.tone2;
  const hairRamp = cfg.hair ? rampFrom(cfg.hair.color) : cfg.beard ? rampFrom(cfg.beard.color) : null;
  const hatItem = cfg.hat ? findItem('hat', cfg.hat.id) : null;
  const base = { skin, config: cfg, effects, hairRamp, hatItem };
  const entries = [];
  const simple = (slot, v) => {
    const item = v && findItem(slot, v.id);
    if (item) {
      const { id: _id, ...colors } = v;
      entries.push({ item, opts: { ...base, colors, ramps: rampsOf(colors), custom: {} } });
    }
  };
  const piece = (slot, v) => {
    const item = v && findItem(slot, v.id);
    if (item) entries.push({ item, opts: { ...base, colors: v.colors, ramps: rampsOf(v.colors), custom: v.custom ?? {}, pattern: v.pattern } });
  };
  const topItem = cfg.top && findItem('top', cfg.top.id);
  if (!topItem?.fullBody) piece('bottom', cfg.bottom);
  piece('shoes', cfg.shoes); piece('top', cfg.top);
  simple('eyes', cfg.eyes); simple('brows', cfg.brows); for (const f of cfg.face ?? []) piece('face', f);
  simple('hair', cfg.hair); simple('beard', cfg.beard); piece('hat', cfg.hat);
  for (const a of cfg.accessories) piece('accessory', a);
  return { entries, skin, base };
}

function drawHeld(buf, P, held, dir) {
  const spr = held?.[dir === 'left' ? 'right' : dir];
  if (!spr) return;
  blit(buf, spr, P.held.x + 1 - (spr.width >> 1), P.held.y + 2 - spr.height);
}

// 'sick': greenish skin (head, hands, any bare skin). Replaces the exact skin-ramp colors.
function sickTint(buf, skin) {
  const map = new Set(skin.map((c) => c.slice(0, 3).join(',')));
  const d = buf.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3] || !map.has(`${d[i]},${d[i + 1]},${d[i + 2]}`)) continue;
    const lum = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
    const g = [lum * 0.62 + 12, lum * 0.9 + 52, lum * 0.45 + 8];
    for (let k = 0; k < 3; k++) d[i + k] = Math.round(d[i + k] * 0.3 + g[k] * 0.7);
  }
}

function render(cfg, effects, held, dir, poseName, frameIndex) {
  const P = rigPose(dir, poseName, frameIndex);
  const buf = createBuffer(FRAME.w, FRAME.h);
  const { entries, base } = buildEntries(cfg, effects);
  const bodyOpts = { ...base, ramps: {}, colors: {}, custom: {} };
  for (const layer of ORDER) {
    if (layer === 'head' && dir === 'up') drawHeld(buf, P, held, dir); // held items sit behind the head from behind
    try { drawBody(buf, P, bodyOpts, layer); } catch (e) { reportOnce('body', e); }
    for (const { item, opts } of entries) {
      if (!item.layers?.includes(layer)) continue;
      try { item.draw(buf, P, opts, layer); } catch (e) { reportOnce(item.id, e); }
    }
    if (layer === 'held' && dir !== 'up') drawHeld(buf, P, held, dir);
  }
  if (effects.sick) sickTint(buf, ALL_SKINS[cfg.skin] ?? SKINS.tone2);
  outlineSilhouette(buf);
  return dir === 'left' ? flipX(buf) : buf;
}

const EFFECT_NAMES = ['stoned', 'drunk', 'wired', 'sick'];
const reported = new Set();
function reportOnce(id, e) {
  if (reported.has(id)) return;
  reported.add(id);
  console.warn(`[avatar] layer "${id}" failed:`, e);
}

export function createAvatar(config = DEFAULT_CONFIG) {
  let cfg = normalizeConfig(config);
  const effects = {};
  let held = null;
  const heldIds = new WeakMap();
  let heldCounter = 0;
  let cache = new Map();

  const avatar = {
    config: cfg,
    setConfig(next) {
      cfg = normalizeConfig(next);
      avatar.config = cfg;
      cache = new Map();
    },
    setEffect(name, on) {
      if (!!effects[name] === !!on) return;
      effects[name] = !!on;
      cache = new Map();
    },
    setHeld(spriteSet) {
      held = spriteSet ?? null;
      cache = new Map();
    },
    frame(dir, poseName, frameIndex = 0) {
      if (!DIRS.includes(dir)) dir = 'down';
      if (!(poseName in POSES)) poseName = 'idle';
      const f = ((frameIndex % POSES[poseName]) + POSES[poseName]) % POSES[poseName];
      let hid = 0;
      if (held) {
        if (!heldIds.has(held)) heldIds.set(held, ++heldCounter);
        hid = heldIds.get(held);
      }
      const k = `${dir}|${poseName}|${f}|${hid}|${EFFECT_NAMES.map((n) => (effects[n] ? 1 : 0)).join('')}`;
      let buf = cache.get(k);
      if (!buf) {
        buf = render(cfg, effects, held, dir, poseName, f);
        cache.set(k, buf);
      }
      return buf;
    },
  };
  return avatar;
}
