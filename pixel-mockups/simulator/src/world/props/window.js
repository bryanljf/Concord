// The house window shared by the kitchen and the TV room: brown wooden frame with mullions (6 panes),
// wooden sill and the same curtains on both sides. The static frame goes into the room background with
// the glass left as a flat placeholder; the view through it (sky, clouds, scene, rain) is drawn live by
// drawWindowView() from each room's drawDynamic 'floor' layer, clipped to the panes.
// Everything is buffer based (Node-safe) so previews can render it; the browser part is at the bottom.
import { INK, blit, block, createBuffer, createRand, dither, dot, ellipse, fill, foliage, hex, hline, light, rectOutline, tone, vline } from '../../gfx/draw.js';
import { RAMPS, rampFrom } from '../../gfx/palette.js';
import { CLOUD_PAD, cloudX, createWeather } from '../../systems/weather.js';

export const GW = 52, GH = 36, FW = 4;
export const WIN_W = GW + FW * 2, WIN_H = GH + FW * 2;
const BARS_X = [17, 33], BAR_W = 2, BAR_Y = 16; // mullion origins in glass px
/** Glass geometry (glass-local px). panes = the six clear rectangles, bars excluded. */
export const WINDOW_GLASS = {
  w: GW, h: GH, frame: FW,
  panes: [[0, 17], [19, 14], [35, 17]].flatMap(([x, w]) => [[0, 16], [18, 18]].map(([y, h]) => ({ x, y, w, h }))),
};
export const WINDOW = { w: WIN_W, h: WIN_H, frame: FW, glass: WINDOW_GLASS };

const WOOD = ['#2b1a0f', '#4a2e1a', '#6b4528', '#8c5f36', '#b07d49'].map(hex);
const IRON = ['#6f879b', '#9db5c6', '#c8dbe6', '#e8f3f8', '#ffffff'].map(hex);
const PANE = ['#456f8c', '#587a94', '#6f8fa8', '#8fb0c4', '#d9eff5'].map(hex);
const SKY = ['#2a67bb', '#3a7fcf', '#4f9be0', '#74b6ee', '#9fd0f4'].map(hex);
const GREY = ['#46515e', '#586674', '#6f7d8a', '#8896a2', '#a3aeb8'].map(hex);
const SAND = ['#a78f5c', '#c4ad78', '#dcc994', '#ecdfb4', '#f8f0d8'].map(hex);
const HEDGE = ['#12381c', '#1c5128', '#2a6d33', '#3d8c43', '#63b05a'].map(hex);
const GRN = ['#2b5a26', '#3b7a30', '#4f9a3b', '#6bb64a', '#92d263'].map(hex);
const FL_RED = hex('#e23d45'), FL_YEL = hex('#f7d84a');
const CURTAIN = rampFrom('#d9a441');
const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------------------------------------------
// static frame + curtains

