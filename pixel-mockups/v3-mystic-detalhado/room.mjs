// Detailed modern living room, Mystic-Woods-like (32 px tiles, 5-tone ramps, soft light), with the
// comrade animated: breathing, turning right/left, turning around and sitting on the sofa.
// Usage: node room.mjs → room.png, room-side.png, room-seated.png, room-anim.png (APNG)
import { writeApng, writePng } from '../png.mjs';
import { SPRITES } from './comrade.mjs';

const W = 288, H = 224;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
const ramp = (...cs) => cs.map(hex); // darkest → lightest
const INK = hex('#120c14');
const R = {
  wall: ramp('#8f7d64', '#a8957a', '#bfac90', '#cfbea3', '#ddcfb6'),
  wain: ramp('#3e2718', '#573722', '#6f4a2f', '#8a5f3e', '#a3764f'),
  floor: ramp('#3b2617', '#4f3420', '#64432a', '#785236', '#8c6342'),
  frame: ramp('#8d8679', '#b4ad9f', '#d3cdc1', '#e7e2d8', '#f6f3ec'),
  glass: ramp('#3f6f96', '#5d8fb8', '#7fb1d6', '#a7cde8', '#d6ecf7'),
  curtain: ramp('#5a2d3e', '#7a3e52', '#9a5366', '#b46d7d', '#cc8b97'),
  metal: ramp('#141419', '#1f1f27', '#2c2c36', '#3c3c49', '#565667'),
  cab: ramp('#3e2718', '#5a3922', '#77502f', '#95683f', '#b08250'),
  rug: ramp('#1f4346', '#2b5a5e', '#3a7479', '#4f8e92', '#e6dbc0'),
  sofa: ramp('#6b4210', '#8f5a17', '#b57422', '#d18f33', '#e9b25a'),
  leaf: ramp('#183f22', '#24592f', '#33763d', '#4b9550', '#77bd68'),
  pot: ramp('#7d7468', '#a39a8c', '#c4bcae', '#dcd6ca', '#efebe3'),
  book: [ramp('#5c1d1d', '#8c2c2a', '#b54038'), ramp('#1d3b5c', '#2b5a8c', '#3f7bb5'), ramp('#2b4a1f', '#3f6e2c', '#5a9640'), ramp('#5c4a1d', '#8c702b', '#b5953f'), ramp('#3d2552', '#5c387a', '#7d50a3')],
  lamp: ramp('#b49a5e', '#d4bd85', '#ebd9a6', '#f6ecc6', '#fffbe6'),
  scr: ramp('#1f2f73', '#2f45a3', '#4660c9', '#6a6fd6', '#8f72d9'),
  beer: ramp('#7a5a12', '#b08419', '#d9a92a', '#f2cd55', '#fff1b0'),
};
const C = {
  white: hex('#ffffff'), red: hex('#e8434b'), redDk: hex('#a8262d'), green: hex('#59d36b'), sun: hex('#ffd27a'), sunHi: hex('#fff0bf'),
  ash: hex('#9a9aa6'), ashDk: hex('#5e5e6a'), ember: hex('#ff7a2e'), smoke: [220, 220, 230, 150],
};
const SHADOW = [0, 0, 0, 72];

