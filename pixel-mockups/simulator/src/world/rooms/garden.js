// Quintal (garden): 704x224 backyard behind the house. The back wall is the house's EXTERIOR brick
// wall with a doorway at local x 320..384; lush grass with tufts and flowers, Mystic-Woods-style
// trees and bushes, a flagstone patio + path, a Brazilian churrasqueira with smoke, a hammock between
// two trees, an inflatable pool with animated water, flower beds, string lights, a wooden fence along
// the bottom/right/left edges, fireflies and butterflies.
import { INK, SHADOW, block, blit, createBuffer, createRand, dither, dot, ellipse, fill, foliage, hline, line, outlineSilhouette, rectOutline, tone, vline } from '../../gfx/draw.js';
import { RAMPS, rampFrom } from '../../gfx/palette.js';
import { backWall, groundShadow, shellSolids } from '../roomkit.js';

const W = 704, H = 224;
const DOOR = { x: 320, w: 64 };
const leafDark = (r) => [r[0], r[0], r[1], r[2], r[3]];
const sprite = (w, h, fn) => { const b = createBuffer(w, h); fn(b); outlineSilhouette(b); return b; };
const WOOD = rampFrom('#a8794a');
const PATIO = rampFrom('#a39580');

// ---------------------------------------------------------------------------------------------
// sprite factories
// ---------------------------------------------------------------------------------------------
/** MW-style tree: dense lumpy canopy of many clumps, short flared trunk with roots. */
function tree({ r = 30, leaf = RAMPS.leaf, seed = 1, fruit = null, trunk = RAMPS.wain }) {
  const rand = createRand(seed);
  const w = r * 2 + 16, cx = w / 2, cy = r + 4;
  const foot = Math.round(cy + r * 0.9 + 9), h = foot + 4;
  const b = createBuffer(w, h);
  // trunk (own buffer, outlined)
  const tb = createBuffer(w, h);
  for (let j = 0; j < 17; j++) {
    const half = 4 + (j < 5 ? 5 - j : 0) * 0.9;
    for (let x = Math.round(cx - half); x <= Math.round(cx + half); x++) {
      const u = (x - (cx - half)) / (2 * half);
      let t = u < 0.3 ? 3 : u > 0.72 ? 1 : 2;
      if ((x + j * 2) % 5 === 0 && j > 4) t = Math.max(0, t - 1);
      dot(tb, x, foot - j, tone(trunk, t));
    }
  }
  hline(tb, Math.round(cx - 7), foot, 15, tone(trunk, 0)); hline(tb, Math.round(cx - 6), foot - 1, 13, tone(trunk, 1));
  dot(tb, Math.round(cx - 7), foot - 1, tone(trunk, 2)); dot(tb, Math.round(cx + 6), foot - 2, tone(trunk, 1));
  outlineSilhouette(tb);
  blit(b, tb, 0, 0);
  const clumps = [
    [-0.45, -0.35, 0.52, 0], [0.42, -0.4, 0.55, 0], [0, -0.62, 0.5, 0], [-0.62, 0.0, 0.5, 0], [0.62, 0.05, 0.5, 0],
    [0, -0.12, 0.62, 1], [-0.36, 0.34, 0.5, 1], [0.36, 0.38, 0.48, 1], [0, 0.46, 0.42, 1],
    [-0.38, -0.3, 0.38, 2], [0.28, -0.2, 0.36, 2],
  ];
  for (const [dx, dy, k, layer] of clumps) {
    const ramp = layer === 0 ? leafDark(leaf) : leaf;
    foliage(b, Math.round(cx + dx * r), Math.round(cy + dy * r), Math.max(5, Math.round(k * r)), ramp, rand);
  }
  if (fruit) for (let k = 0; k < r * 0.7; k++) {
    const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * r * 0.8;
    const x = Math.round(cx + Math.cos(a) * d), y = Math.round(cy + Math.sin(a) * d * 0.9);
    dot(b, x, y, fruit[0]); dot(b, x + 1, y, fruit[0]); dot(b, x, y + 1, fruit[1]); dot(b, x, y - 1 < 0 ? 0 : y - 1, fruit[2] ?? fruit[0]);
  }
  return { sprite: b, foot, cx, w, h };
}

function bush(r, leaf = RAMPS.leaf, seed = 1, flower = null) {
  const rand = createRand(seed);
  const w = r * 3 + 6, h = r * 2 + 6;
  const b = createBuffer(w, h);
  const spots = [[r * 0.9 + 3, r + 2, r * 0.85], [r * 1.9 + 3, r + 3, r * 0.8], [r * 1.4 + 3, r * 0.8 + 2, r * 0.9]];
  spots.forEach(([x, y, k], i) => foliage(b, Math.round(x), Math.round(y), Math.round(k), i < 2 ? leafDark(leaf) : leaf, rand));
  foliage(b, Math.round(r * 1.4 + 3), Math.round(r * 1.1 + 3), Math.round(r * 0.9), leaf, rand);
  if (flower) for (let k = 0; k < r * 1.4; k++) {
    const x = Math.round(5 + rand() * (w - 10)), y = Math.round(3 + rand() * (h - 9));
    dot(b, x, y, flower[0]); dot(b, x + 1, y, flower[1] ?? flower[0]);
  }
  return { sprite: b, foot: h - 2, w, h };
}