/** Frame, sill and curtains at (x, y) = top-left of the outer frame. The glass is a flat sky placeholder. */
export function drawWindowFrame(buf, x, y) {
  fill(buf, x + 2, y + 3, WIN_W, WIN_H + 4, [0, 0, 0, 55]);
  block(buf, x, y, WIN_W, WIN_H, WOOD, { outline: INK });
  // wood grain on the frame members
  const grain = createRand(x * 7 + y);
  for (let k = 0; k < 90; k++) {
    const gx = x + 2 + Math.floor(grain() * (WIN_W - 4)), gy = y + 2 + Math.floor(grain() * (WIN_H - 4));
    const inGlass = gx >= x + FW && gx < x + FW + GW && gy >= y + FW && gy < y + FW + GH;
    if (inGlass) continue;
    dot(buf, gx, gy, tone(WOOD, grain() < 0.5 ? 1 : 3)); if (grain() < 0.6) dot(buf, gx + 1, gy, tone(WOOD, grain() < 0.5 ? 1 : 3));
  }
  const gx0 = x + FW, gy0 = y + FW;
  fill(buf, gx0, gy0, GW, GH, tone(SKY, 3)); // placeholder, painted over live
  // inner bevel: shadow top/left, light bottom/right
  hline(buf, gx0 - 1, gy0 - 1, GW + 2, tone(WOOD, 0)); vline(buf, gx0 - 1, gy0 - 1, GH + 2, tone(WOOD, 0));
  hline(buf, gx0 - 1, gy0 + GH, GW + 2, tone(WOOD, 4)); vline(buf, gx0 + GW, gy0 - 1, GH + 2, tone(WOOD, 4));
  // mullions
  for (const bx of BARS_X) {
    fill(buf, gx0 + bx, gy0, BAR_W, GH, tone(WOOD, 2));
    vline(buf, gx0 + bx, gy0, GH, tone(WOOD, 4)); vline(buf, gx0 + bx + 1, gy0, GH, tone(WOOD, 1));
    vline(buf, gx0 + bx - 1, gy0, GH, tone(WOOD, 0)); vline(buf, gx0 + bx + 2, gy0, GH, tone(WOOD, 0));
  }
  fill(buf, gx0, gy0 + BAR_Y, GW, BAR_W, tone(WOOD, 2));
  hline(buf, gx0, gy0 + BAR_Y, GW, tone(WOOD, 4)); hline(buf, gx0, gy0 + BAR_Y + 1, GW, tone(WOOD, 1));
  hline(buf, gx0, gy0 + BAR_Y - 1, GW, tone(WOOD, 0)); hline(buf, gx0, gy0 + BAR_Y + 2, GW, tone(WOOD, 0));
  // sill: wooden board with a lit top face and a soft shadow underneath
  block(buf, x - 4, y + WIN_H - 2, WIN_W + 8, 5, WOOD, { top: 2 });
  for (let k = 0; k < 4; k++) hline(buf, x - 3, y + WIN_H + 3 + k, WIN_W + 6, [0, 0, 0, 44 - k * 11]);
  drawCurtains(buf, x, y);
}

/** Curtains on a wooden rod: ribbed folds, gathered by tie-backs, flaring to a hem. */
function drawCurtains(buf, x, y) {
  const C = CURTAIN, TIE = WOOD;
  const top = y - 2, bot = y + WIN_H + 7, cw = 12, ty = y + Math.round(WIN_H * 0.62);
  const draw = (ox, left) => {
    const wdAt = (yy) => cw - 3 * Math.exp(-(((yy - ty) / 8) ** 2));
    for (let yy = top + 3; yy <= bot; yy++) {
      const wd = Math.round(wdAt(yy));
      for (let i = 0; i < wd; i++) {
        const col = left ? i : wd - 1 - i;
        const px = left ? ox + i : ox + cw - wd + i;
        const ph = (col + (yy > ty ? 2 : 0)) % 5;
        let k = [1, 2, 3, 4, 2][ph];
        if (yy > bot - 3) k = Math.max(0, k - 1);
        const edge = i === 0 || i === wd - 1 || yy === bot || yy === top + 3;
        dot(buf, px, yy, edge ? INK : tone(C, k));
      }
      dot(buf, left ? ox + wd + 1 : ox + cw - wd - 2, yy, [0, 0, 0, 38]);
    }
    const tw = Math.round(wdAt(ty)), tx = left ? ox : ox + cw - tw;
    fill(buf, tx - 1, ty - 1, tw + 2, 3, tone(TIE, 2)); hline(buf, tx - 1, ty - 1, tw + 2, tone(TIE, 4)); rectOutline(buf, tx - 1, ty - 2, tw + 2, 4);
    dot(buf, left ? tx + tw : tx - 1, ty, tone(RAMPS.lamp, 4));
  };
  draw(x - 9, true);
  draw(x + WIN_W - 3, false);
  const rx0 = x - 13, rw = WIN_W + 26;
  block(buf, rx0, y - 5, rw, 3, WOOD, { top: 1 });
  for (const kx of [rx0 - 3, rx0 + rw]) { ellipse(buf, kx + 1, y - 4, 2, 2, tone(WOOD, 3)); dot(buf, kx, y - 5, tone(WOOD, 4)); }
  for (const rxs of [x - 8, x - 4, x - 1, x + WIN_W - 1, x + WIN_W + 3, x + WIN_W + 7]) fill(buf, rxs, y - 4, 1, 3, tone(RAMPS.lamp, 3));
}

