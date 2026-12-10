// Pixel-art sample: a 16 px-tile living room with a TV, drawn from code.
// Usage: node room.mjs <out.png> [scale]
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const W = 176;
const H = 144;
const px = new Uint8Array(W * H * 4);

const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const P = {
  ink: '#2b2233',
  wallHi: '#e4d6c3', wall: '#d4c2ab', wallLo: '#bfa98f', wallStripe: '#cbb79e',
  base: '#6b4f3a', baseHi: '#8a6a4f',
  wood1: '#b07a4f', wood2: '#a06d45', wood3: '#93623c', woodSeam: '#7a4f30',
  frame: '#f2efe9', frameLo: '#cfc8bc', glass: '#8fc7e8', glassHi: '#d4ecf7', glassLo: '#6aa6cf', sky2: '#b9def2',
  bezel: '#1d1d24', bezelHi: '#3a3a46',
  scr1: '#2f4fb8', scr2: '#4a5fd0', scr3: '#7b4fd6', mount: '#2a3a7a', mount2: '#3f4f9a', sun: '#ffd27a',
  red: '#e8434b', white: '#ffffff', green: '#59d36b',
  cabTop: '#9a6a48', cabFront: '#7a4e33', cabLo: '#5e3a26', knob: '#e0b45a',
  spk: '#34343f', spkHi: '#4a4a58', cone: '#1f1f28',
  rug: '#b5524a', rugLo: '#9a4240', rugBorder: '#e0b45a', rugBorderLo: '#c29646',
  sofaTop: '#6f93bd', sofa: '#56789f', sofaLo: '#45628a', sofaArm: '#7ea1c9',
  shadow: '#00000040',
  pot: '#c96a43', potLo: '#a5532f', leaf: '#4fa35a', leafHi: '#78c46f', leafLo: '#367a42',
  lampShade: '#f3e2b0', lampShadeLo: '#d9c48c', pole: '#4a4a58', glow: '#fff3c440',
  hair1: '#3b2a20', hair2: '#e0a23a', hair3: '#c94f7c', skin: '#e8b48f',
  console: '#26262e', consoleHi: '#3c3c48',
};
const C = Object.fromEntries(
  Object.entries(P).map(([k, v]) => [k, v.length === 9 ? [...hex(v), parseInt(v.slice(7), 16)] : [...hex(v), 255]]),
);

function set(x, y, c) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  const a = c[3] / 255;
  px[i] = Math.round(c[0] * a + px[i] * (1 - a));
  px[i + 1] = Math.round(c[1] * a + px[i + 1] * (1 - a));
  px[i + 2] = Math.round(c[2] * a + px[i + 2] * (1 - a));
  px[i + 3] = 255;
}
function rect(x, y, w, h, c) {
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) set(i, j, c);
}
function outline(x, y, w, h, c = C.ink) {
  for (let i = x; i < x + w; i++) { set(i, y, c); set(i, y + h - 1, c); }
  for (let j = y; j < y + h; j++) { set(x, j, c); set(x + w - 1, j, c); }
}
function disc(cx, cy, r, c) {
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + r * 0.6) set(cx + i, cy + j, c);
}

// --- wall (top 3 tiles) -------------------------------------------------------
rect(0, 0, W, 48, C.wall);
for (let x = 4; x < W; x += 8) rect(x, 3, 1, 40, C.wallStripe);
rect(0, 0, W, 3, C.wallLo);
rect(0, 3, W, 1, C.wallHi);
rect(0, 42, W, 2, C.baseHi);
rect(0, 44, W, 4, C.base);

// --- wooden floor -------------------------------------------------------------
const woods = [C.wood1, C.wood2, C.wood3, C.wood2];
for (let row = 0; row < 24; row++) {
  const y = 48 + row * 4;
  rect(0, y, W, 4, woods[row % 4]);
  rect(0, y + 3, W, 1, C.woodSeam);
  const offset = (row * 23) % 40;
  for (let x = offset; x < W; x += 40) rect(x, y, 1, 3, C.woodSeam);
}
rect(0, 48, W, 2, [0, 0, 0, 50]); // wall contact shadow

// --- window -------------------------------------------------------------------
rect(14, 8, 34, 28, C.frame);
rect(17, 11, 13, 22, C.glass);
rect(32, 11, 13, 22, C.glass);
rect(17, 11, 13, 6, C.sky2);
rect(32, 11, 13, 6, C.sky2);
for (let k = 0; k < 6; k++) { set(19 + k, 30 - k, C.glassHi); set(34 + k, 30 - k, C.glassHi); set(20 + k, 30 - k, C.glassHi); }
rect(17, 31, 13, 2, C.glassLo);
rect(32, 31, 13, 2, C.glassLo);
outline(14, 8, 34, 28);
rect(12, 36, 38, 3, C.frameLo);
outline(12, 36, 38, 3);