function flowerPot(seed, flowers) {
  const rand = createRand(seed);
  return sprite(26, 40, (b) => {
    foliage(b, 13, 14, 7, leafDark(RAMPS.leaf), rand); foliage(b, 7, 20, 5, RAMPS.leaf, rand); foliage(b, 19, 20, 5, RAMPS.leaf, rand); foliage(b, 13, 20, 6, RAMPS.leaf, rand);
    for (let k = 0; k < 9; k++) { const x = 5 + Math.floor(rand() * 16), y = 9 + Math.floor(rand() * 16); dot(b, x, y, flowers[k % flowers.length]); dot(b, x + 1, y, '#ffffff'); }
    const rp = RAMPS.terracotta, top = 25;
    for (let j = 0; j < 13; j++) {
      const half = j < 3 ? 8 : 7 - (j - 3) * 0.28;
      for (let x = Math.round(13 - half); x < Math.round(13 + half); x++) { const u = (x - (13 - half)) / (2 * half); dot(b, x, top + j, tone(rp, Math.min(4, (u < 0.28 ? 3 : u > 0.72 ? 1 : 2) + (j < 3 ? 1 : 0)))); }
    }
    hline(b, 6, top + 3, 14, tone(rp, 0)); hline(b, 7, top, 12, tone(RAMPS.wain, 0));
  });
}

function bbq() {
  const w = 72, h = 100;
  return sprite(w, h, (b) => {
    const br = rampFrom('#9c4a34'), cream = '#e9d9b8', creamDk = '#b8a584';
    const brick = (x0, y0, ww, hh, seed) => {
      const r = createRand(seed);
      for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + ww; x++) {
        const row = Math.floor((y - y0) / 5), off = row % 2 ? 5 : 0;
        const mortar = (y - y0) % 5 === 4 || (x - x0 + off) % 10 === 9;
        const u = (x - x0) / ww;
        dot(b, x, y, mortar ? (u > 0.8 ? creamDk : cream) : dither(x, y, r() * 0.4 + (u < 0.2 ? -0.3 : u > 0.8 ? 0.55 : 0), tone(br, 2), u > 0.8 ? tone(br, 1) : tone(br, 3)));
      }
    };
    // chimney
    brick(26, 6, 20, 52, 3);
    block(b, 23, 0, 26, 7, RAMPS.pot, { top: 3 });
    fill(b, 28, 3, 16, 3, tone(RAMPS.metal, 1));
    vline(b, 26, 8, 50, tone(br, 4)); vline(b, 45, 8, 50, tone(br, 0));
    // hood (trapezoid)
    for (let j = 0; j < 14; j++) {
      const half = 10 + j * 1.9;
      for (let x = Math.round(36 - half); x <= Math.round(36 + half); x++) {
        const u = (x - (36 - half)) / (2 * half);
        dot(b, x, 52 + j, ((52 + j) % 5 === 4 || (x + ((j / 5) | 0) * 5) % 10 === 9) ? cream : tone(br, u < 0.25 ? 3 : u > 0.78 ? 1 : 2));
      }
    }
    block(b, 6, 64, 60, 5, RAMPS.pot, { top: 2 }); // cornice
    // body
    brick(6, 69, 60, 25, 7);
    // firebox opening
    fill(b, 14, 72, 44, 19, tone(RAMPS.metal, 0)); rectOutline(b, 14, 72, 44, 19, INK);
    hline(b, 14, 72, 44, tone(RAMPS.pot, 0));
    fill(b, 15, 73, 42, 3, [0, 0, 0, 120]);
    // coals
    for (let x = 16; x < 56; x++) { dot(b, x, 88, x % 3 === 0 ? '#ff7a2e' : '#c4421c'); dot(b, x, 87, x % 4 === 0 ? '#ffd27a' : '#e0582a'); dot(b, x, 86, (x * 7) % 5 === 0 ? '#ff9f43' : '#7a2a14'); }
    hline(b, 15, 89, 42, '#4a1e10'); hline(b, 15, 90, 42, tone(RAMPS.metal, 1));
    // grill rack + skewers with meat
    hline(b, 14, 80, 44, tone(RAMPS.steel, 3)); hline(b, 14, 81, 44, tone(RAMPS.steel, 1));
    for (let x = 18; x < 56; x += 6) vline(b, x, 80, 2, tone(RAMPS.steel, 4));
    for (const sx of [20, 32, 44]) {
      line(b, sx - 1, 76, sx + 7, 79, tone(RAMPS.steel, 4));
      for (let k = 0; k < 3; k++) { const mx = sx + k * 2 + 1; fill(b, mx - 1, 77 + (k > 0 ? 1 : 0), 3, 3, k === 1 ? '#8a3a22' : '#c0594a'); dot(b, mx - 1, 77 + (k > 0 ? 1 : 0), '#e08a74'); }
    }
    // glow on the cornice underside
    hline(b, 14, 91, 44, '#7a2a14');
    // plinth + log pile
    block(b, 3, 94, 66, 5, RAMPS.pot);
    for (const [lx, ly] of [[3, 90], [9, 92], [1, 93]]) { fill(b, lx, ly, 9, 3, tone(RAMPS.wain, 2)); hline(b, lx, ly, 9, tone(RAMPS.wain, 3)); dot(b, lx + 8, ly + 1, tone(RAMPS.wain, 4)); }
  });
}