/** Daylight patch on the floor under the window (skewed, split by the mullions). Returns { buf, x, y }. */
export function makeLightPatch(x, top, len, skew = 0.7) {
  const gx0 = x + FW;
  const w = GW + Math.ceil(len * skew) + 2;
  const buf = createBuffer(w, len + 1);
  light(buf, (px, py) => {
    const t = py / len, u = (px - py * skew) / GW;
    if (u < 0 || u > 1 || t > 1) return 0;
    const ex = Math.min(u, 1 - u) * GW / 4;
    const bar = BARS_X.some((b) => Math.abs(u * GW - b - 1) < 1.6) ? 0.15 : 1;
    return Math.min(1, ex) * (1 - t * t) * bar;
  }, '#fff1c2', 0.3);
  return { buf, x: gx0, y: top };
}

// ------------------------------------------------------------------------------------------------
// scenes (ground/buildings layer, pre-rendered once; the sky is transparent)

function jardimScene() {
  const S = createBuffer(GW, GH);
  const OUT = hex('#3d5468');
  // distant tree lines flanking the building
  for (const [cx, cy, r] of [[2, 27, 5], [7, 28, 4], [49, 27, 5], [44, 28, 4]]) foliage(S, cx, cy, r, RAMPS.leaf, createRand(cx + 3));
  for (const [cx, mir] of [[3, 1], [48, -1]]) {
    const r = createRand(cx + 11);
    fill(S, cx - 1, 25, 2, 6, tone(RAMPS.cab, 1));
    foliage(S, cx, 20, 5, RAMPS.leaf, r); foliage(S, cx - mir * 3, 24, 4, RAMPS.leaf, r);
  }
  // three drums + ribbed domes
  for (const x0 of [11, 21, 31]) {
    const cx = x0 + 4.5, BASE = 11, RX = 4.6, RY = 6;
    for (let y = BASE; y <= 16; y++) for (let x = x0; x < x0 + 9; x++) dot(S, x, y, (x - x0) % 4 === 0 ? IRON[2] : dither(x, y, 0.55 - (y - BASE) / 12, PANE[1], PANE[3]));
    hline(S, x0, BASE, 9, IRON[4]); hline(S, x0, 14, 9, IRON[3]); hline(S, x0, 16, 9, IRON[4]);
    const inD = (x, y) => { const u = (x + 0.5 - cx) / RX, v = (y + 0.5 - BASE) / RY; return u * u + v * v <= 1 && y < BASE; };
    for (let y = BASE - RY - 1; y < BASE; y++) for (let x = Math.floor(cx - RX - 1); x <= cx + RX; x++) {
      if (!inD(x, y)) continue;
      const edge = !inD(x - 1, y) || !inD(x + 1, y) || !inD(x, y - 1);
      const v = (y + 0.5 - BASE) / RY, sq = Math.sqrt(Math.max(0.02, 1 - v * v)), u = (x + 0.5 - cx) / RX / sq;
      let c = dither(x, y, Math.max(0, Math.min(1, 0.6 - (x - cx) / 10 - (BASE - y) / 20)), x > cx + 1 ? PANE[0] : PANE[1], x > cx + 1 ? PANE[1] : PANE[2]);
      if ([-0.6, 0, 0.6].some((r) => Math.abs(u - r) * RX * sq < 0.4)) c = IRON[2];
      if (y === BASE - 3) c = IRON[3];
      dot(S, x, y, edge ? OUT : c);
    }
    hline(S, Math.floor(cx - RX), BASE - 1, 9, IRON[4]);
    dot(S, Math.floor(cx), BASE - RY - 2, IRON[4]); dot(S, Math.floor(cx), BASE - RY - 3, IRON[3]);
  }
  // barrel-vaulted hall roof, curving down at both ends
  const topAt = (x) => { const au = Math.abs(x + 0.5 - 25.5); return Math.round(17 + (au > 15 ? Math.pow((au - 15) / 7, 2) * 3 : 0)); };
  for (let x = 4; x <= 46; x++) {
    const t = topAt(x);
    for (let y = t; y <= 21; y++) dot(S, x, y, dither(x, y, Math.max(0, Math.min(1, 0.6 - (x - 25) / 50 + (y - t) / 8)), PANE[0], PANE[2]));
    dot(S, x, t, IRON[3]); dot(S, x, 21, IRON[3]);
    if (x % 5 === 1) for (let y = t; y <= 21; y++) dot(S, x, y, IRON[2]);
  }
  // wall: iron band with five arched windows, centre = entrance
  for (let y = 22; y <= 30; y++) for (let x = 4; x <= 46; x++) dot(S, x, y, IRON[1]);
  hline(S, 4, 30, 43, IRON[1]); hline(S, 4, 31, 43, IRON[0]);
  for (const [x0, door] of [[6, 0], [14, 0], [22, 1], [30, 0], [38, 0]]) {
    const w = 7, cx = x0 + 3, yTop = door ? 22 : 23, yBot = 29;
    for (let y = yTop; y <= yBot; y++) for (let x = x0; x < x0 + w; x++) {
      if (y === yTop && (x === x0 || x === x0 + w - 1)) continue;
      dot(S, x, y, door && y > 25 ? [58, 84, 108, 255] : dither(x, y, 0.6 - (y - yTop) / 8, PANE[0], PANE[2]));
    }
    for (let y = yTop; y <= yBot; y++) { dot(S, x0 - 1, y, IRON[3]); dot(S, x0 + w, y, IRON[2]); }
    hline(S, x0, yTop - 1, w, IRON[3]);
    vline(S, cx, yTop, yBot - yTop + 1, IRON[2]);
    if (!door) hline(S, x0, yTop + 3, w, IRON[3]);
  }
  // garden: lawn, sandy path, flower beds, foreground leaves + a yellow flower
  for (let y = 32; y < GH; y++) for (let x = 0; x < GW; x++) dot(S, x, y, dither(x, y, ((x * 5 + y * 3) % 9) / 14, GRN[2], GRN[3]));
  hline(S, 0, 31, GW, SAND[3]);
  for (let y = 32; y < GH; y++) { const hw = 2 + (y - 32) * 0.6; for (let x = Math.floor(25 - hw); x < Math.ceil(25 + hw); x++) dot(S, x, y, dither(x, y, ((x + y) % 5) / 7, SAND[3], SAND[2])); }
  for (const [xa, xb] of [[8, 19], [31, 42]]) for (let x = xa; x <= xb; x++) { dot(S, x, 33, HEDGE[2]); dot(S, x, 32, (x * 3) % 4 === 0 ? FL_RED : HEDGE[3]); }
  for (const [x, y, k] of [[3, 33, 1], [47, 34, 2], [10, 34, 0], [40, 34, 1]]) dot(S, x, y, k === 1 ? FL_YEL : FL_RED);
  const leaf = (cx, cy, rx, ry, k) => { ellipse(S, cx, cy, rx, ry, HEDGE[1]); ellipse(S, cx - 1, cy - 1, rx - 1, Math.max(1, ry - 1), GRN[k]); };
  for (const [cx, cy, rx, ry, k] of [[3, 35, 5, 2, 2], [11, 36, 4, 2, 1], [49, 35, 5, 2, 2], [41, 36, 4, 2, 1]]) leaf(cx, cy, rx, ry, k);
  ellipse(S, 5, 33, 2, 1, FL_YEL); dot(S, 5, 33, [196, 110, 30, 255]);
  return S;
}