const blank = () => ({ width: W, height: H, data: new Uint8Array(W * H * 4) });
function dot(img, x, y, c) {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4, a = (c[3] ?? 255) / 255, d = img.data;
  d[i] = Math.round(c[0] * a + d[i] * (1 - a));
  d[i + 1] = Math.round(c[1] * a + d[i + 1] * (1 - a));
  d[i + 2] = Math.round(c[2] * a + d[i + 2] * (1 - a));
  d[i + 3] = 255;
}
const fill = (img, x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) dot(img, i, j, c); };
const hline = (img, x, y, w, c) => fill(img, x, y, w, 1, c);
const vline = (img, x, y, h, c) => fill(img, x, y, 1, h, c);
function rectOutline(img, x, y, w, h, c = INK) { hline(img, x, y, w, c); hline(img, x, y + h - 1, w, c); vline(img, x, y, h, c); vline(img, x + w - 1, y, h, c); }
function ellipse(img, cx, cy, rx, ry, c) {
  for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) if ((i * i) / (rx * rx) + (j * j) / (ry * ry) <= 1) dot(img, cx + i, cy + j, c);
}
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
/** Ordered-dither between two colors: t in [0,1] is the share of `b`. */
const dither = (x, y, t, a, b) => (BAYER[y & 3][x & 3] / 16 < t ? b : a);
/** A beveled block: lit top/left edges, shaded bottom/right, black outline. */
function block(img, x, y, w, h, ramp5, { top = 0 } = {}) {
  const rp = [0, 1, 2, 3, 4].map((i) => ramp5[Math.min(i, ramp5.length - 1)]);
  fill(img, x, y, w, h, rp[2]);
  if (top) { fill(img, x, y, w, top, rp[3]); hline(img, x + 1, y + 1, w - 2, rp[4]); hline(img, x, y + top, w, rp[1]); }
  else hline(img, x + 1, y + 1, w - 2, rp[3]);
  vline(img, x + 1, y + 1, h - 2, rp[3]);
  vline(img, x + w - 2, y + 1 + top, h - 2 - top, rp[1]);
  hline(img, x + 1, y + h - 2, w - 2, rp[1]);
  rectOutline(img, x, y, w, h);
}
let seed = 11;
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
/** Foliage cluster in the Mystic Woods manner: dark mass, lit lumps up-left, dark cracks, outline. */
function foliage(img, cx, cy, r, rp) {
  const pts = [];
  for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) {
    const wobble = Math.sin(Math.atan2(j, i) * 5 + cx) * 1.2;
    const d = Math.sqrt(i * i + j * j);
    if (d <= r + wobble) pts.push([i, j]);
  }
  const inside = new Set(pts.map(([i, j]) => `${i},${j}`));
  for (const [i, j] of pts) {
    const edge = !inside.has(`${i + 1},${j}`) || !inside.has(`${i - 1},${j}`) || !inside.has(`${i},${j + 1}`) || !inside.has(`${i},${j - 1}`);
    const light = (-i - j) / (r * 1.6); // up-left is lit
    const lump = Math.sin(i * 0.9 + cx) * Math.cos(j * 0.8 + cy) > 0.35;
    let c = light > 0.45 ? rp[4] : light > 0.1 ? rp[3] : light > -0.35 ? rp[2] : rp[1];
    if (lump && light > -0.2) c = rp[Math.min(4, rp.indexOf(c) + 1)];
    dot(img, cx + i, cy + j, edge ? rp[0] : c);
  }
  for (let k = 0; k < r; k++) { // cracks
    const a = rand() * Math.PI * 2, d = rand() * r * 0.7;
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    dot(img, x, y, rp[1]); dot(img, x + 1, y, rp[1]); dot(img, x + 1, y - 1, rp[1]);
  }
}
function blit(img, spr, x, y) {
  for (let j = 0; j < spr.height; j++) for (let i = 0; i < spr.width; i++) {
    const o = (j * spr.width + i) * 4;
    if (spr.data[o + 3]) dot(img, x + i, y + j, [spr.data[o], spr.data[o + 1], spr.data[o + 2], 255]);
  }
}
/** Additive-ish light: blends toward `c` with strength `a` inside a mask function. */
function light(img, mask, c, a) {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const k = mask(x, y);
    if (k > 0) dot(img, x, y, [c[0], c[1], c[2], Math.round(a * Math.min(1, k) * 255)]);
  }
}

