// Sala de TV: a cozy dark "cinema" living room. Big wall TV showing PIXELIZED thumbnails of the lives
// being watched (posterized + ordered-dithered), sound bar, console, sofa + armchair seen from behind,
// coffee table with the remote, rug, lamp, shelves, plants, posters and the wall speaker.
import { INK, SHADOW, block, blit, createBuffer, createRand, dither, dot, ellipse, fill, flipX, foliage, hex, hline, light, line, rectOutline, toCanvas, tone, vline, BAYER } from '../../gfx/draw.js';
import { RAMPS, rampFrom } from '../../gfx/palette.js';
import { CAP, backWall, caps, floor, shellSolids, speakerProp } from '../roomkit.js';
import { openRemote, openTvFullscreen } from '../../ui/tvFullscreen.js';
import { ensureCss } from '../../engine/ui.js';
import { bongProp, installBong, drawBongDynamic } from '../props/bong.js';
import { drawLightPatch, drawWindowFrame, drawWindowView, makeLightPatch } from '../props/window.js';

const W = 448, H = 320;
const DOOR = { x: 192, w: 64 };
/** The TV screen, room-local px. */
export const SCREEN = { x: 164, y: 11, w: 120, h: 68 };

// ------------------------------------------------------------------------------------------------
// micro 3x5 font (uppercase, digits) for the screen overlays
const GLYPHS = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111',
  F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010',
  K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '110101101101101', O: '010101101101010',
  P: '110101110100100', Q: '010101101111011', R: '110101110101101', S: '011100010001110', T: '111010010010010',
  U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010',
  Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110',
  4: '101101111001001', 5: '111100110001110', 6: '011100111101111', 7: '111001010010010', 8: '111101111101111',
  9: '111101111001110', _: '000000000000111', '.': '000000000000010', '-': '000000111000000', '!': '010010010000010',
};
const norm = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
export const textWidth = (s, scale = 1) => norm(s).length * 4 * scale - scale;
export function drawText(buf, str, x, y, c, scale = 1) {
  let cx = x;
  for (const ch of norm(str)) {
    const g = GLYPHS[ch];
    if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') fill(buf, cx + (i % 3) * scale, y + Math.floor(i / 3) * scale, scale, scale, c);
    cx += 4 * scale;
  }
}

// ------------------------------------------------------------------------------------------------
// The screen renderer: pure (buffers only) so Node previews can run it with fake sources.
const LEVELS = 5;
const RED = [226, 54, 62, 255], RED_DK = [150, 26, 36, 255], WHITE = [255, 255, 255, 255];
const hash2 = (x, y, n) => { const s = Math.sin(x * 12.9898 + y * 78.233 + n * 37.719) * 43758.5453; return s - Math.floor(s); };

/** Pixelizes `src` ({width,height,data}) into the cell (cx,cy,cw,ch) of buf: box-downscale, then 5-level posterize with Bayer dither. */
function pixelize(buf, src, cx, cy, cw, ch, fit) {
  let dx = cx, dy = cy, dw = cw, dh = ch;
  let u0 = 0, v0 = 0, u1 = src.width, v1 = src.height;
  const sa = src.width / src.height;
  if (fit === 'contain') {
    if (cw / ch > sa) { dw = Math.round(ch * sa); dx = cx + Math.floor((cw - dw) / 2); }
    else { dh = Math.round(cw / sa); dy = cy + Math.floor((ch - dh) / 2); }
    fill(buf, cx, cy, cw, ch, [10, 8, 14, 255]);
  } else if (cw / ch < sa) { const nw = src.height * (cw / ch); u0 = (src.width - nw) / 2; u1 = u0 + nw; }
  else { const nh = src.width / (cw / ch); v0 = (src.height - nh) / 2; v1 = v0 + nh; }
  const stepX = (u1 - u0) / dw, stepY = (v1 - v0) / dh;
  const S = src.data, sw = src.width;
  const max = LEVELS - 1;
  for (let py = 0; py < dh; py++) {
    for (let px = 0; px < dw; px++) {
      let r = 0, g = 0, b = 0;
      for (let k = 0; k < 4; k++) { // 2x2 taps inside the source block
        const sx = Math.min(src.width - 1, Math.floor(u0 + (px + 0.25 + (k & 1) * 0.5) * stepX));
        const sy = Math.min(src.height - 1, Math.floor(v0 + (py + 0.25 + (k >> 1) * 0.5) * stepY));
        const o = (sy * sw + sx) * 4;
        r += S[o]; g += S[o + 1]; b += S[o + 2];
      }
      const th = (BAYER[(dy + py) & 3][(dx + px) & 3] + 0.5) / 16;
      const q = (v) => { const s = (v / 4 / 255) * max; const b0 = Math.floor(s); return Math.round(((s - b0) > th ? b0 + 1 : b0) * 255 / max); };
      const i = ((dy + py) * buf.width + dx + px) * 4;
      buf.data[i] = q(r); buf.data[i + 1] = q(g); buf.data[i + 2] = q(b); buf.data[i + 3] = 255;
    }
  }
  return { x: dx, y: dy, w: dw, h: dh };
}

function overlay(buf, area, s, t, big) {
  const bx = area.x + 2, by = area.y + 2;
  const bw = textWidth('AO VIVO') + 9;
  fill(buf, bx, by, bw, 7, RED); hline(buf, bx, by + 6, bw, RED_DK);
  if (Math.floor(t) % 2 === 0) fill(buf, bx + 2, by + 2, 3, 3, WHITE);
  else fill(buf, bx + 2, by + 2, 3, 3, [255, 190, 190, 255]);
  drawText(buf, 'AO VIVO', bx + 7, by + 1, WHITE);
  // nickname strip
  const name = s.user;
  const nw = Math.min(textWidth(name) + 4, area.w - 4);
  fill(buf, area.x + 2, area.y + area.h - 9, nw, 7, [10, 8, 14, 200]);
  drawText(buf, name.slice(0, Math.floor((nw - 3) / 4)), area.x + 4, area.y + area.h - 8, [255, 233, 160, 255]);
  if (big) drawText(buf, s.title, area.x + area.w - textWidth(s.title) - 3, area.y + 3, [255, 255, 255, 220]);
}

