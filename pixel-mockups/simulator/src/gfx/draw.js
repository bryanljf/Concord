// Shared pixel-art helpers. Everything draws into plain RGBA buffers ({ width, height, data }), so the
// same code runs in the browser (engine converts buffers to canvases) and in Node (previews via
// src/tools/png.mjs). FROZEN: other modules depend on these signatures.

/** '#rrggbb' or '#rrggbbaa' → [r, g, b, a]. Arrays pass through. */
export function hex(c) {
  if (Array.isArray(c)) return c.length === 4 ? c : [...c, 255];
  return [
    parseInt(c.slice(1, 3), 16),
    parseInt(c.slice(3, 5), 16),
    parseInt(c.slice(5, 7), 16),
    c.length >= 9 ? parseInt(c.slice(7, 9), 16) : 255,
  ];
}

export const INK = hex('#120c14'); // the outline color everywhere
export const SHADOW = [0, 0, 0, 72]; // soft ground shadow

export function createBuffer(width, height) {
  return { width, height, data: new Uint8Array(width * height * 4) };
}
export function cloneBuffer(buf) {
  return { width: buf.width, height: buf.height, data: new Uint8Array(buf.data) };
}

/** Alpha-blends one pixel (c = [r,g,b,a] or hex string). */
export function dot(buf, x, y, c) {
  x = Math.round(x);
  y = Math.round(y);
  if (x < 0 || y < 0 || x >= buf.width || y >= buf.height) return;
  const col = typeof c === 'string' ? hex(c) : c;
  const i = (y * buf.width + x) * 4;
  const a = (col[3] ?? 255) / 255;
  const d = buf.data;
  if (a >= 1) {
    d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255;
    return;
  }
  const da = d[i + 3] / 255;
  const oa = a + da * (1 - a);
  if (oa <= 0) return;
  d[i] = Math.round((col[0] * a + d[i] * da * (1 - a)) / oa);
  d[i + 1] = Math.round((col[1] * a + d[i + 1] * da * (1 - a)) / oa);
  d[i + 2] = Math.round((col[2] * a + d[i + 2] * da * (1 - a)) / oa);
  d[i + 3] = Math.round(oa * 255);
}
/** Reads a pixel as [r,g,b,a] (transparent outside). */
export function get(buf, x, y) {
  if (x < 0 || y < 0 || x >= buf.width || y >= buf.height) return [0, 0, 0, 0];
  const i = (y * buf.width + x) * 4;
  return [buf.data[i], buf.data[i + 1], buf.data[i + 2], buf.data[i + 3]];
}
export function clearPixel(buf, x, y) {
  if (x < 0 || y < 0 || x >= buf.width || y >= buf.height) return;
  buf.data.fill(0, (y * buf.width + x) * 4, (y * buf.width + x) * 4 + 4);
}

export function fill(buf, x, y, w, h, c) {
  const col = typeof c === 'string' ? hex(c) : c;
  for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) dot(buf, i, j, col);
}
export const hline = (buf, x, y, w, c) => fill(buf, x, y, w, 1, c);
export const vline = (buf, x, y, h, c) => fill(buf, x, y, 1, h, c);
export function rectOutline(buf, x, y, w, h, c = INK) {
  hline(buf, x, y, w, c); hline(buf, x, y + h - 1, w, c);
  vline(buf, x, y, h, c); vline(buf, x + w - 1, y, h, c);
}
export function ellipse(buf, cx, cy, rx, ry, c) {
  const col = typeof c === 'string' ? hex(c) : c;
  for (let j = -ry; j <= ry; j++)
    for (let i = -rx; i <= rx; i++)
      if ((i * i) / (rx * rx || 1) + (j * j) / (ry * ry || 1) <= 1) dot(buf, cx + i, cy + j, col);
}
/** Bresenham line. */
export function line(buf, x0, y0, x1, y1, c) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    dot(buf, x0, y0, c);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}

export const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
/** Ordered dither between a and b: t in [0,1] is the share of b. */
export const dither = (x, y, t, a, b) => (BAYER[y & 3][x & 3] / 16 < t ? b : a);

/** Picks ramp[i] clamped to the ramp length (ramps are darkest → lightest, usually 5 tones). */
export const tone = (ramp, i) => ramp[Math.max(0, Math.min(ramp.length - 1, i))];

/** Beveled block: lit top/left, shaded bottom/right, outlined. `top` = height of a lighter top face. */
export function block(buf, x, y, w, h, ramp, { top = 0, outline = INK } = {}) {
  const r = (i) => tone(ramp, i);
  fill(buf, x, y, w, h, r(2));
  if (top) {
    fill(buf, x, y, w, top, r(3));
    hline(buf, x + 1, y + 1, w - 2, r(4));
    hline(buf, x, y + top, w, r(1));
  } else hline(buf, x + 1, y + 1, w - 2, r(3));
  vline(buf, x + 1, y + 1, h - 2, r(3));
  vline(buf, x + w - 2, y + 1 + top, h - 2 - top, r(1));
  hline(buf, x + 1, y + h - 2, w - 2, r(1));
  if (outline) rectOutline(buf, x, y, w, h, outline);
}

