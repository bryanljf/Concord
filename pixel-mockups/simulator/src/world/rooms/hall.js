// Corredor (hall): 1280x128 open corridor joining every room. No back wall, no bottom cap: only the
// two side caps. Wooden floor, a long runner rug, cozy decor along both edges (plants, benches, shoe
// racks, coat stands, console tables with lamps, floor lamps with light pools, a sleeping cat).
// Doorway columns (kept free of solids): top 192..256, 640..704, 1056..1120; bottom 112..176,
// 400..464, 896..960.
import { INK, blit, createBuffer, createRand, dot, ellipse, fill, foliage, hline, light, line, outlineSilhouette, rectOutline, block, tone, vline } from '../../gfx/draw.js';
import { RAMPS, rampFrom } from '../../gfx/palette.js';
import { caps, floor, groundShadow, shellSolids } from '../roomkit.js';

const W = 1280, H = 128;
const TOP_DOORS = [192, 640, 1056];   // gap x (width 64)
const BOTTOM_DOORS = [112, 400, 896]; // gap x (width 64)
const TOP_FOOT = 56, BOT_FOOT = 122;

const leafDark = (r) => [r[0], r[0], r[1], r[2], r[3]];
const sprite = (w, h, fn) => { const b = createBuffer(w, h); fn(b); outlineSilhouette(b); return b; };

// ---------------------------------------------------------------------------------------------
// sprite factories
// ---------------------------------------------------------------------------------------------
function drawPot(b, cx, footY, w, h, rp) {
  const top = footY - h + 1;
  for (let j = 0; j < h; j++) {
    const rim = j < 3;
    const half = rim ? w / 2 : w / 2 - 1 - ((j - 3) * 3) / (h - 3);
    const x0 = Math.round(cx - half), x1 = Math.round(cx + half);
    for (let x = x0; x < x1; x++) {
      const u = (x - x0) / (x1 - x0);
      let t = u < 0.28 ? 3 : u > 0.72 ? 1 : 2;
      if (u > 0.9) t = 0;
      if (rim) t = Math.min(4, t + 1);
      if (j === 3 && !rim) t = Math.max(0, t - 1);
      dot(b, x, top + j, tone(rp, t));
    }
  }
  hline(b, Math.round(cx - w / 2) + 2, top, w - 4, tone(RAMPS.wain, 0)); // soil
  hline(b, Math.round(cx - w / 2) + 3, top + 1, w - 6, tone(RAMPS.wain, 1));
}

/** Bushy plant (foliage clumps stacked) in a pot. */
function plantBushy(seed, potRamp = RAMPS.terracotta, leaf = RAMPS.leaf) {
  const rand = createRand(seed);
  return sprite(32, 46, (b) => {
    const back = leafDark(leaf);
    foliage(b, 16, 14, 7, back, rand);
    foliage(b, 9, 20, 6, back, rand);
    foliage(b, 23, 21, 6, back, rand);
    foliage(b, 16, 22, 8, leaf, rand);
    foliage(b, 10, 28, 5, leaf, rand);
    foliage(b, 22, 29, 5, leaf, rand);
    drawPot(b, 16, 44, 17, 13, potRamp);
  });
}
/** Sword-leaf plant (sansevieria) in a pot. */
function plantSword(seed, potRamp = RAMPS.pot) {
  return sprite(32, 46, (b) => {
    const rp = RAMPS.weed;
    const leaves = [[-38, 22], [34, 24], [-20, 30], [18, 31], [-6, 36], [8, 28], [0, 33]];
    leaves.forEach(([deg, len], i) => {
      const a = (deg * Math.PI) / 180;
      const dim = i < 4;
      for (let t = 0; t < len; t++) {
        const x = 16 + Math.sin(a) * t + (deg < 0 ? -1 : 1) * t * 0.012 * t, y = 34 - Math.cos(a) * t;
        const half = t < len - 5 ? 1.6 : 0.8;
        for (let k = -2; k <= 2; k++) {
          if (Math.abs(k) > half + 0.4) continue;
          const tn = k < 0 ? 3 : k > 0 ? 1 : 2;
          dot(b, x + k, y, tone(rp, dim ? Math.max(0, tn - 1) : tn));
        }
        if (t > 4 && t < len - 3 && (t & 3) === 0) dot(b, x + (deg < 0 ? 1 : -1), y, RAMPS.leaf[4]);
      }
    });
    drawPot(b, 16, 44, 17, 13, potRamp);
  });
}
/** Little fern/flower plant on a small pot (for tables). */
function plantSmall() {
  return sprite(12, 14, (b) => {
    foliage(b, 6, 4, 3, RAMPS.leaf);
    dot(b, 4, 3, '#ff9fc0'); dot(b, 8, 5, '#ffd27a');
    drawPot(b, 6, 12, 8, 6, RAMPS.pot);
  });
}

