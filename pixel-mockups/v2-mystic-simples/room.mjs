// Modern living room in a Mystic-Woods-like style (16 px tiles, black outlines, earthy palette),
// with the comrade animated: breathing, turning left/right, turning around and sitting on the sofa.
// Usage: node room.mjs  → room.png (still), room-anim.png (APNG)
import { writeApng, writePng } from '../png.mjs';
import { SPRITES } from './comrade.mjs';

const W = 176, H = 144;
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
const C = Object.fromEntries(Object.entries({
  O: '#000000',
  ceil: '#3a2c2a', wall: '#c9b79a', wallHi: '#d9caae', wallLo: '#b09c7e', wainHi: '#9a6c4a', wain: '#7d553a', wainLo: '#5c3d29',
  floor1: '#755338', floor2: '#6a4a31', seam: '#503625', floorHi: '#86613f',
  frame: '#e6e0d4', frameLo: '#bdb5a6', glass: '#7fb3d5', glassHi: '#c6e2f2', glassLo: '#5d93bb',
  bezel: '#26262e', bezelHi: '#3c3c48',
  scr1: '#3654b5', scr2: '#5068cc', scr3: '#7a52c9', mt1: '#273777', mt2: '#3b4c96', sun: '#ffd27a',
  red: '#e8434b', white: '#ffffff', green: '#59d36b',
  cabTop: '#a0704c', cabFront: '#7d553a', cabLo: '#5c3d29', knob: '#e0b45a',
  spk: '#2e2e38', spkHi: '#454552', cone: '#16161c',
  rug: '#3f7f86', rugLo: '#336a70', rugHi: '#e8dcc0', rugEdge: '#2b5a5f',
  sofa: '#c98a2e', sofaHi: '#e3a94b', sofaLo: '#a06a1f', sofaDk: '#7e5217',
  pot: '#e8e2d6', potLo: '#bdb5a6', leaf: '#3f8f4a', leafHi: '#6cbf5f', leafLo: '#2b6a35',
  lamp: '#f3e2b0', lampLo: '#d4bd85', pole: '#2e2e38',
  console: '#1f1f27', consoleHi: '#363642',
  shadow: '#000000',
}).map(([k, v]) => [k, hex(v)]));
const SHADOW = [0, 0, 0, 70];

const blank = () => ({ width: W, height: H, data: new Uint8Array(W * H * 4) });

function dot(img, x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4, a = c[3] / 255, d = img.data;
  d[i] = Math.round(c[0] * a + d[i] * (1 - a));
  d[i + 1] = Math.round(c[1] * a + d[i + 1] * (1 - a));
  d[i + 2] = Math.round(c[2] * a + d[i + 2] * (1 - a));
  d[i + 3] = Math.max(d[i + 3], Math.round(c[3]));
}
const fill = (img, x, y, w, h, c) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) dot(img, i, j, c); };
function box(img, x, y, w, h, c) {
  fill(img, x, y, w, h, c);
  fill(img, x, y, w, 1, C.O); fill(img, x, y + h - 1, w, 1, C.O);
  fill(img, x, y, 1, h, C.O); fill(img, x + w - 1, y, 1, h, C.O);
}
function ellipse(img, cx, cy, rx, ry, c) {
  for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) if ((i * i) / (rx * rx) + (j * j) / (ry * ry) <= 1) dot(img, cx + i, cy + j, c);
}
function blob(img, cx, cy, r, c, edge) {
  // leafy circle with a black rim (outline only where nothing else is drawn later)
  for (let j = -r - 1; j <= r + 1; j++) for (let i = -r - 1; i <= r + 1; i++) {
    const d = i * i + j * j;
    if (d <= r * r) dot(img, cx + i, cy + j, c);
    else if (edge && d <= (r + 1) * (r + 1)) dot(img, cx + i, cy + j, C.O);
  }
}
function blit(img, spr, x, y) {
  for (let j = 0; j < spr.height; j++) for (let i = 0; i < spr.width; i++) {
    const o = (j * spr.width + i) * 4;
    if (spr.data[o + 3]) dot(img, x + i, y + j, [spr.data[o], spr.data[o + 1], spr.data[o + 2], 255]);
  }
}

