// Avatar editor ("Espelho"): live preview, a tab per slot, filter bar (tags), search, grouped card grid with
// lazily rendered + cached mini previews, color rows, custom pixel painting. Opened from the bathroom mirror
// (action 'mirror:edit').
import * as AV from '../character/avatar.js';
import { SKINS } from '../gfx/palette.js';
import { toCanvas } from '../gfx/draw.js';
import { ensureCss } from '../engine/ui.js';
import { PALETTE, openPixelPaint } from './pixelPaint.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const chance = (p) => Math.random() < p;
const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
function hash(str) { let h1 = 5381; for (let i = 0; i < str.length; i++) h1 = ((h1 << 5) + h1 + str.charCodeAt(i)) | 0; return (h1 >>> 0).toString(36); }

const TABS = [
  { id: 'skin', label: 'Pele' },
  { id: 'eyes', label: 'Olhos' },
  { id: 'brows', label: 'Sobrancelhas', none: true },
  { id: 'face', label: 'Rosto', multi: true, key: 'face' },
  { id: 'hair', label: 'Cabelo' },
  { id: 'beard', label: 'Barba', none: true },
  { id: 'hat', label: 'Chapéu', none: true },
  { id: 'top', label: 'Parte de cima' },
  { id: 'bottom', label: 'Parte de baixo' },
  { id: 'shoes', label: 'Calçado' },
  { id: 'accessory', label: 'Acessórios', multi: true, key: 'accessories' },
];
const SINGLE_COLOR = new Set(['eyes', 'hair', 'beard', 'brows']); // config entry is { id, color[, colors] }
const CROPS = { // [x, y, w, h, scale, dir] on the 24x36 frame
  eyes: [4, 2, 16, 16, 4, 'down'], brows: [4, 2, 16, 16, 4, 'down'], face: [4, 2, 16, 16, 4, 'down'],
  hair: [2, 0, 20, 20, 3, 'down'], beard: [2, 0, 20, 20, 3, 'down'], hat: [2, 0, 20, 20, 3, 'down'],
  top: [2, 14, 20, 15, 3, 'down'], bottom: [4, 24, 16, 12, 3, 'down'], shoes: [2, 29, 20, 7, 3, 'down'], accessory: [0, 0, 24, 36, 2, 'down'],
};
const HEAD_SLOTS = new Set(['hair', 'eyes', 'brows', 'face', 'beard']);
const EMPTY_HINT = { hat: 'Sem chapéu', beard: 'Sem barba', brows: 'Sem sobrancelhas' };
const MULTI_HINT = { accessory: 'Clique nos acessórios para ligar/desligar (vários ao mesmo tempo).', face: 'Clique nos detalhes para ligar/desligar (vários ao mesmo tempo).' };
const FILTERS = [['all', 'Todas'], ['fem', 'Femininas'], ['masc', 'Masculinas'], ['uni', 'Unissex']];
const NATURAL = {
  hair: ['#120c14', '#2b1d14', '#4e301d', '#6f4a2f', '#8a5a32', '#b8864b', '#d9b36c', '#f0d9a0', '#a33a22', '#7d848c', '#c3c9ce'],
  eyes: ['#120c14', '#2b1d14', '#6f4a2f', '#8a6a2a', '#3f7d24', '#3f7bb5', '#5ec8e0', '#7d848c'],
};
NATURAL.brows = NATURAL.hair; NATURAL.beard = NATURAL.hair;

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}

// ---- catalog access (guarded: shape is owned by avatar.js) -----------------------------------
const SLOT_ALIAS = { accessories: 'accessory' };
let _catKey = null, _bySlot = null;
function bySlot() { // memoized by catalog size (the catalog fills in asynchronously at boot)
  const cat = AV.CATALOG ?? {};
  const k = Object.values(cat).reduce((n, v) => n + (Array.isArray(v) ? v.length : 0), 0);
  if (_bySlot && k === _catKey) return _bySlot;
  const out = {};
  const add = (it, slot) => { if (it && typeof it === 'object' && it.id) (out[SLOT_ALIAS[it.slot] ?? slot ?? it.slot] ??= []).push(it); };
  if (Array.isArray(cat)) cat.forEach((it) => add(it, it.slot));
  else for (const [k2, v] of Object.entries(cat)) if (Array.isArray(v)) v.forEach((it) => add(it, SLOT_ALIAS[k2] ?? k2));
  _catKey = k; _bySlot = out;
  return out;
}
const itemsOf = (slot) => bySlot()[slot] ?? [];
const findIt = (slot, id) => itemsOf(slot).find((i) => i.id === id) ?? null;
const defaultColors = (item) => Object.fromEntries((item.colors ?? []).map((c) => [c.key, c.default]));
const tagsOf = (it) => (Array.isArray(it.tags) && it.tags.length ? it.tags : ['uni']);
const slotKey = (t) => t.key ?? t.id; // draft key
const tabOf = (id) => TABS.find((x) => x.id === id);