// =================================================================================================
function background(t) {
  const img = blank();
  // --- wall: textured paint, crown molding, picture rail ----------------------------------------
  for (let y = 0; y < 88; y++) for (let x = 0; x < W; x++) dot(img, x, y, dither(x, y, ((x * 7 + y * 13) % 17) / 40, R.wall[2], R.wall[3]));
  fill(img, 0, 0, W, 6, R.wain[1]); hline(img, 0, 6, W, R.wain[3]); hline(img, 0, 7, W, INK);
  for (let y = 8; y < 14; y++) hline(img, 0, y, W, [0, 0, 0, 40 - (y - 8) * 6]); // ceiling shade
  // wainscot panels
  hline(img, 0, 59, W, INK);
  fill(img, 0, 60, W, 3, R.wain[4]); hline(img, 0, 63, W, R.wain[2]);
  fill(img, 0, 64, W, 24, R.wain[2]);
  for (let x = 4; x < W; x += 36) {
    fill(img, x, 67, 30, 17, R.wain[1]);
    hline(img, x, 67, 30, R.wain[0]); vline(img, x, 67, 17, R.wain[0]);
    hline(img, x + 1, 83, 29, R.wain[3]); vline(img, x + 29, 68, 16, R.wain[3]);
    fill(img, x + 2, 69, 26, 13, R.wain[2]);
  }
  hline(img, 0, 88, W, INK);
  fill(img, 0, 89, W, 6, R.wain[1]); hline(img, 0, 89, W, R.wain[3]); hline(img, 0, 95, W, INK); // baseboard

  // --- floor: 32x8 planks, grain, knots, staggered joints ------------------------------------
  seed = 5;
  for (let row = 0; row * 8 < H - 96; row++) {
    const y = 96 + row * 8;
    const base = row % 3 === 0 ? R.floor[3] : row % 3 === 1 ? R.floor[2] : R.floor[3];
    fill(img, 0, y, W, 8, base);
    hline(img, 0, y, W, R.floor[4]);
    hline(img, 0, y + 7, W, R.floor[0]);
    for (let x = (row * 37) % 64; x < W; x += 64) { vline(img, x, y + 1, 6, R.floor[0]); vline(img, x + 1, y + 1, 6, R.floor[4]); }
    for (let k = 0; k < 26; k++) hline(img, Math.floor(rand() * W), y + 2 + Math.floor(rand() * 4), 3 + Math.floor(rand() * 8), rand() > 0.5 ? R.floor[1] : R.floor[4]);
    if (rand() > 0.4) { const kx = Math.floor(rand() * W); dot(img, kx, y + 3, R.floor[0]); dot(img, kx + 1, y + 4, R.floor[1]); }
  }
  for (let y = 96; y < 104; y++) hline(img, 0, y, W, [0, 0, 0, 90 - (y - 96) * 11]); // wall AO

  // --- window with curtains ----------------------------------------------------------------
  block(img, 22, 14, 70, 44, R.frame);
  for (let y = 18; y < 54; y++) for (let x = 26; x < 88; x++) {
    const sky = y < 30 ? R.glass[3] : y < 44 ? R.glass[2] : R.glass[1];
    dot(img, x, y, dither(x, y, (y - 18) % 12 / 14, sky, y < 30 ? R.glass[4] : R.glass[3]));
  }
  // a cloud and distant buildings
  ellipse(img, 40, 24, 5, 2, C.white); ellipse(img, 46, 23, 4, 3, C.white); ellipse(img, 51, 25, 4, 2, R.glass[4]);
  for (const [bx, bh] of [[28, 12], [36, 18], [46, 10], [60, 15], [70, 20], [80, 11]]) {
    fill(img, bx, 54 - bh, 8, bh, R.glass[0]);
    for (let wy = 56 - bh; wy < 52; wy += 4) for (let wx = bx + 1; wx < bx + 7; wx += 3) dot(img, wx, wy, R.glass[3]);
  }
  vline(img, 56, 18, 36, R.frame[3]); vline(img, 57, 18, 36, R.frame[1]);
  for (let k = 0; k < 9; k++) { dot(img, 30 + k, 50 - k, R.glass[4]); dot(img, 31 + k, 50 - k, R.glass[4]); dot(img, 62 + k, 50 - k, R.glass[4]); }
  // curtains (folds)
  for (const [cx, w] of [[14, 16], [86, 16]]) {
    for (let x = cx; x < cx + w; x++) {
      const fold = Math.sin((x - cx) * 0.9);
      const c = fold > 0.5 ? R.curtain[4] : fold > 0 ? R.curtain[3] : fold > -0.5 ? R.curtain[2] : R.curtain[1];
      vline(img, x, 10, 54 + Math.round(fold), c);
    }
    rectOutline(img, cx, 10, w, 55);
    hline(img, cx + 1, 63, w - 2, R.curtain[0]);
  }
  fill(img, 10, 8, 96, 3, R.metal[3]); rectOutline(img, 10, 8, 96, 3); // rod
  block(img, 18, 57, 78, 5, R.frame, { top: 2 }); // sill
  // small cactus on the sill
  block(img, 70, 50, 8, 7, R.pot); foliage(img, 74, 47, 3, R.leaf);

  // --- framed poster -------------------------------------------------------------------------
  block(img, 112, 22, 18, 24, R.cab);
  fill(img, 114, 24, 14, 20, R.scr[1]);
  ellipse(img, 121, 31, 4, 4, C.red); dot(img, 120, 30, C.sunHi);
  fill(img, 115, 39, 12, 2, R.frame[3]); fill(img, 116, 42, 8, 1, R.frame[2]);

  // --- TV on the wall: the live plays here ------------------------------------------------------
  const tx = 138, ty = 16, tw = 80, th = 48;
  block(img, tx, ty, tw, th, R.metal);
  hline(img, tx + 2, ty + 1, tw - 4, R.metal[4]);
  const sx = tx + 4, sy = ty + 4, sw = tw - 8, sh = th - 9;
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) {
    const k = y / sh;
    const c = k < 0.33 ? dither(x, y, k * 3, R.scr[1], R.scr[2]) : k < 0.66 ? dither(x, y, (k - 0.33) * 3, R.scr[2], R.scr[3]) : dither(x, y, (k - 0.66) * 3, R.scr[3], R.scr[4]);
    dot(img, sx + x, sy + y, c);
  }
  ellipse(img, sx + 52, sy + 11, 5, 5, C.sun); ellipse(img, sx + 51, sy + 10, 2, 2, C.sunHi);
  for (let x = 0; x < sw; x++) {
    const h1 = Math.round(14 + 6 * Math.sin(x / 7 + t * 0.05) + 3 * Math.sin(x / 3.1));
    const h2 = Math.round(7 + 4 * Math.sin(x / 5 + 1));
    vline(img, sx + x, sy + sh - h1, h1, R.scr[1]);
    dot(img, sx + x, sy + sh - h1, R.scr[3]);
    vline(img, sx + x, sy + sh - h2, h2, R.scr[0]);
  }
  // "AO VIVO" badge (dot blinks)
  fill(img, sx + 3, sy + 3, 23, 8, C.red); hline(img, sx + 3, sy + 10, 23, C.redDk);
  if (Math.floor(t / 3) % 2 === 0) ellipse(img, sx + 7, sy + 6, 2, 2, C.white);
  fill(img, sx + 11, sy + 5, 12, 1, C.white); fill(img, sx + 11, sy + 7, 9, 1, C.white);
  for (let k = 0; k < 12; k++) { dot(img, sx + sw - 4 - k, sy + 1 + k, [255, 255, 255, 50]); dot(img, sx + sw - 7 - k, sy + 1 + k, [255, 255, 255, 30]); }
  rectOutline(img, sx - 1, sy - 1, sw + 2, sh + 2, R.metal[0]);
  dot(img, tx + tw / 2, ty + th - 3, C.red);

  // --- bookshelf (right) ---------------------------------------------------------------------
  block(img, 238, 20, 44, 78, R.cab, { top: 3 });
  for (const sy2 of [40, 60, 80]) { hline(img, 240, sy2, 40, R.cab[0]); hline(img, 240, sy2 + 1, 40, R.cab[4]); }
  seed = 21;
  for (const [y0, y1] of [[25, 40], [42, 60], [62, 80]]) {
    let x = 241;
    while (x < 276) {
      const bw = 3 + Math.floor(rand() * 3), bh = (y1 - y0) - Math.floor(rand() * 5), b = R.book[Math.floor(rand() * R.book.length)];
      if (rand() < 0.12) { x += 3; continue; }
      fill(img, x, y1 - bh, bw, bh, b[1]); vline(img, x, y1 - bh, bh, b[2]); vline(img, x + bw - 1, y1 - bh, bh, b[0]);
      hline(img, x, y1 - bh + 2, bw, b[2]); rectOutline(img, x, y1 - bh, bw, bh);
      x += bw;
    }
  }
  foliage(img, 252, 88, 4, R.leaf); block(img, 248, 88, 9, 8, R.pot); // little plant on the bottom shelf
  block(img, 262, 86, 14, 10, R.metal); dot(img, 272, 89, C.green); // a router
  fill(img, 240, 98, 44, 3, SHADOW);

  // --- speakers ------------------------------------------------------------------------------
  for (const x of [120, 226]) {
    ellipse(img, x + 6, 108, 8, 2, SHADOW);
    block(img, x, 54, 13, 54, R.metal);
    for (let gy = 58; gy < 104; gy += 2) for (let gx = x + 3; gx < x + 11; gx += 2) dot(img, gx, gy, R.metal[1]);
    ellipse(img, x + 6, 66, 4, 4, R.metal[0]); ellipse(img, x + 5, 65, 1, 1, R.metal[4]);
    ellipse(img, x + 6, 88, 5, 6, R.metal[0]); ellipse(img, x + 5, 86, 2, 2, R.metal[3]);
  }

  // --- TV cabinet ----------------------------------------------------------------------------
  fill(img, 136, 104, 86, 4, SHADOW);
  block(img, 134, 72, 88, 10, R.cab, { top: 6 });
  block(img, 134, 81, 88, 24, R.cab);
  for (const x of [163, 192]) { vline(img, x, 82, 22, R.cab[0]); vline(img, x + 1, 82, 22, R.cab[3]); }
  for (const x of [148, 177, 206]) { fill(img, x - 3, 91, 7, 2, R.beer[2]); hline(img, x - 3, 91, 7, R.beer[4]); hline(img, x - 3, 93, 7, R.cab[0]); }
  for (let k = 0; k < 6; k++) vline(img, 136 + k * 14, 102, 2, R.cab[0]); // feet shadow
  // console + controller + books on top
  block(img, 160, 64, 30, 9, R.metal); hline(img, 162, 66, 26, R.metal[4]); dot(img, 186, 69, C.green);
  block(img, 196, 69, 12, 5, R.metal); dot(img, 199, 71, R.metal[4]); dot(img, 204, 71, C.red);
  block(img, 140, 66, 6, 7, R.book[0]); block(img, 146, 64, 5, 9, R.book[1]); block(img, 151, 67, 6, 6, R.book[3]);

  // --- floor lamp (left) -----------------------------------------------------------------------
  ellipse(img, 22, 150, 9, 3, SHADOW);
  fill(img, 20, 96, 3, 54, R.metal[2]); vline(img, 20, 96, 54, R.metal[3]); vline(img, 22, 96, 54, R.metal[0]);
  block(img, 13, 147, 17, 4, R.metal);
  block(img, 8, 80, 27, 18, R.lamp, { top: 3 });
  for (let x = 10; x < 33; x += 3) vline(img, x, 84, 12, R.lamp[1]);

  // --- big monstera (bottom-left) ------------------------------------------------------------
  ellipse(img, 44, 212, 18, 4, SHADOW);
  seed = 3;
  foliage(img, 36, 168, 12, R.leaf);
  foliage(img, 54, 172, 11, R.leaf);
  foliage(img, 44, 156, 10, R.leaf);
  foliage(img, 30, 186, 8, R.leaf);
  foliage(img, 58, 188, 8, R.leaf);
  block(img, 32, 192, 26, 20, R.pot, { top: 4 });
  for (let x = 35; x < 56; x += 4) vline(img, x, 198, 11, R.pot[1]);

  // --- rug ----------------------------------------------------------------------------------
  const rx = 96, ry = 124, rw = 160, rh = 86;
  fill(img, rx, ry, rw, rh, R.rug[0]);
  for (let y = ry + 3; y < ry + rh - 3; y++) for (let x = rx + 3; x < rx + rw - 3; x++) {
    const u = x - rx, v = y - ry;
    let c = dither(x, y, ((u * 3 + v * 5) % 7) / 18, R.rug[2], R.rug[3]);
    const dx = Math.abs(((u + 8) % 24) - 12), dy = Math.abs(((v + 8) % 24) - 12);
    if (dx + dy === 10) c = R.rug[4];             // diamond lattice
    else if (dx + dy === 9) c = R.rug[1];
    dot(img, x, y, c);
  }
  rectOutline(img, rx + 3, ry + 3, rw - 6, rh - 6, R.rug[4]);
  rectOutline(img, rx, ry, rw, rh);
  for (let x = rx + 2; x < rx + rw - 2; x += 3) { vline(img, x, ry - 3, 3, R.rug[4]); vline(img, x, ry + rh, 3, R.rug[4]); } // fringe

  // --- light: window patch, lamp glow, TV glow -------------------------------------------------
  light(img, (x, y) => (y > 96 && y < 200 && x > 26 + (y - 96) * 0.55 && x < 92 + (y - 96) * 0.55 ? 1 - (y - 96) / 120 : 0), [255, 246, 214], 0.22);
  light(img, (x, y) => { const d = Math.hypot(x - 22, (y - 100) * 1.4); return d < 46 ? (1 - d / 46) : 0; }, [255, 214, 140], 0.28);
  light(img, (x, y) => { const d = Math.hypot(x - 178, (y - 106) * 1.8); return y > 96 && d < 70 ? (1 - d / 70) : 0; }, [120, 140, 255], 0.16 + 0.03 * Math.sin(t * 0.7));
  return img;
}