function bench(w = 64) {
  const h = 26;
  return sprite(w, h, (b) => {
    block(b, 4, 16, 5, 9, RAMPS.wain); block(b, w - 9, 16, 5, 9, RAMPS.wain);
    fill(b, 10, 18, w - 20, 6, [0, 0, 0, 60]);
    block(b, 1, 10, w - 2, 8, RAMPS.cab, { top: 3 });
    block(b, 4, 3, w - 8, 8, RAMPS.rug, { top: 3 }); // cushion
    for (let x = 8; x < w - 8; x += 6) dot(b, x, 8, tone(RAMPS.rug, 4)); // tufts
    block(b, 5, 1, 12, 8, RAMPS.sofa, { top: 2 }); // pillow
    dot(b, 8, 4, tone(RAMPS.sofa, 4)); dot(b, 12, 6, tone(RAMPS.sofa, 0));
  });
}

function shoeRack() {
  const w = 46, h = 32;
  return sprite(w, h, (b) => {
    block(b, 1, 0, w - 2, 5, RAMPS.cab, { top: 2 });
    block(b, 1, 5, 4, h - 6, RAMPS.wain); block(b, w - 5, 5, 4, h - 6, RAMPS.wain);
    for (const sy of [14, 24]) block(b, 4, sy, w - 8, 3, RAMPS.cab);
    fill(b, 5, 5, w - 10, 9, [0, 0, 0, 50]); fill(b, 5, 17, w - 10, 7, [0, 0, 0, 50]); fill(b, 5, 27, w - 10, 4, [0, 0, 0, 50]);
    const cols = ['#d94b4b', '#f2f0ea', '#3f7bb5', '#e9b25a', '#59a85a', '#9d72c2'];
    const shoe = (x, y, c) => {
      const rp = rampFrom(c);
      fill(b, x, y, 6, 3, tone(rp, 2)); hline(b, x, y, 3, tone(rp, 3)); fill(b, x + 4, y + 1, 2, 2, tone(rp, 1));
      hline(b, x, y + 3, 7, '#f2f0ea'); dot(b, x + 6, y + 3, tone(RAMPS.steel, 2));
    };
    shoe(7, 10, cols[0]); shoe(16, 10, cols[1]); shoe(26, 10, cols[2]); shoe(34, 10, cols[3]);
    shoe(7, 20, cols[4]); shoe(17, 20, cols[5]); shoe(28, 20, cols[1]);
    // boot on the bottom shelf + slippers
    fill(b, 8, 26, 5, 5, tone(RAMPS.wain, 0)); fill(b, 9, 27, 3, 3, tone(RAMPS.wain, 2)); hline(b, 8, 31, 8, tone(RAMPS.steel, 0));
    fill(b, 20, 29, 6, 2, '#e9b25a'); fill(b, 29, 29, 6, 2, '#e9b25a');
  });
}