function groupOf(slot, item) {
  if (item.group) return item.group;
  const n = (item.name ?? '').toLowerCase();
  if (slot === 'top') return item.fullBody ? 'Vestidos e macacões' : /moletom|hoodie/.test(n) || item.layers?.includes('hoodie') ? 'Moletons' : 'Camisetas';
  if (slot === 'bottom') {
    if (/saia/.test(n)) return 'Saias';
    if (/bermuda|short/.test(n)) return 'Bermudas';
    if (/cal[cç]a/.test(n)) return 'Calças';
    return 'Outros';
  }
  return '';
}

function skinColor(s) {
  const ramp = s.ramp ?? SKINS[s.id];
  const c = ramp?.[2] ?? ramp?.[0];
  if (typeof c === 'string') return c;
  if (Array.isArray(c)) return `rgb(${c[0]},${c[1]},${c[2]})`;
  if (c && typeof c === 'object' && 'r' in c) return `rgb(${c.r},${c.g},${c.b})`;
  return '#c89870';
}
const skinList = () => {
  const l = AV.CATALOG?.skin;
  return Array.isArray(l) && l.length ? l : Object.keys(SKINS).map((id) => ({ id, name: id.replace('tone', 'Pele ') }));
};

// Entry helpers --------------------------------------------------------------------------------
function entryColor(slot, entry, key, idx) {
  if (SINGLE_COLOR.has(slot)) return idx === 0 ? entry.color : (entry[key] ?? entry.colors?.[key]); // single-color slots keep extra keys top-level
  return entry.colors?.[key];
}
function makeEntry(slot, item, prev, keepColors = true) {
  const defs = defaultColors(item);
  const colors = { ...defs };
  if (keepColors && prev?.colors) for (const k of Object.keys(defs)) if (prev.colors[k]) colors[k] = prev.colors[k];
  if (SINGLE_COLOR.has(slot)) {
    const e = { id: item.id, color: (keepColors && prev?.color) || (item.colors?.[0] ? defs[item.colors[0].key] : '#000000') };
    (item.colors ?? []).slice(1).forEach((c) => { e[c.key] = (keepColors && prev?.[c.key]) || defs[c.key]; });
    return e;
  }
  const e = { id: item.id, colors };
  if (item.custom) e.custom = { front: null, back: null };
  return e;
}

// ---- thumbnails: shared cache across openings (bounded) ---------------------------------------
const THUMBS = new Map();
const THUMB_MAX = 1600;
function thumbPut(key, cv) { THUMBS.set(key, cv); while (THUMBS.size > THUMB_MAX) THUMBS.delete(THUMBS.keys().next().value); }

let resumeState = null; // survives the Esc-from-paint reopen

export function openEditor(game, state = resumeState) {
  resumeState = null;
  try { ensureCss('src/ui/editor.css'); } catch { /* css is cosmetic */ }
  let api = null;
  game.ui.open({
    id: 'editor', size: 'full', title: 'Espelho',
    render: (el, close) => { api = mount(game, el, close, state); },
    onClose: () => api?.onClose(),
  });
}

