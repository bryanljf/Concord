// Accessories (multi-select): watch, smartwatch, ring, chains, pearls, choker, earrings, hoops, piercings, glasses, mask, scarf, bags.
// Slot 'accessory', layer 'accessories' (drawn over the head/hat, under the held item).
import { dot, fill, tone, line } from '../../gfx/draw.js';
import { rampFrom } from '../../gfx/palette.js';

const R = (opts, key, def) => opts.ramps?.[key] ?? rampFrom(opts.colors?.[key] ?? def);
const isSide = (P) => P.dir !== 'down' && P.dir !== 'up';
const arm = (P, id) => P.arms.find((a) => a.id === id);

/** Point on an arm, `back` px before the hand (hand = last 2x2). Follows the swing/lift of the pose. */
function armPoint(a, back) {
  const dx = a.hand.x - a.shoulder.x, dy = a.hand.y - a.shoulder.y;
  const len = Math.hypot(dx, dy) || 1;
  const t = Math.max(0, 1 - back / len);
  return { x: Math.round(a.shoulder.x + dx * t), y: Math.round(a.shoulder.y + dy * t) };
}

// --- watch / bracelet (on the wrist, 2 px wide like the arm) ----------------------------------------------
function drawWatch(buf, P, opts) {
  const a = isSide(P) ? arm(P, 'F') : arm(P, 'L');
  if (!a) return;
  const strap = R(opts, 'primary', '#2c2c36');
  const cs = R(opts, 'secondary', '#c3c9ce');
  const p = armPoint(a, 1.5);
  fill(buf, p.x, p.y - 2, 2, 2, tone(strap, 2));
  dot(buf, p.x, p.y - 2, tone(strap, 3)); dot(buf, p.x + 1, p.y - 2, tone(strap, 1));
  fill(buf, p.x, p.y, 2, 1, tone(strap, 1));
  if (isSide(P)) { dot(buf, p.x, p.y, tone(cs, 4)); dot(buf, p.x + 1, p.y, tone(cs, 2)); }
  else { dot(buf, p.x, p.y, tone(cs, 4)); dot(buf, p.x + 1, p.y, tone(cs, 3)); dot(buf, p.x, p.y + 0, tone(cs, 4)); }
  if (!isSide(P) && P.dir === 'down') dot(buf, p.x + 1, p.y, tone(cs, 1)); // dial shadow
}

function drawBracelet(buf, P, opts) {
  const side = isSide(P);
  const a = side ? arm(P, 'F') : arm(P, 'R');
  if (!a) return;
  const pri = R(opts, 'primary', '#b54038');
  const p = armPoint(a, side ? 3.5 : 1.5);
  // hidden by the torso? (back arm in side view never reaches here)
  fill(buf, p.x, p.y - 1, 2, 2, tone(pri, 2));
  dot(buf, p.x, p.y - 1, tone(pri, 4)); dot(buf, p.x + 1, p.y - 1, tone(pri, 3));
  dot(buf, p.x, p.y, tone(pri, 2)); dot(buf, p.x + 1, p.y, tone(pri, 1));
}

// --- chain (gold, from the chest) --------------------------------------------------------------------------
function drawChain(buf, P, opts) {
  if (!P.chest) return; // hidden from behind
  const g = R(opts, 'primary', '#e9b25a');
  const { x: cx, y: cy } = P.chest;
  if (isSide(P)) {
    // seen in profile: a short slope from the neck to the front, pendant at the chest
    dot(buf, cx - 3, cy - 1, tone(g, 3)); dot(buf, cx - 2, cy, tone(g, 3)); dot(buf, cx - 1, cy + 1, tone(g, 2));
    dot(buf, cx, cy + 2, tone(g, 2));
    fill(buf, cx, cy + 3, 2, 2, tone(g, 3));
    dot(buf, cx, cy + 3, tone(g, 4)); dot(buf, cx + 1, cy + 4, tone(g, 1));
    return;
  }
  const v = [[-3, -1], [-2, 0], [-1, 1], [2, -1], [1, 0], [0, 1]];
  v.forEach(([dx, dy], i) => dot(buf, cx + dx, cy + dy, tone(g, i < 3 ? (i === 0 ? 4 : 3) : i === 3 ? 2 : 1)));
  dot(buf, cx - 3, cy - 2, tone(g, 2)); dot(buf, cx + 2, cy - 2, tone(g, 1));
  // pendant: tiny medallion
  fill(buf, cx - 1, cy + 2, 2, 2, tone(g, 3));
  dot(buf, cx - 1, cy + 2, tone(g, 4)); dot(buf, cx, cy + 3, tone(g, 1)); dot(buf, cx - 1, cy + 3, tone(g, 2));
}