function coatStand() {
  const w = 30, h = 56;
  return sprite(w, h, (b) => {
    ellipse(b, 15, 53, 8, 2, tone(RAMPS.metal, 2)); ellipse(b, 15, 52, 8, 2, tone(RAMPS.metal, 3));
    fill(b, 14, 6, 3, 46, tone(RAMPS.metal, 2)); vline(b, 14, 6, 46, tone(RAMPS.metal, 4));
    ellipse(b, 15, 5, 2, 2, tone(RAMPS.lamp, 2));
    for (const [hx, hy, dir] of [[15, 9, -1], [15, 9, 1], [15, 15, -1], [15, 15, 1]]) {
      line(b, hx, hy, hx + dir * 6, hy - 3, tone(RAMPS.metal, 3)); dot(b, hx + dir * 6, hy - 4, tone(RAMPS.lamp, 3));
    }
    // red hoodie on the left hook
    const red = rampFrom('#c0463a');
    for (let j = 0; j < 22; j++) { const half = 4 + (j < 4 ? j * 0.5 : 2) + (j > 12 ? 1 : 0); for (let x = Math.round(6 - half); x <= Math.round(6 + half); x++) { const u = (x - (6 - half)) / (2 * half); dot(b, x, 8 + j, tone(red, u < 0.3 ? 3 : u > 0.75 ? 1 : 2)); } }
    hline(b, 3, 29, 8, tone(red, 0)); dot(b, 6, 11, tone(red, 4)); vline(b, 6, 12, 5, tone(red, 1));
    // denim jacket on the right hook
    const dn = rampFrom('#3f6fa5');
    for (let j = 0; j < 16; j++) { const half = 4 + (j > 10 ? 1 : 0); for (let x = 24 - half; x <= 24 + half; x++) { const u = (x - (24 - half)) / (2 * half); dot(b, x, 14 + j, tone(dn, u < 0.3 ? 3 : u > 0.75 ? 1 : 2)); } }
    vline(b, 24, 16, 13, tone(dn, 0)); dot(b, 21, 19, tone(RAMPS.lamp, 3)); dot(b, 27, 19, tone(RAMPS.lamp, 3));
    // beanie on the top knob
    fill(b, 12, 0, 7, 3, '#e9b25a'); hline(b, 12, 2, 7, '#c4872b'); dot(b, 15, 0, '#fff1b0');
  });
}

function consoleTable() {
  const w = 66, h = 50;
  return sprite(w, h, (b) => {
    block(b, 3, 28, 5, 21, RAMPS.wain); block(b, w - 8, 28, 5, 21, RAMPS.wain);
    block(b, 6, 38, w - 12, 3, RAMPS.cab); // low shelf
    // books + basket on low shelf
    fill(b, 10, 35, 3, 3, tone(RAMPS.book[1], 2)); fill(b, 13, 34, 3, 4, tone(RAMPS.book[0], 2)); fill(b, 16, 35, 3, 3, tone(RAMPS.book[3], 2));
    fill(b, 40, 34, 12, 4, tone(RAMPS.sofa, 2)); hline(b, 40, 34, 12, tone(RAMPS.sofa, 4)); for (let x = 41; x < 52; x += 2) dot(b, x, 36, tone(RAMPS.sofa, 0));
    block(b, 1, 20, w - 2, 8, RAMPS.cab, { top: 3 });
    fill(b, 4, 28, w - 8, 3, tone(RAMPS.wain, 1));
    // lamp (left)
    ellipse(b, 14, 17, 4, 2, tone(RAMPS.metal, 3)); fill(b, 13, 8, 2, 9, tone(RAMPS.metal, 2));
    for (let j = 0; j < 9; j++) { const half = 5 + Math.floor(j / 3); for (let x = 14 - half; x <= 14 + half; x++) dot(b, x, j, tone(RAMPS.lamp, x < 12 ? 4 : x > 17 ? 2 : 3)); }
    hline(b, 9, 0, 11, tone(RAMPS.lamp, 4)); hline(b, 8, 8, 13, tone(RAMPS.lamp, 1));
    // key bowl + keys (center)
    ellipse(b, 33, 19, 5, 2, tone(RAMPS.steel, 1)); ellipse(b, 33, 18, 4, 1, tone(RAMPS.steel, 3));
    dot(b, 31, 17, '#ffd27a'); dot(b, 33, 17, '#e0a030'); dot(b, 35, 17, '#c8c8d0'); dot(b, 34, 16, '#ffd27a');
    // vase + flowers (right)
    fill(b, 52, 13, 6, 8, tone(RAMPS.glass, 2)); vline(b, 52, 13, 8, tone(RAMPS.glass, 4)); hline(b, 52, 20, 6, tone(RAMPS.glass, 0));
    line(b, 55, 13, 53, 6, tone(RAMPS.leaf, 2)); line(b, 55, 13, 56, 5, tone(RAMPS.leaf, 2)); line(b, 55, 13, 59, 8, tone(RAMPS.leaf, 2));
    for (const [fx, fy, c] of [[53, 5, '#ff9fc0'], [56, 4, '#fff1b0'], [59, 7, '#ff9fc0'], [54, 8, '#ffffff']]) { ellipse(b, fx, fy, 1, 1, c); }
    dot(b, 53, 5, '#c9456f'); dot(b, 56, 4, '#e0a030');
    // drawer pulls
    for (const x of [18, 30, 42]) { fill(b, x, 23, 6, 1, tone(RAMPS.lamp, 3)); hline(b, x, 24, 6, tone(RAMPS.wain, 0)); }
  });
}

