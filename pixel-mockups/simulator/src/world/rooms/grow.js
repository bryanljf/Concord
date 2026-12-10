// Estufa (288x224): a small grow room. Reflective mylar walls, purple/pink LED grow lights with light
// cones (drawDynamic), six cannabis plants in pots with growth stages (swaying frames), a pedestal fan,
// hygrometer, watering can and the wall speaker. Mature plants can be harvested into a 'joint'.
import {
  INK, SHADOW, blit, block, createBuffer, createRand, dither, dot, ellipse, fill, hline, light, line, outlineSilhouette, rectOutline, tone, vline,
} from '../../gfx/draw.js';
import { RAMPS, rampFrom } from '../../gfx/palette.js';
import { backWall, caps, floor, shellSolids, speakerProp } from '../roomkit.js';

const W = 288, H = 224;
const DOOR = { x: 112, w: 64 };
const hexc = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];

const R = {
  ...RAMPS,
  weedBlue: rampFrom('#2f7a4a'),
  budGreen: rampFrom('#7fb04a'),
  budPurple: rampFrom('#8a5cc4'),
  fabric: [hexc('#0e0e12'), hexc('#1a1a20'), hexc('#2a2a33'), hexc('#3a3a46'), hexc('#555566')],
  soil: [hexc('#1f130c'), hexc('#2e1c11'), hexc('#44291a'), hexc('#5d3a24'), hexc('#7a5133')],
  can: rampFrom('#3f9a6a'),
};
const PISTIL = hexc('#ff9a3c');
const FROST = hexc('#f4fff0');

// ----- growth model ----------------------------------------------------------------------------------
export const STAGE_AT = [0, 12, 32, 60]; // seconds since (re)planting at which each stage starts (mature = 60 s)
const stageOf = (t) => (t >= STAGE_AT[3] ? 3 : t >= STAGE_AT[2] ? 2 : t >= STAGE_AT[1] ? 1 : 0);

const PLANTS = [
  { id: 'plant1', cx: 78, base: 150, variant: 0, t0: 70 },
  { id: 'plant2', cx: 114, base: 150, variant: 1, t0: 45 },
  { id: 'plant3', cx: 62, base: 204, variant: 0, t0: 20 },
  { id: 'plant4', cx: 204, base: 150, variant: 1, t0: 70 },
  { id: 'plant5', cx: 248, base: 150, variant: 0, t0: 36 },
  { id: 'plant6', cx: 226, base: 204, variant: 1, t0: 5 },
];
const PW = 48, PH = 64; // plant sprite size (base of the pot on the bottom row)

// ----- cannabis drawing --------------------------------------------------------------------------------
// 6-tone leaf ramp, dark -> yellow-green growth tip; lit from the upper left.
const LEAF = ['#10301a', '#1b4f23', '#2b7a2c', '#4ea437', '#86cd4a', '#c2e65c'].map(hexc);
const BUDS = ['#2c5a1c', '#4a7f26', '#76a838', '#a3cc50', '#d2e87a'].map(hexc);
const STEM = ['#1c3d12', '#43642a', '#6d8f3c', '#9db95a'].map(hexc);
const occupied = (buf, x, y) => x >= 0 && y >= 0 && x < buf.width && y < buf.height && buf.data[(y * buf.width + x) * 4 + 3] > 0;

/**
 * A palmate, serrated cannabis fan leaf: `n` long thin leaflets radiating from (cx, cy) and drooping at the tips.
 * ang = rotation of the leaf from "up" (radians); z 0 = interior (dark), 1 = front (bright).
 */