// --- side table with a beer and an ashtray (a peek at the items) ----------------------------------
function sideTable(img, t) {
  ellipse(img, 266, 214, 13, 3, SHADOW);
  block(img, 254, 186, 26, 6, R.cab, { top: 3 });
  fill(img, 256, 192, 3, 20, R.cab[1]); fill(img, 275, 192, 3, 20, R.cab[1]);
  rectOutline(img, 256, 192, 3, 20); rectOutline(img, 275, 192, 3, 20);
  // beer can
  block(img, 259, 176, 7, 11, R.beer); hline(img, 260, 177, 5, R.metal[4]); fill(img, 260, 181, 5, 3, C.red);
  // ashtray + cigarette with an ember and rising smoke
  ellipse(img, 272, 186, 5, 2, C.ashDk); ellipse(img, 272, 185, 4, 1, C.ash);
  hline(img, 270, 184, 6, C.white); dot(img, 276, 184, C.ember);
  for (let k = 0; k < 5; k++) {
    const p = (t * 1.5 + k * 6) % 30;
    dot(img, 277 + Math.sin((p + k) * 0.5) * 2, 182 - p, [220, 220, 230, Math.max(0, 170 - p * 6)]);
  }
}

// --- sofa seen from behind (in front of a seated character) ---------------------------------------
function sofa(img) {
  ellipse(img, 176, 218, 74, 4, SHADOW);
  block(img, 108, 182, 136, 34, R.sofa);                 // back face
  block(img, 108, 174, 136, 10, R.sofa, { top: 4 });     // top of the backrest
  for (let x = 112; x < 240; x++) for (let y = 186; y < 212; y++) if (BAYER[y & 3][x & 3] < 3) dot(img, x, y, R.sofa[1]); // fabric texture
  for (const x of [153, 198]) { vline(img, x, 184, 28, R.sofa[0]); vline(img, x + 1, 184, 28, R.sofa[3]); }
  for (let x = 114; x < 240; x += 6) hline(img, x, 199, 3, R.sofa[0]); // stitching
  block(img, 100, 178, 14, 38, R.sofa, { top: 5 });     // arms
  block(img, 238, 178, 14, 38, R.sofa, { top: 5 });
  for (const x of [118, 230]) fill(img, x, 214, 4, 3, R.cab[0]); // feet
}