/**
 * Draws the whole TV picture into `buf` (SCREEN.w x SCREEN.h). `sources` = up to 4 of
 * { pixels() | pixels: {width,height,data}, title, user }. Returns the average color [r,g,b] for the glow.
 */
export function drawScreen(buf, sources, t) {
  const w = buf.width, h = buf.height;
  const out = [60, 80, 160];
  const px = (s) => (typeof s.pixels === 'function' ? s.pixels() : s.pixels);
  const n = Math.min(4, sources.length);
  if (n === 0) {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const band = Math.exp(-Math.pow(((y + t * 22) % (h + 30)) - 15, 2) / 40);
      let v = hash2(x, y, Math.floor(t * 14));
      v = v * 0.5 + band * 0.25;
      const k = Math.round(v * 4) / 4;
      const c = dither(x, y, k, [20, 24, 40, 255], [150, 165, 215, 255]);
      const i = (y * w + x) * 4; buf.data[i] = c[0]; buf.data[i + 1] = c[1]; buf.data[i + 2] = c[2]; buf.data[i + 3] = 255;
    }
    const tx = Math.round((w - textWidth('NENHUMA LIVE', 2)) / 2);
    fill(buf, tx - 5, 22, textWidth('NENHUMA LIVE', 2) + 10, 27, [12, 10, 20, 235]);
    rectOutline(buf, tx - 5, 22, textWidth('NENHUMA LIVE', 2) + 10, 27, [90, 100, 160, 255]);
    drawText(buf, 'NENHUMA LIVE', tx, 26, [235, 240, 255, 255], 2);
    const s2 = 'USE O CONTROLE REMOTO';
    drawText(buf, s2, Math.round((w - textWidth(s2)) / 2), 40, [150, 165, 215, 255]);
    return [70, 90, 150];
  }
  let cells;
  if (n === 1) cells = [[0, 0, w, h, 'cover']];
  else if (n === 2) cells = [[0, 0, w / 2 - 1, h, 'contain'], [w / 2 + 1, 0, w / 2 - 1, h, 'contain']];
  else {
    const cw = w / 2 - 1, ch = h / 2 - 1;
    cells = [[0, 0, cw, ch, 'cover'], [w / 2 + 1, 0, cw, ch, 'cover'], [0, h / 2 + 1, cw, ch, 'cover'], [w / 2 + 1, h / 2 + 1, cw, ch, 'cover']];
  }
  fill(buf, 0, 0, w, h, [10, 8, 14, 255]);
  for (let i = 0; i < n; i++) {
    const [cx, cy, cw, ch, fit] = cells[i].map((v, k) => (k < 4 ? Math.round(v) : v));
    const area = pixelize(buf, px(sources[i]), cx, cy, cw, ch, fit);
    overlay(buf, n === 2 ? { x: cx, y: cy + 2, w: cw, h: ch - 4 } : area, sources[i], t, n === 1);
  }
  if (n === 3) { // the empty 4th cell: a dim standby tile
    const cw = Math.round(w / 2 - 1), ch = Math.round(h / 2 - 1), cx = Math.round(w / 2 + 1), cy = Math.round(h / 2 + 1);
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) dot(buf, cx + x, cy + y, dither(x, y, 0.18, [14, 12, 24, 255], [26, 24, 44, 255]));
    drawText(buf, '+', cx + Math.round(cw / 2) - 1, cy + Math.round(ch / 2) - 2, [90, 90, 130, 255]);
  }
  // gloss and faint scanlines
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; buf.data[i] *= 0.9; buf.data[i + 1] *= 0.9; buf.data[i + 2] *= 0.9; }
  for (let k = 0; k < 14; k++) { dot(buf, w - 6 - k, 1 + k, [255, 255, 255, 38]); dot(buf, w - 9 - k, 1 + k, [255, 255, 255, 20]); }
  // average color (every 7th pixel) for the glow
  let r = 0, g = 0, b = 0, c = 0;
  for (let i = 0; i < buf.data.length; i += 28) { r += buf.data[i]; g += buf.data[i + 1]; b += buf.data[i + 2]; c++; }
  out[0] = r / c; out[1] = g / c; out[2] = b / c;
  return out;
}

// ------------------------------------------------------------------------------------------------
// static art
const SOFA = rampFrom('#c2662d');
const CHAIR = rampFrom('#3f8479');
const sprite = (w, h, fn) => { const b = createBuffer(w, h); fn(b); return b; };
const blank = createBuffer(1, 1);

function bookshelf(buf, x, y, w, h) {
  const rand = createRand(31);
  block(buf, x, y, w, h, RAMPS.cab, { top: 3 });
  const rows = [[y + 6, y + 30], [y + 33, y + 55], [y + 58, y + h - 6]];
  for (const [, y1] of rows) { hline(buf, x + 2, y1, w - 4, tone(RAMPS.cab, 0)); hline(buf, x + 2, y1 + 1, w - 4, tone(RAMPS.cab, 4)); }
  rows.forEach(([y0, y1], ri) => {
    let bx = x + 3;
    while (bx < x + w - 6) {
      const bw = 3 + Math.floor(rand() * 3), bh = (y1 - y0) - Math.floor(rand() * 7), bk = RAMPS.book[Math.floor(rand() * RAMPS.book.length)];
      if (ri === 1 && bx > x + 22 && bx < x + 36) { bx += 14; continue; } // gap: a figurine sits here
      if (rand() < 0.1) { bx += 3; continue; }
      fill(buf, bx, y1 - bh, bw, bh, tone(bk, 1)); vline(buf, bx, y1 - bh, bh, tone(bk, 2)); vline(buf, bx + bw - 1, y1 - bh, bh, tone(bk, 0));
      hline(buf, bx, y1 - bh + 2, bw, tone(bk, 3)); rectOutline(buf, bx, y1 - bh, bw, bh);
      bx += bw;
    }
  });
  // a little plant and a game cartridge stack / figurine
  block(buf, x + 24, y + 47, 8, 8, RAMPS.terracotta); foliage(buf, x + 28, y + 44, 3, RAMPS.leaf, createRand(5));
  block(buf, x + 40, y + 49, 14, 6, RAMPS.metal); dot(buf, x + 51, y + 51, [89, 211, 107, 255]);
}