function paintLeaf(buf, cx, cy, ang, L, n, z, droop = 0.22) {
  const fan = n >= 9 ? [-78, -58, -39, -19, 0, 19, 39, 58, 78] : n >= 7 ? [-74, -50, -25, 0, 25, 50, 74] : n === 5 ? [-68, -34, 0, 34, 68] : n === 3 ? [-45, 0, 45] : [0];
  const pts = new Map();
  for (const a0 of fan) {
    const ab = Math.abs(a0) / 90;
    const len = n > 1 ? L * (1 - 0.5 * Math.pow(ab, 1.3)) : L;
    const a = (a0 * Math.PI) / 180 + ang;
    const dx = Math.sin(a), dy = -Math.cos(a), nx = Math.cos(a), ny = Math.sin(a);
    const wmax = len < 6 ? 0.5 : Math.max(0.45, len * 0.06);
    for (let i = 0.4; i <= len; i += 0.35) {
      const t = i / len;
      const gy = droop * t * t * len * 0.9;
      let w = wmax * Math.sin(Math.PI * Math.min(1, Math.pow(t, 0.8) * 0.95 + 0.04));
      if (len > 7 && t > 0.2 && t < 0.92) w += Math.floor(i * 0.8) % 2 === 0 ? 0.35 : -0.2; // serration teeth
      w = Math.max(0, w);
      for (let s = -w; s <= w + 0.01; s += 0.3) {
        const x = Math.round(cx + dx * i + nx * s), y = Math.round(cy + dy * i + ny * s + gy);
        const lit = -(nx * Math.sign(s)) * 0.7 - ny * Math.sign(s) * 0.7; // edge facing the upper-left light
        let k = (z ? 2.7 : 1.5) + (Math.abs(s) < 0.35 ? 0.9 : lit > 0.2 ? 0.6 : lit < -0.2 ? -0.6 : 0);
        if (t > 0.78) k += 1;
        if (dx < -0.2 || dy < -0.6) k += 0.25; // leaflets pointing up-left catch more light
        pts.set(`${x},${y}`, [x, y, Math.max(0, Math.min(5, Math.round(k)))]);
      }
    }
  }
  for (const [x, y] of pts.values()) // dark halo only where we overlap other foliage, to separate leaves
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!pts.has(`${x + ox},${y + oy}`) && occupied(buf, x + ox, y + oy)) dot(buf, x + ox, y + oy, LEAF[0]);
  for (const [x, y, k] of pts.values()) dot(buf, x, y, LEAF[k]);
}

function budCluster(buf, cx, cy, rw, rh, ramp, seed) {
  const rand = createRand(seed);
  const pts = [];
  for (let j = -rh; j <= rh; j++)
    for (let i = -rw; i <= rw; i++) {
      const wob = 1 + 0.22 * Math.sin(j * 1.9 + seed);
      const tp = j < 0 ? 1 - 0.45 * (-j / rh) : 1; // tapered, foxtail tip
      if ((i * i) / (rw * rw * wob * tp) + (j * j) / (rh * rh) <= 1) pts.push([i, j]);
    }
  const set = new Set(pts.map(([i, j]) => `${i},${j}`));
  for (const [i, j] of pts) {
    const edge = !set.has(`${i + 1},${j}`) || !set.has(`${i - 1},${j}`) || !set.has(`${i},${j + 1}`) || !set.has(`${i},${j - 1}`);
    const lit = (-i / rw - j / rh) * 0.5;
    let k = lit > 0.3 ? 4 : lit > 0 ? 3 : lit > -0.3 ? 2 : 1;
    if ((i + j * 2 + seed) % 4 === 0) k = Math.max(1, k - 1); // calyx bumps
    dot(buf, cx + i, cy + j, edge ? tone(ramp, 0) : tone(ramp, k));
  }
  for (let k = 0; k < rh + 2; k++) { // orange pistils + frosty trichomes
    const [i, j] = pts[Math.floor(rand() * pts.length)];
    dot(buf, cx + i, cy + j, k % 3 ? PISTIL : FROST);
    if (k % 3 === 1) dot(buf, cx + i + 1, cy + j - 1, PISTIL);
  }
}

