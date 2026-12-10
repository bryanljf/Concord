// Hotbar icons (12x12) and held sprites ({ down, up, right }, each <= 8x12) for the consumables:
// beer, water, redbull, soda and joint. Pure buffer art (Node-safe), 5-tone ramps, INK outline.
import { INK, createBuffer, dot, fill, hline, line, outlineSilhouette, tone, vline } from '../gfx/draw.js';
import { RAMPS, rampFrom } from '../gfx/palette.js';

const R = {
  beer: RAMPS.beer,
  steel: RAMPS.steel,
  glass: RAMPS.glass,
  paper: RAMPS.frame,
  red: rampFrom('#c92a32'),
  blue: [[16, 28, 84, 255], [24, 48, 128, 255], [38, 76, 176, 255], [66, 112, 214, 255], [128, 168, 240, 255]],
  cork: [[84, 52, 26, 255], [122, 80, 40, 255], [168, 116, 58, 255], [204, 154, 88, 255], [232, 192, 124, 255]],
};
const CREAM = [246, 236, 208, 255];
const CREAM_DK = [206, 190, 156, 255];
const WHITE = [255, 255, 255, 255];
const YELLOW = [255, 205, 64, 255];
const DROP = [190, 226, 250, 255];

/** Cylinder shading: lit left, shaded right, a specular streak next to the lit edge. */
function cyl(k, iw) {
  if (iw >= 6) return k === 0 ? 3 : k === 1 ? 4 : k === iw - 1 ? 0 : k === iw - 2 ? 1 : 2;
  if (iw === 5) return k === 0 ? 3 : k === 1 ? 4 : k === iw - 1 ? 1 : 2;
  return k === 0 ? 3 : k === iw - 1 ? 1 : 2;
}

/**
 * Inner can art at (ox, oy), iw x ih (outline is added later around the silhouette). `bands` =
 * [{ y0, y1, ramp }] label rows; `logo(buf, ox, oy, iw, ih, view)` paints on top; `split` = a function
 * (k, iw) -> ramp, to give two-color cans.
 */
function drawCan(buf, ox, oy, iw, ih, ramp, { bands = [], logo = null, view = 'front', split = null } = {}) {
  for (let y = 0; y < ih; y++)
    for (let k = 0; k < iw; k++) {
      let r = split ? split(k, iw, view) : ramp;
      for (const b of bands) if (y >= b.y0 && y <= b.y1) r = b.ramp;
      let t = cyl(k, iw);
      if (y > 1 && y < ih - 2 && k === 1 && (y < 3 || y > ih - 4) && iw >= 6) t = 3;
      dot(buf, ox + k, oy + y, tone(r, t));
    }
  // lid + base rims (steel)
  for (let k = 0; k < iw; k++) {
    dot(buf, ox + k, oy, tone(R.steel, k === 0 ? 4 : k >= iw - 2 ? 2 : 3));
    dot(buf, ox + k, oy + 1, tone(R.steel, k < 2 ? 3 : 1));
    dot(buf, ox + k, oy + ih - 1, tone(R.steel, k === 0 ? 2 : 1));
  }
  if (iw >= 4) { dot(buf, ox + (iw >> 1), oy, tone(R.steel, 0)); } // pull tab
  if (logo) logo(buf, ox, oy, iw, ih, view);
}

