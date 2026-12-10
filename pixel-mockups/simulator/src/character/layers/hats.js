// Hats: cap (custom front), flat cap, beanie, bucket, cowboy, visor, bandana. Slot 'hat', layer 'hat'.
// Everything is anchored on the rig: P.head, P.hatTop (skull top-center) and P.brimY, which all move with
// the breathing/walk bob. Light comes from the upper left; the compositor adds the final outline.
import { dot, fill, tone, paintGrid } from '../../gfx/draw.js';
import { rampFrom } from '../../gfx/palette.js';

const R = (opts, key, def) => opts.ramps?.[key] ?? rampFrom(opts.colors?.[key] ?? def);
const SHADE = [0, 0, 0];

function dims(P) {
  const h = P.head;
  const side = P.dir !== 'down' && P.dir !== 'up';
  return { x0: h.x, x1: h.x + h.w - 1, hx: P.hatTop.x, top: P.hatTop.y, by: P.brimY, side, up: P.dir === 'up' };
}

/** Fills rows [{y, x0, x1}] with 5-tone shading lit from the upper left (bevelled edges). */
function shape(buf, rows, ramp, { flat = false } = {}) {
  if (!rows.length) return;
  const minX = Math.min(...rows.map((r) => r.x0));
  const maxX = Math.max(...rows.map((r) => r.x1));
  const minY = rows[0].y;
  const maxY = rows[rows.length - 1].y;
  for (const r of rows) {
    for (let x = r.x0; x <= r.x1; x++) {
      const u = (x - minX) / Math.max(1, maxX - minX);
      const v = (r.y - minY) / Math.max(1, maxY - minY);
      const s = 1 - u * 0.95 - v * 0.8;
      let i = s > 0.72 ? 4 : s > 0.3 ? 3 : s > -0.22 ? 2 : 1;
      if (flat) i = 2;
      if (x === r.x0) i = Math.max(i, 3);
      if (x === r.x1) i = Math.min(i, 1);
      if (r.y === maxY) i = Math.min(i, 1);
      if (r.y === minY && x < r.x0 + 2) i = Math.max(i, 3);
      dot(buf, x, r.y, tone(ramp, i));
    }
  }
}
const rowsOf = (list) => list.map(([y, x0, x1]) => ({ y, x0, x1 }));
const band = (buf, y, x0, x1, c) => fill(buf, x0, y, x1 - x0 + 1, 1, c);
const dark = (buf, x, y, a) => dot(buf, x, y, [SHADE[0], SHADE[1], SHADE[2], a]);

/** Soft cast shadow of a brim/band on the forehead, one row. */
function castShadow(buf, y, x0, x1, a = 46) {
  for (let x = x0; x <= x1; x++) dark(buf, x, y, a);
}