function drawPot(buf, cx, base, variant) {
  const w = 22, h = 14, x = cx - w / 2, y = base - h;
  ellipse(buf, cx, base - 1, 13, 3, SHADOW);
  const ramp = R.fabric;
  // black pot (fabric grow bag / plastic nursery pot)
  block(buf, x, y, w, h, ramp, { top: 0 });
  for (let k = 3; k < w - 2; k += 3) vline(buf, x + k, y + 4, h - 6, tone(ramp, variant ? 2 : 1));
  if (variant) { hline(buf, x - 1, y, w + 2, tone(ramp, 3)); hline(buf, x - 1, y + 1, w + 2, tone(ramp, 2)); rectOutline(buf, x - 1, y, w + 2, 3); }
  else hline(buf, x + 1, y + 3, w - 2, tone(ramp, 3)); // folded rim of the bag
  hline(buf, x + 2, y + 5, 4, tone(ramp, 4)); // light catching the upper-left
  // reddish-brown soil on top
  ellipse(buf, cx, y + 1, w / 2 - 1, 2, tone(R.soil, 0));
  ellipse(buf, cx, y + 1, w / 2 - 2, 2, hexc('#8a4a2c'));
  for (let k = 0; k < 9; k++) dot(buf, cx - 8 + k * 2 + (k % 2), y + (k % 3) - 1, hexc(k % 3 ? '#a65c38' : '#5d2f1c'));
  dot(buf, cx - 6, y + 2, hexc('#c27a52')); dot(buf, cx + 5, y + 1, hexc('#c27a52'));
  return y; // soil level
}

/** Stage geometry: stem height, node heights, branch reach, leaf size, leaflets per fan. */
const STAGES = [
  { stem: 5, nodes: [3], reach: 3, L: 4, n: 3 },
  { stem: 15, nodes: [5, 10], reach: 6, L: 7, n: 5 },
  { stem: 27, nodes: [5, 11, 18, 24], reach: 8, L: 9, n: 7 },
  { stem: 34, nodes: [3, 9, 15, 21, 27], reach: 9, L: 11, n: 7, cola: true },
];

