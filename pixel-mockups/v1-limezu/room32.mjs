// The living room at 32 px tiles (same layout as room.mjs, 1 px outlines), with the comrade
// standing alone in front of the sofa, facing the camera.
// Usage: node room32.mjs <out.png> [scale]
import { writePng } from '../png.mjs';
import { sprite as comrade } from './comrade.mjs';

const K = 2; // room units → pixels (the layout was drawn on a 16 px grid)
const W = 176 * K;
const H = 144 * K;
const px = new Uint8Array(W * H * 4);

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const P = {
  ink: '#2b2233',
  wallHi: '#e4d6c3', wall: '#d4c2ab', wallLo: '#bfa98f', wallStripe: '#cbb79e', wallDot: '#c4ae94',
  base: '#6b4f3a', baseHi: '#8a6a4f', baseLo: '#53392a',
  wood1: '#b07a4f', wood2: '#a06d45', wood3: '#93623c', woodSeam: '#6f4529', woodGrain: '#bd8a5d',
  frame: '#f2efe9', frameLo: '#cfc8bc', glass: '#8fc7e8', glassHi: '#d4ecf7', glassLo: '#6aa6cf', sky2: '#b9def2',
  cloud: '#ffffff',
  bezel: '#1d1d24', bezelHi: '#3a3a46',
  scr1: '#2f4fb8', scr2: '#4a5fd0', scr3: '#7b4fd6', mount: '#2a3a7a', mount2: '#3f4f9a', sun: '#ffd27a',
  red: '#e8434b', white: '#ffffff', green: '#59d36b',
  cabTop: '#9a6a48', cabFront: '#7a4e33', cabLo: '#5e3a26', knob: '#e0b45a',
  spk: '#34343f', spkHi: '#4a4a58', cone: '#1f1f28', coneHi: '#5a5a6a',
  rug: '#b5524a', rugLo: '#9a4240', rugHi: '#c96a5e', rugBorder: '#e0b45a', rugBorderLo: '#c29646',
  sofaTop: '#6f93bd', sofa: '#56789f', sofaLo: '#45628a', sofaArm: '#7ea1c9', sofaSeam: '#3b5578',
  pot: '#c96a43', potLo: '#a5532f', potHi: '#e08a5f', leaf: '#4fa35a', leafHi: '#78c46f', leafLo: '#367a42',
  lampShade: '#f3e2b0', lampShadeLo: '#d9c48c', pole: '#4a4a58',
  console: '#26262e', consoleHi: '#3c3c48',
};
const C = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, [...hex(v), 255]]));
const shade = (a) => [0, 0, 0, a];

function dot(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  const a = c[3] / 255;
  px[i] = Math.round(c[0] * a + px[i] * (1 - a));
  px[i + 1] = Math.round(c[1] * a + px[i + 1] * (1 - a));
  px[i + 2] = Math.round(c[2] * a + px[i + 2] * (1 - a));
  px[i + 3] = 255;
}
/** Fill in pixels. */
function fill(x, y, w, h, c) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) dot(i, j, c);
}
/** Fill in room units. */
const rect = (x, y, w, h, c) => fill(x * K, y * K, w * K, h * K, c);
/** 1 px outline around a room-unit rectangle. */
function outline(x, y, w, h, c = C.ink) {
  const X = x * K, Y = y * K, Wd = w * K, Ht = h * K;
  fill(X, Y, Wd, 1, c); fill(X, Y + Ht - 1, Wd, 1, c);
  fill(X, Y, 1, Ht, c); fill(X + Wd - 1, Y, 1, Ht, c);
}
/** Disc in room units (center and radius), drawn at full resolution. */
function disc(cx, cy, r, c) {
  const X = cx * K + K / 2, Y = cy * K + K / 2, R = r * K;
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) if (i * i + j * j <= R * R + R * 0.5) dot(Math.floor(X + i), Math.floor(Y + j), c);
}
function blit(img, x, y) {
  for (let j = 0; j < img.height; j++)
    for (let i = 0; i < img.width; i++) {
      const o = (j * img.width + i) * 4;
      if (img.data[o + 3] > 0) dot(x + i, y + j, [img.data[o], img.data[o + 1], img.data[o + 2], img.data[o + 3]]);
    }
}