// --- background (everything behind the character) -------------------------------------------
function background(liveDot) {
  const img = blank();
  // wall
  fill(img, 0, 0, W, 4, C.ceil);
  fill(img, 0, 4, W, 36, C.wall);
  fill(img, 0, 4, W, 1, C.wallHi);
  for (let x = 8; x < W; x += 16) fill(img, x, 5, 1, 22, C.wallLo);
  fill(img, 0, 27, W, 1, C.O);
  fill(img, 0, 28, W, 2, C.wainHi);
  fill(img, 0, 30, W, 9, C.wain);
  for (let x = 0; x < W; x += 22) fill(img, x, 30, 1, 9, C.wainLo);
  fill(img, 0, 39, W, 1, C.O);
  // floor: 8 px planks, staggered seams
  for (let row = 0; row * 8 < H - 40; row++) {
    const y = 40 + row * 8;
    fill(img, 0, y, W, 8, row % 2 ? C.floor2 : C.floor1);
    fill(img, 0, y, W, 1, C.floorHi);
    fill(img, 0, y + 7, W, 1, C.seam);
    for (let x = (row * 27) % 48; x < W; x += 48) fill(img, x, y + 1, 1, 6, C.seam);
  }
  fill(img, 0, 40, W, 2, SHADOW);

  // window with blinds and a small plant on the sill
  box(img, 12, 6, 32, 20, C.frame);
  fill(img, 14, 8, 28, 16, C.glass);
  for (let k = 0; k < 7; k++) { dot(img, 18 + k, 21 - k, C.glassHi); dot(img, 19 + k, 21 - k, C.glassHi); dot(img, 31 + k, 21 - k, C.glassHi); }
  fill(img, 27, 8, 2, 16, C.frame);
  for (let y = 9; y < 15; y += 2) fill(img, 14, y, 28, 1, C.frameLo); // blinds pulled half-way
  fill(img, 14, 15, 28, 1, C.frame);
  box(img, 10, 25, 36, 3, C.frameLo);
  box(img, 34, 20, 6, 5, C.pot);
  blob(img, 37, 18, 2, C.leaf, true); dot(img, 36, 17, C.leafHi);

  // TV on the wall (the live plays here)
  box(img, 66, 5, 46, 25, C.bezel);
  fill(img, 67, 6, 44, 1, C.bezelHi);
  const sx = 69, sy = 8, sw = 40, sh = 19;
  for (let j = 0; j < sh; j++) fill(img, sx, sy + j, sw, 1, j < 7 ? C.scr1 : j < 13 ? C.scr2 : C.scr3);
  ellipse(img, sx + 29, sy + 5, 2, 2, C.sun);
  for (let i = 0; i < sw; i++) {
    const h1 = Math.round(6 + 3 * Math.sin(i / 4) + 1.5 * Math.sin(i / 1.7));
    const h2 = Math.round(3 + 2 * Math.sin(i / 3 + 1));
    fill(img, sx + i, sy + sh - h1, 1, h1, C.mt2);
    fill(img, sx + i, sy + sh - h2, 1, h2, C.mt1);
  }
  fill(img, sx + 2, sy + 2, 9, 4, C.red); // "AO VIVO" badge
  if (liveDot) fill(img, sx + 3, sy + 3, 2, 2, C.white);
  fill(img, sx + 6, sy + 3, 4, 1, C.white); fill(img, sx + 6, sy + 4, 3, 1, C.white);
  for (let k = 0; k < 5; k++) dot(img, sx + sw - 3 - k, sy + 1 + k, [255, 255, 255, 70]);

  // speakers
  for (const x of [56, 114]) {
    fill(img, x + 1, 42, 8, 2, SHADOW);
    box(img, x, 22, 8, 21, C.spk);
    fill(img, x + 1, 23, 6, 1, C.spkHi);
    ellipse(img, x + 4, 28, 2, 2, C.cone);
    ellipse(img, x + 4, 36, 2, 3, C.cone);
  }
  // TV cabinet + console
  fill(img, 67, 45, 46, 3, SHADOW);
  box(img, 66, 32, 48, 5, C.cabTop);
  fill(img, 67, 33, 46, 1, [255, 255, 255, 45]);
  box(img, 66, 36, 48, 10, C.cabFront);
  for (const x of [82, 98]) fill(img, x, 37, 1, 8, C.cabLo);
  for (const x of [73, 89, 105]) fill(img, x, 40, 3, 1, C.knob);
  box(img, 84, 29, 12, 4, C.console);
  fill(img, 85, 30, 10, 1, C.consoleHi);
  dot(img, 93, 31, C.green);

  // floor lamp
  ellipse(img, 22, 85, 6, 2, SHADOW);
  fill(img, 21, 52, 2, 33, C.pole);
  fill(img, 17, 84, 10, 2, C.pole);
  box(img, 15, 44, 14, 10, C.lamp);
  fill(img, 16, 50, 12, 3, C.lampLo);

  // plant in the corner (monstera-ish)
  ellipse(img, 150, 66, 8, 2, SHADOW);
  blob(img, 150, 46, 7, C.leafLo, true);
  blob(img, 145, 50, 5, C.leaf, false);
  blob(img, 155, 50, 5, C.leaf, false);
  blob(img, 150, 42, 4, C.leaf, false);
  for (const [x, y] of [[144, 48], [153, 46], [149, 40], [157, 51], [147, 53]]) { dot(img, x, y, C.leafHi); dot(img, x + 1, y, C.leafHi); }
  box(img, 143, 54, 14, 12, C.pot);
  fill(img, 144, 55, 12, 2, C.potLo);
  fill(img, 153, 57, 3, 8, C.potLo);

  // rug (geometric, modern)
  box(img, 54, 60, 72, 48, C.rugEdge);
  fill(img, 56, 62, 68, 44, C.rug);
  for (let i = 0; i < 68; i += 8) for (let j = 0; j < 44; j += 8) {
    if (((i + j) / 8) % 2) continue;
    const x = 56 + i + 3, y = 62 + j + 3;
    dot(img, x, y - 1, C.rugHi); dot(img, x - 1, y, C.rugHi); dot(img, x + 1, y, C.rugHi); dot(img, x, y + 1, C.rugHi);
  }
  fill(img, 56, 62, 68, 1, C.rugLo);
  return img;
}