/** One plant sprite (PW x PH) for a stage, variant and sway phase (0..2). */
function drawPlant(stage, variant, phase, seed) {
  const b = createBuffer(PW, PH);
  const cx = PW >> 1, base = PH - 1;
  const soil = drawPot(b, cx, base, variant);
  const plant = createBuffer(PW, PH); // foliage on its own layer so it can get a dark rim without touching the pot
  const g = STAGES[stage];
  const budRamp = BUDS;
  const rand = createRand(seed * 7 + stage);
  const sw = (k, amp = 1) => Math.sin((phase / 3) * Math.PI * 2 + k * 0.9 + seed) * amp;
  const sx = (h) => cx + Math.round(sw(0, 1.5) * Math.pow(h / 36, 1.6) * (stage >= 2 ? 1 : 0.5));
  const ops = [];
  g.nodes.forEach((h, i) => {
    const frac = h / g.stem;
    for (const side of [-1, 1]) {
      const hh = h + (side > 0 ? 2 : 0);
      const reach = (g.reach * (1 - frac * 0.78) + 2) * (0.85 + 0.3 * rand());
      const rise = reach * (0.38 + 0.2 * rand());
      const L = Math.max(3, g.L * (1 - frac * 0.35) * (0.9 + 0.2 * rand()));
      const z = (i + (side > 0 ? 1 : 0)) % 2;
      const x0 = sx(hh), y0 = soil - hh;
      const sway = sw(hh * 0.1 + side, 0.1);
      const x1 = x0 + side * reach + Math.round(sway * 3), y1 = y0 - rise + Math.round(sway * 2);
      ops.push({ z, f: () => {
        const mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - 1;
        if (reach > 3) { line(plant, x0, y0, mx, my, STEM[z ? 2 : 1]); line(plant, mx, my, x1, y1, STEM[z ? 2 : 1]); }
        if (g.n >= 7 && reach > 9 && i % 2 === 0) paintLeaf(plant, mx, my, side * (0.7 + sway), L * 0.6, 5, 1 - z);
        paintLeaf(plant, x1, y1, side * (1.25 + sway), L, g.n, z);
        if (g.n >= 5 && i % 2 === 1) paintLeaf(plant, x1, y1, side * (0.5 + sway), L * 0.7, 5, z);
      } });
    }
  });
  for (const o of ops) if (o.z === 0) o.f();
  // main stem (lit on the left)
  for (let j = 0; j < g.stem; j++) {
    const x = sx(j), y = soil - j, wd = stage >= 2 && j < g.stem * 0.55 ? 1 : 0;
    dot(plant, x - 1 - wd, y, STEM[0]); dot(plant, x + 1, y, STEM[0]); dot(plant, x, y, STEM[2]);
    if (wd) { dot(plant, x - 1, y, STEM[3]); dot(plant, x + 1, y, STEM[1]); }
  }
  for (const o of ops) if (o.z === 1) o.f();
  // top: crown of leaves, and at maturity the main cola with side colas
  const top = sx(g.stem), ty = soil - g.stem;
  if (stage === 0) { // cotyledons + first true leaf
    paintLeaf(plant, top, ty, -1.55, 3, 1, 1, 0.1); paintLeaf(plant, top, ty, 1.55, 3, 1, 1, 0.1);
    paintLeaf(plant, top, ty + 1, 0, 3, 3, 1, 0.05);
  } else if (stage < 3) {
    paintLeaf(plant, top, ty, -0.25 + sw(2, 0.08), g.L * 0.8, 5, 1);
    paintLeaf(plant, top, ty, 0.3 + sw(3, 0.08), g.L * 0.7, 5, 0);
  } else {
    paintLeaf(plant, top - 1, ty - 3, -0.9 + sw(2, 0.08), 7, 5, 0);
    paintLeaf(plant, top + 1, ty - 3, 0.9 + sw(3, 0.08), 7, 5, 0);
    for (const [h, sgn] of [[17, -1], [23, 1], [29, -1], [12, 1]]) {
      const bx = sx(h) + sgn * (4 + (h < 15 ? 5 : 0)), by = soil - h - 2;
      budCluster(plant, bx, by, 2, 3, budRamp, seed + h);
    }
    budCluster(plant, top, ty + 1, 4, 9, budRamp, seed + 3);
    paintLeaf(plant, top - 2, ty + 4, -1.0 + sw(4, 0.06), 5, 3, 1);
    paintLeaf(plant, top + 2, ty + 4, 1.0 + sw(5, 0.06), 5, 3, 1);
    paintLeaf(plant, top, ty - 9, sw(6, 0.08), 3, 3, 1); // sugar leaves crowning the cola
  }
  outlineSilhouette(plant, LEAF[0]);
  blit(b, plant, 0, 0);
  return b;
}

const frameCache = new Map();
function plantFrames(def, stage) {
  const key = `${def.id}:${stage}`;
  if (!frameCache.has(key)) frameCache.set(key, [0, 1, 2].map((ph) => drawPlant(stage, def.variant, ph, def.cx)));
  return frameCache.get(key);
}

// ----- room background ------------------------------------------------------------------------------------
function mylar(buf, x0, x1) {
  const rand = createRand(77);
  for (let y = 14; y < 58; y++)
    for (let x = x0; x < x1; x++) {
      const diag = (x * 0.8 + y * 1.3) % 38;
      let k = diag < 5 ? 4 : diag < 12 ? 3 : diag < 24 ? 2 : 1;
      if (((x * 7 + y * 3) % 11) === 0 && rand() > 0.4) k = Math.max(1, k - 1); // crinkles
      const c = tone(R.steel, k);
      dot(buf, x, y, [Math.round(c[0] * 0.78 + 16), Math.round(c[1] * 0.74 + 10), Math.round(c[2] * 0.9 + 30), 255]);
    }
  // tape seams every 36 px
  for (let x = x0 + 18; x < x1; x += 36) { vline(buf, x, 14, 44, tone(R.steel, 0)); vline(buf, x + 1, 14, 44, [255, 255, 255, 60]); }
  hline(buf, x0, 14, x1 - x0, INK); hline(buf, x0, 58, x1 - x0, INK);
  hline(buf, x0, 15, x1 - x0, [255, 255, 255, 50]);
  // purple spill on the reflective sheet
  light(buf, (x, y) => (x >= x0 && x < x1 && y > 14 && y < 58 ? Math.max(0, 1 - Math.abs(y - 26) / 36) : 0), [160, 96, 255], 0.16);
}