// --- cap -------------------------------------------------------------------------------------------------
function drawCap(buf, P, opts, flat) {
  const d = dims(P);
  const pri = R(opts, 'primary', '#c63a2f');
  const sec = R(opts, 'secondary', '#a82d25');
  const top = d.top - (flat ? 3 : 3);
  const crownBottom = d.by - 2;

  if (d.up) {
    const rows = [];
    for (let y = top; y <= d.by; y++) {
      const k = y === top ? (flat ? 2 : 3) : y === top + 1 ? (flat ? 0 : 1) : 0;
      rows.push([y, d.x0 + k, d.x1 - k]);
    }
    shape(buf, rowsOf(rows), pri);
    // seams
    for (let y = top + 1; y < d.by - 3; y++) dot(buf, d.hx - 1, y, tone(pri, 1));
    dot(buf, d.hx - 1, top, tone(pri, 3)); dot(buf, d.hx, top, tone(pri, 3));
    // lower band + adjuster opening (the strap)
    band(buf, d.by - 1, d.x0, d.x1, tone(pri, 1));
    band(buf, d.by, d.x0 + 1, d.x1 - 1, tone(pri, 0));
    fill(buf, d.hx - 2, d.by - 3, 4, 3, tone(pri, 0));
    band(buf, d.by - 2, d.hx - 2, d.hx + 1, tone(sec, 2));
    dot(buf, d.hx - 2, d.by - 2, tone(sec, 3));
    dot(buf, d.hx - 2, d.by - 1, tone(pri, 1)); dot(buf, d.hx + 1, d.by - 1, tone(pri, 1));
    return;
  }

  if (!d.side) {
    // front view: dome + brim band wider than the head
    const rows = [];
    for (let y = top; y <= crownBottom; y++) {
      const k = flat ? (y === top ? 2 : 0) : y === top ? 3 : y === top + 1 ? 1 : 0;
      rows.push([y, d.x0 + k, d.x1 - k]);
    }
    shape(buf, rowsOf(rows), pri);
    if (flat) {
      // flat cap: logo patch + front seam
      fill(buf, d.hx - 2, d.by - 5, 4, 2, tone(sec, 3));
      band(buf, d.by - 5, d.hx - 2, d.hx + 1, tone(sec, 4));
      band(buf, d.by - 3, d.hx - 2, d.hx + 1, tone(sec, 1));
      dot(buf, d.hx + 1, d.by - 4, tone(sec, 2));
    } else {
      dot(buf, d.hx - 1, top, tone(pri, 4)); dot(buf, d.hx, top, tone(pri, 3)); // button
    }
    // custom front panel on the crown above the brim, centered on hatTop.x
    const grid = opts.custom?.front;
    if (!flat && grid) {
      const gx = d.hx - 5, gy = d.by - 1 - 5;
      paintGrid(buf, grid, gx, gy);
      for (let j = 0; j < 5; j++) {
        dark(buf, gx + 9, gy + j, 60);
        dark(buf, gx + 8, gy + j, 24);
      }
      for (let i = 0; i < 10; i++) dark(buf, gx + i, gy + 4, 26);
    }
    // brim: ONE lit row; the underside only shows at the overhanging edges so the forehead and eyes stay clear
    const w = flat ? 2 : 1;
    band(buf, d.by - 1, d.x0 - w, d.x1 + w, tone(sec, 3));
    band(buf, d.by - 1, d.x0 - w, d.x0 - w + 2, tone(sec, 4));
    dot(buf, d.x1 + w, d.by - 1, tone(sec, 2));
    band(buf, d.by, d.x0 - w, d.x0 + 1, tone(sec, 1));
    band(buf, d.by, d.x1 - 1, d.x1 + w, tone(sec, 1));
    if (flat) dot(buf, d.x0 - w + 1, d.by, tone(sec, 2));
    castShadow(buf, d.by, d.x0 + 2, d.x1 - 2, 34);
    return;
  }

  // side view (face to the right): crown, brim sticking out forward, strap opening at the back
  const rows = [];
  for (let y = top; y <= crownBottom; y++) {
    const kb = y === top ? 4 : y === top + 1 ? 2 : y === top + 2 ? 1 : 0; // rounder at the back
    const kf = y === top ? 3 : y === top + 1 ? 1 : 0;
    rows.push([y, d.x0 - 1 + kb, d.x1 - 1 - kf]);
  }
  shape(buf, rowsOf(rows), pri);
  if (flat) {
    fill(buf, d.x1 - 6, d.by - 5, 2, 2, tone(sec, 3));
    dot(buf, d.x1 - 6, d.by - 5, tone(sec, 4));
  } else dot(buf, d.hx, top, tone(pri, 4));
  const grid = opts.custom?.front;
  if (!flat && grid) {
    const gx = d.x1 - 7; // columns 3..7 of the front grid
    paintGrid(buf, grid.map((r) => r.slice(3, 8)), gx, d.by - 1 - 5);
    for (let j = 0; j < 5; j++) dark(buf, gx + 4, d.by - 6 + j, 45);
  }
  // crown base band and brim
  band(buf, d.by - 2, d.x0 - 1, d.x1 - 1, tone(pri, 1));
  const bl = 3;
  band(buf, d.by - 1, d.x0 - 1, d.x1 + bl, tone(sec, 3));
  band(buf, d.by - 1, d.x1 - 2, d.x1 + 1, tone(sec, 4));
  band(buf, d.by, d.x1 - 4, d.x1 + bl - (flat ? 0 : 1), tone(sec, 1));
  if (flat) band(buf, d.by - 1, d.x1 - 4, d.x1 + bl, tone(sec, 3));
  dot(buf, d.x1 + bl, d.by - 1, tone(sec, 2));
  // strap / snap opening at the back of the crown
  dot(buf, d.x0 - 1, d.by - 1, tone(pri, 0));
  dot(buf, d.x0 - 2, d.by - 1, tone(sec, 2));
  dot(buf, d.x0 - 2, d.by, tone(sec, 1));
  dot(buf, d.x0 - 1, d.by, tone(pri, 0));
  castShadow(buf, d.by, d.x1 - 3, d.x1 - 1, 40);
}

// --- beanie ------------------------------------------------------------------------------------------------
function drawBeanie(buf, P, opts) {
  const d = dims(P);
  const pri = R(opts, 'primary', '#3f7bb5');
  const sec = R(opts, 'secondary', '#3f7bb5');
  const pom = String(opts.colors?.secondary ?? '').toLowerCase() !== String(opts.colors?.primary ?? '').toLowerCase();
  const x0 = d.x0 - 1, x1 = d.x1 + 1;
  const top = d.top - 1;
  const foldTop = d.by - 3;
  const rows = [];
  for (let y = top; y < foldTop; y++) {
    const k = y === top ? 3 : y === top + 1 ? 1 : 0;
    rows.push([y, x0 + k, x1 - k]);
  }
  shape(buf, rowsOf(rows), pri);
  // knit texture: soft diagonal rib dither on the crown
  for (let y = top + 1; y < foldTop; y++)
    for (let x = x0 + 1; x < x1; x++) if (((x + y) & 3) === 0) dot(buf, x, y, tone(pri, (x + y) & 4 ? 1 : 3));
  // fold (cuff): lit lip, vertical ribs, shaded bottom edge
  for (let y = foldTop; y <= d.by; y++) {
    for (let x = x0; x <= x1; x++) {
      let i = (x & 1) ? 3 : 2;
      if (y === foldTop) i = 4;
      if (y === d.by) i = 1;
      if (x === x1) i = 1;
      if (x === x0) i = Math.max(i, 3);
      dot(buf, x, y, tone(pri, i));
    }
  }
  if (pom) {
    const py = Math.max(0, top - 3);
    const rowsP = [[py, d.hx - 1, d.hx], [py + 1, d.hx - 2, d.hx + 1], [py + 2, d.hx - 2, d.hx + 1], [py + 3, d.hx - 1, d.hx]];
    shape(buf, rowsOf(rowsP), sec);
    dot(buf, d.hx - 1, py + 1, tone(sec, 4));
  }
}