// --- per-item logos ---------------------------------------------------------------------------------
function beerLogo(buf, ox, oy, iw, ih, view) {
  if (view === 'back') { for (let k = 1; k < iw - 1; k += 2) dot(buf, ox + k, oy + ih - 4, tone(R.beer, 0)); return; }
  if (view === 'side') return;
  const cx = ox + (iw >> 1) - (iw >= 6 ? 1 : 0), cy = oy + (ih >> 1) - 1;
  dot(buf, cx, cy, CREAM); dot(buf, cx + 1, cy, CREAM);
  if (iw >= 6) { dot(buf, cx, cy - 1, YELLOW); dot(buf, cx + 1, cy - 1, YELLOW); dot(buf, cx - 1, cy, CREAM_DK); dot(buf, cx + 2, cy, CREAM_DK); }
}
function sodaLogo(buf, ox, oy, iw, ih, view) {
  if (view !== 'front') return;
  const y = oy + (ih >> 1) - 1;
  // white wave
  for (let k = 1; k < iw - 1; k++) dot(buf, ox + k, y + ((k >> 1) % 2 ? 0 : 1), WHITE);
  if (iw >= 6) { dot(buf, ox + 1, y + 2, CREAM_DK); dot(buf, ox + iw - 2, y - 1, CREAM_DK); }
}
function bullLogo(buf, ox, oy, iw, ih, view) {
  if (view === 'back') return;
  const cx = ox + (iw >> 1) - 1, cy = oy + (ih >> 1) - 1;
  if (view === 'front' && iw >= 4) {
    dot(buf, cx, cy, YELLOW); dot(buf, cx + 1, cy, YELLOW); dot(buf, cx, cy + 1, [232, 120, 40, 255]); dot(buf, cx + 1, cy + 1, [232, 120, 40, 255]);
    dot(buf, cx - 1, cy + 1, [220, 50, 56, 255]); dot(buf, cx + 2, cy + 1, [220, 50, 56, 255]);
    dot(buf, cx - 1, cy - 1, [220, 50, 56, 255]); dot(buf, cx + 2, cy - 1, [220, 50, 56, 255]);
  } else dot(buf, cx, cy, [220, 50, 56, 255]);
}
const bullSplit = (k, iw, view) => (view === 'side' ? R.blue : k < (iw >> 1) ? R.steel : R.blue);

/** Condensation droplets on the lower body. */
function drops(buf, ox, oy, iw, ih) {
  if (iw < 6) return;
  dot(buf, ox + 2, oy + ih - 3, DROP); dot(buf, ox + iw - 3, oy + ih - 4, DROP); dot(buf, ox + 3, oy + ih - 2 > oy ? oy + ih - 2 : oy, DROP);
}

// --- bottle (water) ---------------------------------------------------------------------------------
/** Water bottle: cap, neck, shoulders, body with label. iw x ih inner; the profile adapts to iw. */
function drawBottle(buf, ox, oy, iw, ih, view) {
  const cw = iw >= 8 ? 4 : 2, nw = cw, sw = iw >= 8 ? 6 : 4, bw = iw;
  const row = (y, w, fn) => { const x0 = ox + ((iw - w) >> 1); for (let k = 0; k < w; k++) fn(x0 + k, k, w, y); };
  const waterTone = (k, w) => (k === 0 ? 4 : k === 1 && w >= 6 ? 3 : k === w - 1 ? 1 : k === w - 2 && w >= 6 ? 2 : 2);
  const capTone = (k, w) => (k === 0 ? 3 : k === w - 1 ? 1 : 2);
  const bodyRows = ih - 4;
  // cap
  row(0, cw, (x, k, w) => dot(buf, x, oy, tone(R.blue, capTone(k, w) + 0)));
  row(1, cw, (x, k, w) => dot(buf, x, oy + 1, tone(R.blue, capTone(k, w) - 1)));
  // neck
  row(2, nw, (x, k, w) => dot(buf, x, oy + 2, tone(R.glass, waterTone(k, w))));
  // shoulders
  row(3, sw, (x, k, w) => dot(buf, x, oy + 3, tone(R.glass, waterTone(k, w))));
  // body
  for (let j = 0; j < bodyRows; j++) {
    const y = oy + 4 + j;
    const isLabel = j >= 1 && j <= bodyRows - 3;
    row(4 + j, bw, (x, k, w) => {
      let c = tone(R.glass, waterTone(k, w));
      if (j === bodyRows - 1) c = tone(R.glass, k === 0 ? 3 : 1);
      if (isLabel && k > 0 && k < w - 1) c = tone(R.paper, k >= w - 2 ? 2 : 4);
      dot(buf, x, y, c);
    });
  }
  // label art: blue wave + drop (front only)
  if (view === 'front') {
    const ly = oy + 4 + 1;
    for (let k = 1; k < bw - 1; k++) dot(buf, ox + k, ly + (bodyRows - 3 >= 3 ? 1 : 0) + (k % 2), tone(R.glass, 0));
    if (bodyRows - 3 >= 3) { dot(buf, ox + (bw >> 1), ly - 0, tone(R.glass, 1)); }
  } else if (view === 'back') {
    for (let k = 1; k < bw - 1; k += 2) dot(buf, ox + k, oy + 4 + 2, tone(R.glass, 0));
  }
  // bright reflection down the left side of the water
  vline(buf, ox + 1, oy + ih - 2, 1, tone(R.glass, 4));
}