function lightFixture(buf, x, y, colA, colB) {
  const w = 72;
  // wall brackets + cords
  for (const cx of [x + 8, x + w - 9]) { fill(buf, cx, y - 8, 2, 9, tone(R.metal, 3)); fill(buf, cx - 2, y - 10, 6, 3, tone(R.metal, 2)); rectOutline(buf, cx - 3, y - 11, 8, 5); }
  block(buf, x, y, w, 12, R.metal, { top: 2 });
  fill(buf, x + 3, y + 4, w - 6, 6, tone(R.metal, 0));
  for (let k = 0; k < 17; k++) {
    const lx = x + 5 + k * 4;
    const c = k % 2 ? colB : colA;
    fill(buf, lx, y + 5, 3, 4, c); dot(buf, lx, y + 5, [255, 255, 255, 230]);
    dot(buf, lx + 1, y + 11, [c[0], c[1], c[2], 160]);
  }
  rectOutline(buf, x + 2, y + 3, w - 4, 8, tone(R.metal, 4));
  // heat fins on top
  for (let k = 0; k < 14; k++) vline(buf, x + 6 + k * 4, y + 1, 1, tone(R.metal, 4));
  // glowing halo below
  for (let j = 0; j < 8; j++) hline(buf, x + 2 + j, y + 12 + j, w - 4 - j * 2, [colA[0], colA[1], colA[2], 70 - j * 8]);
}

function hygrometer(buf, x, y) {
  block(buf, x, y, 16, 24, R.metal);
  fill(buf, x + 2, y + 2, 12, 9, hexc('#9fe39a')); rectOutline(buf, x + 1, y + 1, 14, 11, INK);
  // temperature "digits" and a humidity bar
  for (const [dx, h] of [[3, 5], [5, 3], [8, 5], [10, 2]]) vline(buf, x + dx, y + 10 - h, h, hexc('#2c5a34'));
  fill(buf, x + 3, y + 14, 10, 3, tone(R.metal, 0)); fill(buf, x + 3, y + 14, 6, 3, tone(R.neonCyan, 3)); dot(buf, x + 3, y + 14, tone(R.neonCyan, 4));
  ellipse(buf, x + 5, y + 20, 2, 2, tone(R.neonPink, 2)); ellipse(buf, x + 11, y + 20, 2, 2, tone(R.neonCyan, 2));
  dot(buf, x + 4, y + 19, [255, 255, 255, 220]);
}

function wallClock(buf, x, y) { // analog thermometer-gauge
  ellipse(buf, x, y, 9, 9, INK); ellipse(buf, x, y, 8, 8, tone(R.steel, 3)); ellipse(buf, x, y, 6, 6, tone(R.frame, 4));
  for (let k = 0; k < 9; k++) { const a = -2.4 + k * 0.6; dot(buf, x + Math.round(Math.cos(a) * 5), y + Math.round(Math.sin(a) * 5), tone(R.metal, 2)); }
  line(buf, x, y, x + 3, y - 3, tone(R.red ?? R.terracotta, 2)); dot(buf, x, y, INK);
  ellipse(buf, x - 3, y - 3, 1, 1, [255, 255, 255, 255]);
}