function poster(buf, x, y, w, h, kind) {
  block(buf, x, y, w, h, RAMPS.metal, { outline: INK });
  const ix = x + 3, iy = y + 3, iw = w - 6, ih = h - 6;
  for (let j = 0; j < ih; j++) for (let i = 0; i < iw; i++) {
    const k = j / ih;
    const ramp = kind === 0 ? RAMPS.neonPurple : kind === 1 ? RAMPS.neonCyan : RAMPS.terracotta;
    dot(buf, ix + i, iy + j, dither(i + ix, j + iy, (k * 5) % 1, tone(ramp, Math.min(4, Math.floor(k * 4))), tone(ramp, Math.min(4, Math.floor(k * 4) + 1))));
  }
  if (kind === 0) { ellipse(buf, ix + iw / 2, iy + 9, 4, 4, [255, 233, 160, 255]); fill(buf, ix + iw / 2 - 2, iy + 13, 5, 10, INK); fill(buf, ix + 3, iy + ih - 6, iw - 6, 1, [255, 255, 255, 255]); }
  else if (kind === 1) { for (let b = 0; b < 4; b++) fill(buf, ix + 2 + b * 4, iy + ih - 4 - (b * 5) % 9, 3, 4 + (b * 5) % 9, INK); ellipse(buf, ix + 6, iy + 6, 3, 3, [230, 250, 255, 255]); }
  else { fill(buf, ix + 3, iy + 4, iw - 6, 6, INK); drawText(buf, 'GG', ix + 4, iy + 5, [255, 233, 160, 255]); fill(buf, ix + 5, iy + 14, iw - 10, 2, [255, 233, 160, 255]); ellipse(buf, ix + iw / 2, iy + ih - 9, 4, 3, INK); }
}

function neon(buf, x, y) {
  // "LIVE" sign with a soft glow, tubes in pink
  const tw = textWidth('LIVE', 2);
  light(buf, (px, py) => { const dx = Math.max(0, Math.abs(px - (x + tw / 2)) - tw / 2), dy = Math.max(0, Math.abs(py - (y + 5)) - 5); const d = Math.hypot(dx, dy); return d < 14 && py < 90 ? 1 - d / 14 : 0; }, '#ff4fa8', 0.35);
  fill(buf, x - 3, y - 3, tw + 6, 16, [18, 12, 26, 255]); rectOutline(buf, x - 3, y - 3, tw + 6, 16, tone(RAMPS.metal, 3));
  drawText(buf, 'LIVE', x, y, tone(RAMPS.neonPink, 4), 2);
  drawText(buf, 'LIVE', x, y + 1, tone(RAMPS.neonPink, 2), 2);
  drawText(buf, 'LIVE', x, y, tone(RAMPS.neonPink, 4), 2);
}

function floatShelf(buf, x, y, w, items) {
  block(buf, x, y, w, 5, RAMPS.cab, { top: 2 });
  fill(buf, x + 2, y + 5, 2, 3, tone(RAMPS.cab, 0)); fill(buf, x + w - 4, y + 5, 2, 3, tone(RAMPS.cab, 0));
  items(x, y);
}

function drawCabinet(buf) {
  ellipse(buf, 224, 129, 100, 3, SHADOW);
  block(buf, 120, 92, 208, 10, RAMPS.cab, { top: 6 });
  block(buf, 120, 101, 208, 25, RAMPS.cab);
  for (const x of [172, 224, 276]) { vline(buf, x, 102, 22, tone(RAMPS.cab, 0)); vline(buf, x + 1, 102, 22, tone(RAMPS.cab, 3)); }
  for (const x of [146, 198, 250, 302]) { fill(buf, x - 4, 110, 8, 2, tone(RAMPS.beer, 2)); hline(buf, x - 4, 110, 8, tone(RAMPS.beer, 4)); hline(buf, x - 4, 112, 8, tone(RAMPS.cab, 0)); }
  for (const x of [128, 316]) fill(buf, x, 126, 4, 3, tone(RAMPS.cab, 0));
}

function drawTvFrame(buf) {
  // wall mount shadow, frame, stand-by dark screen (the dynamic screen covers it)
  fill(buf, 163, 13, 126, 75, [0, 0, 0, 50]);
  block(buf, 161, 8, 126, 75, RAMPS.metal);
  hline(buf, 164, 9, 120, tone(RAMPS.metal, 4));
  fill(buf, SCREEN.x, SCREEN.y, SCREEN.w, SCREEN.h, [10, 10, 18, 255]);
  rectOutline(buf, SCREEN.x - 1, SCREEN.y - 1, SCREEN.w + 2, SCREEN.h + 2, tone(RAMPS.metal, 0));
  dot(buf, 224, 81, [232, 67, 75, 255]); dot(buf, 266, 81, [89, 211, 107, 255]);
  // sound bar
  ellipse(buf, 224, 95, 60, 2, SHADOW);
  block(buf, 166, 84, 116, 9, RAMPS.metal);
  hline(buf, 168, 85, 112, tone(RAMPS.metal, 4));
  for (let x = 172; x < 276; x += 2) { dot(buf, x, 88, tone(RAMPS.metal, 1)); dot(buf, x, 90, tone(RAMPS.metal, 1)); }
  dot(buf, 276, 88, tone(RAMPS.neonCyan, 3));
  // console + controllers on the left, plant + books on the right
  block(buf, 128, 83, 30, 10, RAMPS.metal); hline(buf, 130, 85, 26, tone(RAMPS.metal, 4)); dot(buf, 153, 89, [89, 211, 107, 255]); fill(buf, 133, 89, 12, 1, tone(RAMPS.metal, 1));
  block(buf, 296, 78, 8, 15, RAMPS.book[0]); block(buf, 304, 76, 7, 17, RAMPS.book[1]); block(buf, 311, 80, 7, 13, RAMPS.book[3]);
  block(buf, 288, 84, 6, 9, RAMPS.terracotta); foliage(buf, 291, 81, 3, RAMPS.leaf, createRand(9));
  // controllers on the cabinet top face
  block(buf, 134, 96, 10, 4, RAMPS.metal); dot(buf, 137, 97, [226, 54, 62, 255]); dot(buf, 141, 97, [89, 211, 107, 255]);
  block(buf, 148, 97, 9, 4, RAMPS.neonCyan); dot(buf, 151, 98, tone(RAMPS.metal, 0));
}