function tray() { // small side table: tray of meat, bottle, tongs
  return sprite(36, 34, (b) => {
    block(b, 2, 14, 3, 19, RAMPS.wain); block(b, 31, 14, 3, 19, RAMPS.wain);
    block(b, 0, 12, 36, 6, RAMPS.cab, { top: 3 });
    block(b, 4, 20, 28, 2, RAMPS.cab);
    // plate with sausages/meat
    ellipse(b, 11, 11, 7, 2, tone(RAMPS.frame, 3)); ellipse(b, 11, 10, 6, 1, tone(RAMPS.frame, 4));
    fill(b, 6, 7, 5, 3, '#a8483a'); fill(b, 11, 6, 5, 3, '#8a3a22'); hline(b, 6, 7, 5, '#d0756a'); hline(b, 11, 6, 5, '#b8634a');
    // bottle + glass
    fill(b, 24, 2, 4, 10, tone(RAMPS.beer, 2)); vline(b, 24, 3, 8, tone(RAMPS.beer, 4)); fill(b, 25, 0, 2, 3, tone(RAMPS.beer, 1)); hline(b, 24, 6, 4, '#f2f0ea');
    fill(b, 30, 7, 4, 5, tone(RAMPS.beer, 3)); hline(b, 30, 7, 4, '#fff1b0');
    // tongs hanging on the side
    line(b, 17, 5, 19, 11, tone(RAMPS.steel, 3));
  });
}

function bench() {
  const w = 60, h = 28;
  return sprite(w, h, (b) => {
    block(b, 4, 18, 5, 9, RAMPS.wain); block(b, w - 9, 18, 5, 9, RAMPS.wain);
    fill(b, 10, 20, w - 20, 6, [0, 0, 0, 60]);
    block(b, 1, 10, w - 2, 9, WOOD, { top: 3 });
    for (let x = 12; x < w - 4; x += 14) vline(b, x, 14, 4, tone(WOOD, 0));
    block(b, 1, 1, w - 2, 5, WOOD, { top: 2 }); // backrest
    block(b, 3, 5, 4, 6, RAMPS.wain); block(b, w - 7, 5, 4, 6, RAMPS.wain);
    block(b, 22, 3, 14, 8, RAMPS.sofa, { top: 2 }); // pillow
  });
}

function post() { // string-light post
  return sprite(10, 58, (b) => {
    block(b, 3, 4, 4, 54, WOOD);
    block(b, 1, 54, 8, 4, RAMPS.pot);
    ellipse(b, 5, 3, 2, 2, tone(RAMPS.metal, 3)); dot(b, 5, 2, tone(RAMPS.lamp, 4));
  });
}

function gnome() {
  return sprite(12, 20, (b) => {
    fill(b, 3, 10, 6, 8, '#3f7bb5'); hline(b, 3, 10, 6, '#5f9bd0'); fill(b, 3, 17, 6, 2, '#2b4a6c');
    fill(b, 3, 8, 6, 5, '#f4f1e8'); hline(b, 4, 13, 4, '#d3cdc1');
    fill(b, 4, 6, 4, 3, '#f2cfac'); dot(b, 5, 7, INK); dot(b, 7, 7, INK); dot(b, 6, 8, '#d9867a');
    for (let j = 0; j < 7; j++) hline(b, 6 - Math.round(j / 2.4) - 1, j, Math.round(j / 1.3) + 3, j < 3 ? '#e8434b' : '#c0303a');
    hline(b, 3, 5, 7, '#a8262d'); dot(b, 4, 3, '#ff7a80');
  });
}

function hammock(w = 138, h = 44) {
  return sprite(w, h, (b) => {
    const x0 = 15, x1 = w - 16, sag = 17, y0 = 15;
    const cols = ['#e8434b', '#f4efe0', '#3f7bb5', '#f4efe0'];
    for (let x = x0; x <= x1; x++) {
      const t = (x - x0) / (x1 - x0), yc = y0 + Math.sin(t * Math.PI) ** 0.8 * sag;
      const taper = Math.min(1, Math.min(t, 1 - t) * 8 + 0.35);
      const th = Math.round(9 * taper);
      for (let j = 0; j < th; j++) {
        const base = rampFrom(cols[Math.floor((x - x0) / 5) % cols.length]);
        dot(b, x, Math.round(yc) + j, tone(base, j === 0 ? 4 : j >= th - 2 ? 1 : 2));
      }
    }
    for (const [ax, cx] of [[0, x0], [w - 1, x1]]) {
      line(b, ax, 2, cx, y0 + 1, '#d8c8a0'); line(b, ax, 3, cx, y0 + 3, '#9c8a62'); line(b, ax, 2, cx, y0 + 6, '#d8c8a0');
      fill(b, ax - (ax ? 1 : 0), 0, 2, 5, tone(RAMPS.metal, 3));
    }
    for (let x = x0 + 2; x < x1 - 2; x += 3) { const t = (x - x0) / (x1 - x0), yc = Math.round(y0 + Math.sin(t * Math.PI) ** 0.8 * sag) + 9; dot(b, x, yc, '#f4efe0'); dot(b, x, yc + 1, '#d8c8a0'); }
  });
}

// ---------------------------------------------------------------------------------------------
// background painting
// ---------------------------------------------------------------------------------------------
function paintGrass(buf) {
  const G = RAMPS.grass, rand = createRand(77);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = Math.sin(x * 0.045 + Math.sin(y * 0.06) * 2.2) + Math.sin(y * 0.08 + Math.sin(x * 0.03) * 2) + Math.sin((x + y) * 0.025);
    dot(buf, x, y, n > 0 ? dither(x, y, Math.min(1, n / 2.4), tone(G, 2), tone(G, 3)) : dither(x, y, Math.min(1, -n / 2.6), tone(G, 2), tone(G, 1)));
  }
  for (let k = 0; k < 1300; k++) { // blade tufts
    const x = Math.floor(rand() * W), y = 96 + Math.floor(rand() * (H - 96));
    const big = rand() > 0.6;
    dot(buf, x, y, tone(G, 0)); dot(buf, x, y - 1, tone(G, 1));
    dot(buf, x - 1, y - 2, tone(G, 4)); dot(buf, x + 1, y - 2, tone(G, 3)); dot(buf, x, y - 2, tone(G, 3));
    if (big) { dot(buf, x - 2, y - 3, tone(G, 4)); dot(buf, x + 2, y - 3, tone(G, 3)); dot(buf, x - 1, y - 1, tone(G, 2)); dot(buf, x + 1, y - 1, tone(G, 2)); }
  }
  const petals = [['#ffffff', '#fff1b0'], ['#ffd54a', '#fff7b0'], ['#ff8fb8', '#ffd0e0'], ['#b79cff', '#e0d4ff'], ['#ff9a5a', '#ffd0a8']];
  for (let k = 0; k < 120; k++) {
    const x = 6 + Math.floor(rand() * (W - 12)), y = 104 + Math.floor(rand() * (H - 114));
    const [pc, hi] = petals[Math.floor(rand() * petals.length)];
    dot(buf, x, y - 1, pc); dot(buf, x - 1, y, pc); dot(buf, x + 1, y, pc); dot(buf, x, y + 1, pc); dot(buf, x, y, '#ffd54a');
    dot(buf, x - 1, y - 1, hi); dot(buf, x, y + 2, tone(G, 0));
  }
}