function mount(game, el, close, state) {
  const base = AV.normalizeConfig ? AV.normalizeConfig(game.avatarConfig.get()) : game.avatarConfig.get();
  let draft = state?.draft ?? clone(base ?? AV.DEFAULT_CONFIG ?? {});
  draft.accessories ??= [];
  draft.face ??= [];
  let tab = state?.tab ?? 'skin';
  let filter = state?.filter ?? 'all';
  const query = state?.query ?? {}; // tab → search text
  let gen = 0; // bumps on every draft change (thumb invalidation)
  const cards = []; // { el, cv, item, ... } of the current tab
  let paintHandle = null;
  let disposed = false;

  const previewAvatar = AV.createAvatar(clone(draft));
  const thumbAvatar = AV.createAvatar(clone(draft));
  const root = h('div', { class: 'ed' });
  el.replaceChildren(root);

  // ---- preview column -------------------------------------------------------------------------
  const SCALE = 6;
  const views = [['down', 'idle', 'Frente'], ['up', 'idle', 'Costas'], ['right', 'idle', 'Direita'], ['left', 'idle', 'Esquerda'], ['right', 'walk', 'Andando']];
  const canv = views.map(([, , label]) => ({ c: h('canvas', { width: 24 * SCALE, height: 36 * SCALE }), label }));
  const fig = ({ c, label }, cls) => h('figure', { class: `ed-fig ${cls}` }, c, h('figcaption', {}, label));
  const stage = h('div', { class: 'ed-stage' },
    fig(canv[0], 'main'),
    h('div', { class: 'ed-minis' }, canv.slice(1).map((v) => fig(v, 'mini'))));
  const left = h('div', { class: 'ed-left' }, stage,
    h('div', { class: 'ed-actions' },
      h('button', { class: 'btn big', onClick: save }, 'Salvar'),
      h('button', { class: 'btn big', onClick: () => close() }, 'Cancelar'),
      h('button', { class: 'btn', onClick: randomize, title: 'Sortear um visual coerente' }, 'Aleatório'),
      AV.DEFAULT_CONFIG ? h('button', { class: 'btn', onClick: () => { draft = clone(AV.DEFAULT_CONFIG); draft.accessories ??= []; draft.face ??= []; changed(true); }, title: 'Voltar ao camarada padrão' }, 'Padrão') : null,
    ));

  // ---- main column ----------------------------------------------------------------------------
  const tabsEl = h('div', { class: 'tabs ed-tabs' });
  const filtersEl = h('div', { class: 'ed-filters' });
  const searchEl = h('input', { class: 'ed-search', type: 'search', placeholder: 'Buscar…', autocomplete: 'off', spellcheck: 'false' });
  let searchTimer = 0;
  searchEl.addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(() => { query[tab] = searchEl.value; renderCards(); }, 90); });
  const countEl = h('span', { class: 'ed-count' });
  const toolbar = h('div', { class: 'ed-toolbar' }, filtersEl, searchEl, countEl);
  const noteEl = h('div', { class: 'ed-note' });
  const cardsEl = h('div', { class: 'ed-cards' });
  const scrollEl = h('div', { class: 'ed-scroll' }, cardsEl);
  const colorsEl = h('div', { class: 'ed-colors' });
  const main = h('div', { class: 'ed-main' }, tabsEl, toolbar, noteEl, scrollEl, colorsEl);
  root.append(left, main);

  // ---- preview loop ---------------------------------------------------------------------------
  let t0 = performance.now(), lastDraw = 0, raf = 0;
  function frameLoop(now) {
    if (!root.isConnected) return;
    raf = requestAnimationFrame(frameLoop);
    if (now - lastDraw < 90) return;
    lastDraw = now;
    const t = now - t0;
    views.forEach(([dir, pose], i) => {
      const n = pose === 'walk' ? 4 : 2;
      const f = pose === 'walk' ? Math.floor(t / 130) % n : Math.floor(t / 600) % n;
      let buf;
      try { buf = previewAvatar.frame(dir, pose, f); } catch (e) { return; }
      const cv = canv[i].c, ctx = cv.getContext('2d');
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, cv.width, cv.height);
      ctx.drawImage(toCanvas(buf), 0, 0, cv.width, cv.height);
    });
  }
  raf = requestAnimationFrame(frameLoop);

  // ---- thumbnails: progressive (visible first, a few per frame) + cached ------------------------
  const queue = [];
  let pumping = false;
  const io = typeof IntersectionObserver === 'function'
    ? new IntersectionObserver((entries) => {
      for (const en of entries) {
        const c = en.target._card;
        if (!c) continue;
        c.visible = en.isIntersecting;
        if (c.visible && (!c.drawn || c.dirty)) enqueue(c);
      }
    }, { root: scrollEl, rootMargin: '240px 0px' })
    : null;
  function enqueue(c) { if (c.queued) return; c.queued = true; queue.push(c); if (!pumping) { pumping = true; requestAnimationFrame(step); } }
  function step() {
    if (!root.isConnected) { pumping = false; return; }
    const t = performance.now();
    while (queue.length && performance.now() - t < 7) {
      const c = queue.shift();
      c.queued = false;
      if (c.el.isConnected) drawThumb(c);
    }
    if (queue.length) requestAnimationFrame(step); else pumping = false;
  }
  const baseMemo = new Map(); // gen|tab|(top substitute) → { json, hash }
  function baseOf(slot) {
    const t = tabOf(slot), k = `${gen}|${slot}`;
    let b = baseMemo.get(k);
    if (b) return b;
    const cfg = clone(draft);
    if (t.multi) cfg[slotKey(t)] = []; else cfg[slot] = null;
    if (HEAD_SLOTS.has(slot)) cfg.hat = null; // head-detail thumbs must not hide behind the current hat
    if (slot === 'bottom' && topIsFull()) { // thumbnails of bottoms must show on a normal top
      const sub = itemsOf('top').find((i) => !i.fullBody);
      if (sub) cfg.top = makeEntry('top', sub, null, false);
    }
    b = { cfg, hash: hash(JSON.stringify(cfg)) };
    if (baseMemo.size > 30) baseMemo.clear();
    baseMemo.set(k, b);
    return b;
  }
  function thumbEntry(slot, item) {
    const prev = draft[slotKey(tabOf(slot))];
    return makeEntry(slot, item, SINGLE_COLOR.has(slot) && !Array.isArray(prev) ? prev : null, SINGLE_COLOR.has(slot));
  }
  function drawThumb(c) {
    const { slot, item } = c;
    const [cx, cy, cw, ch, sc, dir] = CROPS[slot] ?? CROPS.accessory;
    const b = baseOf(slot);
    const entry = thumbEntry(slot, item);
    const key = `${slot}|${item.id}|${JSON.stringify(entry)}|${b.hash}`;
    let src = THUMBS.get(key);
    if (!src) {
      try {
        const cfg = clone(b.cfg);
        const t = tabOf(slot);
        if (t.multi) cfg[slotKey(t)] = [entry]; else cfg[slot] = entry;
        thumbAvatar.setConfig(cfg);
        const buf = thumbAvatar.frame(dir, 'idle', 0);
        src = document.createElement('canvas');
        src.width = cw * sc; src.height = ch * sc;
        const sctx = src.getContext('2d');
        sctx.imageSmoothingEnabled = false;
        sctx.drawImage(toCanvas(buf), cx, cy, cw, ch, 0, 0, src.width, src.height);
        thumbPut(key, src);
      } catch (e) { c.drawn = true; c.dirty = false; return; }
    }
    const ctx = c.cv.getContext('2d');
    ctx.clearRect(0, 0, c.cv.width, c.cv.height);
    ctx.drawImage(src, 0, 0);
    c.drawn = true; c.dirty = false;
    c.cv.classList.add('ready');
  }
  function invalidateThumbs() {
    for (const c of cards) { c.dirty = true; if (c.visible) enqueue(c); }
  }

  // ---- state changes --------------------------------------------------------------------------
  let cardTimer = 0;
  const colorDependent = () => SINGLE_COLOR.has(tab); // thumbs of these tabs show the current color
  function changed(rebuild = false) {
    gen++;
    previewAvatar.setConfig(clone(draft));
    if (rebuild) { render(); return; }
    renderColors(); renderNote(); markSelected();
    clearTimeout(cardTimer);
    cardTimer = setTimeout(() => { cardTimer = 0; if (colorDependent()) invalidateThumbs(); }, 160);
  }
  function save() {
    game.avatarConfig.set(clone(draft));
    game.ui.toast?.('Visual salvo!');
    close();
  }

  // Coherent random look: one gender style, one accent + one neutral scheme, dress OR top+bottom.
  function randomize() {
    const NEUTRAL = ['#120c14', '#3c3c49', '#ffffff', '#1d3b5c', '#6f4a2f', '#c3c9ce', '#f1e6d0', '#4e301d'];
    const BRIGHT = ['#c63a2f', '#e8434b', '#ff6fb9', '#9c1a63', '#7d50a3', '#47208a', '#3f7bb5', '#5ec8e0', '#2ba5b6', '#3f7d24', '#8fd14f', '#f2c14e', '#e8863a'];
    const SOFT = ['#e8434b', '#ff6fb9', '#9c1a63', '#c63a2f', '#7d50a3', '#bf8560'];
    const style = pick(['fem', 'masc']);
    const accent = pick(BRIGHT), accent2 = pick(BRIGHT.filter((c) => c !== accent));
    const neutral = pick(NEUTRAL), neutral2 = pick(NEUTRAL);
    const pool = (slot, wantFull) => {
      let l = itemsOf(slot);
      if (wantFull === true) l = l.filter((i) => i.fullBody); else if (wantFull === false) l = l.filter((i) => !i.fullBody);
      const styled = l.filter((i) => tagsOf(i).includes(style));
      const uni = l.filter((i) => tagsOf(i).includes('uni'));
      const ok = [...styled, ...styled, ...uni];
      return ok.length ? ok : l;
    };
    const fill = (item, order) => { // colors by key order → fresh entry
      const e = makeEntry(slotName(item), item, null, false);
      (item.colors ?? []).forEach((c, i) => { e.colors[c.key] = order[Math.min(i, order.length - 1)]; });
      return e;
    };
    const slotName = (item) => SLOT_ALIAS[item.slot] ?? item.slot;
    const cfg = clone(draft);
    cfg.skin = pick(skinList()).id;

    const natural = chance(0.85);
    const hairCol = natural ? pick(NATURAL.hair) : pick(BRIGHT);
    const setSingle = (slot, item, col, extra) => {
      const e = makeEntry(slot, item, null, false);
      e.color = col;
      (item.colors ?? []).slice(1).forEach((c) => { e[c.key] = extra?.[c.key] ?? col; });
      return e;
    };
    const hairs = pool('hair');
    if (hairs.length) {
      const it = pick(hairs);
      const hl = chance(0.35) ? (natural ? pick(NATURAL.hair) : pick(BRIGHT)) : hairCol;
      cfg.hair = setSingle('hair', it, hairCol, { highlight: hl });
    }
    const eyes = pool('eyes');
    if (eyes.length) {
      const it = pick(eyes), c1 = pick(NATURAL.eyes);
      const second = chance(0.15) ? pick(NATURAL.eyes) : c1;
      cfg.eyes = setSingle('eyes', it, c1, Object.fromEntries((it.colors ?? []).slice(1).map((c) => [c.key, second])));
    }
    const brows = pool('brows');
    if (brows.length) cfg.brows = setSingle('brows', pick(brows), natural ? hairCol : '#2b1d14');
    const beards = pool('beard');
    cfg.beard = beards.length && style === 'masc' && chance(0.45) ? setSingle('beard', pick(beards), hairCol) : null;

    const hats = pool('hat');
    cfg.hat = hats.length && chance(0.3) ? fill(pick(hats), [chance(0.6) ? accent : neutral, neutral2, accent2]) : null;

    const fulls = pool('top', true);
    const useFull = fulls.length && chance(style === 'fem' ? 0.4 : 0.06);
    const tops = pool('top', false);
    const bottoms = pool('bottom');
    if (useFull) {
      cfg.top = fill(pick(fulls), [accent, chance(0.5) ? accent2 : neutral, neutral2]);
    } else if (tops.length) {
      cfg.top = fill(pick(tops), [chance(0.25) ? neutral : accent, chance(0.5) ? accent2 : neutral2, neutral]);
    }
    if (bottoms.length) cfg.bottom = fill(pick(bottoms), [chance(0.7) ? neutral : accent2, neutral2, neutral]);
    const shoes = pool('shoes');
    if (shoes.length) cfg.shoes = fill(pick(shoes), [chance(0.7) ? pick(['#ffffff', '#120c14', '#6f4a2f', '#c3c9ce']) : accent, neutral2, '#ffffff']);

    cfg.face = [];
    const faces = pool('face');
    const nFace = style === 'fem' ? pick([0, 1, 1, 2, 3]) : pick([0, 0, 1]);
    for (let i = 0; i < nFace && faces.length; i++) {
      const it = pick(faces);
      if (cfg.face.some((f) => f.id === it.id)) continue;
      const e = makeEntry('face', it, null, false);
      for (const c of it.colors ?? []) e.colors[c.key] = pick(SOFT);
      cfg.face.push(e);
    }
    cfg.accessories = [];
    const accs = pool('accessory');
    const nAcc = chance(0.5) ? (chance(0.35) ? 2 : 1) : 0;
    for (let i = 0; i < nAcc && accs.length; i++) {
      const it = pick(accs);
      if (cfg.accessories.some((a) => a.id === it.id)) continue;
      cfg.accessories.push(fill(it, [pick([accent, accent2, ...NEUTRAL]), neutral]));
    }
    draft = cfg;
    changed(true);
  }

  // ---- rendering ------------------------------------------------------------------------------
  const current = (slot) => draft[slotKey(tabOf(slot))];
  const topIsFull = () => !!(draft.top && findIt('top', draft.top.id)?.fullBody);

  function renderTabs() {
    tabsEl.replaceChildren(...TABS.map((t) => h('button', { class: t.id === tab ? 'active' : '', onClick: () => switchTab(t.id) }, t.label)));
  }
  function switchTab(id) {
    tab = id;
    searchEl.value = query[tab] ?? '';
    render();
    scrollEl.scrollTop = 0;
  }
  function renderFilters() {
    const show = tab !== 'skin';
    toolbar.style.display = show ? '' : 'none';
    filtersEl.replaceChildren(...FILTERS.map(([id, label]) => h('button', { class: `btn${filter === id ? ' on' : ''}`, onClick: () => { filter = id; renderFilters(); renderCards(); } }, label)));
  }
  function renderNote() {
    noteEl.replaceChildren();
    noteEl.className = 'ed-note';
    if (tab === 'bottom' && topIsFull()) {
      noteEl.classList.add('warn');
      noteEl.append(h('span', {}, 'Você está de vestido/macacão: ele substitui a parte de baixo, então esta escolha não aparece.'),
        h('button', { class: 'btn', onClick: () => {
          const sub = itemsOf('top').find((i) => !i.fullBody);
          if (sub) { draft.top = makeEntry('top', sub, null, false); changed(true); }
        } }, 'Trocar a roupa de cima'));
    } else if (tab === 'top' && topIsFull()) {
      noteEl.classList.add('info');
      noteEl.append(h('span', {}, 'Vestido substitui a parte de baixo.'));
    }
    cardsEl.classList.toggle('dimmed', tab === 'bottom' && topIsFull());
  }

  function card(label, content, onClick, extra) {
    const b = h('button', { class: 'ed-card', onClick, title: label }, h('div', { class: 'ed-thumb' }, content), h('div', { class: 'ed-name' }, label));
    if (extra) b.append(extra);
    return b;
  }

  function renderCards() {
    io?.disconnect();
    cards.length = 0;
    queue.length = 0;
    cardsEl.replaceChildren();
    const t = tabOf(tab);

    if (tab === 'skin') {
      countEl.textContent = '';
      for (const s of skinList()) {
        const sw = h('div', { class: 'ed-skin', style: `background:${skinColor(s)}` });
        const c = card(s.name ?? s.id, sw, () => { draft.skin = s.id; changed(); });
        c.dataset.key = s.id;
        cardsEl.append(c);
      }
      markSelected();
      return;
    }

    const all = itemsOf(tab);
    const q = norm(query[tab] ?? '').trim();
    const items = all.filter((it) => (filter === 'all' || tagsOf(it).includes(filter)) && (!q || norm(it.name ?? it.id).includes(q) || norm(groupOf(tab, it)).includes(q)));
    countEl.textContent = all.length ? `${items.length}/${all.length}` : '';
    if (!all.length) { cardsEl.append(h('p', { class: 'ed-empty' }, 'Nada por aqui ainda.')); return; }

    if (t.none && !q && filter === 'all') {
      const c = card('Nenhum', h('div', { class: 'ed-none' }, 'Ø'), () => { draft[tab] = null; changed(); });
      c.dataset.key = '';
      cardsEl.append(c);
    }
    if (!items.length) { cardsEl.append(h('p', { class: 'ed-empty' }, 'Nenhum item com esse filtro.')); markSelected(); return; }

    const groups = new Map();
    for (const it of items) { const g = groupOf(tab, it); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(it); }
    const showHeads = groups.size > 1 || ([...groups.keys()][0] ?? '') !== '';
    for (const [g, list] of groups) {
      if (showHeads && g) cardsEl.append(h('div', { class: 'ed-grouphead' }, g, h('span', {}, list.length)));
      for (const item of list) {
        const cv = h('canvas', { width: CROPS[tab][2] * CROPS[tab][4], height: CROPS[tab][3] * CROPS[tab][4] });
        let onClick;
        if (t.multi) {
          onClick = () => {
            const arr = draft[slotKey(t)] ?? (draft[slotKey(t)] = []);
            const i = arr.findIndex((a) => a.id === item.id);
            if (i >= 0) arr.splice(i, 1); else arr.push(makeEntry(tab, item, null, false));
            changed();
          };
        } else {
          onClick = () => { draft[tab] = makeEntry(tab, item, draft[tab]); changed(); };
        }
        const badges = [];
        if (item.custom) badges.push(h('span', { class: 'ed-badge', title: 'Pode ser pintado à mão' }, '✎'));
        if (item.fullBody) badges.push(h('span', { class: 'ed-badge full', title: 'Substitui a parte de baixo' }, '1 peça'));
        const el2 = card(item.name ?? item.id, cv, onClick, badges.length ? h('span', { class: 'ed-badges' }, badges) : null);
        el2.dataset.key = item.id;
        const rec = { el: el2, cv, item, slot: tab, visible: false, drawn: false, dirty: false, queued: false };
        el2._card = rec;
        cards.push(rec);
        cardsEl.append(el2);
        if (io) io.observe(el2); else enqueue(rec);
      }
    }
    markSelected();
  }

  function markSelected() {
    const t = tabOf(tab);
    for (const c of cardsEl.children) {
      if (!c.classList.contains('ed-card')) continue;
      const key = c.dataset.key;
      let sel;
      if (tab === 'skin') sel = draft.skin === key;
      else if (t.multi) sel = (draft[slotKey(t)] ?? []).some((a) => a.id === key);
      else sel = (current(tab)?.id ?? '') === key;
      c.classList.toggle('sel', !!sel);
    }
  }

  function colorRow(label, value, onPick, natural, extra) {
    const input = h('input', { type: 'color', value: /^#[0-9a-f]{6}$/i.test(value ?? '') ? value : '#000000', title: 'Cor personalizada', onInput: (e) => onPick(e.target.value) });
    const sw = (c) => h('button', { class: `swatch${(value ?? '').toLowerCase() === c ? ' active' : ''}`, style: `background:${c}`, title: c, onClick: () => onPick(c) });
    return h('div', { class: 'ed-colorrow' },
      h('span', { class: 'ed-colorlabel' }, label),
      h('div', { class: 'ed-swatches' },
        ...(natural ? [...natural.map(sw), h('span', { class: 'ed-sep' })] : []),
        ...PALETTE.map(sw), input, extra));
  }

  function renderColors() {
    colorsEl.replaceChildren();
    if (tab === 'skin') return;
    const t = tabOf(tab);
    const cur = current(tab);
    const entries = t.multi ? (cur ?? []).map((e) => ({ e, item: findIt(tab, e.id) })) : cur ? [{ e: cur, item: findIt(tab, cur.id) }] : [];
    if (!entries.length) { colorsEl.append(h('p', { class: 'ed-hint' }, t.multi ? MULTI_HINT[tab] : (EMPTY_HINT[tab] ?? ''))); return; }
    let any = false;
    for (const { e, item } of entries) {
      if (!item) continue;
      const box = h('div', { class: 'ed-colorbox' });
      const hasControls = item.colors?.length || item.patterns?.length || item.custom;
      if (t.multi && hasControls) box.append(h('div', { class: 'ed-colortitle' }, item.name ?? item.id));
      if (item.fullBody) box.append(h('div', { class: 'ed-hint' }, 'Vestido substitui a parte de baixo.'));
      (item.colors ?? []).forEach((def, idx) => {
        const value = entryColor(tab, e, def.key, idx) ?? def.default;
        const setVal = (hex) => {
          if (SINGLE_COLOR.has(tab)) { if (idx === 0) e.color = hex; else e[def.key] = hex; }
          else (e.colors ??= {})[def.key] = hex;
          changed();
        };
        const sameAsBase = def.key === 'highlight' && idx > 0
          ? h('button', { class: 'btn', title: 'Mechas na mesma cor do cabelo', onClick: () => setVal(e.color) }, 'Sem mechas')
          : null;
        box.append(colorRow(def.label ?? def.key, value, setVal, SINGLE_COLOR.has(tab) && idx === 0 ? NATURAL[tab] : (def.key === 'highlight' ? NATURAL.hair : null), sameAsBase));
        any = true;
      });
      if (item.patterns?.length) {
        any = true;
        box.append(h('div', { class: 'ed-colorrow' }, h('span', { class: 'ed-colorlabel' }, 'Padrão'),
          h('div', { class: 'ed-groups' }, item.patterns.map((p) => h('button', { class: `btn${e.pattern === p.id ? ' on' : ''}`, onClick: () => { e.pattern = p.id; changed(true); } }, p.name ?? p.id)))));
      }
      if (item.custom) {
        any = true;
        box.append(h('div', { class: 'ed-custom' },
          h('button', { class: 'btn', onClick: () => paint(e, item, slotKey(t)) }, `Personalizar (${item.custom.label ?? 'pintar'})`),
          e.custom && (e.custom.front || e.custom.back) ? h('button', { class: 'btn', onClick: () => { e.custom = { front: null, back: null }; changed(true); } }, 'Voltar ao original') : null));
      }
      if (box.childNodes.length) colorsEl.append(box);
    }
    if (!colorsEl.childNodes.length) colorsEl.append(h('p', { class: 'ed-hint' }, t.multi ? `${entries.length} selecionado(s). ${MULTI_HINT[tab]}` : 'Este item não tem cores para ajustar.'));
  }

  // ---- pixel paint (Esc returns here) ----------------------------------------------------------
  function paint(entry, item, key) {
    const spec = item.custom;
    const defs = [{ key: 'front', label: 'Frente', ...spec.front, grid: entry.custom?.front ?? null }];
    if (spec.back) defs.push({ key: 'back', label: 'Costas', ...spec.back, grid: entry.custom?.back ?? null });
    const paintAvatar = AV.createAvatar(clone(draft));
    const withGrids = (grids) => {
      const cfg = clone(draft);
      const target = Array.isArray(cfg[key]) ? cfg[key].find((a) => a.id === entry.id) : cfg[key];
      if (target) target.custom = { ...(target.custom ?? {}), ...grids };
      paintAvatar.setConfig(cfg);
      return paintAvatar;
    };
    paintHandle = openPixelPaint(root, {
      title: `Personalizar: ${item.name ?? item.id}`,
      canvases: defs,
      hint: spec.label ?? undefined,
      makePreview: (grids) => {
        const a = withGrids(grids);
        const out = [{ label: 'Frente', buf: a.frame('down', 'idle', 0) }];
        if (spec.back) out.push({ label: 'Costas', buf: a.frame('up', 'idle', 0) });
        out.push({ label: 'Lado', buf: a.frame('right', 'idle', 0) });
        return out;
      },
      onDone: (grids) => { paintHandle = null; entry.custom = { ...(entry.custom ?? {}), ...grids }; restore(); changed(true); },
      onCancel: () => { paintHandle = null; restore(); },
    });
  }
  function restore() { root.replaceChildren(left, main); }

  // Esc while painting → back to the editor. The engine's own Esc handler (window, capture) may run first and
  // close the panel; then this listener reopens the editor with the same draft. If this runs first we stop it.
  function onEsc(e) {
    if (e.code !== 'Escape' || disposed || !paintHandle) return;
    e.preventDefault(); e.stopImmediatePropagation();
    paintHandle.destroy(); paintHandle = null;
    if (game.ui.isOpen() && root.isConnected) { restore(); return; }
    dispose();
    resumeState = { draft, tab, filter, query };
    openEditor(game);
  }
  window.addEventListener('keydown', onEsc, true);
  function dispose() {
    if (disposed) return;
    disposed = true;
    window.removeEventListener('keydown', onEsc, true);
    cancelAnimationFrame(raf); io?.disconnect(); clearTimeout(cardTimer); clearTimeout(searchTimer);
    paintHandle?.destroy(); paintHandle = null;
  }

  function render() {
    renderTabs();
    renderFilters();
    renderCards();
    renderNote();
    renderColors();
  }
  searchEl.value = query[tab] ?? '';
  render();
  previewAvatar.setConfig(clone(draft));
  return {
    onClose() {
      const viaEsc = window.event?.type === 'keydown' && window.event.code === 'Escape';
      if (paintHandle && viaEsc) return; // onEsc (runs right after) reopens the editor
      dispose();
    },
  };
}