// --- joint ----------------------------------------------------------------------------------------
function drawJointDiag(buf, x0, y0, len, { ember = true } = {}) {
  // goes up-right from (x0, y0); 1 px steps; 2 px thick (paper lit above, shaded below)
  for (let i = 0; i < len; i++) {
    const x = x0 + i, y = y0 - i;
    const isFilter = i < Math.max(2, Math.round(len * 0.25));
    const isTip = ember && i >= len - 2;
    const isAsh = ember && i === len - 3;
    if (isTip) {
      dot(buf, x, y, i === len - 1 ? [255, 220, 120, 255] : [255, 122, 46, 255]);
      dot(buf, x + 1, y, [196, 66, 28, 255]);
      dot(buf, x, y - 1, [255, 160, 70, 255]);
    } else if (isAsh) {
      dot(buf, x, y, [154, 154, 166, 255]); dot(buf, x + 1, y, [94, 94, 106, 255]); dot(buf, x, y - 1, [200, 200, 210, 255]);
    } else if (isFilter) {
      dot(buf, x, y, tone(R.cork, 3)); dot(buf, x + 1, y, tone(R.cork, 1)); dot(buf, x, y - 1, tone(R.cork, 4));
    } else {
      dot(buf, x, y, tone(R.paper, 4)); dot(buf, x + 1, y, tone(R.paper, 1)); dot(buf, x, y - 1, WHITE);
    }
  }
}
function drawJointUp(buf, ox, oy, len) {
  // vertical joint, 2 px wide at column ox..ox+1, tip at the top
  for (let j = 0; j < len; j++) {
    const y = oy + j;
    if (j === 0) { dot(buf, ox, y, [255, 220, 120, 255]); dot(buf, ox + 1, y, [255, 122, 46, 255]); }
    else if (j === 1) { dot(buf, ox, y, [255, 122, 46, 255]); dot(buf, ox + 1, y, [196, 66, 28, 255]); }
    else if (j === 2) { dot(buf, ox, y, [200, 200, 210, 255]); dot(buf, ox + 1, y, [120, 120, 134, 255]); }
    else if (j >= len - 2) { dot(buf, ox, y, tone(R.cork, 3)); dot(buf, ox + 1, y, tone(R.cork, 1)); }
    else { dot(buf, ox, y, tone(R.paper, 4)); dot(buf, ox + 1, y, tone(R.paper, 1)); }
  }
}

// --- builders -----------------------------------------------------------------------------------------
const finish = (buf) => { outlineSilhouette(buf, INK); return buf; };

function canSet(ramp, opts, held = { iw: 4, ih: 6 }, icon = { iw: 8, ih: 10 }) {
  const mk = (w, h, iw, ih, view, extra) => {
    const b = createBuffer(w, h);
    drawCan(b, (w - iw) >> 1, 1, iw, ih, ramp, { ...opts, view });
    if (extra) extra(b, (w - iw) >> 1, 1, iw, ih);
    return finish(b);
  };
  return {
    icon: mk(12, 12, icon.iw, icon.ih, 'front', opts.extra),
    held: {
      down: mk(held.iw + 2, held.ih + 2, held.iw, held.ih, 'front'),
      up: mk(held.iw + 2, held.ih + 2, held.iw, held.ih, 'back'),
      right: mk(held.iw + 2, held.ih + 2, held.iw, held.ih, 'side'),
    },
  };
}