// --- sunglasses (over the eyes rects) ----------------------------------------------------------------------
function lens(buf, x, y, w, fr, ln) {
  // w x 3 lens, rounded bottom corners, frame on top rim, glint upper left
  fill(buf, x, y, w, 3, tone(ln, 2));
  fill(buf, x, y, w, 1, tone(fr, 2));
  dot(buf, x, y + 1, tone(fr, 2)); dot(buf, x + w - 1, y + 1, tone(fr, 1));
  dot(buf, x, y + 2, [0, 0, 0, 0]);
  fill(buf, x + 1, y + 1, 1, 1, tone(ln, 3));
  dot(buf, x + 1, y + 1, tone(ln, 4));
  dot(buf, x + 2, y + 2, tone(ln, 2));
  fill(buf, x + 1, y + 2, w - 2, 1, tone(ln, 1));
  dot(buf, x + w - 1, y + 2, tone(fr, 0));
  dot(buf, x, y + 2, tone(fr, 1));
}
function drawSunglasses(buf, P, opts) {
  if (!P.eyes.length) return; // from behind: only the temples would show, hidden by the hair
  const fr = R(opts, 'primary', '#1a1820');
  const ln = R(opts, 'secondary', '#2f4a73');
  if (isSide(P)) {
    const e = P.eyes[0];
    lens(buf, e.x - 1, e.y, 4, fr, ln);
    dot(buf, e.x + 3, e.y, tone(fr, 2)); // nose bridge
    for (let x = e.x - 5; x < e.x - 1; x++) dot(buf, x, e.y, tone(fr, x % 2 ? 1 : 2)); // temple to the ear
    return;
  }
  const [l, r] = P.eyes;
  lens(buf, l.x - 1, l.y, 5, fr, ln);
  lens(buf, r.x - 1, r.y, 5, fr, ln);
  const by = l.y;
  for (let x = l.x + 4; x < r.x - 1; x++) dot(buf, x, by, tone(fr, 2)); // bridge
  dot(buf, l.x - 2, by, tone(fr, 1)); // temples
  dot(buf, r.x + 4, by, tone(fr, 1));
}