function drawRug(buf) {
  const rx = 100, ry = 134, rw = 248, rh = 132;
  const R = RAMPS.rug;
  fill(buf, rx, ry, rw, rh, tone(R, 0));
  for (let y = ry + 3; y < ry + rh - 3; y++) for (let x = rx + 3; x < rx + rw - 3; x++) {
    const u = x - rx, v = y - ry;
    let c = dither(x, y, ((u * 3 + v * 5) % 7) / 18, tone(R, 2), tone(R, 3));
    const dx = Math.abs(((u + 8) % 24) - 12), dy = Math.abs(((v + 8) % 24) - 12);
    if (dx + dy === 10) c = tone(R, 4); else if (dx + dy === 9) c = tone(R, 1);
    dot(buf, x, y, c);
  }
  rectOutline(buf, rx + 3, ry + 3, rw - 6, rh - 6, tone(R, 4));
  rectOutline(buf, rx, ry, rw, rh);
  for (let x = rx + 2; x < rx + rw - 2; x += 3) { vline(buf, x, ry - 3, 3, tone(R, 4)); vline(buf, x, ry + rh, 3, tone(R, 4)); }
}

function drawLamp(buf) {
  ellipse(buf, 36, 152, 9, 3, SHADOW);
  fill(buf, 34, 112, 3, 40, tone(RAMPS.metal, 2)); vline(buf, 34, 112, 40, tone(RAMPS.metal, 3)); vline(buf, 36, 112, 40, tone(RAMPS.metal, 0));
  block(buf, 27, 149, 17, 4, RAMPS.metal);
  block(buf, 22, 94, 27, 20, RAMPS.lamp, { top: 3 });
  for (let x = 24; x < 47; x += 3) vline(buf, x, 98, 14, tone(RAMPS.lamp, 1));
}

/** Sofa seen from behind. w = total width (132 = 3 seats, 88 = 2 seats); step = sits on a raised wooden step. */
function sofaSprite(w = 132, step = false) {
  const seatsN = w > 100 ? 3 : 2;
  const dividers = seatsN === 3 ? [45, 85] : [Math.round(w / 2) - 1];
  return sprite(w, step ? 54 : 48, (b) => {
    if (step) { // the platform: lit top face, darker front with plank seams
      ellipse(b, w / 2, 52, w / 2 - 1, 2, SHADOW);
      block(b, 0, 36, w, 17, RAMPS.cab, { top: 7 });
      for (let x = 6; x < w - 4; x += 14) vline(b, x, 44, 8, tone(RAMPS.cab, 1));
      hline(b, 1, 44, w - 2, tone(RAMPS.cab, 1));
    } else ellipse(b, w / 2, 43, w / 2 - 2, 3, SHADOW);
    block(b, 6, 8, w - 12, 34, SOFA);
    block(b, 6, 0, w - 12, 11, SOFA, { top: 4 });
    for (let x = 10; x < w - 10; x++) for (let y = 12; y < 38; y++) if (BAYER[y & 3][x & 3] < 3) dot(b, x, y, tone(SOFA, 1));
    for (const x of dividers) { vline(b, x, 10, 30, tone(SOFA, 0)); vline(b, x + 1, 10, 30, tone(SOFA, 3)); }
    for (let x = 10; x < w - 10; x += 6) hline(b, x, 26, 3, tone(SOFA, 0));
    block(b, 0, 4, 14, 38, SOFA, { top: 5 });
    block(b, w - 14, 4, 14, 38, SOFA, { top: 5 });
    if (!step) for (const x of [10, w - 14]) fill(b, x, 42, 4, 3, tone(RAMPS.cab, 0));
  });
}

/** Sofa along a side wall, seen from the side: backrest on the left, two cushions, arms at both ends. Faces right. */
function sideSofaSprite() {
  const P = rampFrom('#8a4a78');
  return sprite(36, 96, (b) => {
    ellipse(b, 19, 91, 16, 3, SHADOW);
    block(b, 5, 0, 29, 14, P, { top: 6 });                       // far arm
    block(b, 0, 4, 12, 88, P, { top: 0 });                      // backrest
    vline(b, 3, 8, 80, tone(P, 3)); vline(b, 8, 8, 80, tone(P, 1));
    for (const y of [26, 58]) { hline(b, 1, y, 10, tone(P, 0)); hline(b, 1, y + 1, 10, tone(P, 3)); } // back cushion seams
    block(b, 11, 12, 21, 72, P);                                // seat base
    for (let x = 13; x < 30; x++) for (let y = 15; y < 80; y++) if (BAYER[y & 3][x & 3] < 3) dot(b, x, y, tone(P, 1));
    hline(b, 12, 47, 19, tone(P, 0)); hline(b, 12, 48, 19, tone(P, 3));
    rectOutline(b, 11, 12, 21, 72);
    block(b, 5, 80, 29, 16, P, { top: 6 });                     // near arm
    fill(b, 8, 94, 3, 2, tone(RAMPS.cab, 0));
    fill(b, 29, 94, 3, 2, tone(RAMPS.cab, 0));
  });
}