function makeBackground() {
  const buf = createBuffer(W, H);
  floor(buf, 0, 96, W, H - 96, { style: 'concrete', ramp: [hexc('#2a2434'), hexc('#3a3248'), hexc('#4a4258'), hexc('#5d546e'), hexc('#766c88')] });
  backWall(buf, { style: 'dark', door: DOOR, seed: 6 });
  mylar(buf, 8, DOOR.x - 6);
  mylar(buf, DOOR.x + DOOR.w + 6, W - 8);

  lightFixture(buf, 20, 30, hexc('#c58bff'), hexc('#ff8cd0'));
  lightFixture(buf, 190, 30, hexc('#ff8cd0'), hexc('#c58bff'));
  hygrometer(buf, 258, 42);
  wallClock(buf, 238, 74);
  // floor drain + checker grating
  ellipse(buf, 144, 205, 7, 3, tone(R.metal, 0)); ellipse(buf, 144, 205, 5, 2, tone(R.metal, 2));
  for (let k = -4; k <= 4; k += 2) vline(buf, 144 + k, 203, 4, tone(R.metal, 0));
  // purple glow pools
  light(buf, (x, y) => { const d = Math.hypot((x - 62) / 60, (y - 170) / 50); return y > 96 && d < 1 ? 1 - d : 0; }, [150, 90, 230], 0.18);
  light(buf, (x, y) => { const d = Math.hypot((x - 226) / 60, (y - 170) / 50); return y > 96 && d < 1 ? 1 - d : 0; }, [255, 100, 190], 0.16);
  caps(buf);
  return buf;
}

// ----- props ---------------------------------------------------------------------------------------------
function makeFan() {
  const w = 28, h = 52;
  const frames = [];
  for (let f = 0; f < 4; f++) {
    const b = createBuffer(w, h);
    ellipse(b, 14, h - 3, 9, 2, SHADOW);
    // base + pole
    block(b, 6, h - 7, 16, 5, R.metal, { top: 1 });
    fill(b, 13, 24, 3, h - 30, tone(R.steel, 2)); vline(b, 13, 24, h - 30, tone(R.steel, 4)); vline(b, 15, 24, h - 30, tone(R.steel, 0)); rectOutline(b, 12, 24, 5, h - 29);
    // head: guard ring with spinning blades
    ellipse(b, 14, 14, 13, 13, INK);
    ellipse(b, 14, 14, 12, 12, tone(R.steel, 1));
    ellipse(b, 14, 14, 10, 10, hexc('#26202e'));
    for (let k = 0; k < 3; k++) {
      const a = (k * 2 * Math.PI) / 3 + f * 0.55;
      for (let i = 1; i <= 8; i++) {
        const bx = 14 + Math.cos(a) * i, by = 14 + Math.sin(a) * i;
        const bw = i > 3 ? 2 : 1;
        for (let s = -bw; s <= bw; s++) dot(b, bx + Math.cos(a + 1.57) * s * 0.9, by + Math.sin(a + 1.57) * s * 0.9, tone(R.steel, s < 0 ? 4 : s > 0 ? 2 : 3));
      }
    }
    for (let a = 0; a < 6.3; a += 0.52) dot(b, 14 + Math.cos(a) * 9, 14 + Math.sin(a) * 9, tone(R.steel, 3));
    for (let k = -8; k <= 8; k += 4) { vline(b, 14 + k, 6 + Math.abs(k) * 0.4, 16 - Math.abs(k) * 0.8, [200, 205, 212, 90]); }
    ellipse(b, 14, 14, 2, 2, tone(R.metal, 2)); dot(b, 13, 13, tone(R.metal, 4));
    frames.push(b);
  }
  return frames;
}

function makeWateringCan() {
  const b = createBuffer(26, 18);
  ellipse(b, 12, 16, 10, 2, SHADOW);
  block(b, 4, 5, 14, 11, R.can);
  hline(b, 5, 7, 12, tone(R.can, 4));
  // spout with rose
  line(b, 18, 12, 24, 5, tone(R.can, 2)); line(b, 18, 13, 24, 6, tone(R.can, 1)); line(b, 18, 11, 24, 4, tone(R.can, 3));
  fill(b, 22, 1, 4, 4, tone(R.can, 3)); rectOutline(b, 22, 1, 4, 4); dot(b, 23, 2, [255, 255, 255, 200]);
  // handle
  for (let a = -1.4; a <= 1.4; a += 0.2) dot(b, 4 - Math.cos(a) * 4, 10 + Math.sin(a) * 5, tone(R.can, 1));
  for (let a = -1.4; a <= 1.4; a += 0.2) dot(b, 5 - Math.cos(a) * 5, 10 + Math.sin(a) * 6, INK);
  // top handle
  fill(b, 6, 3, 9, 2, tone(R.can, 2)); hline(b, 6, 3, 9, tone(R.can, 4)); rectOutline(b, 5, 2, 11, 4, INK);
  return b;
}

