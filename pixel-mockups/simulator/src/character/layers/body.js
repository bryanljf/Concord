// Skin parts of the avatar: head, ears, neck, torso skin, arms, hands, legs, bare feet, cheeks/nose.
// Also exports the shared mask helpers used by hair.js / beards.js (head silhouette, shaded mask painter).
import { dot, fill, line, tone, hex } from '../../gfx/draw.js';
import { SKINS } from '../../gfx/palette.js';

export const ITEMS = []; // the body is not selectable; only its skin tones (SKINS + EXTRA_SKINS) are

const ramp = (...cs) => cs.map(hex);
/** Extra skin tones (5 tones each, darkest -> lightest), merged with the frozen SKINS in ALL_SKINS. */
export const EXTRA_SKINS = {
  tone6: ramp('#c99a86', '#e0b9a2', '#f3d3bf', '#fae3d4', '#fff1e6'), // porcelana
  tone7: ramp('#b97a6a', '#d79a86', '#eab3a0', '#f6cdb9', '#fce2d4'), // rosada
  tone8: ramp('#8a5a30', '#b07a44', '#d19a5e', '#e5b87c', '#f2d0a0'), // dourada
  tone9: ramp('#7e5a3a', '#a07a4e', '#c29a68', '#d8b583', '#e8cca0'), // oliva
  tone10: ramp('#6a3f27', '#8a5535', '#a96e47', '#c28a60', '#d8a67c'), // canela
  tone11: ramp('#3a2016', '#53301f', '#6e4430', '#8b5f48', '#a67a62'), // mogno
  tone12: ramp('#1c0f0b', '#2d1a13', '#412920', '#5a3d31', '#745446'), // ebano
};
export const ALL_SKINS = { ...SKINS, ...EXTRA_SKINS };

export const key = (x, y) => `${x},${y}`;
export const isSide = (P) => P.dir === 'right' || P.dir === 'left';
export function rows(set, y, x0, x1) {
  for (let x = x0; x <= x1; x++) set.add(key(x, y));
}
/** Set builder with a y offset (so every shape follows the head's bob). */
export function maskBuilder(P) {
  const dy = P.head.y - 4;
  const s = new Set();
  return { s, dy, R: (y, a, b) => rows(s, y + dy, a, b), P: (x, y) => s.add(key(x, y + dy)) };
}
export function ellipseSet(s, cx, cy, rx, ry) {
  for (let j = -Math.ceil(ry); j <= Math.ceil(ry); j++)
    for (let i = -Math.ceil(rx); i <= Math.ceil(rx); i++)
      if ((i * i) / ((rx + 0.5) ** 2) + (j * j) / ((ry + 0.5) ** 2) <= 1) s.add(key(cx + i, cy + j));
}
export const intersect = (a, b) => new Set([...a].filter((k) => b.has(k)));
export const subtract = (a, b) => new Set([...a].filter((k) => !b.has(k)));
const parse = (k) => k.split(',').map(Number);

/** Pixels of the skull/face (without ears), following the head's current y. */
export function headSet(P) {
  const { s, R } = maskBuilder(P);
  if (!isSide(P)) {
    R(4, 7, 16); R(5, 6, 17); R(6, 5, 18);
    for (let y = 7; y <= 15; y++) R(y, 5, 18);
    R(16, 6, 17); R(17, 8, 15);
  } else {
    R(4, 8, 16); R(5, 7, 17); R(6, 6, 18);
    for (let y = 7; y <= 11; y++) R(y, 5, 18);
    R(12, 5, 19); R(13, 5, 19); // nose sticks out at x19
    R(14, 6, 18); R(15, 6, 18); R(16, 8, 17); R(17, 10, 16);
  }
  return s;
}

/**
 * Paints a pixel set with a 5-tone ramp: lit top/left, darker bottom/right edges, a little strand
 * texture. opts: clipY (skip rows <= clipY), stub (translucent stubble instead), light (0..1 strand amount).
 */
export function paintMask(buf, set, ramp, { clipY = -99, stub = false, strands = true } = {}) {
  const has = (x, y) => set.has(key(x, y));
  for (const k of set) {
    const [x, y] = parse(k);
    if (y <= clipY) continue;
    if (stub) {
      const c = (x + y) & 1 ? ramp[1] : ramp[0];
      dot(buf, x, y, [c[0], c[1], c[2], (x + y) & 1 ? 175 : 130]);
      continue;
    }
    const up = has(x, y - 1), dn = has(x, y + 1), lf = has(x - 1, y), rt = has(x + 1, y);
    let t = 2;
    if (!up) t = 3;
    if (!up && !lf) t = 4;
    if (!dn || !rt) t = !dn && !up ? 2 : 1;
    if (!dn && up) t = 1;
    if (!lf && up && dn) t = 3;
    if (strands && t === 2) {
      if ((x + y * 3) % 9 === 0) t = 3;
      else if ((x * 2 + y * 5) % 11 === 0) t = 1;
    }
    dot(buf, x, y, tone(ramp, t));
  }
}

const skinOf = (opts) => opts.skin ?? SKINS.tone2;
const shiftTone = (r, i, d) => tone(r, i + d);