// --- wall --------------------------------------------------------------------------
rect(0, 0, 176, 48, C.wall);
for (let x = 7; x < W; x += 16) fill(x, 7, 1, 76, C.wallStripe);
for (let x = 15; x < W; x += 16) for (let y = 12; y < 80; y += 8) dot(x, y, C.wallDot);
fill(0, 0, W, 6, C.wallLo);
fill(0, 6, W, 1, C.wallHi);
fill(0, 83, W, 1, C.baseHi);
fill(0, 84, W, 2, C.baseHi);
fill(0, 86, W, 9, C.base);
fill(0, 95, W, 1, C.baseLo);

// --- floor: 8 px planks, 1 px seams, a little grain ------------------------------------
const woods = [C.wood1, C.wood2, C.wood3, C.wood2];
let seed = 7;
const rand = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
for (let row = 0; row * 8 < H - 96; row++) {
  const y = 96 + row * 8;
  fill(0, y, W, 8, woods[row % 4]);
  fill(0, y + 7, W, 1, C.woodSeam);
  const offset = (row * 46) % 80;
  for (let x = offset; x < W; x += 80) fill(x, y, 1, 7, C.woodSeam);
  for (let k = 0; k < 18; k++) fill(Math.floor(rand() * W), y + 1 + Math.floor(rand() * 5), 2 + Math.floor(rand() * 5), 1, C.woodGrain);
}
fill(0, 96, W, 3, shade(55));

// --- window --------------------------------------------------------------------------
rect(14, 8, 34, 28, C.frame);
rect(17, 11, 13, 22, C.glass);
rect(32, 11, 13, 22, C.glass);
rect(17, 11, 13, 7, C.sky2);
rect(32, 11, 13, 7, C.sky2);
disc(22, 15, 2, C.cloud); disc(25, 15, 2, C.cloud); fill(42, 32, 14, 3, C.cloud);
for (let k = 0; k < 12; k++) for (const x0 of [40, 70]) { dot(x0 + k, 60 - k, C.glassHi); dot(x0 + k + 1, 60 - k, C.glassHi); dot(x0 + k + 4, 60 - k, C.glassHi); }
rect(17, 31, 13, 2, C.glassLo);
rect(32, 31, 13, 2, C.glassLo);
outline(14, 8, 34, 28);
outline(17, 11, 13, 22, C.frameLo);
outline(32, 11, 13, 22, C.frameLo);
rect(12, 36, 38, 3, C.frameLo);
fill(24, 72, 76, 1, C.frame);
outline(12, 36, 38, 3);

// --- TV on the wall: the screen is where the live plays ---------------------------------
const tx = 66, ty = 7, tw = 52, th = 31;
rect(tx, ty, tw, th, C.bezel);
fill(tx * K + 1, ty * K + 1, tw * K - 2, 1, C.bezelHi);
const sx = (tx + 3) * K, sy = (ty + 3) * K, sw = (tw - 6) * K, sh = (th - 6) * K;
for (let j = 0; j < sh; j++) fill(sx, sy + j, sw, 1, j < sh * 0.35 ? C.scr1 : j < sh * 0.7 ? C.scr2 : C.scr3);
for (let j = 0; j < sh; j += 3) for (let i = (j * 7) % 11; i < sw; i += 23) dot(sx + i, sy + j, [255, 255, 255, 25]);
disc(tx + 3 + 34, ty + 3 + 7, 3, C.sun);
for (let i = 0; i < sw; i++) {
  const h1 = Math.round(12 + 8 * Math.sin(i / 10) + 4 * Math.sin(i / 4.6));
  const h2 = Math.round(6 + 6 * Math.sin(i / 7.4 + 1));
  fill(sx + i, sy + sh - h1, 1, h1, C.mount2);
  fill(sx + i, sy + sh - h2, 1, h2, C.mount);
}
// "AO VIVO" badge: a red pill with a white dot and a white bar.
fill(sx + 4, sy + 4, 22, 9, C.red);
disc(tx + 3 + 4, ty + 3 + 4, 1, C.white);
fill(sx + 12, sy + 7, 11, 1, C.white); fill(sx + 12, sy + 9, 8, 1, C.white);
for (let k = 0; k < 10; k++) dot(sx + sw - 6 - k, sy + 2 + k, [255, 255, 255, 60]);
outline(tx, ty, tw, th);
fill((tx + 3) * K - 1, (ty + 3) * K - 1, sw + 2, 1, C.ink);

// --- speakers -----------------------------------------------------------------------
for (const x of [54, 122]) {
  rect(x, 24, 9, 26, C.spk);
  fill(x * K + 1, 24 * K + 1, 9 * K - 2, 1, C.spkHi);
  disc(x + 4, 31, 2, C.cone); dot(x * K + 7, 30 * K + 1, C.coneHi);
  disc(x + 4, 41, 3, C.cone); dot(x * K + 6, 39 * K + 1, C.coneHi);
  outline(x, 24, 9, 26);
}