function house(S, x, y, w, h, wall, roof) {
  fill(S, x, y, w, h, tone(wall, 3)); fill(S, x + w - 3, y, 3, h, tone(wall, 2)); hline(S, x, y + h - 1, w, tone(wall, 1));
  const rh = Math.ceil(w / 2) + 1;
  for (let k = 0; k < rh; k++) { const rw = w + 2 - k * 2; if (rw <= 0) break; hline(S, x - 1 + k, y - 1 - k, rw, tone(roof, k % 2 ? 2 : 3)); }
  hline(S, x - 1, y - 1, w + 2, tone(roof, 1));
  fill(S, x + 2, y + 2, 3, 3, [60, 84, 110, 255]); dot(S, x + 2, y + 2, [190, 220, 240, 255]); rectOutline(S, x + 1, y + 1, 5, 5, tone(wall, 4));
  fill(S, x + w - 6, y + h - 5, 2, 5, tone(wall, 0));
}

function quintalScene() {
  const S = createBuffer(GW, GH);
  const L = RAMPS.leaf, G = RAMPS.grass, W = RAMPS.wain;
  // tree line behind the neighbours
  for (let x = 0; x < GW; x++) {
    const h = 5 + Math.round(2 * Math.sin(x * 0.33) + 1.6 * Math.sin(x * 0.9 + 1));
    for (let y = 22 - h; y < 26; y++) dot(S, x, y, dither(x, y, ((x * 3 + y * 7) % 9) / 14, tone(L, 1), tone(L, 2)));
  }
  house(S, 2, 14, 16, 9, rampFrom('#e6d9b8'), RAMPS.terracotta);
  house(S, 32, 15, 15, 8, rampFrom('#a9c4d8'), rampFrom('#8a4a3a'));
  // trees
  const r = createRand(21);
  fill(S, 25, 16, 2, 10, tone(W, 1)); vline(S, 25, 16, 10, tone(W, 2));
  foliage(S, 25, 11, 7, L, r); foliage(S, 20, 15, 5, L, r); foliage(S, 31, 14, 5, L, r);
  fill(S, 48, 15, 2, 9, tone(W, 1)); foliage(S, 48, 10, 5, L, r);
  fill(S, 7, 18, 2, 6, tone(W, 1)); foliage(S, 8, 14, 3, L, r);
  // wooden fence
  for (let x = 0; x < GW; x += 3) {
    fill(S, x, 22, 2, 7, tone(W, 3)); vline(S, x, 22, 7, tone(W, 4)); vline(S, x + 1, 22, 7, tone(W, 1)); dot(S, x, 21, tone(W, 4)); dot(S, x + 1, 21, tone(W, 2));
  }
  hline(S, 0, 24, GW, tone(W, 2)); hline(S, 0, 27, GW, tone(W, 1)); hline(S, 0, 25, GW, tone(W, 0));
  // lawn with a gentle roll, bushes, flowers
  for (let y = 26; y < GH; y++) for (let x = 0; x < GW; x++) {
    const hill = 27.2 + 1.0 * Math.sin(x * 0.2) + 0.6 * Math.sin(x * 0.55);
    if (y < hill) continue;
    dot(S, x, y, dither(x, y, ((x * 5 + y * 3) % 7) / 12, tone(G, 2), tone(G, (x + y) % 5 === 0 ? 4 : 3)));
  }
  for (const [bx, by, br] of [[5, 31, 4], [46, 32, 4]]) foliage(S, bx, by, br, RAMPS.weed, r);
  for (const [fx, fy, c] of [[14, 33, FL_RED], [19, 34, FL_YEL], [30, 32, FL_YEL], [36, 34, FL_RED], [24, 35, FL_YEL], [41, 33, hex('#f08ac0')]]) { dot(S, fx, fy, c); dot(S, fx, fy - 1, tone(L, 3)); }
  for (const lx of [10, 28, 38]) { dot(S, lx, 35, tone(G, 0)); dot(S, lx + 1, 34, tone(G, 0)); }
  return S;
}