// --- foreground (in front of a seated character): the sofa seen from behind ----------------------
function sofa(img) {
  ellipse(img, 90, 118, 32, 3, SHADOW);
  box(img, 60, 96, 60, 21, C.sofa);         // back face
  box(img, 60, 92, 60, 6, C.sofaHi);        // top of the backrest
  box(img, 56, 94, 8, 23, C.sofaLo);        // arms
  box(img, 116, 94, 8, 23, C.sofaLo);
  fill(img, 57, 95, 6, 1, C.sofaHi);
  fill(img, 117, 95, 6, 1, C.sofaHi);
  fill(img, 61, 113, 58, 3, C.sofaLo);
  for (const x of [80, 100]) fill(img, x, 98, 1, 15, C.sofaDk);
  for (let x = 63; x < 118; x += 5) dot(img, x, 104, C.sofaDk); // stitching
}

// --- the scene timeline ---------------------------------------------------------------------
const STAND = { x: 82, feet: 88 }; // on the rug, between the TV and the sofa
const SIT = { x: 82, feet: 100 };  // on the seat: the backrest hides him below the shoulders

function frame(spriteName, pos, liveDot, seated) {
  const img = background(liveDot);
  const spr = SPRITES[spriteName];
  if (!seated) ellipse(img, pos.x + 8, pos.feet - 1, 6, 2, SHADOW);
  blit(img, spr, pos.x, pos.feet - spr.height);
  sofa(img); // drawn last: when seated, the backrest hides him below the shoulders
  return img;
}

const frames = [], delays = [];
let t = 0;
function hold(name, pos, beats, seated = false, ms = 180) {
  for (let k = 0; k < beats; k++) {
    const breath = Math.floor(t / 2) % 2 === 1; // 2 frames up, 2 down
    frames.push(frame(breath ? `${name}Breath` : name, pos, Math.floor(t / 3) % 2 === 0, seated));
    delays.push(ms);
    t++;
  }
}
hold('front', STAND, 12);
hold('right', STAND, 8);
hold('front', STAND, 4);
hold('left', STAND, 8);
hold('front', STAND, 4);
hold('back', STAND, 4);
// hop onto the seat: halfway, then seated
frames.push(frame('back', { x: SIT.x, feet: 94 }, true, true)); delays.push(120); t++;
hold('back', SIT, 16, true);

writePng('room.png', frames[0], 4);
writeApng('room-anim.png', frames, delays, 4);
writePng('room-seated.png', frames[frames.length - 1], 4);
writePng('room-side.png', frames[13], 4);
console.log(`wrote ${frames.length} frames`);