// --- timeline ------------------------------------------------------------------------------------
const STAND = { x: 164, feet: 170 };
const SIT = { x: 164, feet: 188 };
function frame(name, pos, t, seated) {
  const img = background(t);
  if (!seated) ellipse(img, pos.x + 12, pos.feet - 1, 9, 2, SHADOW);
  blit(img, SPRITES[name], pos.x, pos.feet - SPRITES[name].height);
  sofa(img);
  sideTable(img, t);
  return img;
}
const frames = [], delays = [];
let t = 0;
function hold(name, pos, beats, seated = false) {
  for (let k = 0; k < beats; k++, t++) {
    const breath = Math.floor(t / 2) % 2 === 1;
    frames.push(frame(breath ? `${name}Breath` : name, pos, t, seated));
    delays.push(170);
  }
}
hold('front', STAND, 12);
hold('right', STAND, 8);
hold('front', STAND, 4);
hold('left', STAND, 8);
hold('front', STAND, 4);
hold('back', STAND, 4);
frames.push(frame('back', { x: SIT.x, feet: 180 }, t++, true)); delays.push(110);
hold('back', SIT, 20, true);

writePng('room.png', frames[0], 3);
writePng('room-side.png', frames[14], 3);
writePng('room-seated.png', frames[frames.length - 1], 3);
writeApng('room-anim.png', frames, delays, 3);
console.log(`wrote ${frames.length} frames`);