// --- bucket ------------------------------------------------------------------------------------------------
function drawBucket(buf, P, opts) {
  const d = dims(P);
  const pri = R(opts, 'primary', '#c8b88a');
  const sec = R(opts, 'secondary', '#5a4a34');
  const top = d.top - 1;
  const cx0 = d.x0 + 1, cx1 = d.x1 - 1;
  const rows = [];
  for (let y = top; y <= d.by - 2; y++) {
    const k = y === top ? 2 : y === top + 1 ? 1 : 0;
    rows.push([y, cx0 + k, cx1 - k]);
  }
  shape(buf, rowsOf(rows), pri);
  // hat band
  band(buf, d.by - 3, cx0, cx1, tone(sec, 3));
  band(buf, d.by - 2, cx0, cx1, tone(sec, 1));
  // stitched seams on the crown
  if (!d.side) for (let y = top + 1; y < d.by - 3; y += 2) dot(buf, d.hx + 2, y, tone(pri, 1));
  // brim
  if (d.side) {
    band(buf, d.by - 1, d.x0 - 3, d.x1 + 3, tone(pri, 3));
    band(buf, d.by - 1, d.x1 - 1, d.x1 + 3, tone(pri, 4));
    band(buf, d.by, d.x0 - 3, d.x1 + 3, tone(pri, 1));
    band(buf, d.by, d.x0 - 3, d.x0 - 1, tone(pri, 0)); band(buf, d.by, d.x1 + 1, d.x1 + 3, tone(pri, 1));
    dot(buf, d.x0 - 3, d.by - 1, tone(pri, 2));
    band(buf, d.by + 1, d.x1 + 1, d.x1 + 3, tone(pri, 0));
    band(buf, d.by + 1, d.x0 - 3, d.x0 - 1, tone(pri, 0));
  } else {
    band(buf, d.by - 1, d.x0 - 1, d.x1 + 1, tone(pri, 3));
    band(buf, d.by - 1, d.x0 - 1, d.x0 + 2, tone(pri, 4));
    band(buf, d.by, d.x0 - 2, d.x1 + 2, tone(pri, 2));
    band(buf, d.by, d.x1 - 2, d.x1 + 2, tone(pri, 1));
    band(buf, d.by + 1, d.x0 - 2, d.x0 + 1, tone(pri, 1));
    band(buf, d.by + 1, d.x1 - 1, d.x1 + 2, tone(pri, 0));
    if (d.up) band(buf, d.by + 1, d.x0 + 2, d.x1 - 2, tone(pri, 1));
  }
}

// --- cowboy ------------------------------------------------------------------------------------------------
function drawCowboy(buf, P, opts) {
  const d = dims(P);
  const pri = R(opts, 'primary', '#8a5f3e');
  const sec = R(opts, 'secondary', '#2c2c36');
  const top = d.top - 2;
  const cx0 = d.x0 + 1, cx1 = d.x1 - 1 - (d.side ? 1 : 0);
  const rows = [];
  for (let y = top; y <= d.by - 2; y++) {
    const k = y === top ? 2 : y === top + 1 ? 1 : 0;
    rows.push([y, cx0 + k, cx1 - k]);
  }
  shape(buf, rowsOf(rows), pri);
  // pinched crown: center dent and crease shadow
  const cxm = d.side ? d.hx + 1 : d.hx;
  dot(buf, cxm - 1, top, tone(pri, 0)); dot(buf, cxm, top, tone(pri, 0));
  dot(buf, cxm - 1, top + 1, tone(pri, 1)); dot(buf, cxm, top + 1, tone(pri, 1));
  for (let y = top + 2; y < d.by - 3; y++) dot(buf, cxm - 1 + (y & 1), y, tone(pri, 1));
  dot(buf, cxm - 3, top + 1, tone(pri, 4)); dot(buf, cxm - 3, top + 2, tone(pri, 3));
  // hat band
  band(buf, d.by - 3, cx0, cx1, tone(sec, 3));
  band(buf, d.by - 2, cx0, cx1, tone(sec, 1));
  dot(buf, cx0, d.by - 3, tone(sec, 4));
  if (!d.side && !d.up) { dot(buf, d.hx - 1, d.by - 3, [235, 200, 90, 255]); dot(buf, d.hx, d.by - 3, [200, 160, 60, 255]); }
  if (d.side) { dot(buf, d.x1 - 4, d.by - 3, [235, 200, 90, 255]); }
  // wide brim, curled up at the ends (a smile seen from the front)
  const bx0 = d.x0 - 3, bx1 = d.x1 + 3;
  band(buf, d.by - 1, bx0, bx1, tone(pri, 2));
  band(buf, d.by - 1, bx0 + 2, bx0 + 5, tone(pri, 3));
  band(buf, d.by - 1, bx1 - 1, bx1, tone(pri, 3));
  band(buf, d.by, bx0 + 2, bx1 - 2, tone(pri, 1));
  band(buf, d.by, bx0 + 4, bx1 - 4, tone(pri, 0));
  fill(buf, bx0, d.by - 2, 2, 1, tone(pri, 4));
  fill(buf, bx1 - 1, d.by - 2, 2, 1, tone(pri, 3));
  dot(buf, bx0, d.by - 1, tone(pri, 3));
  dot(buf, bx1, d.by - 1, tone(pri, 1));
}