/** A bean bag on the rug, seen from behind (the sitter's lower body sinks into it). */
function beanSprite(hexColor) {
  const P = rampFrom(hexColor);
  return sprite(34, 26, (b) => {
    ellipse(b, 17, 22, 15, 3, SHADOW);
    ellipse(b, 17, 15, 15, 8, tone(P, 1));
    ellipse(b, 17, 13, 14, 8, tone(P, 2));
    ellipse(b, 11, 9, 7, 4, tone(P, 3));
    ellipse(b, 9, 8, 3, 2, tone(P, 4));
    ellipse(b, 24, 18, 8, 3, tone(P, 1));
    for (let x = 6; x < 28; x += 5) vline(b, x, 14, 7, tone(P, 1));
    const d = b.data;
    const solid = (x, y) => x >= 0 && y >= 0 && x < 34 && y < 26 && d[(y * 34 + x) * 4 + 3] === 255;
    const mark = [];
    for (let y = 0; y < 26; y++) for (let x = 0; x < 34; x++) {
      if (!solid(x, y)) continue;
      if (!solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1)) mark.push([x, y]);
    }
    for (const [x, y] of mark) dot(b, x, y, INK);
  });
}
function armchairSprite() {
  return sprite(52, 48, (b) => {
    ellipse(b, 26, 43, 25, 3, SHADOW);
    block(b, 6, 8, 40, 34, CHAIR);
    block(b, 6, 0, 40, 11, CHAIR, { top: 4 });
    for (let x = 9; x < 43; x++) for (let y = 12; y < 38; y++) if (BAYER[y & 3][x & 3] < 3) dot(b, x, y, tone(CHAIR, 1));
    vline(b, 26, 10, 30, tone(CHAIR, 0)); vline(b, 27, 10, 30, tone(CHAIR, 3));
    block(b, 0, 4, 12, 38, CHAIR, { top: 5 });
    block(b, 40, 4, 12, 38, CHAIR, { top: 5 });
    // a striped blanket over the left arm
    for (let y = 8; y < 30; y++) { const c = y % 6 < 3 ? tone(RAMPS.terracotta, 3) : tone(RAMPS.sofa, 4); fill(b, 1, y, 9, 1, c); }
    rectOutline(b, 0, 7, 11, 24);
    for (const x of [4, 44]) fill(b, x, 42, 4, 3, tone(RAMPS.cab, 0));
  });
}

function tableSprite() {
  return sprite(84, 32, (b) => {
    ellipse(b, 42, 28, 40, 3, SHADOW);
    for (const x of [6, 74]) { fill(b, x, 14, 4, 14, tone(RAMPS.cab, 1)); rectOutline(b, x, 14, 4, 14); }
    block(b, 0, 6, 84, 10, RAMPS.cab, { top: 6 });
    // popcorn bowl
    block(b, 8, 6, 14, 6, RAMPS.pot); for (let i = 0; i < 6; i++) ellipse(b, 10 + i * 2, 4 - (i % 2), 1, 1, [250, 238, 190, 255]);
    // two mugs
    block(b, 52, 3, 6, 7, RAMPS.terracotta); hline(b, 53, 4, 4, [90, 50, 30, 255]); dot(b, 59, 6, tone(RAMPS.terracotta, 2));
    block(b, 62, 4, 6, 6, RAMPS.neonCyan);
    // remote tray
    fill(b, 34, 8, 14, 2, tone(RAMPS.cab, 0));
  });
}

function remoteSprites() {
  const mk = (on) => sprite(10, 5, (b) => {
    block(b, 0, 0, 10, 5, RAMPS.metal);
    dot(b, 7, 1, on ? [255, 90, 90, 255] : tone(RAMPS.metal, 1));
    for (let i = 0; i < 3; i++) dot(b, 2 + i * 2, 2, tone(RAMPS.metal, 4));
  });
  return [mk(true), mk(false)];
}

function plantSprite(big) {
  const w = big ? 48 : 30, h = big ? 62 : 40;
  return sprite(w, h, (b) => {
    ellipse(b, w / 2, h - 3, big ? 17 : 11, 3, SHADOW);
    const cx = w / 2, pot = big ? 22 : 14;
    block(b, cx - pot / 2, h - (big ? 22 : 15), pot, big ? 18 : 12, RAMPS.pot, { top: 4 });
    for (let x = cx - pot / 2 + 3; x < cx + pot / 2 - 2; x += 4) vline(b, x, h - (big ? 14 : 10), big ? 11 : 8, tone(RAMPS.pot, 1));
    const r = createRand(big ? 3 : 8);
    if (big) { foliage(b, cx - 9, 30, 11, RAMPS.leaf, r); foliage(b, cx + 9, 33, 10, RAMPS.leaf, r); foliage(b, cx, 18, 10, RAMPS.leaf, r); foliage(b, cx - 12, 44, 7, RAMPS.leaf, r); foliage(b, cx + 13, 46, 7, RAMPS.leaf, r); }
    else { foliage(b, cx - 4, 14, 7, RAMPS.leaf, r); foliage(b, cx + 5, 17, 6, RAMPS.leaf, r); foliage(b, cx, 8, 6, RAMPS.leaf, r); }
  });
}


// The window (frame, curtains, live view of Curitiba's Jardim Botanico) lives in ../props/window.js.
const WIN = { x: 28, y: 14 };
const LIGHT = makeLightPatch(WIN.x, 98, 38, 0.7); // daylight on the floor, drawn live (dimmer in rain)