const SCENES = { 'jardim-botanico': jardimScene, quintal: quintalScene };
const sceneCache = {};
const sceneLayer = (name) => (sceneCache[name] ??= (SCENES[name] ?? quintalScene)());

// ------------------------------------------------------------------------------------------------
// sky + clouds

let skyClear = null, skyGrey = null;
function skies() {
  if (skyClear) return;
  const mk = (ramp) => {
    const b = createBuffer(GW, GH);
    for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
      const t = Math.min(0.999, y / 30) * 4, i0 = Math.floor(t);
      dot(b, x, y, dither(x, y, t - i0, ramp[i0], ramp[Math.min(4, i0 + 1)]));
    }
    return b;
  };
  skyClear = mk(SKY); skyGrey = mk(GREY);
}

const cloudSprites = {};
function cloudSprite(kind, dark) {
  const key = kind + (dark ? 'd' : 'l');
  if (cloudSprites[key]) return cloudSprites[key];
  const [rx, ry] = { s: [6, 2], m: [9, 3], l: [13, 4] }[kind];
  const w = rx * 2 + 6, h = ry * 2 + 6;
  const b = createBuffer(w, h), cx = w / 2, cy = h / 2;
  const shade = dark ? [88, 98, 112] : [186, 210, 232], lit = dark ? [140, 150, 163] : [242, 249, 255];
  const lumps = [[-0.55, 0.15, 0.5], [-0.1, -0.25, 0.55], [0.35, 0, 0.5], [0.7, 0.2, 0.35], [0, 0.35, 0.85]];
  for (const [ox, oy, s] of lumps) ellipse(b, Math.round(cx + ox * rx), Math.round(cy + oy * ry + 1), Math.max(1, Math.round(rx * s)), Math.max(1, Math.round(ry * s)), [...shade, 255]);
  for (const [ox, oy, s] of lumps) ellipse(b, Math.round(cx + ox * rx - 1), Math.round(cy + oy * ry - 1), Math.max(1, Math.round(rx * s * 0.9)), Math.max(1, Math.round(ry * s * 0.8)), [...lit, 255]);
  return (cloudSprites[key] = b);
}