// --- backpack (straps in front; bag visible from behind and the side) ---------------------------------------
function strap(buf, x, y, h, c) {
  fill(buf, x, y, 2, h, tone(c, 2));
  fill(buf, x, y, 1, h, tone(c, 3));
  dot(buf, x + 1, y + h - 1, tone(c, 1));
}
function drawBackpack(buf, P, opts) {
  const bag = R(opts, 'primary', '#3f7bb5');
  const det = R(opts, 'secondary', '#2a2a33');
  const t = P.torso;
  const bh = 9;
  if (P.dir === 'down') {
    strap(buf, t.x + 1, t.y, t.h, det);
    strap(buf, t.x + t.w - 3, t.y, t.h, det);
    fill(buf, t.x + 3, t.y + 3, t.w - 6, 1, tone(det, 1)); // chest strap
    dot(buf, t.x + 4, t.y + 3, tone(det, 4)); // buckle
    // bag corners peeking beside the hips
    dot(buf, t.x - 1, t.y + t.h - 1, tone(bag, 1)); dot(buf, t.x + t.w, t.y + t.h - 1, tone(bag, 0));
    return;
  }
  if (P.dir === 'up') {
    // bag on the back: rounded top, flap, front pocket with zip, side bottle pockets
    const x = t.x - 1, w = t.w + 2, y = t.y;
    fill(buf, x, y, w, bh, tone(bag, 2));
    fill(buf, x, y, 1, bh, tone(bag, 3)); fill(buf, x + 1, y, w - 2, 1, tone(bag, 3));
    fill(buf, x + w - 1, y, 1, bh, tone(bag, 1)); fill(buf, x, y + bh - 1, w, 1, tone(bag, 1));
    dot(buf, x, y, [0, 0, 0, 0]); dot(buf, x + w - 1, y, [0, 0, 0, 0]);
    dot(buf, x + 1, y + 1, tone(bag, 4));
    fill(buf, x + 1, y + 3, w - 2, 1, tone(bag, 1)); // flap edge
    dot(buf, x + 5, y + 3, tone(det, 4)); dot(buf, x + 6, y + 3, tone(det, 3)); // buckle
    fill(buf, x + 2, y + 5, w - 4, 3, tone(bag, 3)); // front pocket
    fill(buf, x + 2, y + 5, w - 4, 1, tone(bag, 4));
    fill(buf, x + 2, y + 7, w - 4, 1, tone(bag, 1));
    fill(buf, x + 3, y + 5, w - 6, 1, tone(det, 2)); // zip
    dot(buf, x + 3, y + 5, tone(det, 4));
    strap(buf, t.x + 1, y - 0, 2, det); strap(buf, t.x + t.w - 3, y - 0, 2, det);
    return;
  }
  // side: bag behind the back, strap over the chest
  const x = t.x - 4, y = t.y;
  fill(buf, x, y, 6, bh, tone(bag, 2));
  fill(buf, x, y, 1, bh, tone(bag, 3)); fill(buf, x, y, 6, 1, tone(bag, 3));
  fill(buf, x + 5, y, 1, bh, tone(bag, 1)); fill(buf, x, y + bh - 1, 6, 1, tone(bag, 1));
  dot(buf, x, y, [0, 0, 0, 0]);
  dot(buf, x + 1, y + 1, tone(bag, 4));
  fill(buf, x + 1, y + 3, 4, 1, tone(bag, 1));
  fill(buf, x + 1, y + 5, 3, 3, tone(bag, 3)); fill(buf, x + 1, y + 7, 3, 1, tone(bag, 1));
  dot(buf, x + 1, y + 5, tone(bag, 4));
  // top shoulder strap runs up over the shoulder and down the chest
  strap(buf, t.x + 5, t.y, 6, det);
  dot(buf, t.x + 5, t.y + 6, tone(det, 4));
}

// --- headphones (resting on the neck/collarbones) ----------------------------------------------------------
function cup(buf, x, y, c, cush, flip = false) {
  // outer shell + cushion on the side facing the neck
  const sx = flip ? x + 1 : x, cx = flip ? x : x + 2;
  fill(buf, sx, y, 2, 4, tone(c, 2));
  fill(buf, sx, y, 2, 1, tone(c, 3));
  fill(buf, flip ? sx + 1 : sx, y + 1, 1, 3, tone(c, flip ? 1 : 3));
  fill(buf, sx, y + 3, 2, 1, tone(c, 1));
  dot(buf, flip ? sx : sx, y, tone(c, flip ? 3 : 4));
  fill(buf, cx, y, 1, 4, tone(cush, 2));
  dot(buf, cx, y, tone(cush, 3));
}
function drawHeadphones(buf, P, opts) {
  const c = R(opts, 'primary', '#c63a2f');
  const cush = R(opts, 'secondary', '#2c2c36');
  const n = P.neck;
  if (P.dir === 'up') {
    // band arcs behind the neck, cups hidden
    for (let x = n.x - 4; x <= n.x + 3; x++) dot(buf, x, n.y + ((x - n.x + 0.5) ** 2 > 6 ? 0 : 1), tone(c, x < n.x ? 3 : 2));
    dot(buf, n.x - 5, n.y, tone(c, 3)); dot(buf, n.x + 4, n.y, tone(c, 1));
    return;
  }
  if (isSide(P)) {
    // one cup on the shoulder line, band going back behind the neck
    cup(buf, n.x - 1, n.y, c, cush);
    for (let k = 1; k <= 3; k++) dot(buf, n.x - 1 - k, n.y + (k > 2 ? 0 : 1) - (k > 1 ? 1 : 0), tone(c, k < 2 ? 3 : 2));
    return;
  }
  cup(buf, n.x - 5, n.y, c, cush);
  cup(buf, n.x + 2, n.y, c, cush, true);
  dot(buf, n.x - 3, n.y - 0, tone(c, 3)); dot(buf, n.x - 2, n.y - 1, tone(c, 3));
  dot(buf, n.x + 2, n.y - 1, tone(c, 2)); dot(buf, n.x + 3, n.y - 0, tone(c, 1));
}