// ------------------------------------------------------------------------------------------------
// Supporters' banner ("faixa de torcida"): DOMINGUEIROS, vertical, one letter per row.
const BANNER_GLYPHS = {
  D: ['11110', '10001', '10001', '10001', '11110'], O: ['01110', '10001', '10001', '10001', '01110'],
  M: ['10001', '11011', '10101', '10001', '10001'], I: ['01110', '00100', '00100', '00100', '01110'],
  N: ['10001', '11001', '10101', '10011', '10001'], G: ['01111', '10000', '10011', '10001', '01111'],
  U: ['10001', '10001', '10001', '10001', '01110'], E: ['11111', '10000', '11110', '10000', '11111'],
  R: ['11110', '10001', '11110', '10010', '10001'], S: ['01111', '10000', '01110', '00001', '11110'],
};
function supportersBanner(buf, x, y) {
  const word = 'DOMINGUEIROS', CW = 15, TOP = y + 5, BOT = TOP + word.length * 6 + 8;
  const RED = rampFrom('#c9283a'), WHT = rampFrom('#e8e4dc');
  const sway = (yy) => Math.round(Math.sin(yy * 0.23 + 0.6) * 0.9);
  const shade = (yy) => { const s = Math.sin(yy * 0.19 + 0.4); return s > 0.5 ? 1 : s < -0.75 ? -1 : 0; };
  const cutAt = (yy) => { const t = yy - (BOT - 6); return t >= 0 ? 7 - t * 1.2 : -1; }; // half-width of the swallow-tail notch
  const inside = (i, yy) => !(cutAt(yy) > 0 && Math.abs(i - 7) < cutAt(yy));
  for (let yy = y + 4; yy <= BOT; yy++) for (let i = 0; i < CW; i++) if (inside(i, yy)) dot(buf, x + sway(yy) + i + 2, yy + 2, [0, 0, 0, 64]);
  for (let yy = y + 4; yy <= BOT; yy++) {
    for (let i = 0; i < CW; i++) {
      if (!inside(i, yy)) continue;
      const sh = shade(yy);
      const edgeX = i === 0 || i === CW - 1, edgeY = yy === y + 4 || yy === BOT;
      const notch = !inside(i - 1, yy) || !inside(i + 1, yy) || !inside(i, yy + 1);
      const border = i === 1 || i === CW - 2 || yy === y + 5 || yy === BOT - 1;
      let c = border ? tone(WHT, 3 + sh) : tone(RED, 1 + (sh > 0 ? 1 : 0) + (sh < 0 ? -1 : 0) + (i === 2 ? 1 : 0) - (i === CW - 3 && sh >= 0 ? 1 : 0));
      if (edgeX || edgeY || notch) c = INK;
      dot(buf, x + sway(yy) + i, yy, c);
    }
  }
  for (let k = 0; k < word.length; k++) {
    const g = BANNER_GLYPHS[word[k]], gy = TOP + 1 + k * 6;
    for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) if (g[j][i] === '1') dot(buf, x + sway(gy + j) + 5 + i, gy + j, tone(WHT, 4));
  }
  // rod with end knobs, and the cords up to a nail
  block(buf, x - 3, y + 1, CW + 6, 4, RAMPS.cab, { top: 1 });
  for (const kx of [x - 4, x + CW + 3]) { fill(buf, kx, y, 2, 6, tone(RAMPS.cab, 3)); rectOutline(buf, kx, y, 2, 6); }
  const nx = x + 7;
  line(buf, x - 2, y + 1, nx, 8, tone(WHT, 1)); line(buf, x + CW + 1, y + 1, nx, 8, tone(WHT, 1));
  dot(buf, nx, 7, INK); dot(buf, nx, 8, tone(RAMPS.steel, 3));
}

// The little pixel-art remote shown on the HUD while the player is in the room.
function remoteIcon() {
  return sprite(8, 15, (b) => {
    block(b, 0, 0, 8, 15, RAMPS.metal);
    fill(b, 2, 2, 4, 1, [226, 54, 62, 255]); dot(b, 6, 1, [255, 120, 120, 255]);
    fill(b, 3, 4, 2, 4, tone(RAMPS.metal, 4)); fill(b, 2, 5, 4, 2, tone(RAMPS.metal, 4)); dot(b, 3, 5, tone(RAMPS.metal, 2)); dot(b, 4, 6, tone(RAMPS.metal, 2));
    const cols = [[226, 54, 62, 255], [89, 211, 107, 255], [242, 193, 78, 255]];
    for (let r = 0; r < 2; r++) for (let c = 0; c < 3; c++) dot(b, 1 + c * 2, 9 + r * 2, cols[c]);
    hline(b, 2, 13, 4, tone(RAMPS.metal, 3));
  });
}