function slab(buf, x, y, w, h) {
  const P = PATIO;
  fill(buf, x + 1, y + h, w - 1, 1, [0, 0, 0, 80]);
  fill(buf, x, y, w, h, tone(P, 2));
  hline(buf, x + 1, y, w - 2, tone(P, 4)); vline(buf, x, y + 1, h - 2, tone(P, 3));
  hline(buf, x + 1, y + h - 1, w - 2, tone(P, 1)); vline(buf, x + w - 1, y + 1, h - 2, tone(P, 1));
  dot(buf, x, y, [0, 0, 0, 0]); dot(buf, x + w - 1, y + h - 1, tone(P, 0));
  for (let i = 0; i < w * h / 24; i++) dot(buf, x + 2 + ((i * 7) % (w - 4)), y + 2 + ((i * 5) % (h - 4)), tone(P, i % 2 ? 3 : 1));
}
function patio(buf) {
  const rand = createRand(5);
  fill(buf, 256, 96, 192, 58, tone(RAMPS.grass, 0)); // gaps
  for (let row = 0; row < 5; row++) {
    const y = 98 + row * 11;
    for (let x = 258 + (row % 2) * 11; x < 444; x += 22) {
      if (y + 11 > 150 && rand() > 0.5) continue; // ragged lower edge
      slab(buf, x, y, 21, 10);
    }
  }
  hline(buf, 256, 96, 192, [0, 0, 0, 90]);
  // stepping stones down the path
  for (let y = 154, i = 0; y < 204; y += 12, i++) {
    const x = 324 + ((i * 17) % 22);
    slab(buf, x, y, 22 + (i % 2) * 6, 10); slab(buf, x + 34 + ((i * 11) % 8), y + 4, 18, 8);
  }
  // door step
  block(buf, 308, 96, 84, 7, PATIO, { top: 3 });
}

function flowerBed(buf, x, y, w, h, seed, palette) {
  const rand = createRand(seed);
  fill(buf, x - 1, y + h, w + 2, 3, [0, 0, 0, 70]);
  fill(buf, x, y, w, h, tone(RAMPS.wain, 0));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(buf, x + i, y + j, dither(i, j, rand() * 0.6, tone(RAMPS.wain, 1), tone(RAMPS.wain, 2)));
  // flowers: stem + leaves + head
  for (let i = 5; i < w - 4; i += 7 + Math.floor(rand() * 3)) {
    const fx = x + i, fy = y + 4 + Math.floor(rand() * 5), c = palette[Math.floor(rand() * palette.length)];
    vline(buf, fx, fy, 7, tone(RAMPS.leaf, 1)); dot(buf, fx - 2, fy + 3, tone(RAMPS.leaf, 3)); dot(buf, fx - 1, fy + 3, tone(RAMPS.leaf, 2)); dot(buf, fx + 1, fy + 5, tone(RAMPS.leaf, 3)); dot(buf, fx + 2, fy + 5, tone(RAMPS.leaf, 2));
    const rp = rampFrom(c);
    ellipse(buf, fx, fy - 2, 2, 2, tone(rp, 2)); dot(buf, fx - 1, fy - 3, tone(rp, 4)); dot(buf, fx + 1, fy - 1, tone(rp, 1)); dot(buf, fx, fy - 2, '#ffd54a');
  }
  // low brick border
  for (let i = 0; i < w; i++) { dot(buf, x + i, y + h, tone(RAMPS.terracotta, i % 6 < 3 ? 3 : 2)); dot(buf, x + i, y + h + 1, tone(RAMPS.terracotta, 1)); dot(buf, x + i, y + h + 2, INK); }
  hline(buf, x, y + h - 1, w, tone(RAMPS.terracotta, 4));
}