function drawHead(buf, P, S) {
  const hx = P.head.x, hy = P.head.y, w = P.head.w;
  const side = isSide(P);
  for (const k of headSet(P)) {
    const [x, y] = parse(k);
    const s = x - hx + (y - hy);
    let t = 2;
    if (s <= 10) t = 3;
    if (s === 11 && (x + y) % 2 === 0) t = 3;
    if (s <= 5) t = 4;
    if (x >= hx + w - 2 && !(side && x === hx + w - 1)) t = 1;
    if (side && x === hx + w - 1) t = y - hy >= 9 ? 1 : 2;
    if (y >= hy + 12) t = 1;
    if (y >= hy + 11 && x >= hx + w - 4) t = 1;
    dot(buf, x, y, tone(S, t));
  }
  // ears
  if (!side) {
    for (const [ex, tl] of [[hx, [3, 2, 1, 2]], [hx + w - 1, [2, 1, 1, 1]]])
      for (let j = 0; j < 4; j++) dot(buf, ex, hy + 6 + j, tone(S, tl[j]));
  } else {
    const ear = [[3, 2], [2, 1], [2, 1], [1, 2]];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 2; i++) dot(buf, hx + 5 + i, hy + 6 + j, tone(S, ear[j][i]));
  }
}

function drawLeg(buf, l, S, back) {
  const d = back ? -1 : 0;
  if (l.w > 4) {
    // horizontal thigh (sitting, side view)
    for (let j = 0; j < l.h; j++)
      for (let i = 0; i < l.w; i++) {
        let t = j === 0 ? 3 : j === l.h - 1 ? 1 : 2;
        if (i === l.w - 1) t = 1;
        dot(buf, l.x + i, l.y + j, shiftTone(S, t, d));
      }
    return;
  }
  const cols = l.w === 4 ? [3, 2, 2, 1] : l.w === 3 ? [3, 2, 1] : [2, 2, 1].slice(0, l.w);
  for (let j = 0; j < l.h; j++)
    for (let i = 0; i < l.w; i++) {
      let t = cols[i];
      if (j === 3 && i === 1) t = 4; // knee
      if (j >= l.h - 1) t = Math.min(t, 1);
      dot(buf, l.x + i, l.y + j, shiftTone(S, t, d));
    }
}

function drawFoot(buf, f, S) {
  for (let j = 0; j < f.h; j++) for (let i = 0; i < f.w; i++) dot(buf, f.x + i, f.y + j, tone(S, j === f.h - 1 ? 1 : i === 0 ? 3 : 2));
}

function drawArm(buf, a, S, back) {
  const d = back ? -1 : 0;
  for (let k = 0; k < a.width; k++) line(buf, a.shoulder.x + k, a.shoulder.y, a.hand.x + k, a.hand.y, shiftTone(S, k ? 2 : 3, d));
  if (a.hand.x !== a.shoulder.x) // thicken diagonal arms
    line(buf, a.shoulder.x, a.shoulder.y + 1, a.hand.x, a.hand.y + 1, shiftTone(S, 2, d));
}
function drawHand(buf, a, S, back) {
  const d = back ? -1 : 0;
  const { x, y } = a.hand;
  dot(buf, x, y, shiftTone(S, 4, d)); dot(buf, x + 1, y, shiftTone(S, 3, d));
  dot(buf, x, y + 1, shiftTone(S, 2, d)); dot(buf, x + 1, y + 1, shiftTone(S, 1, d));
}

/** Draws the skin parts that belong to rig layer `layer`. */
export function drawBody(buf, P, opts, layer) {
  const S = skinOf(opts);
  const side = isSide(P);
  switch (layer) {
    case 'backArm':
      for (const a of P.arms.filter((a) => !a.front)) { drawArm(buf, a, S, true); drawHand(buf, a, S, true); }
      break;
    case 'backLeg':
      P.legs.filter((l) => !l.front).forEach((l) => drawLeg(buf, l, S, true));
      break;
    case 'backFoot':
      P.feet.filter((f) => f.id === 'B').forEach((f) => drawFoot(buf, f, S.map((_, i) => tone(S, i - 1))));
      break;
    case 'legs':
      P.legs.filter((l) => l.front).forEach((l) => drawLeg(buf, l, S, false));
      break;
    case 'feet':
      P.feet.filter((f) => f.id !== 'B').forEach((f) => drawFoot(buf, f, S));
      break;
    case 'torso': {
      const t = P.torso;
      fill(buf, t.x, t.y, t.w, t.h, tone(S, 2));
      fill(buf, t.x, t.y, 1, t.h, tone(S, 3));
      const n = P.neck;
      for (let j = 0; j < 3; j++) fill(buf, n.x - 2, n.y - 1 + j, 4, 1, tone(S, j === 0 ? 0 : j === 1 ? 1 : 2));
      break;
    }
    case 'frontArm':
      P.arms.filter((a) => a.front).forEach((a) => drawArm(buf, a, S, false));
      break;
    case 'hands':
      P.arms.filter((a) => a.front).forEach((a) => drawHand(buf, a, S, false));
      break;
    case 'head':
      drawHead(buf, P, S);
      break;
    case 'face': {
      if (P.dir === 'up') break;
      const hy = P.head.y, hx = P.head.x;
      if (!side) {
        dot(buf, 11, hy + 9, [...S[1].slice(0, 3), 200]); dot(buf, 12, hy + 9, [...S[1].slice(0, 3), 200]);
        dot(buf, 6, hy + 9, [232, 110, 120, 105]); dot(buf, 17, hy + 9, [232, 110, 120, 105]);
        dot(buf, 7, hy + 9, [232, 110, 120, 60]); dot(buf, 16, hy + 9, [232, 110, 120, 60]);
      } else {
        dot(buf, hx + 14, hy + 8, tone(S, 1));
        dot(buf, hx + 9, hy + 9, [232, 110, 120, 105]);
        dot(buf, hx + 10, hy + 9, [232, 110, 120, 70]);
      }
      break;
    }
  }
}