// ------------------------------------------------------------------------------------------------
function build() {
  const bg = createBuffer(W, H);
  backWall(bg, { style: 'dark', seed: 7 });
  floor(bg, 0, 96, W, H - 96, { style: 'planks', ramp: rampFrom('#a97c4e'), seed: 9 });
  caps(bg, { bottomDoor: DOOR });
  // wall dressing
  drawWindowFrame(bg, WIN.x, WIN.y);
  poster(bg, 134, 20, 20, 28, 0);
  supportersBanner(bg, 108, 6);
  neon(bg, 332, 14);
  floatShelf(bg, 394, 30, 44, (x, y) => {
    block(bg, x + 4, y - 9, 8, 9, RAMPS.terracotta); foliage(bg, x + 8, y - 12, 3, RAMPS.leaf, createRand(2));
    block(bg, x + 18, y - 12, 7, 12, RAMPS.book[3]); block(bg, x + 25, y - 9, 6, 9, RAMPS.book[2]);
    ellipse(bg, x + 37, y - 4, 3, 4, tone(RAMPS.neonPurple, 3));
  });
  floatShelf(bg, 394, 62, 44, (x, y) => {
    block(bg, x + 3, y - 7, 14, 7, RAMPS.metal); dot(bg, x + 14, y - 4, [89, 211, 107, 255]);
    block(bg, x + 22, y - 10, 5, 10, RAMPS.book[0]); block(bg, x + 27, y - 8, 5, 8, RAMPS.book[1]); block(bg, x + 33, y - 11, 6, 11, RAMPS.book[4]);
  });
  poster(bg, 298, 18, 22, 30, 2);
  // floor dressing
  drawRug(bg);
  drawCabinet(bg);
  drawTvFrame(bg);
  drawLamp(bg);
  // warm lamp pool + cool cinema haze (the animated spill is drawn live)
  light(bg, (x, y) => { const d = Math.hypot(x - 36, (y - 110) * 1.4); return d < 60 && y > 94 ? 1 - d / 60 : 0; }, '#ffd68c', 0.26);
  light(bg, (x, y) => { const d = Math.hypot(x - 36, (y - 104) * 1.3); return d < 40 && y < 96 ? 1 - d / 40 : 0; }, '#ffd68c', 0.16);

  // seat rows. 'up' seats (sofas seen from behind, bean bags) step out the back; side seats step out the front.
  const seat = (id, x, y, dir = 'up', extra = {}) => ({ id, x, y, dir, hideLegs: dir === 'up', ...extra });
  const SOFA_Y = 190, L2_Y = 250, SIDE_Y = 150;
  const BEANS = [['bean1', 112, 168], ['bean2', 114, 207], ['bean3', 302, 172], ['bean4', 300, 209]]; // sprite top-left
  const seats = [
    seat('sofa1', 194, SOFA_Y + 14), seat('sofa2', 226, SOFA_Y + 14), seat('sofa3', 258, SOFA_Y + 14),
    ...[['step-l1', 129], ['step-l2', 159], ['step-r1', 293], ['step-r2', 323]].map(([id, x]) => seat(id, x, L2_Y + 14, 'up', { exit: { x, y: L2_Y + 57 } })),
    seat('armchair', 366, 224),
    seat('left1', 27, SIDE_Y + 35, 'right'), seat('left2', 27, SIDE_Y + 69, 'right'),
    seat('right1', 422, SIDE_Y + 35, 'left'), seat('right2', 422, SIDE_Y + 69, 'left'),
    ...BEANS.map(([id, bx, by]) => seat(id, bx + 17, by + 14)),
  ];
  // hotspot: the rect is what you point at, hl is the soft highlight on the cushion
  const hot = (sid, cx, top, w, h, hl) => ({
    id: 'seat-' + sid, x: cx - w / 2, y: top, sprite: blank, sortY: 0,
    interact: { label: 'Sentar', action: 'sit', seat: sid, x: cx - w / 2, y: top, w, h, radius: 34, hl },
  });
  const rem = remoteSprites();
  const sofa3 = sofaSprite(132), sofa2 = sofaSprite(88, true), sideL = sideSofaSprite(), sideR = flipX(sideL);
  const beanA = beanSprite('#8a4fb0'), beanB = beanSprite('#d9803a'), beanC = beanSprite('#3f8479');
  const props = [
    speakerProp('tv-speaker', 368, 34),
    { id: 'tv-screen', x: SCREEN.x, y: SCREEN.y, sprite: blank, sortY: 0,
      interact: { label: 'Ver as lives em tela cheia', action: 'tv:fullscreen', x: 158, y: 6, w: 132, h: 80, radius: 72 } },
    { id: 'sofa', x: 160, y: SOFA_Y, sprite: sofa3, sortY: SOFA_Y + 44, solid: { x: 160, y: SOFA_Y + 18, w: 132, h: 26 } },
    // second row: two loveseats on wooden steps, the doorway aisle (x 188..264) stays open
    { id: 'step-left', x: 100, y: L2_Y, sprite: sofa2, sortY: L2_Y + 50, solid: { x: 100, y: L2_Y + 18, w: 88, h: 32 } },
    { id: 'step-right', x: 264, y: L2_Y, sprite: sofa2, sortY: L2_Y + 50, solid: { x: 264, y: L2_Y + 18, w: 88, h: 32 } },
    // side sofas on the walls (sortY just above the first seat so the sitters draw over them)
    { id: 'side-left', x: 9, y: SIDE_Y, sprite: sideL, sortY: SIDE_Y + 30, solid: { x: 9, y: SIDE_Y + 4, w: 30, h: 90 } },
    { id: 'side-right', x: 403, y: SIDE_Y, sprite: sideR, sortY: SIDE_Y + 30, solid: { x: 409, y: SIDE_Y + 4, w: 30, h: 90 } },
    { id: 'armchair', x: 340, y: 210, sprite: armchairSprite(), sortY: 254, solid: { x: 340, y: 228, w: 52, h: 26 } },
    // bean bags: the front lip hides the sitter's lower body
    ...BEANS.map(([id, bx, by], i) => ({ id, x: bx, y: by, sprite: [beanA, beanB, beanC, beanA][i], sortY: by + 24, solid: { x: bx + 4, y: by + 16, w: 26, h: 8 } })),
    ...[['sofa1', 194], ['sofa2', 226], ['sofa3', 258]].map(([id, cx]) => hot(id, cx, SOFA_Y - 2, 32, 30, { x: cx - 15, y: SOFA_Y + 4, w: 30, h: 22 })),
    ...[['step-l1', 129], ['step-l2', 159], ['step-r1', 293], ['step-r2', 323]].map(([id, cx]) => hot(id, cx, L2_Y - 2, 30, 30, { x: cx - 14, y: L2_Y + 4, w: 28, h: 22 })),
    hot('armchair', 366, 210, 32, 30, { x: 352, y: 214, w: 28, h: 22 }),
    ...[['left1', SIDE_Y + 35], ['left2', SIDE_Y + 69]].map(([id, y]) => hot(id, 24, y - 22, 32, 32, { x: 12, y: y - 20, w: 28, h: 28 })),
    ...[['right1', SIDE_Y + 35], ['right2', SIDE_Y + 69]].map(([id, y]) => hot(id, 424, y - 22, 32, 32, { x: 408, y: y - 20, w: 28, h: 28 })),
    ...BEANS.map(([id, bx, by]) => hot(id, bx + 17, by + 2, 30, 30, { x: bx + 3, y: by + 8, w: 28, h: 18 })),
    { id: 'coffee-table', x: 182, y: 140, sprite: tableSprite(), sortY: 168, solid: { x: 184, y: 150, w: 80, h: 16 } },
    { id: 'remote', x: 216, y: 145, sprite: rem[0], frames: rem, fps: 1.5, sortY: 169,
      interact: { label: 'Controle remoto', action: 'tv:remote', x: 210, y: 142, w: 22, h: 24, radius: 40 } },
    // glass bong on the right end of the coffee table; you smoke it standing at the table's right side
    bongProp({ id: 'bong', x: 260, y: 150, sortY: 170, approach: { x: 287, y: 160 }, face: 'left' }),
    { id: 'plant-big', x: 18, y: 246, sprite: plantSprite(true), sortY: 308, solid: { x: 28, y: 290, w: 28, h: 16 } },
    { id: 'plant-small', x: 408, y: 270, sprite: plantSprite(false), sortY: 310, solid: { x: 414, y: 296, w: 16, h: 12 } },
  ];

  const solids = [
    ...shellSolids(W, H, { bottomDoor: DOOR }),
    { x: 120, y: 96, w: 208, h: 30 }, // TV cabinet
    { x: 26, y: 142, w: 20, h: 10 },  // floor lamp base
  ];
  return { size: { w: W, h: H }, background: bg, props, solids, seats };
}