// ------------------------------------------------------------------------------------------------
const FALLBACK = createWeather();

/** Composes the whole view (GW x GH, opaque) for time t (s) and weather state w. */
export function renderWindowView(V, t, w, scene) {
  skies();
  const k = Math.max(0, Math.min(1, w.intensity ?? 0));
  const d = V.data, a = skyClear.data, g = skyGrey.data;
  for (let i = 0; i < d.length; i += 4) {
    d[i] = a[i] + (g[i] - a[i]) * k; d[i + 1] = a[i + 1] + (g[i + 1] - a[i + 1]) * k; d[i + 2] = a[i + 2] + (g[i + 2] - a[i + 2]) * k; d[i + 3] = 255;
  }
  for (const c of w.clouds) {
    const ca = c.storm ? k : 1;
    if (ca < 0.02) continue;
    const x = Math.round(cloudX(c, t) - CLOUD_PAD), y = c.y;
    if (k < 0.98) blit(V, cloudSprite(c.kind, false), x, y, { alpha: ca * (1 - k) });
    if (k > 0.02) blit(V, cloudSprite(c.kind, true), x, y, { alpha: ca * k });
  }
  blit(V, sceneLayer(scene), 0, 0);
  if (k > 0.01) { // darker, greyer light
    const a2 = 0.4 * k;
    for (let i = 0; i < d.length; i += 4) {
      const lum = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
      const m = 0.35 * k;
      for (let c = 0; c < 3; c++) {
        const v = d[i + c] * (1 - m) + lum * m;
        d[i + c] = v * (1 - a2) + [30, 40, 56][c] * a2;
      }
    }
    rain(V, t, k, scene);
  }
  // glass: faint diagonal sheen + shadow under the frame's top/left edges of every pane
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const q = (x + y * 1.3) % 30;
    if (q < 2) dot(V, x, y, [255, 255, 255, q === 1 ? 24 : 12]);
  }
  for (const p of WINDOW_GLASS.panes) { for (let i = 0; i < p.w; i++) dot(V, p.x + i, p.y, [10, 20, 40, 60]); for (let j = 0; j < p.h; j++) dot(V, p.x, p.y + j, [10, 20, 40, 40]); }
}