function floorLamp() {
  const w = 36, h = 58;
  const b = createBuffer(w, h);
  const core = createBuffer(w, h);
  ellipse(core, 18, 55, 6, 2, tone(RAMPS.metal, 2)); ellipse(core, 18, 54, 6, 2, tone(RAMPS.metal, 3));
  fill(core, 17, 17, 2, 38, tone(RAMPS.metal, 2)); vline(core, 17, 17, 38, tone(RAMPS.metal, 4));
  for (let j = 0; j < 16; j++) { const half = 6 + Math.floor(j / 5); for (let x = 18 - half; x <= 18 + half; x++) { const u = (x - (18 - half)) / (2 * half); dot(core, x, 4 + j, tone(RAMPS.lamp, u < 0.3 ? 4 : u > 0.75 ? 2 : 3)); } }
  hline(core, 11, 4, 15, tone(RAMPS.lamp, 4)); hline(core, 9, 19, 19, tone(RAMPS.lamp, 1));
  for (let x = 13; x < 25; x += 3) vline(core, x, 6, 12, tone(RAMPS.lamp, 2));
  outlineSilhouette(core);
  ellipse(b, 18, 12, 16, 12, [255, 214, 120, 26]); ellipse(b, 18, 12, 11, 9, [255, 220, 140, 30]); // warm halo
  blit(b, core, 0, 0);
  return b;
}

/** Cat sleeping in a round bed; f = breathing frame (0/1). */
function catBed(f) {
  const w = 44, h = 26;
  return sprite(w, h, (b) => {
    const bed = rampFrom('#8a4b5e'), cat = rampFrom('#d98a3a');
    ellipse(b, 22, 16, 19, 8, tone(bed, 1)); ellipse(b, 22, 15, 19, 8, tone(bed, 3));
    ellipse(b, 22, 15, 15, 6, tone(bed, 0)); ellipse(b, 22, 16, 14, 6, tone(bed, 1));
    const up = f ? 1 : 0;
    // body
    ellipse(b, 21, 14 - up, 11, 5 + up, tone(cat, 2));
    for (let x = 12; x < 28; x++) for (let y = 7; y < 13; y++) { /* lit back highlight */ }
    ellipse(b, 19, 12 - up, 7, 2, tone(cat, 3));
    for (const sx of [14, 18, 22, 26]) { vline(b, sx, 10 - up, 3, tone(cat, 1)); }
    ellipse(b, 28, 17, 3, 2, tone(cat, 1)); // rump shade
    // head resting at right-front
    ellipse(b, 29, 15, 5, 3, tone(cat, 3)); hline(b, 25, 14, 3, tone(cat, 4));
    dot(b, 25, 11, tone(cat, 1)); dot(b, 26, 12, tone(cat, 2)); dot(b, 31, 11, tone(cat, 1)); dot(b, 31, 12, tone(cat, 2)); // ears
    dot(b, 27, 12, '#f2a8a8'); // inner ear
    hline(b, 27, 15, 2, INK); hline(b, 31, 15, 2, INK); dot(b, 30, 17, '#f2a8a8'); // closed eyes + nose
    // tail wrapped along the front
    for (let x = 10; x < 27; x++) dot(b, x, 19 + (x < 14 ? -(14 - x) * 0 : 0), tone(cat, x % 4 < 2 ? 2 : 1));
    dot(b, 9, 19, tone(cat, 1)); dot(b, 9, 18, tone(cat, 2)); dot(b, 26, 19, tone(cat, 4));
    // front rim of the bed over the cat
    for (let x = 5; x <= 39; x++) {
      const u = (x - 22) / 18;
      const yy = 15 + Math.round(8 * Math.sqrt(Math.max(0, 1 - u * u)));
      dot(b, x, yy, tone(bed, 3)); dot(b, x, yy - 1, tone(bed, 4)); dot(b, x, yy - 2, tone(bed, 2));
    }
  });
}