// ------------------------------------------------------------------------------------------------
let screenBuf = null, screenCanvas = null, screenCtx = null, screenImg = null, lastRender = -1, avg = [60, 80, 160];

function screenSources(game) {
  return game.streams ? game.streams.watched() : [];
}

function refreshScreen(game) {
  const t = game.time ?? 0;
  if (t - lastRender < 1 / 15 && lastRender >= 0) return;
  lastRender = t;
  if (!screenBuf) {
    screenBuf = createBuffer(SCREEN.w, SCREEN.h);
    screenCanvas = document.createElement('canvas');
    screenCanvas.width = SCREEN.w;
    screenCanvas.height = SCREEN.h;
    screenCtx = screenCanvas.getContext('2d');
    screenImg = screenCtx.createImageData(SCREEN.w, SCREEN.h);
  }
  avg = drawScreen(screenBuf, screenSources(game), t);
  screenImg.data.set(screenBuf.data);
  screenCtx.putImageData(screenImg, 0, 0);
}

// HUD remote button: visible while the player is in this room (and no panel is open); click or R opens the remote.
let remoteBtn = null;
function installRemoteHud(game) {
  if (remoteBtn || typeof document === 'undefined') return;
  ensureCss('src/ui/tv.css');
  const host = document.getElementById('ui') ?? document.body;
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'tvhud-remote';
  btn.title = 'Controle remoto (R)';
  btn.setAttribute('aria-label', 'Abrir o controle remoto da TV');
  btn.hidden = true;
  const icon = toCanvas(remoteIcon());
  icon.className = 'tvhud-remote__icon';
  const key = document.createElement('span');
  key.className = 'tvhud-remote__key';
  key.textContent = 'R';
  btn.append(icon, key);
  btn.addEventListener('click', (e) => { e.stopPropagation(); btn.blur(); if (!game.ui.isOpen()) openRemote(game); });
  btn.addEventListener('pointerdown', (e) => e.stopPropagation());
  host.appendChild(btn);
  remoteBtn = btn;
  game.events.on('room:enter', ({ id }) => { btn.hidden = id !== 'tv' || game.ui.isOpen(); });
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyR' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    const el = e.target, tag = el?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el?.isContentEditable) return;
    if (game.currentRoom !== 'tv' || game.ui.isOpen() || document.getElementById('start')?.classList.contains('hidden') === false) return;
    e.preventDefault();
    openRemote(game);
  });
  btn.hidden = game.currentRoom !== 'tv';
}

export default {
  id: 'tv',
  name: 'Sala de TV',
  build,
  install(game) {
    game.interactions.on('tv:remote', (g) => openRemote(g));
    game.interactions.on('tv:fullscreen', (g) => openTvFullscreen(g));
    installBong(game);
    installRemoteHud(game);
  },
  // the screen's glow tints whoever sits in this room and looks at the TV (player.tint is applied by the engine)
  update(game, room) {
    if (remoteBtn) { const show = game.currentRoom === room.id && !game.ui.isOpen(); if (remoteBtn.hidden === show) remoteBtn.hidden = !show; }
    const p = game.player;
    if (!p) return;
    const seat = p.seated?.roomId === room.id ? p.seated.seat : null;
    if (!seat) { if (p.tint?.tv) p.tint = null; return; }
    const t = game.time ?? 0;
    const lum = (avg[0] + avg[1] + avg[2]) / 765;
    const face = seat.dir === 'up' ? 1 : 0.55; // side seats only catch it from the side
    const flick = 0.85 + 0.15 * Math.sin(t * 3.1) * Math.sin(t * 1.7 + 1);
    p.tint = Object.assign([avg[0], avg[1], avg[2], Math.min(0.32, (0.1 + lum * 0.3) * flick * face)], { tv: true });
  },
  drawDynamic(game, room, layer, ctx) {
    const t = game.time ?? 0;
    drawBongDynamic(game, room, layer, ctx);
    if (layer === 'floor') {
      drawWindowView(ctx, game, WIN.x, WIN.y, 'jardim-botanico');
      drawLightPatch(ctx, game, LIGHT);
      refreshScreen(game);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(screenCanvas, SCREEN.x, SCREEN.y);
      const [r, g, b] = avg.map(Math.round);
      const lum = (avg[0] + avg[1] + avg[2]) / 765;
      const flick = 0.85 + 0.15 * Math.sin(t * 3.1) * Math.sin(t * 1.7 + 1);
      const k = (0.08 + lum * 0.2) * flick;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // halo on the wall around the TV
      let gr = ctx.createRadialGradient(224, 46, 20, 224, 46, 120);
      gr.addColorStop(0, `rgba(${r},${g},${b},${k * 0.55})`); gr.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = gr; ctx.fillRect(100, 8, 248, 88);
      // spill on the floor: a cone from the cabinet down toward the sofa
      const cone = ctx.createLinearGradient(0, 130, 0, 290);
      cone.addColorStop(0, `rgba(${r},${g},${b},${k})`); cone.addColorStop(1, `rgba(${r},${g},${b},0)`);
      ctx.fillStyle = cone;
      ctx.beginPath(); ctx.moveTo(150, 128); ctx.lineTo(300, 128); ctx.lineTo(380, 296); ctx.lineTo(70, 296); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  },
};