// ===== round 2 ===============================================================================================
const view = (P) => (P.dir === 'up' ? 'up' : P.dir === 'down' ? 'down' : 'side');
const pts = (buf, list, ramp, tones) => list.forEach(([x, y], i) => dot(buf, x, y, tone(ramp, tones[Math.min(i, tones.length - 1)])));

// Real ears (body.js): front/back = columns head.x and head.x+15, rows head.y+6..+9; side = cols head.x+5..+6, same rows.
// Image-left in front = near side in the right-facing view; from behind the near ear is the image-right one.
function earAnchor(P) {
  const h = P.head, v = view(P);
  if (v === 'side') return { x: h.x + 5, y: h.y + 9, w: 2 };
  if (v === 'up') return { x: h.x + h.w - 1, y: h.y + 9, w: 1 };
  return { x: h.x, y: h.y + 9, w: 1 };
}

// --- earring (small gold hoop hanging from the near ear lobe) ---------------------------------------------
function drawEarring(buf, P, opts) {
  const g = R(opts, 'primary', '#e9b25a');
  const { x, y } = earAnchor(P);
  dot(buf, x, y, tone(g, 4)); // stud at the lobe
  dot(buf, x - 1, y + 1, tone(g, 3)); dot(buf, x + 1, y + 1, tone(g, 2));
  dot(buf, x, y + 2, tone(g, 1));
}

// --- big hoops (both ears) -----------------------------------------------------------------------------------
function hoop(buf, cx, y, g, flip) {
  // 3 wide x 4 tall ring hanging from the lobe (cx = lobe column), open center
  const L = [[0, 1, 4], [-1, 2, 3], [1, 2, 1], [-1, 3, 2], [1, 3, 1], [0, 4, 2]];
  for (const [dx, dy, t] of L) dot(buf, cx + (flip ? -dx : dx), y + dy, tone(g, t));
}
function drawHoops(buf, P, opts) {
  const g = R(opts, 'primary', '#e9b25a');
  const h = P.head;
  if (view(P) === 'side') return hoop(buf, h.x + 5, h.y + 9, g, false);
  hoop(buf, h.x, h.y + 9, g, false);
  hoop(buf, h.x + h.w - 1, h.y + 9, g, true);
}

// --- pearl necklace / choker / pendant ------------------------------------------------------------------------
function drawPearls(buf, P, opts) {
  const p = R(opts, 'primary', '#f2eee6');
  const v = view(P);
  const c = P.chest ?? { x: P.neck.x, y: P.neck.y };
  let list;
  if (v === 'down') list = [[-3, -1], [-3, 0], [-2, 1], [-1, 2], [0, 2], [1, 1], [2, 0], [2, -1]];
  else if (v === 'side') list = [[-4, -1], [-3, -1], [-2, 0], [-1, 1], [0, 1], [1, 0], [1, -1]];
  else list = [[-3, 0], [-2, 1], [-1, 1], [0, 1], [1, 1], [2, 0]].map(([x, y]) => [x, y - 1]);
  list.forEach(([dx, dy], i) => {
    const x = c.x + dx, y = c.y + dy;
    dot(buf, x, y, tone(p, i < list.length / 2 ? 4 : 3));
    if (i >= list.length - 3) dot(buf, x, y, tone(p, 2));
  });
  if (v === 'down') dot(buf, c.x - 1, c.y + 2, tone(p, 4)); // lit lowest pearl
}