function mat(w = 40, h = 14, label = false) {
  const b = createBuffer(w, h);
  const r = createRand(w * 7 + h);
  fill(b, 0, 0, w, h, '#8a6a43');
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(b, i, j, (i + j * 2) % 5 === 0 ? '#6e5230' : r() > 0.7 ? '#a07f52' : '#8a6a43');
  rectOutline(b, 0, 0, w, h, INK);
  rectOutline(b, 2, 2, w - 4, h - 4, '#b9473d');
  rectOutline(b, 3, 3, w - 6, h - 6, '#e8d9b0');
  if (label) { // tiny "OI" welcome text
    fill(b, w / 2 - 6, h / 2 - 2, 3, 5, '#2b1c12'); fill(b, w / 2 - 5, h / 2 - 1, 1, 3, '#8a6a43');
    fill(b, w / 2 + 2, h / 2 - 2, 1, 5, '#2b1c12');
  }
  return b;
}

// ---------------------------------------------------------------------------------------------
// background
// ---------------------------------------------------------------------------------------------
function runner(b, x, y, w, h) {
  const R = RAMPS.rug;
  fill(b, x + 2, y + h, w - 2, 2, [0, 0, 0, 70]); // soft shadow below
  fill(b, x, y, w, h, tone(R, 2));
  const mid = y + h / 2;
  for (let i = x + 6; i < x + w - 6; i++)
    for (let j = y + 5; j < y + h - 5; j++) {
      const u = ((i - x - 6) % 28) - 14, v = j - mid + 0.5;
      const d = Math.abs(u) * 0.8 + Math.abs(v) * 1.45;
      if (d >= 9 && d < 10.8) dot(b, i, j, tone(R, 4));
      else if (d < 9) dot(b, i, j, (i + j) % 2 === 0 && d > 5 ? tone(R, 3) : d < 2.4 ? tone(R, 4) : tone(R, 3));
    }
  rectOutline(b, x, y, w, h, INK);
  rectOutline(b, x + 1, y + 1, w - 2, h - 2, tone(R, 0));
  rectOutline(b, x + 3, y + 3, w - 6, h - 6, tone(R, 4));
  hline(b, x + 2, y + 2, w - 4, tone(R, 3));
  for (let j = y + 1; j < y + h - 1; j += 2) { hline(b, x - 3, j, 3, '#e6dbc0'); hline(b, x + w, j, 3, '#e6dbc0'); } // fringe
  for (let j = y + 2; j < y + h - 1; j += 2) { hline(b, x - 3, j, 3, '#b9ac90'); hline(b, x + w, j, 3, '#b9ac90'); }
}

const TOP_ITEMS = [
  // [kind, cx]
  ['coat', 36], ['rack', 92], ['plantB', 140], ['console', 316], ['lamp', 372], ['plantS', 414],
  ['bench', 482], ['lamp', 550], ['plantB2', 590], ['lamp', 748], ['bench', 810], ['plantS', 868],
  ['console', 924], ['lamp', 982], ['plantB', 1014], ['coat', 1166], ['rack', 1218],
];
const BOT_ITEMS = [
  ['plantB2', 30], ['cat', 70], ['bench', 250], ['lamp', 308], ['plantS', 352],
  ['rack', 520], ['plantB', 568], ['bench', 642], ['lamp', 712], ['console', 776], ['plantS', 838],
  ['lamp', 1000], ['bench', 1062], ['plantB2', 1130], ['lamp', 1182], ['plantB', 1236],
];