function buildBeer() {
  return canSet(R.beer, { bands: [{ y0: 3, y1: 6, ramp: R.red }], logo: beerLogo, extra: drops });
}
function buildSoda() {
  return canSet(R.red, { bands: [], logo: sodaLogo, extra: drops });
}
function buildRedbull() {
  const set = canSet(R.blue, { logo: bullLogo, split: bullSplit }, { iw: 3, ih: 6 }, { iw: 6, ih: 10 });
  return set;
}
function buildWater() {
  const mk = (w, h, iw, ih, view) => {
    const b = createBuffer(w, h);
    drawBottle(b, (w - iw) >> 1, 1, iw, ih, view);
    return finish(b);
  };
  return {
    icon: mk(12, 12, 6, 10, 'front'),
    held: { down: mk(6, 10, 4, 8, 'front'), up: mk(6, 10, 4, 8, 'back'), right: mk(6, 10, 4, 8, 'side') },
  };
}
function buildJoint() {
  const icon = createBuffer(12, 12);
  drawJointDiag(icon, 1, 10, 9);
  outlineSilhouette(icon, INK);
  // soft smoke wisp above the ember (after the outline so it stays soft)
  dot(icon, 10, 1, [220, 220, 232, 150]); dot(icon, 11, 0, [220, 220, 232, 90]); dot(icon, 9, 2, [220, 220, 232, 120]);
  const vert = createBuffer(5, 10);
  drawJointUp(vert, 1, 1, 8);
  finish(vert);
  const side = createBuffer(7, 10);
  drawJointDiag(side, 1, 8, 6);
  finish(side);
  return { icon, held: { down: vert, up: vert, right: side } };
}

// --- popcorn bucket ---------------------------------------------------------------------------------
const POP = [[214, 170, 84, 255], [240, 200, 100, 255], [255, 226, 130, 255], [255, 240, 176, 255], [255, 252, 226, 255]];
/** Striped red/cream bucket with a heap of popcorn. w x h inner; view front/back/side. */
function drawBucket(buf, ox, oy, w, h, view, heap) {
  const top = oy + heap + 1; // bucket rim row
  for (let y = top; y < oy + h; y++) {
    const narrow = Math.floor((y - top) / 4); // tapers toward the base
    for (let k = narrow; k < w - narrow; k++) {
      const kk = k - narrow, ww = w - narrow * 2;
      const lit = kk === 0 ? 1 : kk >= ww - 1 ? -1 : 0;
      const stripe = view === 'side' ? 1 : Math.floor(k / 2) % 2;
      dot(buf, ox + k, y, stripe ? tone(R.red, 2 + lit) : tone(R.paper, 4 + (lit < 0 ? -1 : 0)));
    }
  }
  for (let k = 0; k < w; k++) dot(buf, ox + k, top, tone(R.red, k === 0 ? 4 : k >= w - 2 ? 1 : 3)); // rim
  // popcorn heap
  const bump = [0, 1, 0, 1, 1, 0, 1, 0];
  for (let k = 0; k < w; k++) {
    const edge = k === 0 || k === w - 1;
    const hh = heap + (edge ? -1 : bump[k % 8]);
    for (let j = 0; j < hh; j++) dot(buf, ox + k, top - 1 - j, tone(POP, j === hh - 1 ? 4 : (k + j) % 3 === 0 ? 3 : 2));
    if ((k + (view === 'back' ? 1 : 0)) % 3 === 1) dot(buf, ox + k, top - hh, tone(POP, 0));
  }
}
function buildPopcorn() {
  const mk = (w, h, iw, ih, view, heap) => { const b = createBuffer(w, h); drawBucket(b, (w - iw) >> 1, 1, iw, ih, view, heap); return finish(b); };
  const icon = mk(12, 12, 8, 10, 'front', 3);
  dot(icon, 9, 1, tone(POP, 4)); dot(icon, 10, 0, tone(POP, 3));
  return { icon, held: { down: mk(8, 9, 6, 7, 'front', 2), up: mk(8, 9, 6, 7, 'back', 2), right: mk(8, 9, 6, 7, 'side', 2) } };
}

const BUILDERS = { popcorn: buildPopcorn, beer: buildBeer, water: buildWater, redbull: buildRedbull, soda: buildSoda, joint: buildJoint };
const cache = {};

/** { icon: Buffer 12x12, held: { down, up, right } } for an item id (cached). */
export function itemSprites(id) {
  if (!BUILDERS[id]) throw new Error(`unknown item ${id}`);
  return (cache[id] ??= BUILDERS[id]());
}
export const ITEM_IDS = Object.keys(BUILDERS);
export const itemIcon = (id) => itemSprites(id).icon;
export const itemHeld = (id) => itemSprites(id).held;

// referenced for linting of unused imports in tiny builds
void fill; void hline; void line;