// --- TV cabinet + console ---------------------------------------------------------------
rect(62, 44, 60, 5, C.cabTop);
fill(62 * K + 1, 44 * K + 1, 60 * K - 2, 1, [255, 255, 255, 40]);
rect(62, 49, 60, 10, C.cabFront);
rect(62, 58, 60, 1, C.cabLo);
for (const x of [82, 102]) fill(x * K, 49 * K, 1, 10 * K, C.cabLo);
for (const x of [72, 92, 112]) fill(x * K - 3, 53 * K, 7, 2, C.knob);
outline(62, 44, 60, 15);
fill(63 * K, 59 * K, 58 * K, 4, shade(70));
rect(84, 40, 16, 5, C.console);
fill(84 * K + 1, 40 * K + 1, 16 * K - 2, 1, C.consoleHi);
fill(97 * K, 42 * K, 2, 2, C.green);
outline(84, 40, 16, 5);

// --- rug ----------------------------------------------------------------------------
rect(46, 70, 92, 50, C.rugBorder);
rect(49, 73, 86, 44, C.rug);
for (let i = 0; i < 86 * K; i += 12) for (let j = 0; j < 44 * K; j += 12) {
  if ((i + j) % 24 !== 0) continue;
  const x = 49 * K + i + 4, y = 73 * K + j + 4;
  fill(x + 1, y, 2, 4, C.rugLo); fill(x, y + 1, 4, 2, C.rugLo); dot(x + 1, y + 1, C.rugHi);
}
fill(46 * K, 118 * K, 92 * K, 4, C.rugBorderLo);
for (let x = 46 * K + 2; x < 138 * K; x += 6) fill(x, 120 * K, 2, 3, C.rugBorder); // fringe

// --- plant (corner) -------------------------------------------------------------------
fill(146 * K, 58 * K, 12 * K, 4, shade(60));
disc(150, 38, 6, C.leafLo);
disc(146, 42, 5, C.leaf);
disc(154, 42, 5, C.leaf);
disc(150, 34, 4, C.leaf);
for (const [x, y] of [[147, 40], [152, 37], [150, 33], [155, 41], [145, 43], [149, 30]]) fill(x * K, y * K, 2, 2, C.leafHi);
rect(144, 46, 12, 12, C.pot);
rect(144, 46, 12, 2, C.potLo);
rect(153, 48, 3, 10, C.potLo);
fill(146 * K, 49 * K, 2, 14, C.potHi);
outline(144, 46, 12, 12);

// --- floor lamp ------------------------------------------------------------------------
fill(19 * K, 90 * K, 11 * K, 4, shade(60));
rect(23, 56, 2, 34, C.pole);
rect(19, 89, 10, 2, C.pole);
rect(18, 48, 12, 9, C.lampShade);
rect(18, 54, 12, 3, C.lampShadeLo);
outline(18, 48, 12, 9);

// --- the comrade, alone on the rug, facing the camera ----------------------------
const footY = 95 * K; // bottom of the sprite: standing on the rug, between the TV and the sofa
const cx = 92 * K;
for (let i = -9; i <= 9; i++) for (let j = -2; j <= 2; j++) if ((i * i) / 81 + (j * j) / 4 <= 1) dot(cx + i, footY - 2 + j, shade(70));
blit(comrade, cx - comrade.width / 2, footY - comrade.height);

// --- sofa facing the TV (seen from behind) ------------------------------------------------
fill(52 * K, 126 * K, 80 * K, 6, shade(70));
rect(52, 102, 80, 6, C.sofaTop);
rect(52, 108, 80, 18, C.sofa);
rect(52, 124, 80, 2, C.sofaLo);
rect(52, 98, 9, 28, C.sofaArm);
rect(123, 98, 9, 28, C.sofaArm);
rect(52, 98, 9, 3, C.sofaTop);
rect(123, 98, 9, 3, C.sofaTop);
for (const x of [79, 105]) fill(x * K, 109 * K, 1, 15 * K, C.sofaSeam);
for (let x = 62 * K; x < 122 * K; x += 7) fill(x, 115 * K, 3, 1, C.sofaSeam); // stitching
outline(52, 98, 80, 28);
outline(52, 98, 9, 28);
outline(123, 98, 9, 28);

writePng(process.argv[2] ?? 'room32.png', { width: W, height: H, data: px }, Number(process.argv[3] ?? 3));
console.log(`wrote room32 (${W}x${H})`);