function pool(cx, cy) {
  const rx = 52, ry = 22, w = rx * 2 + 6, h = ry * 2 + 14, ox = rx + 3, oy = ry + 3;
  const b = createBuffer(w, h);
  const ring = [rampFrom('#e8434b'), rampFrom('#f4efe0')];
  const inE = (x, y, a, c) => ((x - ox) / a) ** 2 + ((y - oy - c) / (a * ry / rx)) ** 2 <= 1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = x - ox, dy = (y - oy) * (rx / ry);
    const side = inE(x, y, rx, 5) && !inE(x, y, rx, 0) && !inE(x, y, rx - 9, 0); // bottom thickness
    const top = inE(x, y, rx, 0);
    if (!top && !side) continue;
    if (!top) { dot(b, x, y, tone(ring[(Math.floor((Math.atan2(dy, dx) + Math.PI) / (Math.PI / 9)) % 2)], 0)); continue; }
    if (inE(x, y, rx - 9, 1)) continue; // water area handled below
    const seg = Math.floor((Math.atan2(dy, dx) + Math.PI) / (Math.PI / 9)) % 2;
    const lit = (-dx * 0.5 - dy * 0.9) / (rx * 0.9);
    const rim = !inE(x, y, rx - 2, 0) || inE(x, y, rx - 9 + 2, 1);
    let t = 2 + (lit > 0.35 ? 1 : lit < -0.35 ? -1 : 0);
    if (inE(x, y, rx - 3, 0) && !inE(x, y, rx - 4, 0)) t += 1;
    dot(b, x, y, rim ? tone(ring[seg], Math.max(0, t - 1)) : tone(ring[seg], t));
  }
  // water
  const G = RAMPS.glass;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (inE(x, y, rx - 9, 1)) {
    const dx = x - ox, dy = y - oy;
    const shadow = (-dx * 0.2 - dy * 1.2) / (ry * 0.8); // ring shadows the top-left of the water
    const base = shadow > 0.35 ? 0.4 : shadow > 0 ? 1 : dy > 6 ? 2.6 : 1.9;
    dot(b, x, y, dither(x, y, base % 1, tone(G, Math.floor(base)), tone(G, Math.floor(base) + 1)));
  }
  outlineSilhouette(b);
  for (let x = 0; x < w; x++) for (let y = 0; y < h; y++) if (inE(x, y, rx - 9, 1) && !inE(x, y, rx - 10, 1)) dot(b, x, y, tone(RAMPS.glass, 0)); // inner wall edge
  return { sprite: b, ox, oy, w, h, cx, cy, rx: rx - 9, ry: Math.round((rx - 9) * ry / rx), wcy: cy + 1 };
}

function fence(buf) {
  // bottom picket fence
  const y0 = 204, rails = [tone(WOOD, 0), tone(WOOD, 1)];
  fill(buf, 0, y0 - 2, W, 4, [0, 0, 0, 40]); // soft shadow on grass above
  fill(buf, 8, y0 + 5, W - 16, 3, rails[1]); hline(buf, 8, y0 + 5, W - 16, tone(WOOD, 2)); hline(buf, 8, y0 + 7, W - 16, rails[0]);
  fill(buf, 8, y0 + 13, W - 16, 3, rails[1]); hline(buf, 8, y0 + 13, W - 16, tone(WOOD, 2)); hline(buf, 8, y0 + 15, W - 16, rails[0]);
  for (let x = 8; x < W - 14; x += 8) {
    const hx = x + (x % 16 === 0 ? 0 : 0);
    const top = y0 + 1 + ((x / 8) % 3 === 0 ? 1 : 0);
    for (let y = top; y < H; y++) {
      for (let i = 0; i < 6; i++) {
        const tip = y < top + 2 && (i === 0 || i === 5);
        const tip2 = y === top && (i === 1 || i === 4);
        if (tip || tip2) continue;
        dot(buf, hx + i, y, tone(WOOD, i === 0 ? 4 : i < 2 ? 3 : i > 4 ? 1 : 2));
      }
      dot(buf, hx - 1, y, INK);
    }
    hline(buf, hx + 2, top - 1, 2, INK); dot(buf, hx + 1, top, INK); dot(buf, hx + 4, top, INK);
    vline(buf, hx + 3, top + 4, 8, tone(WOOD, 1));
    dot(buf, hx + 2, y0 + 9, tone(WOOD, 0));
  }
  hline(buf, 0, H - 1, W, INK);
  // posts every 6 pickets
  for (let x = 6; x < W - 8; x += 96) { block(buf, x, y0 - 3, 11, H - y0 + 3, WOOD, { top: 3 }); hline(buf, x - 1, y0 - 4, 13, INK); }
  // side fences (top view of rail + posts)
  for (const sx of [0, W - 8]) {
    fill(buf, sx, 90, 8, H - 90, tone(WOOD, 1)); vline(buf, sx + (sx ? 1 : 6), 90, H - 90, tone(WOOD, sx ? 3 : 0));
    vline(buf, sx + 2, 90, H - 90, tone(WOOD, 3)); vline(buf, sx + 5, 90, H - 90, tone(WOOD, 0));
    for (let y = 96; y < H - 8; y += 32) block(buf, sx, y, 8, 12, WOOD, { top: 3 });
    rectOutline(buf, sx, 90, 8, H - 90);
  }
}

let cache = null;
function assets() {
  if (cache) return cache;
  const pink = rampFrom('#e58fb0');
  cache = {
    oakA: tree({ r: 30, seed: 4 }), oakB: tree({ r: 28, seed: 11 }),
    blossom: tree({ r: 26, seed: 21, leaf: [pink[0], pink[1], pink[2], pink[3], pink[4]] }),
    fruitT: tree({ r: 21, seed: 33, leaf: rampFrom('#5aa84a'), fruit: ['#f2872c', '#ffc25a', '#c04e12'] }),
    bushA: bush(11, RAMPS.leaf, 5, ['#ff8fb8', '#ffd0e0']), bushB: bush(9, rampFrom('#4aa05a'), 8), bushC: bush(10, RAMPS.weed, 13, ['#ffffff', '#fff1b0']),
    bushD: bush(8, RAMPS.leaf, 17, ['#e8434b', '#ff9fa0']),
    pot1: flowerPot(2, ['#ff8fb8', '#fff1b0', '#b79cff']), pot2: flowerPot(6, ['#e8434b', '#ffd54a', '#ffffff']),
    bbq: bbq(), tray: tray(), bench: bench(), post: post(), gnome: gnome(), hammock: hammock(), pool: pool(528, 178),
  };
  return cache;
}