// --- TV on the wall: the screen is where the live plays -------------------------
const tx = 66, ty = 7, tw = 52, th = 31;
rect(tx, ty, tw, th, C.bezel);
rect(tx + 1, ty + 1, tw - 2, 1, C.bezelHi);
const sx = tx + 3, sy = ty + 3, sw = tw - 6, sh = th - 6;
for (let j = 0; j < sh; j++) {
  const c = j < sh * 0.35 ? C.scr1 : j < sh * 0.7 ? C.scr2 : C.scr3;
  rect(sx, sy + j, sw, 1, c);
}
disc(sx + 34, sy + 7, 3, C.sun);
for (let i = 0; i < sw; i++) {
  const h1 = Math.round(6 + 4 * Math.sin(i / 5) + 2 * Math.sin(i / 2.3));
  const h2 = Math.round(3 + 3 * Math.sin(i / 3.7 + 1));
  rect(sx + i, sy + sh - h1, 1, h1, C.mount2);
  rect(sx + i, sy + sh - h2, 1, h2, C.mount);
}
rect(sx + 2, sy + 2, 9, 4, C.red); // "AO VIVO" badge
rect(sx + 3, sy + 3, 1, 2, C.white);
rect(sx + 5, sy + 3, 5, 1, C.white);
rect(sx + 5, sy + 4, 3, 1, C.white);
for (let k = 0; k < 5; k++) set(sx + sw - 3 - k, sy + 1 + k, [255, 255, 255, 70]);
outline(tx, ty, tw, th);

// --- speakers -----------------------------------------------------------------
for (const x of [54, 122]) {
  rect(x, 24, 9, 26, C.spk);
  rect(x + 1, 25, 7, 1, C.spkHi);
  disc(x + 4, 31, 2, C.cone);
  disc(x + 4, 41, 3, C.cone);
  set(x + 3, 40, C.spkHi);
  outline(x, 24, 9, 26);
}

// --- TV cabinet + console -----------------------------------------------------
rect(62, 44, 60, 5, C.cabTop);
rect(62, 49, 60, 10, C.cabFront);
rect(62, 58, 60, 1, C.cabLo);
for (const x of [62 + 20, 62 + 40]) rect(x, 49, 1, 10, C.cabLo);
for (const x of [62 + 10, 62 + 30, 62 + 50]) rect(x - 1, 53, 3, 1, C.knob);
outline(62, 44, 60, 15);
rect(63, 59, 58, 2, [0, 0, 0, 60]);
rect(84, 40, 16, 5, C.console);
rect(85, 40, 14, 1, C.consoleHi);
set(97, 42, C.green);
outline(84, 40, 16, 5);

// --- rug ----------------------------------------------------------------------
rect(46, 70, 92, 50, C.rugBorder);
rect(49, 73, 86, 44, C.rug);
for (let i = 0; i < 86; i += 6) for (let j = 0; j < 44; j += 6) if ((i + j) % 12 === 0) rect(49 + i + 2, 73 + j + 2, 2, 2, C.rugLo);
rect(46, 118, 92, 2, C.rugBorderLo);

// --- plant (corner) -------------------------------------------------------------
rect(147, 58, 4, 2, [0, 0, 0, 60]);
disc(150, 38, 6, C.leafLo);
disc(146, 42, 5, C.leaf);
disc(154, 42, 5, C.leaf);
disc(150, 34, 4, C.leaf);
for (const [x, y] of [[147, 40], [152, 37], [150, 33], [155, 41]]) set(x, y, C.leafHi);
rect(144, 46, 12, 12, C.pot);
rect(144, 46, 12, 2, C.potLo);
rect(153, 48, 3, 10, C.potLo);
outline(144, 46, 12, 12);

// --- floor lamp ----------------------------------------------------------------
rect(20, 90, 9, 2, [0, 0, 0, 60]);
rect(23, 56, 2, 34, C.pole);
rect(19, 89, 10, 2, C.pole);
rect(18, 48, 12, 9, C.lampShade);
rect(18, 54, 12, 3, C.lampShadeLo);
outline(18, 48, 12, 9);

// --- sofa facing the TV (seen from behind) + two friends watching ----------------
rect(52, 128, 80, 3, [0, 0, 0, 70]);
for (const [x, c] of [[66, C.hair1], [92, C.hair2], [115, C.hair3]]) {
  disc(x, 99, 5, C.skin);
  disc(x, 98, 5, c);
  rect(x - 4, 101, 9, 2, c);
}
rect(52, 102, 80, 6, C.sofaTop);
rect(52, 108, 80, 18, C.sofa);
rect(52, 124, 80, 2, C.sofaLo);
rect(52, 98, 9, 28, C.sofaArm);
rect(123, 98, 9, 28, C.sofaArm);
rect(52, 98, 9, 3, C.sofaTop);
rect(123, 98, 9, 3, C.sofaTop);
for (const x of [79, 105]) rect(x, 109, 1, 15, C.sofaLo);
outline(52, 98, 80, 28);
outline(52, 98, 9, 28);
outline(123, 98, 9, 28);

// --- PNG ------------------------------------------------------------------------
const out = process.argv[2] ?? 'room.png';
const scale = Number(process.argv[3] ?? 6);
const OW = W * scale, OH = H * scale;
const raw = Buffer.alloc((OW * 4 + 1) * OH);
for (let y = 0; y < OH; y++) {
  raw[y * (OW * 4 + 1)] = 0;
  for (let x = 0; x < OW; x++) {
    const si = (Math.floor(y / scale) * W + Math.floor(x / scale)) * 4;
    const di = y * (OW * 4 + 1) + 1 + x * 4;
    raw[di] = px[si]; raw[di + 1] = px[si + 1]; raw[di + 2] = px[si + 2]; raw[di + 3] = 255;
  }
}
const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(OW, 0); ihdr.writeUInt32BE(OH, 4); ihdr[8] = 8; ihdr[9] = 6;
writeFileSync(out, Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
]));
console.log(`wrote ${out} (${OW}x${OH})`);