function drawChoker(buf, P, opts) {
  const b = R(opts, 'primary', '#7a2f4a');
  const j = R(opts, 'secondary', '#c3c9ce');
  const n = P.neck, v = view(P);
  const y = n.y;
  for (let x = n.x - 2; x <= n.x + 1; x++) dot(buf, x, y, tone(b, x === n.x - 2 ? 3 : x === n.x + 1 ? 1 : 2));
  if (v === 'down') { dot(buf, n.x - 1, y + 1, tone(j, 4)); dot(buf, n.x, y + 1, tone(j, 2)); }
  if (v === 'side') dot(buf, n.x + 1, y + 1, tone(j, 3));
}

// --- glasses ----------------------------------------------------------------------------------------------------
function drawGlasses(buf, P, opts, round) {
  if (!P.eyes.length) return;
  const fr = R(opts, 'primary', round ? '#d7a440' : '#2a2430');
  const tint = R(opts, 'secondary', '#bfe3f5');
  const side = isSide(P);
  const box = (ex, ey, ew) => {
    // frame box one px around the eye rect; eyes are NOT covered (only the 1 px ring)
    const x0 = ex - 1, x1 = ex + ew, y0 = ey - 1, y1 = ey + 3;
    const corner = (x, y) => (x === x0 || x === x1) && (y === y0 || y === y1);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const ring = x === x0 || x === x1 || y === y0 || y === y1;
      if (!ring) { dot(buf, x, y, [tint[3][0], tint[3][1], tint[3][2], 34]); continue; }
      if (corner(x, y) && round) continue;
      dot(buf, x, y, tone(fr, y === y0 ? 4 : x === x0 ? 3 : y === y1 ? 1 : 2));
    }
    dot(buf, x0 + 1, y0 + 1, [255, 255, 255, 90]); // glint
    return { x0, x1, y0, y1 };
  };
  if (side) {
    const e = P.eyes[0];
    const b = box(e.x, e.y, e.w);
    for (let x = b.x0 - 4; x < b.x0; x++) dot(buf, x, e.y, tone(fr, x % 2 ? 1 : 2)); // temple to the ear
    return;
  }
  const [l, r] = P.eyes;
  const bl = box(l.x, l.y, l.w), br = box(r.x, r.y, r.w);
  for (let x = bl.x1 + 1; x < br.x0; x++) dot(buf, x, l.y + (round ? 0 : 0), tone(fr, 2)); // bridge
  dot(buf, bl.x0 - 1, l.y, tone(fr, 1)); dot(buf, br.x1 + 1, l.y, tone(fr, 1)); // temples
}

// --- piercings ---------------------------------------------------------------------------------------------------
function drawNosePiercing(buf, P, opts) {
  if (P.dir === 'up') return;
  const m = R(opts, 'primary', '#dfe5ea');
  const h = P.head;
  if (isSide(P)) { dot(buf, h.x + 13, h.y + 9, tone(m, 4)); return; }
  dot(buf, 10, h.y + 9, tone(m, 4)); // nostril on the near-side (image-left)
}
function drawBrowPiercing(buf, P, opts) {
  if (P.dir === 'up' || !P.eyes.length) return;
  const m = R(opts, 'primary', '#dfe5ea');
  const e = P.eyes[0];
  if (isSide(P)) { dot(buf, e.x + 1, e.y - 2, tone(m, 4)); dot(buf, e.x + 1, e.y - 1, tone(m, 3)); return; }
  dot(buf, e.x, e.y - 2, tone(m, 4)); dot(buf, e.x, e.y - 1, tone(m, 2)); // barbell through the outer end of the brow
}