// --- visor -------------------------------------------------------------------------------------------------
function drawVisor(buf, P, opts) {
  const d = dims(P);
  const pri = R(opts, 'primary', '#f2efe6');
  const sec = R(opts, 'secondary', '#2b5a8c');
  const x0 = d.x0, x1 = d.side ? d.x1 - 1 : d.x1;
  for (let y = d.by - 3; y <= d.by - 1 - (d.up ? 0 : 0); y++) {
    for (let x = x0; x <= x1; x++) {
      let i = y === d.by - 3 ? 3 : y === d.by - 1 ? 1 : 2;
      if (x === x0 || x < x0 + 2 && y === d.by - 3) i = Math.max(i, 3);
      if (x === x1) i = Math.min(i, 1);
      dot(buf, x, y, tone(pri, i));
    }
  }
  if (d.up) {
    fill(buf, d.hx - 2, d.by - 3, 4, 3, tone(pri, 0));
    band(buf, d.by - 2, d.hx - 2, d.hx + 1, tone(sec, 2));
    dot(buf, d.hx - 2, d.by - 2, tone(sec, 3));
    return;
  }
  if (d.side) {
    band(buf, d.by - 1, d.x1 - 3, d.x1 + 3, tone(sec, 3));
    band(buf, d.by - 1, d.x1 - 2, d.x1 + 0, tone(sec, 4));
    band(buf, d.by, d.x1 - 3, d.x1 + 2, tone(sec, 1));
    dot(buf, d.x1 + 3, d.by - 1, tone(sec, 2));
    dot(buf, x0, d.by - 2, tone(sec, 2)); dot(buf, x0 - 1, d.by - 2, tone(sec, 1)); // velcro tab
  } else {
    band(buf, d.by - 1, d.x0 - 1, d.x1 + 1, tone(sec, 3));
    band(buf, d.by - 1, d.x0 - 1, d.x0 + 2, tone(sec, 4));
    band(buf, d.by, d.x0 - 1, d.x1 + 1, tone(sec, 1));
    dot(buf, d.x1 + 1, d.by - 1, tone(sec, 2));
  }
}

// --- bandana -----------------------------------------------------------------------------------------------
function drawBandana(buf, P, opts) {
  const d = dims(P);
  const pri = R(opts, 'primary', '#b54038');
  const sec = R(opts, 'secondary', '#f2efe6');
  const top = d.top - 1;
  const rows = [];
  for (let y = top; y <= d.by - 3; y++) {
    const k = y === top ? 4 : y === top + 1 ? 2 : y === top + 2 ? 1 : 0;
    rows.push([y, d.x0 + k - (d.side ? 1 : 0), d.x1 - k - (d.side ? 1 : 0)]);
  }
  shape(buf, rowsOf(rows), pri);
  // paisley-ish dots and ruched folds
  for (const r of rows)
    for (let x = r.x0 + 1; x < r.x1; x++) {
      if ((x + r.y * 2) % 5 === 0 && r.y > top) dot(buf, x, r.y, tone(sec, x < d.hx ? 4 : 3));
      else if ((x * 3 + r.y) % 7 === 0 && r.y > top + 1) dot(buf, x, r.y, tone(pri, 1));
    }
  // tied edge across the forehead
  const ex0 = d.x0 - (d.side ? 1 : 0), ex1 = d.x1 - (d.side ? 1 : 0);
  band(buf, d.by - 2, ex0, ex1, tone(pri, 3));
  band(buf, d.by - 1, ex0, ex1, tone(pri, 1));
  band(buf, d.by - 2, ex0, ex0 + 2, tone(pri, 4));
  dot(buf, ex1, d.by - 2, tone(pri, 2));
  if (!d.up) castShadow(buf, d.by, ex0 + 1, ex1 - 1, 38);
  // knot and tails
  if (d.up) {
    fill(buf, d.hx - 1, d.by - 2, 3, 2, tone(pri, 3));
    dot(buf, d.hx - 1, d.by - 1, tone(pri, 2)); dot(buf, d.hx + 1, d.by - 1, tone(pri, 1));
    for (let k = 0; k < 4; k++) { fill(buf, d.hx - 3 - (k >> 1), d.by + k, 2, 1, tone(pri, k < 2 ? 3 : 2)); fill(buf, d.hx + 1 + (k >> 1), d.by + k, 2, 1, tone(pri, k < 2 ? 2 : 1)); }
    dot(buf, d.hx - 3, d.by + 1, tone(sec, 4));
  } else if (d.side) {
    const kx = d.x0 - 1;
    fill(buf, kx - 1, d.by - 2, 2, 2, tone(pri, 3));
    for (let k = 0; k < 3; k++) { fill(buf, kx - 3 - k, d.by - 1 + k, 2, 1, tone(pri, 3 - (k > 1 ? 1 : 0))); fill(buf, kx - 2 - (k >> 1), d.by + k + 1, 2, 1, tone(pri, 1)); }
    dot(buf, kx - 3, d.by - 1, tone(sec, 4));
  }
}