function rain(V, t, k, scene) {
  const salt = scene.length * 17;
  // streaks outside the glass: far (slow, faint) then near (fast, brighter), leaning with the wind
  for (const [n, sp, al, len] of [[22, 52, 80, 3], [16, 86, 140, 4]]) {
    const cnt = Math.round(n * k);
    for (let i = 0; i < cnt; i++) {
      const h1 = hash(i * 3 + salt + sp), h2 = hash(i * 7 + salt + sp + 1);
      const y = ((t * sp + h2 * (GH + 8)) % (GH + 8)) - 4;
      const x = h1 * (GW + 20) - 4 + y * 0.4;
      for (let s = 0; s < len; s++) dot(V, x - s * 0.4, y - s, [205, 220, 238, Math.round(al * k * (1 - s / (len + 1)))]);
    }
  }
  // drops running down the glass, in stop-and-go steps
  const cnt = Math.round(9 * k);
  for (let i = 0; i < cnt; i++) {
    const L = 7 + hash(i + salt) * 7, ph = (t + hash(i * 5 + salt) * L) / L, n = Math.floor(ph), f = ph - n;
    const x = Math.floor(hash(n * 13 + i * 31 + salt) * GW), step = Math.floor(f * 9) / 9;
    const y = Math.floor(2 + (step * 0.55 + f * 0.45) * (GH - 4));
    for (let s = 1; s <= 4; s++) dot(V, x, y - s, [200, 220, 240, 50 - s * 10]);
    dot(V, x, y, [235, 244, 255, 215]); dot(V, x, y + 1, [150, 178, 208, 200]);
  }
}

// ------------------------------------------------------------------------------------------------
// browser side

const views = {};

/** Draws the live view through the glass (only the panes) at the window whose outer frame is at (x, y). */
export function drawWindowView(ctx, game, x, y, scene) {
  const t = game.time ?? 0, w = game.weather ?? FALLBACK;
  let v = views[scene];
  if (!v) {
    const cv = document.createElement('canvas'); cv.width = GW; cv.height = GH;
    const c2 = cv.getContext('2d');
    v = views[scene] = { buf: createBuffer(GW, GH), cv, c2, img: c2.createImageData(GW, GH) };
  }
  renderWindowView(v.buf, t, w, scene);
  v.img.data.set(v.buf.data); v.c2.putImageData(v.img, 0, 0);
  ctx.imageSmoothingEnabled = false;
  const gx = x + FW, gy = y + FW;
  for (const p of WINDOW_GLASS.panes) ctx.drawImage(v.cv, p.x, p.y, p.w, p.h, gx + p.x, gy + p.y, p.w, p.h);
  const k = w.intensity ?? 0;
  if (k > 0.3) { // an occasional tiny splash on the sill
    for (let s = 0; s < 3; s++) {
      const cyc = Math.floor(t * 1.4 + s * 5.1), ph = (t * 1.4 + s * 5.1) - cyc;
      if (hash(cyc * 3 + s) > 0.3 * k || ph > 0.5) continue;
      const sx = gx + 2 + Math.floor(hash(cyc + s * 9) * (GW - 4)), sy = y + WIN_H - 3;
      ctx.fillStyle = `rgba(215,230,245,${(0.55 * (1 - ph * 2)).toFixed(2)})`;
      ctx.fillRect(sx, sy, 1, 1); ctx.fillRect(sx - 1 - Math.round(ph * 2), sy - 1, 1, 1); ctx.fillRect(sx + 1 + Math.round(ph * 2), sy - 1, 1, 1);
    }
  }
}

/** Floor light patch under the window; dimmer while it rains. */
export function drawLightPatch(ctx, game, patch) {
  const k = game.weather?.intensity ?? 0;
  const cv = game.sprites.canvas(patch.buf);
  ctx.save(); ctx.globalAlpha = 1 - 0.8 * k; ctx.drawImage(cv, patch.x, patch.y); ctx.restore();
}