// --- crossbody bag -------------------------------------------------------------------------------------------------
function drawCrossbody(buf, P, opts) {
  const bag = R(opts, 'primary', '#9a5a32');
  const det = R(opts, 'secondary', '#e9b25a');
  const t = P.torso, v = view(P);
  const hipY = t.y + t.h - 2;
  const sl = (x0, y0, x1, y1) => {
    line(buf, x0, y0, x1, y1, tone(bag, 2));
    line(buf, x0 - 1, y0, x1 - 1, y1, tone(bag, 3));
  };
  let bx;
  if (v === 'down') { sl(t.x + t.w - 1, t.y, t.x + 3, hipY - 1); bx = t.x + 1; }
  else if (v === 'up') { sl(t.x + 1, t.y, t.x + t.w - 3, hipY - 1); bx = t.x + t.w - 6; }
  else { sl(t.x + 5, t.y, t.x + 1, hipY - 1); bx = t.x; }
  fill(buf, bx, hipY, 5, 5, tone(bag, 2));
  fill(buf, bx, hipY, 5, 2, tone(bag, 3)); // flap
  fill(buf, bx, hipY, 5, 1, tone(bag, 4));
  fill(buf, bx, hipY + 2, 5, 1, tone(bag, 1));
  fill(buf, bx + 4, hipY, 1, 5, tone(bag, 1));
  fill(buf, bx, hipY + 4, 5, 1, tone(bag, 0));
  if (v !== 'up') { dot(buf, bx + 2, hipY + 1, tone(det, 4)); dot(buf, bx + 2, hipY + 2, tone(det, 2)); }
}

// --- scarf ----------------------------------------------------------------------------------------------------------
function drawScarf(buf, P, opts) {
  const a = R(opts, 'primary', '#c63a2f');
  const b = R(opts, 'secondary', '#f2efe6');
  const n = P.neck, v = view(P);
  const rowTone = (y) => ((y - n.y) & 1 ? b : a);
  const x0 = v === 'side' ? n.x - 3 : n.x - 4, x1 = v === 'side' ? n.x + 2 : n.x + 3;
  for (let j = 0; j < 3; j++) {
    const r = j === 1 ? b : a;
    for (let x = x0 + (j === 2 ? 0 : 1); x <= x1 - (j === 2 ? 0 : 1); x++) dot(buf, x, n.y + j, tone(r, j === 2 ? 1 : x < n.x ? 3 : 2));
  }
  dot(buf, x0 + 1, n.y, tone(a, 4)); dot(buf, x0 + 2, n.y, tone(a, 4));
  // hanging tail (near side), striped, with fringe
  const tx = v === 'side' ? n.x - 4 : v === 'down' ? n.x - 4 : n.x + 1;
  if (v === 'up') return;
  for (let k = 0; k < 7; k++) {
    const r = rowTone(n.y + 3 + k);
    fill(buf, tx, n.y + 3 + k, 3, 1, tone(r, 2));
    dot(buf, tx, n.y + 3 + k, tone(r, 3)); dot(buf, tx + 2, n.y + 3 + k, tone(r, 1));
  }
  for (const x of [tx, tx + 2]) dot(buf, x, n.y + 10, tone(a, 1));
}

// --- ring (gold band + gem on the hand that is not holding things) ----------------------------------------------
function drawRing(buf, P, opts) {
  const g = R(opts, 'primary', '#e9b25a');
  const gem = R(opts, 'secondary', '#e0508f');
  const a = isSide(P) ? arm(P, 'F') : arm(P, 'L');
  if (!a) return;
  const { x, y } = a.hand;
  dot(buf, x, y + 1, tone(gem, 4)); dot(buf, x + 1, y + 1, tone(g, 3));
  dot(buf, x - 1 + (isSide(P) ? 1 : 0), y + 1, [0, 0, 0, 0]);
}