/** Deterministic PRNG: const rand = createRand(42); rand() → [0,1). */
export function createRand(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
}

/** Mystic-Woods-style foliage clump: dark mass, lit lumps up-left, cracks, dark rim. */
export function foliage(buf, cx, cy, r, ramp, rand = createRand(cx * 31 + cy)) {
  const pts = [];
  for (let j = -r - 1; j <= r + 1; j++)
    for (let i = -r - 1; i <= r + 1; i++) {
      const wobble = Math.sin(Math.atan2(j, i) * 5 + cx) * 1.2;
      if (Math.sqrt(i * i + j * j) <= r + wobble) pts.push([i, j]);
    }
  const inside = new Set(pts.map(([i, j]) => `${i},${j}`));
  for (const [i, j] of pts) {
    const edge = !inside.has(`${i + 1},${j}`) || !inside.has(`${i - 1},${j}`) || !inside.has(`${i},${j + 1}`) || !inside.has(`${i},${j - 1}`);
    const lit = (-i - j) / (r * 1.6);
    const lump = Math.sin(i * 0.9 + cx) * Math.cos(j * 0.8 + cy) > 0.35;
    let k = lit > 0.45 ? 4 : lit > 0.1 ? 3 : lit > -0.35 ? 2 : 1;
    if (lump && lit > -0.2) k = Math.min(4, k + 1);
    dot(buf, cx + i, cy + j, edge ? tone(ramp, 0) : tone(ramp, k));
  }
  for (let k = 0; k < r; k++) {
    const a = rand() * Math.PI * 2, d = rand() * r * 0.7;
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
    dot(buf, x, y, tone(ramp, 1)); dot(buf, x + 1, y, tone(ramp, 1)); dot(buf, x + 1, y - 1, tone(ramp, 1));
  }
}

/** Copies src onto dst at (x, y), skipping transparent pixels. flipX mirrors horizontally. */
export function blit(dst, src, x, y, { flipX = false, alpha = 1 } = {}) {
  for (let j = 0; j < src.height; j++)
    for (let i = 0; i < src.width; i++) {
      const o = (j * src.width + (flipX ? src.width - 1 - i : i)) * 4;
      const a = src.data[o + 3];
      if (!a) continue;
      dot(dst, x + i, y + j, [src.data[o], src.data[o + 1], src.data[o + 2], Math.round(a * alpha)]);
    }
}
export function flipX(src) {
  const out = createBuffer(src.width, src.height);
  blit(out, src, 0, 0, { flipX: true });
  return out;
}

/** Blends toward color c with strength a·mask(x,y) (mask ≤ 0 skips). Soft light pools, glows. */
export function light(buf, mask, c, a) {
  const col = hex(c);
  for (let y = 0; y < buf.height; y++)
    for (let x = 0; x < buf.width; x++) {
      const k = mask(x, y);
      if (k > 0) dot(buf, x, y, [col[0], col[1], col[2], Math.round(a * Math.min(1, k) * 255)]);
    }
}

/** Adds a 1 px outline (color c) around every opaque pixel — used on the composed avatar. */
export function outlineSilhouette(buf, c = INK) {
  const solid = (x, y) => x >= 0 && y >= 0 && x < buf.width && y < buf.height && buf.data[(y * buf.width + x) * 4 + 3] > 0;
  const add = [];
  for (let y = 0; y < buf.height; y++)
    for (let x = 0; x < buf.width; x++)
      if (!solid(x, y) && (solid(x + 1, y) || solid(x - 1, y) || solid(x, y + 1) || solid(x, y - 1))) add.push([x, y]);
  for (const [x, y] of add) dot(buf, x, y, c);
}

/** Draws a 2D grid of colors (array of rows, each an array of hex|null) at (x, y). Custom paint. */
export function paintGrid(buf, grid, x, y) {
  grid.forEach((row, j) => row.forEach((c, i) => c && dot(buf, x + i, y + j, c)));
}

/** In the browser: buffer → HTMLCanvasElement (cached by the caller). */
export function toCanvas(buf) {
  const canvas = document.createElement('canvas');
  canvas.width = buf.width;
  canvas.height = buf.height;
  const ctx = canvas.getContext('2d');
  ctx.putImageData(new ImageData(new Uint8ClampedArray(buf.data.buffer.slice(0)), buf.width, buf.height), 0, 0);
  return canvas;
}