function makeCrate() {
  const b = createBuffer(30, 24);
  ellipse(b, 15, 22, 14, 2, SHADOW);
  block(b, 1, 10, 28, 12, R.wain);
  for (let x = 4; x < 27; x += 6) vline(b, x, 12, 8, tone(R.wain, 1));
  hline(b, 2, 15, 26, tone(R.wain, 0));
  for (const [x, c] of [[4, '#3a9a5a'], [10, '#c8a23a'], [16, '#8a5cc4'], [22, '#e0308f']]) {
    block(b, x, 1, 5, 11, rampFrom(c)); fill(b, x + 1, 5, 3, 3, tone(R.frame, 4)); fill(b, x + 1, -0 + 0, 3, 1, tone(R.metal, 2));
  }
  return b;
}

function makeProps() {
  const props = [];
  PLANTS.forEach((def, i) => {
    const frames = plantFrames(def, stageOf(def.t0));
    props.push({
      id: def.id, x: def.cx - PW / 2, y: def.base - PH + 1, sprite: frames[0], frames, fps: 3, sortY: def.base,
      solid: { x: def.cx - 9, y: def.base - 12, w: 18, h: 12 },
      plant: { def, t: def.t0, stage: stageOf(def.t0), index: i },
    });
    refreshInteract(props[props.length - 1]);
  });
  props.push({ id: 'speaker', ...speakerProp('speaker', 92, 40) });
  props.push({ id: 'fan', x: 130, y: 150, sprite: makeFan()[0], frames: makeFan(), fps: 14, sortY: 200, solid: { x: 136, y: 190, w: 16, h: 10 } });
  props.push({ id: 'can', x: 172, y: 184, sprite: makeWateringCan(), sortY: 202 });
  props.push({ id: 'crate', x: 250, y: 176, sprite: makeCrate(), sortY: 198, solid: { x: 251, y: 186, w: 28, h: 12 } });
  return props;
}

/** Mature plants expose the harvest hotspot; younger ones hide it. */
function refreshInteract(prop) {
  const { def, stage } = prop.plant;
  if (stage >= 3) {
    prop.interact = { label: 'Colher e bolar um baseado', action: 'grow:harvest', x: def.cx - 16, y: def.base - 40, w: 32, h: 44, radius: 30 };
  } else delete prop.interact;
}
function setStage(prop, stage) {
  const pl = prop.plant;
  pl.stage = stage;
  const frames = plantFrames(pl.def, stage);
  prop.frames = frames;
  prop.sprite = frames[0];
  refreshInteract(prop);
}

const SOLIDS = [
  ...shellSolids(W, H, { topDoor: DOOR }),
];