// ===== round 2: hair accessories (keepsHair) and more hats ================================================
// keepsHair items sit ON the hair (drawn after it); everything is placed from P.hatTop.y (= skull top, follows the bob).
// In front view the image-LEFT side is the character's right = the near side in the right-facing view, so single
// items (bow, flower, clip) go on the image-left in front/side and on the image-right when seen from behind.

/** Paints rows ('.' = empty): a..d = ramp r1 tones 4..1 (a lit), A..D = ramp r2 tones 4..1. */
function sprite(buf, x, y, rows, r1, r2 = r1) {
  rows.forEach((row, j) => [...row].forEach((ch, i) => {
    if (ch === '.') return;
    const up = ch >= 'A' && ch <= 'D';
    const k = ch.toLowerCase().charCodeAt(0) - 97; // a=0
    dot(buf, x + i, y + j, tone(up ? r2 : r1, 4 - k));
  }));
}
/** Colors a list of [x,y] with a left-lit gradient over its own extent. */
function paintPts(buf, pts, ramp, { hi = 4, lo = 1 } = {}) {
  const xs = pts.map((p) => p[0]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  for (const [x, y] of pts) {
    const t = (x - x0) / Math.max(1, x1 - x0);
    dot(buf, x, y, tone(ramp, Math.round(hi - t * (hi - lo))));
  }
}
const rowPts = (y, a, b) => Array.from({ length: Math.max(0, b - a + 1) }, (_, i) => [a + i, y]);
const view = (P) => (P.dir === 'up' ? 'up' : P.dir === 'down' ? 'down' : 'side');

/** The skull-hugging arc (front/back) or tilted ring (side) shared by the tiara, flower crown and hairband. */
function arcPts(P, thick = 1) {
  const ty = P.hatTop.y, v = view(P);
  let pts;
  if (v === 'side') {
    pts = [...rowPts(ty - 1, 10, 15), ...rowPts(ty, 8, 9), ...rowPts(ty, 16, 17), [7, ty + 1], [18, ty + 1]];
    if (thick > 1) pts.push(...rowPts(ty, 10, 15), [8, ty + 1], [9, ty + 1], [16, ty + 1], [17, ty + 1], [7, ty + 2], [18, ty + 2]);
  } else {
    pts = [...rowPts(ty - 1, 8, 15), ...rowPts(ty, 6, 7), ...rowPts(ty, 16, 17), [5, ty + 1], [18, ty + 1], [4, ty + 2], [19, ty + 2]];
    if (thick > 1) pts.push(...rowPts(ty, 8, 15), [6, ty + 1], [7, ty + 1], [16, ty + 1], [17, ty + 1], [5, ty + 2], [18, ty + 2], [4, ty + 3], [19, ty + 3]);
  }
  return pts;
}

function drawTiara(buf, P, opts) {
  const g = R(opts, 'primary', '#e9c25a');
  const gem = R(opts, 'secondary', '#e0508f');
  const ty = P.hatTop.y, v = view(P);
  paintPts(buf, arcPts(P), g, { hi: 4, lo: 1 });
  if (v === 'side') {
    paintPts(buf, [[13, ty - 3], [13, ty - 2], [11, ty - 2], [15, ty - 2]], g, { hi: 4, lo: 2 });
    dot(buf, 13, ty - 1, tone(gem, 4)); dot(buf, 14, ty - 1, tone(gem, 2));
    return;
  }
  paintPts(buf, [[9, ty - 2], [14, ty - 2], [11, ty - 3], [12, ty - 3], [11, ty - 2], [12, ty - 2]], g, { hi: 4, lo: 2 });
  dot(buf, 9, ty - 2, tone(g, 4)); dot(buf, 14, ty - 2, tone(g, 3));
  if (v === 'down') { dot(buf, 11, ty - 1, tone(gem, 4)); dot(buf, 12, ty - 1, tone(gem, 2)); dot(buf, 11, ty - 2, tone(gem, 3)); dot(buf, 12, ty - 2, tone(gem, 3)); }
}

const BOW = [
  '.aa...BB.',
  'abbbBBccd',
  'abbcBCccd',
  '.bcc.Ccd.',
  '..cd.dc..',
];
function drawBow(buf, P, opts) {
  const r = R(opts, 'primary', '#e8607f');
  const k = R(opts, 'secondary', '#c13a5c');
  const ty = P.hatTop.y, v = view(P);
  const x = v === 'down' ? 3 : v === 'side' ? 6 : 15;
  sprite(buf, x, ty - 1, BOW, r, k);
}

function drawClip(buf, P, opts) {
  const c = R(opts, 'primary', '#f06a9b');
  const j = R(opts, 'secondary', '#ffe27a');
  const ty = P.hatTop.y, v = view(P);
  const [x, y] = v === 'down' ? [5, ty + 2] : v === 'side' ? [12, ty + 2] : [14, ty + 3];
  sprite(buf, x, y, ['abbc', 'cddd'], c);
  dot(buf, x + 1, y, tone(j, 4));
  if (v === 'down') { sprite(buf, x + 6, y - 1, ['abbc', 'cddd'], c); dot(buf, x + 7, y - 1, tone(j, 4)); } // pair at the other temple
  if (v === 'up') sprite(buf, x - 8, y - 1, ['abbc', 'cddd'], c);
}

const FLOWER = [
  '.aba.',
  'abbbc',
  'bbDbc',
  'cbbcd',
  '.cdc.',
];
function drawFlower(buf, P, opts) {
  const p = R(opts, 'primary', '#f2a0c0');
  const c = R(opts, 'secondary', '#ffd84a');
  const ty = P.hatTop.y, v = view(P);
  const [x, y] = v === 'down' ? [3, ty - 1] : v === 'side' ? [8, ty] : [16, ty];
  sprite(buf, x, y, FLOWER, p, c);
  dot(buf, x + 2, y + 2, tone(c, 4)); dot(buf, x + 3, y + 2, tone(c, 3)); dot(buf, x + 2, y + 3, tone(c, 2));
  const leaf = rampFrom('#4b9550'); // little leaf
  const lx = x + (v === 'up' ? 5 : -1);
  dot(buf, lx, y + 4, tone(leaf, 3)); dot(buf, lx, y + 5, tone(leaf, 2));
}

function drawFlowerCrown(buf, P, opts) {
  const fl = R(opts, 'primary', '#f7b6cf');
  const lf = R(opts, 'secondary', '#4b9550');
  const ty = P.hatTop.y, v = view(P);
  paintPts(buf, arcPts(P, 2), lf, { hi: 3, lo: 1 });
  const bloom = (x, y, big) => {
    dot(buf, x, y, tone(fl, 4)); dot(buf, x + 1, y, tone(fl, 3)); dot(buf, x, y + 1, tone(fl, 2)); dot(buf, x + 1, y + 1, tone(fl, 3));
    if (big) { dot(buf, x - 1, y, tone(fl, 3)); dot(buf, x + 2, y + 1, tone(fl, 2)); dot(buf, x, y - 1, tone(fl, 4)); dot(buf, x + 1, y - 1, tone(fl, 3)); }
    dot(buf, x + 1, y, [255, 216, 74, 255]);
  };
  const spots = v === 'side' ? [[9, ty - 1, 0], [13, ty - 2, 1], [16, ty - 1, 0], [7, ty + 1, 0]]
    : [[11, ty - 2, 1], [7, ty - 1, 0], [15, ty - 1, 0], [4, ty + 1, 0], [18, ty + 1, 0]];
  for (const [x, y, big] of spots) bloom(x, y, big);
  for (const [x, y] of v === 'side' ? [[11, ty - 2], [15, ty - 2]] : [[9, ty - 2], [14, ty - 2], [5, ty], [18, ty - 1]]) dot(buf, x, y, tone(lf, 4));
}

function drawHairband(buf, P, opts) {
  const c = R(opts, 'primary', '#e07a9a');
  const ty = P.hatTop.y, v = view(P);
  if (v === 'side') {
    // the band runs over the head in the plane of the ears: seen from the side it is a strip from the ear to the crown
    const pts = [...rowPts(ty - 1, 10, 13)];
    for (let y = ty; y <= ty + 5; y++) pts.push([10, y], [11, y]);
    paintPts(buf, pts, c, { hi: 4, lo: 2 });
    for (let y = ty; y <= ty + 5; y++) dot(buf, 11, y, tone(c, 2));
    dot(buf, 12, ty - 1, tone(c, 3)); dot(buf, 13, ty - 1, tone(c, 2));
    dot(buf, 10, ty - 1, tone(c, 4)); dot(buf, 10, ty, tone(c, 4));
    return;
  }
  paintPts(buf, arcPts(P, 2), c, { hi: 4, lo: 1 });
  for (const x of [9, 10]) dot(buf, x, ty - 1, tone(c, 4)); // sheen along the top
}

// --- beret ------------------------------------------------------------------------------------------------
function drawBeret(buf, P, opts) {
  const d = dims(P);
  const pri = R(opts, 'primary', '#8c3b52');
  const t = d.top;
  const side = d.side;
  const rows = side
    ? [[t - 2, 7, 15], [t - 1, 5, 18], [t, 4, 19], [t + 1, 4, 20], [t + 2, 5, 19]]
    : [[t - 2, 7, 15], [t - 1, 5, 18], [t, 3, 19], [t + 1, 3, 20], [t + 2, 4, 19]];
  shape(buf, rowsOf(rows), pri);
  for (const [x, y] of [[8, t], [11, t - 1], [14, t], [10, t + 1], [16, t + 1]]) dot(buf, x, y, tone(pri, 1)); // folds from the nub
  dot(buf, 8, t - 1, tone(pri, 4)); dot(buf, 6, t, tone(pri, 4));
  dot(buf, 11, t - 3, tone(pri, 3)); dot(buf, 12, t - 3, tone(pri, 2)); // nub
  const bx0 = d.up ? 4 : 5, bx1 = side ? 18 : d.up ? 19 : 18; // inner band hugging the head
  band(buf, t + 3, bx0, bx1, tone(pri, 1));
  band(buf, t + 4, bx0, bx1, tone(pri, 0));
  if (d.up) band(buf, t + 5, bx0, bx1, tone(pri, 0));
  else { for (const x of [4, 5, 18, 19]) dot(buf, x, t + 5, tone(pri, 0)); castShadow(buf, t + 5, 7, 16, 32); }
}

// --- sun hat (wide brim) -------------------------------------------------------------------------------------
function drawSunHat(buf, P, opts) {
  const d = dims(P);
  const pri = R(opts, 'primary', '#e8cf8c');
  const sec = R(opts, 'secondary', '#d9577a');
  const t = d.top - 2;
  const cx0 = 6, cx1 = 17;
  const rows = [];
  for (let y = t; y <= d.by - 3; y++) { const k = y === t ? 2 : y === t + 1 ? 1 : 0; rows.push([y, cx0 + k, cx1 - k]); }
  shape(buf, rowsOf(rows), pri);
  for (let y = t + 1; y < d.by - 3; y++) for (let x = cx0 + 1; x < cx1; x++) if (((x + y * 2) & 3) === 0) dot(buf, x, y, tone(pri, (x & 1) ? 1 : 3)); // straw weave
  band(buf, d.by - 3, cx0, cx1, tone(sec, 3)); band(buf, d.by - 2, cx0, cx1, tone(sec, 1)); // ribbon
  dot(buf, cx0, d.by - 3, tone(sec, 4)); dot(buf, cx0 + 1, d.by - 3, tone(sec, 4));
  if (!d.up) { // bow on the near side
    const bx = d.side ? 8 : 7;
    dot(buf, bx, d.by - 4, tone(sec, 4)); dot(buf, bx + 1, d.by - 3, tone(sec, 4)); dot(buf, bx + 2, d.by - 4, tone(sec, 3));
    dot(buf, bx + 1, d.by - 2, tone(sec, 2)); dot(buf, bx, d.by - 1, tone(sec, 2)); dot(buf, bx + 2, d.by - 1, tone(sec, 1));
  }
  const bx0 = 1, bx1 = 22; // wide floppy brim
  for (let x = bx0; x <= bx1; x++) {
    const edge = x <= bx0 + 1 || x >= bx1 - 1;
    const u = (x - bx0) / (bx1 - bx0);
    dot(buf, x, d.by - 1, tone(pri, u < 0.25 ? 4 : u < 0.65 ? 3 : 2));
    dot(buf, x, d.by, tone(pri, edge ? 2 : (x & 1) ? 1 : 0));
    if (edge) dot(buf, x, d.by + 1, tone(pri, x < 12 ? 1 : 0));
    if (!edge && (x + 1) % 4 === 0) dot(buf, x, d.by - 1, tone(pri, 2));
  }
  dot(buf, bx0, d.by - 2, tone(pri, 3)); dot(buf, bx1, d.by - 2, tone(pri, 2));
}

// --- satin bonnet --------------------------------------------------------------------------------------------
function drawBonnet(buf, P, opts) {
  const d = dims(P);
  const pri = R(opts, 'primary', '#cf6ea0');
  const sec = R(opts, 'secondary', '#a84879');
  const t = d.top;
  if (d.side) {
    shape(buf, rowsOf([[t - 3, 9, 15], [t - 2, 6, 17], [t - 1, 4, 19], [t, 3, 19], [t + 1, 3, 19], [t + 2, 3, 19], [t + 3, 3, 18]]), pri);
    shape(buf, rowsOf([[t + 4, 3, 9], [t + 5, 3, 9], [t + 6, 3, 9], [t + 7, 3, 9], [t + 8, 3, 9]]), pri); // puff at the nape
    band(buf, t + 3, 3, 18, tone(sec, 2)); band(buf, t + 4, 5, 18, tone(sec, 1)); // elastic across the forehead
    band(buf, t + 9, 3, 9, tone(sec, 2)); band(buf, t + 10, 4, 9, tone(sec, 1)); // nape elastic
  } else if (d.up) {
    shape(buf, rowsOf([[t - 3, 9, 14], [t - 2, 6, 17], [t - 1, 4, 19], ...Array.from({ length: 9 }, (_, i) => [t + i, 3, 20])]), pri);
    band(buf, t + 9, 4, 19, tone(sec, 2)); band(buf, t + 10, 5, 18, tone(sec, 1));
    band(buf, t + 11, 7, 16, tone(pri, 2)); band(buf, t + 12, 8, 15, tone(pri, 1));
  } else {
    shape(buf, rowsOf([[t - 3, 9, 14], [t - 2, 6, 17], [t - 1, 4, 19], [t, 3, 20], [t + 1, 3, 20], [t + 2, 3, 20]]), pri);
    band(buf, t + 3, 4, 19, tone(sec, 2)); band(buf, t + 4, 5, 18, tone(sec, 1));
    for (const x of [4, 5, 18, 19]) dot(buf, x, t + 5, tone(sec, 0));
    castShadow(buf, t + 5, 7, 16, 30);
  }
  // satin sheen: diagonal bright streaks
  for (const [x, y] of [[7, t - 1], [6, t], [5, t + 1], [8, t - 2]]) dot(buf, x, y, tone(pri, 4));
  for (const [x, y] of [[13, t - 1], [14, t], [15, t + 1]]) dot(buf, x, y, tone(pri, 3));
}

const H = (id, name, group, tags, extra) => ({ id, name, slot: 'hat', layers: ['hat'], tags, group, ...extra });
export const ITEMS = [
  {
    id: 'cap', name: 'Boné', slot: 'hat', layers: ['hat'], tags: ['uni'], group: 'Bonés',
    colors: [
      { key: 'primary', label: 'Cor principal', default: '#c63a2f' },
      { key: 'secondary', label: 'Cor da aba', default: '#a82d25' },
    ],
    custom: { front: { w: 10, h: 5 }, label: 'Frente do boné' },
    draw: (buf, P, opts) => drawCap(buf, P, opts, false),
  },
  H('cap-flat', 'Boné aba reta', 'Bonés', ['uni'], {
    colors: [{ key: 'primary', label: 'Cor principal', default: '#2c3e5a' }, { key: 'secondary', label: 'Aba e detalhe', default: '#e8e2d0' }],
    draw: (buf, P, opts) => drawCap(buf, P, opts, true),
  }),
  H('visor', 'Viseira', 'Bonés', ['uni'], {
    colors: [{ key: 'primary', label: 'Faixa', default: '#f2efe6' }, { key: 'secondary', label: 'Aba', default: '#2b5a8c' }],
    draw: drawVisor,
  }),
  H('beanie', 'Gorro', 'Gorros e toucas', ['uni'], {
    colors: [{ key: 'primary', label: 'Cor do gorro', default: '#3f7bb5' }, { key: 'secondary', label: 'Pompom (igual ao gorro = sem pompom)', default: '#3f7bb5' }],
    draw: drawBeanie,
  }),
  H('satin-bonnet', 'Touca de cetim', 'Gorros e toucas', ['fem'], {
    colors: [{ key: 'primary', label: 'Cetim', default: '#cf6ea0' }, { key: 'secondary', label: 'Elástico', default: '#a84879' }],
    draw: drawBonnet,
  }),
  H('beret', 'Boina', 'Chapéus', ['fem'], {
    colors: [{ key: 'primary', label: 'Cor da boina', default: '#8c3b52' }],
    draw: drawBeret,
  }),
  H('bucket', 'Chapéu de pescador', 'Chapéus', ['uni'], {
    colors: [{ key: 'primary', label: 'Cor do chapéu', default: '#c8b88a' }, { key: 'secondary', label: 'Faixa', default: '#5a4a34' }],
    draw: drawBucket,
  }),
  H('sunhat', 'Chapéu de sol', 'Chapéus', ['fem'], {
    colors: [{ key: 'primary', label: 'Palha', default: '#e8cf8c' }, { key: 'secondary', label: 'Fita', default: '#d9577a' }],
    draw: drawSunHat,
  }),
  H('cowboy', 'Chapéu de cowboy', 'Chapéus', ['masc'], {
    colors: [{ key: 'primary', label: 'Cor do chapéu', default: '#8a5f3e' }, { key: 'secondary', label: 'Faixa', default: '#2c2c36' }],
    draw: drawCowboy,
  }),
  H('bandana', 'Bandana', 'Faixas e lenços', ['uni'], {
    colors: [{ key: 'primary', label: 'Cor da bandana', default: '#b54038' }, { key: 'secondary', label: 'Estampa', default: '#f2efe6' }],
    draw: drawBandana,
  }),
  // --- hair accessories: keepsHair = the hair layer must draw the FULL hair under them (they are not real hats) ---
  H('hairband', 'Faixa de cabelo', 'Acessórios de cabelo', ['fem'], {
    keepsHair: true,
    colors: [{ key: 'primary', label: 'Cor da faixa', default: '#e07a9a' }],
    draw: drawHairband,
  }),
  H('bow', 'Laço', 'Acessórios de cabelo', ['fem'], {
    keepsHair: true,
    colors: [{ key: 'primary', label: 'Fita', default: '#e8607f' }, { key: 'secondary', label: 'Nó', default: '#c13a5c' }],
    draw: drawBow,
  }),
  H('hairclip', 'Presilha', 'Acessórios de cabelo', ['fem'], {
    keepsHair: true,
    colors: [{ key: 'primary', label: 'Presilha', default: '#f06a9b' }, { key: 'secondary', label: 'Brilho', default: '#ffe27a' }],
    draw: drawClip,
  }),
  H('hairflower', 'Flor no cabelo', 'Acessórios de cabelo', ['fem'], {
    keepsHair: true,
    colors: [{ key: 'primary', label: 'Pétalas', default: '#f2a0c0' }, { key: 'secondary', label: 'Miolo', default: '#ffd84a' }],
    draw: drawFlower,
  }),
  H('flower-crown', 'Coroa de flores', 'Coroas e tiaras', ['fem'], {
    keepsHair: true,
    colors: [{ key: 'primary', label: 'Flores', default: '#f7b6cf' }, { key: 'secondary', label: 'Folhas', default: '#4b9550' }],
    draw: drawFlowerCrown,
  }),
  H('tiara', 'Tiara', 'Coroas e tiaras', ['fem'], {
    keepsHair: true,
    colors: [{ key: 'primary', label: 'Metal', default: '#e9c25a' }, { key: 'secondary', label: 'Pedra', default: '#e0508f' }],
    draw: drawTiara,
  }),
];