// scene layout: feet positions (room-local)
const TREES = [
  { id: 'tree-a', key: 'oakA', cx: 56, foot: 152, solid: [12, 7] },
  { id: 'tree-b', key: 'oakB', cx: 204, foot: 152, solid: [12, 7] },
  { id: 'tree-c', key: 'blossom', cx: 668, foot: 186, solid: [12, 7] },
  { id: 'tree-d', key: 'fruitT', cx: 262, foot: 198, solid: [12, 7] },
];
const BUSHES = [
  { key: 'bushA', cx: 28, foot: 206 }, { key: 'bushB', cx: 128, foot: 207 }, { key: 'bushC', cx: 452, foot: 207 }, { key: 'bushD', cx: 200, foot: 208 },
  { key: 'bushB', cx: 622, foot: 207 },
];
const POOL = { cx: 528, cy: 178 };
const BBQ_AT = { cx: 608, foot: 128 };
const LIGHTS = [ // string lights: [x0,y0,x1,y1,sag]
  [232, 56, 312, 56, 10], [392, 56, 472, 56, 10], [268, 98, 444, 98, 14], [268, 98, 232, 56, 3], [444, 98, 472, 56, 3],
];

function background() {
  const buf = createBuffer(W, H);
  const A = assets();
  paintGrass(buf);
  backWall(buf, { style: 'brick', door: DOOR, seed: 9 });
  for (let k = 0; k < 8; k++) hline(buf, 0, 96 + k, W, [0, 0, 0, 80 - k * 10]); // wall contact shadow on the grass
  patio(buf);
  // trees' and bushes' ground shadows
  for (const t of TREES) { const s = A[t.key]; ellipse(buf, t.cx + 6, t.foot - 1, Math.round(s.w * 0.4), Math.round(s.w * 0.12), SHADOW); }
  for (const b of BUSHES) { const s = A[b.key]; ellipse(buf, b.cx + 2, b.foot - 1, Math.round(s.w * 0.45), 3, SHADOW); }
  groundShadow(buf, BBQ_AT.cx + 4, BBQ_AT.foot - 1, 34, 4);
  groundShadow(buf, 666, 124, 16, 3);
  groundShadow(buf, 412 + 2, 147, 28, 3);
  groundShadow(buf, 266, 149, 6, 2); groundShadow(buf, 446, 149, 6, 2);
  groundShadow(buf, 300, 111, 12, 3); groundShadow(buf, 404, 111, 12, 3);
  flowerBed(buf, 14, 100, 124, 17, 3, ['#ff8fb8', '#fff1b0', '#b79cff', '#ffffff', '#ff9a5a']);
  flowerBed(buf, 452, 100, 108, 17, 8, ['#e8434b', '#ffd54a', '#ffffff', '#ff8fb8']);
  // pool
  const P = A.pool;
  groundShadow(buf, POOL.cx + 6, POOL.cy + 16, 54, 6);
  blit(buf, P.sprite, POOL.cx - P.ox, POOL.cy - P.oy);
  fence(buf);
  return buf;
}

function build() {
  const A = assets();
  const props = [], seats = [];
  const solids = shellSolids(W, H, { topDoor: DOOR });
  solids.push({ x: 0, y: 206, w: W, h: 18 }, { x: W - 12, y: 0, w: 12, h: H }, { x: 0, y: 96, w: 10, h: 128 });
  const put = (id, s, cx, foot, o = {}) => {
    const spr = s.sprite ?? s;
    props.push({ id, x: Math.round(cx - spr.width / 2), y: foot - (s.foot ?? spr.height - 1) + (s.foot ? (spr.height - s.h) * 0 : 0), sprite: spr, sortY: foot, ...o });
  };
  // trees: sprite foot offset s.foot
  for (const t of TREES) {
    const s = A[t.key];
    props.push({ id: t.id, x: Math.round(t.cx - s.w / 2), y: t.foot - s.foot, sprite: s.sprite, sortY: t.foot });
    solids.push({ x: t.cx - t.solid[0] / 2, y: t.foot - t.solid[1], w: t.solid[0], h: t.solid[1] });
  }
  BUSHES.forEach((b, i) => {
    const s = A[b.key];
    props.push({ id: `bush-${i}`, x: Math.round(b.cx - s.w / 2), y: b.foot - s.foot - 1, sprite: s.sprite, sortY: b.foot });
    solids.push({ x: Math.round(b.cx - s.w * 0.32), y: b.foot - 6, w: Math.round(s.w * 0.64), h: 6 });
  });
  // door pots, gnome
  props.push({ id: 'pot-l', x: 300 - 13, y: 111 - 39, sprite: A.pot1, sortY: 111 }, { id: 'pot-r', x: 404 - 13, y: 111 - 39, sprite: A.pot2, sortY: 111 });
  solids.push({ x: 292, y: 104, w: 16, h: 8 }, { x: 396, y: 104, w: 16, h: 8 });
  props.push({ id: 'gnome', x: 150 - 6, y: 121 - 19, sprite: A.gnome, sortY: 121 });
  solids.push({ x: 145, y: 116, w: 10, h: 6 });
  // flower beds
  solids.push({ x: 12, y: 96, w: 128, h: 26 }, { x: 450, y: 96, w: 112, h: 26 });
  // churrasqueira + side table
  props.push({ id: 'bbq', x: BBQ_AT.cx - 36, y: BBQ_AT.foot - 99, sprite: A.bbq, sortY: BBQ_AT.foot, interact: { label: 'Mexer no churrasco', action: 'garden:bbq', x: BBQ_AT.cx - 28, y: BBQ_AT.foot - 22, w: 56, h: 26, radius: 30 } });
  solids.push({ x: BBQ_AT.cx - 32, y: 100, w: 66, h: 28 });
  props.push({ id: 'tray', x: 666 - 18, y: 125 - 33, sprite: A.tray, sortY: 125 });
  solids.push({ x: 650, y: 112, w: 34, h: 14 });
  // bench on the patio (2 seats)
  const bx = 412, bf = 148;
  props.push({ id: 'bench-a', x: bx - 30, y: bf - 27, sprite: A.bench, sortY: bf - 8, interact: { label: 'Sentar', action: 'sit', seat: 'bench-a', x: bx - 30, y: bf - 27, w: 30, h: 28, radius: 22 } });
  props.push({ id: 'bench-g', x: bx, y: bf - 27, sprite: createBuffer(1, 1), sortY: bf - 8, interact: { label: 'Sentar', action: 'sit', seat: 'bench-b', x: bx, y: bf - 27, w: 30, h: 28, radius: 22 } });
  seats.push({ id: 'bench-a', x: bx - 14, y: bf - 2, dir: 'down' }, { id: 'bench-b', x: bx + 14, y: bf - 2, dir: 'down' });
  solids.push({ x: bx - 28, y: bf - 10, w: 56, h: 10 });
  // light posts
  for (const [id, px] of [['post-l', 266], ['post-r', 446]]) {
    props.push({ id, x: px - 5, y: 150 - 57, sprite: A.post, sortY: 150 });
    solids.push({ x: px - 3, y: 144, w: 6, h: 6 });
  }
  // hammock between the two oaks
  const hs = A.hammock;
  props.push({ id: 'hammock', x: 62, y: 122, sprite: hs, sortY: 156, interact: { label: 'Deitar na rede', action: 'sit', seat: 'hammock', x: 78, y: 138, w: 100, h: 26, radius: 24 } });
  seats.push({ id: 'hammock', x: 130, y: 153, dir: 'down', hideLegs: true });
  solids.push({ x: 82, y: 148, w: 96, h: 10 });
  // pool
  solids.push({ x: POOL.cx - 50, y: POOL.cy - 16, w: 100, h: 34 });
  return { size: { w: W, h: H }, background: background(), props, solids, seats };
}