// --- smartwatch --------------------------------------------------------------------------------------------------------
function drawSmartwatch(buf, P, opts) {
  const a = isSide(P) ? arm(P, 'F') : arm(P, 'L');
  if (!a) return;
  const band = R(opts, 'primary', '#2c2c36');
  const glow = R(opts, 'secondary', '#62e3ff');
  const p = armPoint(a, 1.5);
  fill(buf, p.x, p.y - 2, 2, 1, tone(band, 2));
  dot(buf, p.x, p.y - 2, tone(band, 3));
  fill(buf, p.x, p.y - 1, 2, 2, tone(band, 0));
  dot(buf, p.x, p.y - 1, tone(glow, 4)); dot(buf, p.x + 1, p.y - 1, tone(glow, 2)); dot(buf, p.x, p.y, tone(glow, 3));
  dot(buf, p.x + 1, p.y, tone(band, 1));
}

// --- face mask -------------------------------------------------------------------------------------------------------------
function drawMask(buf, P, opts) {
  if (P.dir === 'up') return;
  const m = R(opts, 'primary', '#d8e8f2');
  const s = R(opts, 'secondary', '#7fa8c4');
  const hy = P.head.y;
  const rows = isSide(P)
    ? [[9, 15, 19], [10, 11, 18], [11, 11, 18], [12, 11, 17], [13, 11, 16]]
    : [[9, 9, 14], [10, 5, 18], [11, 5, 18], [12, 6, 17], [13, 8, 15]];
  const side = isSide(P);
  rows.forEach(([j, a, b], i) => {
    for (let x = a; x <= b; x++) {
      let t = i === 0 ? 4 : i === 1 ? 3 : i === 2 ? 2 : i === 3 ? 2 : 1;
      if (x >= b - 1) t = Math.min(t, 1);
      if (i === 2 && x > a && x < b) t = 1; // pleat fold
      if (i === 1 && x <= a + 1) t = 4;
      dot(buf, x, hy + j, tone(m, t));
    }
  });
  // ear loops
  if (side) { dot(buf, 12, hy + 9, tone(s, 3)); dot(buf, 11, hy + 9, tone(s, 2)); }
  else { dot(buf, 5, hy + 9, tone(s, 3)); dot(buf, 4, hy + 9, tone(s, 2)); dot(buf, 18, hy + 9, tone(s, 2)); dot(buf, 19, hy + 9, tone(s, 1)); }
}

// --- waist pack -----------------------------------------------------------------------------------------------------------------
function drawFannyPack(buf, P, opts) {
  const c = R(opts, 'primary', '#2f4f7a');
  const m = R(opts, 'secondary', '#c3c9ce');
  const t = P.torso, v = view(P);
  const by = t.y + t.h - 2;
  if (v === 'up') { fill(buf, t.x, by, t.w, 1, tone(c, 1)); dot(buf, t.x + 4, by, tone(m, 3)); return; }
  if (v === 'down') {
    fill(buf, t.x, by, t.w, 1, tone(c, 1)); // strap
    const px = t.x + 2;
    fill(buf, px, by, 6, 4, tone(c, 2));
    fill(buf, px, by, 6, 1, tone(c, 3)); dot(buf, px, by, tone(c, 4));
    fill(buf, px + 5, by, 1, 4, tone(c, 1)); fill(buf, px, by + 3, 6, 1, tone(c, 1));
    fill(buf, px + 1, by + 1, 4, 1, tone(c, 1)); // zip line
    dot(buf, px + 1, by + 1, tone(m, 4)); dot(buf, px + 2, by + 1, tone(m, 2));
    return;
  }
  fill(buf, t.x, by, t.w, 1, tone(c, 1));
  const px = t.x + t.w - 3;
  fill(buf, px, by, 5, 4, tone(c, 2));
  fill(buf, px, by, 5, 1, tone(c, 3)); dot(buf, px, by, tone(c, 4));
  fill(buf, px + 4, by, 1, 4, tone(c, 1)); fill(buf, px, by + 3, 5, 1, tone(c, 1));
  dot(buf, px + 1, by + 1, tone(m, 4)); dot(buf, px + 2, by + 1, tone(m, 2));
}