export default {
  id: 'grow',
  name: 'Estufa',
  build() {
    return { size: { w: W, h: H }, background: makeBackground(), props: makeProps(), solids: SOLIDS.map((r) => ({ ...r })) };
  },
  install(game, room) {
    // little green/pink leaf bits when harvesting
    game.particles?.define?.('leafpop', {
      life: 0.9,
      update(p, dt) {
        if (!p.bits) p.bits = Array.from({ length: 9 }, () => ({ x: 0, y: 0, vx: (Math.random() - 0.5) * 50, vy: -20 - Math.random() * 36, c: Math.random() < 0.3 ? '#ff9a3c' : Math.random() < 0.5 ? '#77bd68' : '#3f7d24' }));
        for (const b of p.bits) { b.vy += 120 * dt; b.x += b.vx * dt; b.y += b.vy * dt; }
      },
      draw(ctx, p, age) {
        ctx.globalAlpha = Math.max(0, 1 - age / 0.9);
        for (const b of p.bits ?? []) { ctx.fillStyle = b.c; ctx.fillRect(Math.round(p.x + b.x), Math.round(p.y + b.y), 2, 1); }
      },
    });
    game.interactions.on('grow:harvest', (g, prop, rm) => {
      const pl = prop.plant;
      if (!pl || pl.stage < 3) return;
      if (!g.inventory?.add?.('joint')) { g.ui?.toast?.('Mochila cheia (5/5)'); return; }
      g.ui?.toast?.('Você bolou um baseado');
      pl.t = 0;
      setStage(prop, 0);
      const r = rm ?? room;
      g.particles?.emit?.('leafpop', (r?.x ?? 0) + pl.def.cx, (r?.y ?? 0) + pl.def.base - 30);
    });
  },
  update(game, room, dt) {
    for (const p of room.build.props) {
      const pl = p.plant;
      if (!pl) continue;
      pl.t += dt;
      const s = stageOf(pl.t);
      if (s !== pl.stage) setStage(p, s);
    }
  },
  drawDynamic(game, room, layer, ctx) {
    const t = game.time ?? 0;
    const cones = [
      { x0: 24, x1: 92, cx: 62, col: '176,110,255', ph: 0 },
      { x0: 194, x1: 262, cx: 226, col: '255,90,180', ph: 2 },
    ];
    for (const c of cones) {
      const flick = 0.9 + 0.1 * Math.sin(t * 2.3 + c.ph) + 0.03 * Math.sin(t * 9 + c.ph);
      const sway = Math.sin(t * 0.6 + c.ph) * 3;
      if (layer === 'floor') {
        const g = ctx.createLinearGradient(0, 42, 0, 214);
        g.addColorStop(0, `rgba(${c.col},${(0.34 * flick).toFixed(3)})`);
        g.addColorStop(0.5, `rgba(${c.col},${(0.14 * flick).toFixed(3)})`);
        g.addColorStop(1, `rgba(${c.col},0)`);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(c.x0, 42); ctx.lineTo(c.x1, 42);
        ctx.lineTo(c.x1 + 52 + sway, 214); ctx.lineTo(c.x0 - 52 + sway, 214);
        ctx.closePath(); ctx.fill();
        // bright core
        const g2 = ctx.createLinearGradient(0, 42, 0, 190);
        g2.addColorStop(0, `rgba(255,255,255,${(0.12 * flick).toFixed(3)})`);
        g2.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g2;
        ctx.beginPath();
        ctx.moveTo(c.cx - 14, 42); ctx.lineTo(c.cx + 14, 42); ctx.lineTo(c.cx + 30 + sway, 190); ctx.lineTo(c.cx - 30 + sway, 190);
        ctx.closePath(); ctx.fill();
      } else {
        // faint colored veil over the plants themselves
        ctx.fillStyle = `rgba(${c.col},${(0.05 * flick).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(c.x0, 100); ctx.lineTo(c.x1, 100); ctx.lineTo(c.x1 + 36, 212); ctx.lineTo(c.x0 - 36, 212);
        ctx.closePath(); ctx.fill();
        // dust motes drifting in the beam
        for (let k = 0; k < 9; k++) {
          const ph = (t * 0.08 + k * 0.113) % 1;
          const x = c.cx + Math.sin(k * 2.7 + t * 0.5) * (14 + ph * 36);
          const y = 50 + ph * 150;
          ctx.fillStyle = `rgba(255,240,255,${(0.5 * Math.sin(ph * Math.PI)).toFixed(3)})`;
          ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
        }
      }
    }
    if (layer === 'over') {
      // twinkles on plants that are ready to harvest
      for (const p of room.build.props) {
        const pl = p.plant;
        if (!pl || pl.stage < 3) continue;
        for (let k = 0; k < 3; k++) {
          const ph = (t * 0.7 + k * 0.33 + pl.index * 0.17) % 1;
          const x = pl.def.cx + Math.sin(k * 3 + pl.index) * 9;
          const y = pl.def.base - 46 - ph * 6;
          const a = Math.sin(ph * Math.PI);
          ctx.fillStyle = `rgba(255,255,230,${a.toFixed(3)})`;
          ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
          if (a > 0.7) { ctx.fillRect(Math.round(x) - 1, Math.round(y), 3, 1); ctx.fillRect(Math.round(x), Math.round(y) - 1, 1, 3); }
        }
      }
    }
  },
};