// ---------------------------------------------------------------------------------------------
// runtime
// ---------------------------------------------------------------------------------------------
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
function catenary(x0, y0, x1, y1, sag, i) { const t = i; return [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * sag]; }
const BULBS = [[255, 213, 122], [255, 143, 184], [140, 200, 255], [255, 240, 170]];

export default {
  id: 'garden',
  name: 'Quintal',
  build,
  install(game) {
    game.particles?.define?.('garden:puff', {
      life: 2.4,
      update(p, dt) { p.y -= 12 * dt; p.x += (6 + p.y * 0) * dt * 0.8 + Math.sin(p.age * 3 + p.seed) * 5 * dt; },
      draw(ctx, p, age) {
        const k = age / 2.4, r = 2 + k * 5;
        ctx.globalAlpha = 0.5 * (1 - k); ctx.fillStyle = '#d8d8e0';
        for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - j * j))); ctx.fillRect(Math.round(p.x) - w, Math.round(p.y) + Math.round(j), w * 2, 1); }
        ctx.globalAlpha = 1;
      },
    });
    game.interactions?.on?.('garden:bbq', (g) => { g.ui?.toast?.('Cheirinho de churrasco... hmm!'); });
  },
  drawDynamic(game, room, layer, ctx) {
    const t = game.time ?? 0;
    const A = assets();
    if (layer === 'floor') {
      // inflatable pool water shimmer
      const { cx, wcy, rx, ry } = A.pool;
      const inside = (x, y, s = 1) => ((x - cx) / (rx * s)) ** 2 + ((y - wcy) / (ry * s)) ** 2 <= 1;
      ctx.fillStyle = '#ffffff';
      for (let k = 0; k < 26; k++) {
        const ph = (t * 0.7 + k * 0.381) % 1;
        const x = Math.round(cx + Math.sin(k * 12.9898) * (rx - 4)), y = Math.round(wcy + Math.sin(k * 78.233 + 1) * (ry - 3));
        if (!inside(x, y, 0.92)) continue;
        ctx.globalAlpha = Math.max(0, Math.sin(ph * Math.PI)) * 0.85;
        ctx.fillRect(x, y, 2 + (k % 3 === 0 ? 1 : 0), 1);
      }
      ctx.fillStyle = '#d6ecf7';
      for (const k of [0, 1, 2]) { // expanding ripples
        const ph = (t * 0.35 + k / 3) % 1, rr = 3 + ph * 20;
        ctx.globalAlpha = (1 - ph) * 0.5;
        for (let a = 0; a < 40; a++) {
          const ang = (a / 40) * Math.PI * 2, x = Math.round(cx - 14 + Math.cos(ang) * rr), y = Math.round(wcy + 2 + Math.sin(ang) * rr * 0.4);
          if (inside(x, y, 0.95)) ctx.fillRect(x, y, 1, 1);
        }
      }
      // rubber duck bobbing
      const dx = Math.round(cx + 14 + Math.sin(t * 0.5) * 6), dy = Math.round(wcy + 1 + Math.sin(t * 1.7) * 1);
      ctx.globalAlpha = 1;
      const px = (x, y, c) => { ctx.fillStyle = c; ctx.fillRect(dx + x, dy + y, 1, 1); };
      for (let i = 0; i < 6; i++) { px(i - 3, 1, '#ffd54a'); px(i - 3, 2, '#e0a82a'); }
      for (let i = 0; i < 4; i++) px(i - 1, 0, '#ffd54a');
      px(1, -1, '#ffd54a'); px(2, -1, '#ffd54a'); px(2, -2, '#ffd54a'); px(1, -2, '#fff1b0'); px(3, -2, '#ff8a2a'); px(2, -3, '#ffd54a');
      px(2, -2, INK_HEX); px(-3, 1, '#fff1b0');
      ctx.globalAlpha = 0.5; ctx.fillStyle = '#d6ecf7';
      ctx.fillRect(dx - 4, dy + 3, 9, 1);
      ctx.globalAlpha = 1;
      return;
    }
    if (layer !== 'over') return;
    // chimney smoke (static emitter: puffs rising and drifting)
    const chx = BBQ_AT.cx - 36 + 36, chy = BBQ_AT.foot - 99 + 2;
    for (let k = 0; k < 7; k++) {
      const ph = (t * 0.28 + k / 7) % 1, r = 2 + ph * 6;
      const x = chx + Math.sin(ph * 5 + k) * 3 + ph * 14, y = chy - ph * 46;
      ctx.globalAlpha = 0.62 * (1 - ph) * Math.min(1, ph * 6); ctx.fillStyle = k % 2 ? '#d9d9e2' : '#bfc0cc';
      for (let j = -Math.floor(r); j <= Math.floor(r); j++) { const w = Math.round(Math.sqrt(Math.max(0, r * r - j * j))); ctx.fillRect(Math.round(x) - w, Math.round(y) + j, w * 2, 1); }
    }
    // embers flickering over the coals
    for (let k = 0; k < 5; k++) {
      const ph = (t * 0.9 + k * 0.37) % 1;
      ctx.globalAlpha = (1 - ph) * 0.9; ctx.fillStyle = k % 2 ? '#ffb347' : '#ff7a2e';
      ctx.fillRect(Math.round(BBQ_AT.cx - 22 + k * 10 + Math.sin(k * 3 + t * 2) * 2), Math.round(BBQ_AT.foot - 38 - ph * 8), 1, 1);
    }
    // string lights
    LIGHTS.forEach(([x0, y0, x1, y1, sag], li) => {
      const n = Math.max(8, Math.round(Math.hypot(x1 - x0, y1 - y0)));
      ctx.globalAlpha = 0.85; ctx.fillStyle = '#2a1c14';
      for (let i = 0; i <= n; i++) { const [x, y] = catenary(x0, y0, x1, y1, sag, i / n); ctx.fillRect(Math.round(x), Math.round(y), 1, 1); }
      const bulbs = Math.max(3, Math.round(n / 9));
      for (let i = 0; i <= bulbs; i++) {
        const [x, y] = catenary(x0, y0, x1, y1, sag, i / bulbs), c = BULBS[(i + li) % BULBS.length];
        const tw = 0.72 + 0.28 * Math.sin(t * 2.2 + i * 1.9 + li);
        ctx.globalAlpha = 0.16 * tw; ctx.fillStyle = rgba(c, 1);
        ctx.fillRect(Math.round(x) - 2, Math.round(y) - 1, 5, 5); ctx.fillRect(Math.round(x) - 1, Math.round(y) - 2, 3, 7);
        ctx.globalAlpha = 1; ctx.fillStyle = rgba(c, 1); ctx.fillRect(Math.round(x), Math.round(y) + 1, 2, 2);
        ctx.globalAlpha = tw; ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(x), Math.round(y) + 1, 1, 1);
      }
    });
    // fireflies
    for (let k = 0; k < 8; k++) {
      const bx = [90, 230, 330, 480, 560, 640, 150, 410][k], by = [150, 170, 180, 140, 110, 150, 185, 170][k];
      const x = bx + Math.sin(t * 0.4 + k * 1.7) * 30 + Math.sin(t * 0.9 + k) * 6, y = by + Math.cos(t * 0.33 + k * 2.3) * 14;
      const g = Math.max(0, Math.sin(t * 1.3 + k * 2.1));
      ctx.globalAlpha = 0.18 * g; ctx.fillStyle = '#e6ff7a'; ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
      ctx.globalAlpha = 0.25 * g; ctx.fillRect(Math.round(x) - 2, Math.round(y), 5, 1); ctx.fillRect(Math.round(x), Math.round(y) - 2, 1, 5);
      ctx.globalAlpha = 0.3 + 0.7 * g; ctx.fillStyle = '#f6ffb0'; ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
    }
    // butterflies above the flower beds
    [[78, 112, '#ffd54a'], [506, 110, '#8cc8ff']].forEach(([bx, by, c], k) => {
      const x = bx + Math.sin(t * 0.55 + k * 2) * 46 + Math.sin(t * 1.3 + k) * 8, y = by + 28 + Math.sin(t * 0.8 + k * 3) * 14 + Math.sin(t * 2.6) * 2;
      const up = Math.sin(t * 16 + k * 3) > 0;
      ctx.globalAlpha = 1; ctx.fillStyle = INK_HEX; ctx.fillRect(Math.round(x), Math.round(y), 1, 2);
      ctx.fillStyle = c;
      if (up) { ctx.fillRect(Math.round(x) - 2, Math.round(y) - 2, 2, 2); ctx.fillRect(Math.round(x) + 1, Math.round(y) - 2, 2, 2); }
      else { ctx.fillRect(Math.round(x) - 2, Math.round(y), 2, 1); ctx.fillRect(Math.round(x) + 1, Math.round(y), 2, 1); }
      ctx.fillStyle = '#ffffff'; ctx.fillRect(Math.round(x) + (up ? 1 : -2), Math.round(y) - (up ? 2 : 0), 1, 1);
    });
    ctx.globalAlpha = 1;
  },
};
const INK_HEX = '#120c14';