const A = (id, name, group, tags, colors, draw) => ({ id, name, slot: 'accessory', layers: ['accessories'], tags, group, colors, draw });
const ONE = (label, def) => [{ key: 'primary', label, default: def }];
const TWO = (l1, d1, l2, d2) => [{ key: 'primary', label: l1, default: d1 }, { key: 'secondary', label: l2, default: d2 }];

export const ITEMS = [
  A('watch', 'Relógio', 'Relógios e pulseiras', ['uni'], TWO('Pulseira', '#2c2c36', 'Caixa', '#c3c9ce'), drawWatch),
  A('smartwatch', 'Smartwatch', 'Relógios e pulseiras', ['uni'], TWO('Pulseira', '#2c2c36', 'Tela', '#62e3ff'), drawSmartwatch),
  A('bracelet', 'Pulseira', 'Relógios e pulseiras', ['uni'], ONE('Cor', '#b54038'), drawBracelet),
  A('ring', 'Anel', 'Joias', ['uni'], TWO('Metal', '#e9b25a', 'Pedra', '#e0508f'), drawRing),
  A('chain', 'Corrente', 'Joias', ['uni'], ONE('Metal', '#e9b25a'), drawChain),
  A('pearls', 'Colar de pérolas', 'Joias', ['fem'], ONE('Pérolas', '#f2eee6'), drawPearls),
  A('choker', 'Gargantilha', 'Joias', ['fem'], TWO('Faixa', '#7a2f4a', 'Pingente', '#dfe5ea'), drawChoker),
  A('earring', 'Brinco', 'Joias', ['uni'], ONE('Metal', '#e9b25a'), drawEarring),
  A('hoops', 'Brincos de argola grandes', 'Joias', ['fem'], ONE('Metal', '#e9b25a'), drawHoops),
  A('nose-piercing', 'Piercing no nariz', 'Piercings', ['uni'], ONE('Metal', '#dfe5ea'), drawNosePiercing),
  A('brow-piercing', 'Piercing na sobrancelha', 'Piercings', ['uni'], ONE('Metal', '#dfe5ea'), drawBrowPiercing),
  A('sunglasses', 'Óculos escuros', 'Óculos', ['uni'], TWO('Armação', '#1a1820', 'Lente', '#2f4a73'), drawSunglasses),
  A('glasses', 'Óculos de grau', 'Óculos', ['uni'], TWO('Armação', '#2a2430', 'Lente', '#bfe3f5'), (b, P, o) => drawGlasses(b, P, o, false)),
  A('round-glasses', 'Óculos redondos', 'Óculos', ['uni'], TWO('Armação', '#d7a440', 'Lente', '#bfe3f5'), (b, P, o) => drawGlasses(b, P, o, true)),
  A('mask', 'Máscara', 'Rosto', ['uni'], TWO('Máscara', '#d8e8f2', 'Elástico', '#7fa8c4'), drawMask),
  A('scarf', 'Cachecol', 'Pescoço', ['uni'], TWO('Cor principal', '#c63a2f', 'Listras', '#f2efe6'), drawScarf),
  A('headphones', 'Fone no pescoço', 'Pescoço', ['uni'], TWO('Fone', '#c63a2f', 'Almofadas', '#2c2c36'), drawHeadphones),
  A('backpack', 'Mochila', 'Bolsas', ['uni'], TWO('Mochila', '#3f7bb5', 'Alças e detalhes', '#2a2a33'), drawBackpack),
  A('crossbody', 'Bolsa transversal', 'Bolsas', ['fem'], TWO('Bolsa', '#9a5a32', 'Fecho', '#e9b25a'), drawCrossbody),
  A('fanny-pack', 'Pochete', 'Bolsas', ['uni'], TWO('Pochete', '#2f4f7a', 'Zíper', '#c3c9ce'), drawFannyPack),
];