let cache = null;
function sprites() {
  if (cache) return cache;
  cache = {
    plantB: plantBushy(3), plantB2: plantBushy(9, RAMPS.pot, rampFrom('#4aa05a')), plantS: plantSword(5),
    bench: bench(), rack: shoeRack(), coat: coatStand(), console: consoleTable(), lamp: floorLamp(),
    cat0: catBed(0), cat1: catBed(1), mat: mat(40, 14), matBig: mat(44, 16, true),
  };
  return cache;
}
const FOOT = { // footprint [w, h] of the solid at the sprite's feet, and the sprite foot offset
  plantB: [20, 8], plantB2: [20, 8], plantS: [20, 8], bench: [60, 10], rack: [44, 8], coat: [14, 8], console: [62, 8], lamp: [12, 6], cat: [34, 10],
};

function layout() {
  const out = [];
  for (const [kind, cx] of TOP_ITEMS) out.push({ kind, cx, foot: kind === 'bench' || kind === 'cat' ? TOP_FOOT + 4 : TOP_FOOT, row: 'top' });
  for (const [kind, cx] of BOT_ITEMS) out.push({ kind, cx, foot: BOT_FOOT, row: 'bot' });
  return out;
}
const LAMPS = layout().filter((o) => o.kind === 'lamp');

function background() {
  const buf = createBuffer(W, H);
  const S = sprites();
  floor(buf, 0, 0, W, H, { style: 'planks', seed: 21 });
  runner(buf, 30, 60, W - 60, 26);
  // door mats
  for (const dx of TOP_DOORS) blit(buf, S.matBig, dx + 32 - 22, 5);
  for (const dx of BOTTOM_DOORS) blit(buf, S.mat, dx + 32 - 20, 106);
  // floor arrows hinting at the doorways (subtle chevrons in the rug)
  // shadows under decor
  for (const o of layout()) {
    const rx = (FOOT[o.kind]?.[0] ?? 16) / 2;
    groundShadow(buf, o.cx + 2, o.foot - 1, rx, 3);
  }
  // light pools under floor lamps, spill from the top doorways
  for (const l of LAMPS) {
    const cx = l.cx, cy = l.foot + 2;
    light(buf, (x, y) => { const d = ((x - cx) / 54) ** 2 + ((y - cy) / 28) ** 2; return d < 1 ? (1 - d) ** 1.5 : 0; }, '#ffd98a', 0.34);
    light(buf, (x, y) => { const d = ((x - cx) / 28) ** 2 + ((y - cy) / 15) ** 2; return d < 1 ? (1 - d) : 0; }, '#fff0c0', 0.18);
  }
  for (const dx of TOP_DOORS) light(buf, (x, y) => { const cx = dx + 32, k = 1 - Math.abs(x - cx) / (30 + y * 0.5); return k > 0 && y < 70 ? k * (1 - y / 70) : 0; }, '#fff4cf', 0.22);
  // cap shade along the top edge (under the rooms' bottom caps)
  for (let y = 0; y < 5; y++) hline(buf, 8, y, W - 16, [0, 0, 0, 44 - y * 8]);
  caps(buf, { bottom: false });
  return buf;
}

function build() {
  const S = sprites();
  const props = [], solids = shellSolids(W, H, { bottom: false, backWall: false }), seats = [];
  let n = 0;
  for (const o of layout()) {
    const id = `${o.kind}-${n++}`;
    const sp = o.kind === 'cat' ? S.cat0 : S[o.kind];
    const [fw, fh] = FOOT[o.kind];
    const x = Math.round(o.cx - sp.width / 2), y = o.foot - sp.height + 1;
    const prop = { id, x, y, sprite: sp, sortY: o.foot };
    solids.push({ x: Math.round(o.cx - fw / 2), y: o.foot - fh, w: fw, h: fh });
    if (o.kind === 'cat') {
      prop.frames = [S.cat0, S.cat1]; prop.fps = 1.1;
      prop.interact = { label: 'Fazer carinho no gato', action: 'hall:pet', x: x + 4, y: y + 4, w: sp.width - 8, h: sp.height - 4, radius: 26 };
    }
    if (o.kind === 'bench') {
      prop.sortY = o.foot - 8;
      const sy = o.foot - 2;
      seats.push({ id: `${id}-a`, x: o.cx - 14, y: sy, dir: 'down' }, { id: `${id}-b`, x: o.cx + 14, y: sy, dir: 'down' });
      prop.interact = { label: 'Sentar', action: 'sit', seat: `${id}-a`, x, y, w: 32, h: sp.height, radius: 22 };
      props.push({ id: `${id}-g`, x: x + 32, y, sprite: createBuffer(1, 1), sortY: prop.sortY, interact: { label: 'Sentar', action: 'sit', seat: `${id}-b`, x: x + 32, y, w: 32, h: sp.height, radius: 22 } });
    }
    props.push(prop);
  }
  return { size: { w: W, h: H }, background: background(), props, solids, seats };
}

// ---------------------------------------------------------------------------------------------
// runtime
// ---------------------------------------------------------------------------------------------
const HEART = ['.#.#.', '#####', '#####', '.###.', '..#..'];
const Z = ['###', '..#', '.#.', '#..', '###'];
const catSpot = () => { const o = layout().find((l) => l.kind === 'cat'); return { x: o.cx, y: o.foot - 26 }; };

export default {
  id: 'hall',
  name: 'Corredor',
  build,
  install(game) {
    game.particles?.define?.('hall:heart', {
      life: 1.4,
      update(p, dt) { p.y -= 14 * dt; p.x += Math.sin(p.age * 5) * 6 * dt; },
      draw(ctx, p, age) {
        ctx.globalAlpha = Math.max(0, 1 - age / 1.4);
        ctx.fillStyle = '#ff6f8f';
        HEART.forEach((row, j) => [...row].forEach((c, i) => c === '#' && ctx.fillRect(Math.round(p.x) + i - 2, Math.round(p.y) + j, 1, 1)));
        ctx.globalAlpha = 1;
      },
    });
    game.interactions?.on?.('hall:pet', (g, prop, room) => {
      g.ui?.toast?.('O gato ronrona... prrr');
      const c = catSpot();
      for (let k = 0; k < 3; k++) g.particles?.emit?.('hall:heart', room.x + c.x - 8 + k * 8, room.y + c.y - k * 4, {});
    });
  },
  drawDynamic(game, room, layer, ctx) {
    if (layer !== 'over') return;
    const t = game.time ?? 0;
    // sleeping cat: floating z's
    const c = catSpot();
    for (let k = 0; k < 3; k++) {
      const ph = (t * 0.45 + k / 3) % 1;
      ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.9;
      ctx.fillStyle = '#e8eef8';
      const zx = Math.round(c.x + 8 + ph * 10 + k), zy = Math.round(c.y - ph * 16), s = k === 0 ? 0 : 1;
      Z.forEach((row, j) => [...row].forEach((ch, i) => ch === '#' && ctx.fillRect(zx + i, zy + (s ? Math.floor(j / 2) * 1 + j % 2 : j), 1, 1)));
    }
    // dust motes drifting in the lamp light
    ctx.fillStyle = '#fff4cf';
    for (const l of LAMPS) {
      for (let k = 0; k < 4; k++) {
        const ph = (t * 0.06 + k * 0.27 + l.cx * 0.013) % 1;
        const mx = l.cx + Math.sin(ph * 6.28 * 2 + k * 2) * 22, my = l.foot - 10 - ph * 34;
        ctx.globalAlpha = Math.sin(ph * Math.PI) * 0.5 * (0.6 + 0.4 * Math.sin(t * 2 + k));
        ctx.fillRect(Math.round(mx), Math.round(my), 1, 1);
      }
    }
    ctx.globalAlpha = 1;
  },
};
