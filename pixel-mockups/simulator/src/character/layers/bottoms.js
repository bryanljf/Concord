// Bottoms: shorts, jeans, sweatpants, cargo, skirt, gym shorts and the two CUSTOM (pixel-paint) ones.
//
// Layers: ['backLeg', 'bottoms']. Legs with `front: false` (side view) are drawn in 'backLeg', everything
// else (front legs, the pelvis/hip fill and skirts) in 'bottoms'.
//
// Patterns: every non-custom bottom exposes `patterns: [{ id, name }]`; the editor stores
// the choice in `config.bottom.pattern` ('liso' | 'listras' | 'xadrez' | 'camuflado', default 'liso') and
// draw() reads `opts.config.bottom.pattern` (fallback `opts.pattern`). Pattern uses colors.primary (base)
// and colors.secondary (pattern color). Patterns are anchored to each leg's local coordinates, so they move
// with the legs when walking. Gym shorts also use `secondary` for the waistband and the side stripe.
//
// Custom grids (8x7 front/back): left leg = cols 0-3, right leg = cols 4-7, row r = leg row r. Null cells
// show the base fabric (colors.primary). Side view uses the middle columns (front leg 3-5, back leg 2-4).
// NOTE: 'shorts-custom' only shows the first 4 rows (leg rows 0-3: Bermuda length); 'pants-custom' shows all.
import { dot, hex } from '../../gfx/draw.js';
import { rampFrom } from '../../gfx/palette.js';

const PATTERNS = ['liso', 'listras', 'xadrez', 'camuflado'];
const PATTERN_LIST = [
  { id: 'liso', name: 'Liso' }, { id: 'listras', name: 'Listras' },
  { id: 'xadrez', name: 'Xadrez' }, { id: 'camuflado', name: 'Camuflado' },
];

const SKIP = Symbol('skip'); // deco() result: leave the pixel untouched (skin or whatever is beneath shows through)
const clampT = (i) => Math.max(0, Math.min(4, i));
const rampOf = (opts, key, def) => opts.ramps?.[key] ?? rampFrom(opts.colors?.[key] ?? def);
const patternOf = (opts) => {
  const p = opts.config?.bottom?.pattern ?? opts.pattern ?? 'liso';
  return PATTERNS.includes(p) ? p : 'liso';
};

/** 0 = base color, 1 = pattern color, 2 = darker base. (u = along the leg, v = across.) */
function patPick(pat, u, v, seed) {
  if (pat === 'listras') return (u + 1) % 3 === 0 ? 1 : 0;
  if (pat === 'xadrez') return ((u >> 1) + (v >> 1)) & 1 ? 1 : 0;
  if (pat === 'camuflado') {
    const n = Math.sin(u * 1.9 + seed) + Math.cos(v * 1.7 - u * 0.6 + seed * 1.3) * 0.9 + Math.sin((u + v) * 1.1 + seed) * 0.6;
    return n > 0.75 ? 1 : n < -0.7 ? 2 : 0;
  }
  return 0;
}

function partsOf(P) {
  const side = P.dir === 'right' || P.dir === 'left';
  const sit = P.pose === 'sit';
  const tb = P.torso.y + P.torso.h; // torso bottom row (exclusive)
  const parts = P.legs.map((l) => ({
    r: l, id: l.id, back: l.front === false, side, sit,
    kind: side && sit && l.id === 'S' ? 'shin' : 'leg',
    horiz: side && sit && l.id !== 'S',
    waist: l.y <= tb,
  }));
  if (parts.length) {
    const top = Math.min(...parts.map((p) => p.r.y));
    if (top > tb) {
      let x, w;
      if (side) { x = P.torso.x + 1; w = P.torso.w - 1; }
      else {
        x = Math.min(...parts.map((p) => p.r.x));
        w = Math.max(...parts.map((p) => p.r.x + p.r.w)) - x;
      }
      parts.push({ r: { x, y: tb, w, h: top - tb }, id: 'P', back: false, side, sit, kind: 'pelvis', horiz: false, waist: true });
    }
  }
  return parts;
}

function customCell(part, lx, ly, P, grids) {
  const g = P.dir === 'up' ? grids?.back ?? grids?.front : grids?.front;
  if (!g || part.kind === 'pelvis') return null;
  let col, row = ly;
  if (!part.side) col = (part.id === 'R' ? 4 : 0) + lx;
  else if (part.horiz) { col = lx; row = ly + 1; }
  else if (part.kind === 'shin') { col = 3 + lx; row = 4 + ly; }
  else col = (part.id === 'B' ? 2 : 3) + lx;
  return g[Math.min(6, row)]?.[Math.min(7, col)] ?? null;
}

function shadeHex(c, k) {
  const [r, g, b] = hex(c);
  return [Math.min(255, Math.round(r * k)), Math.min(255, Math.round(g * k)), Math.min(255, Math.round(b * k)), 255];
}

/** Paints legs / pelvis. spec: { cover(part)->{w,h}|null, deco(env)->color|undefined, band: 'p'|'s', custom, flare, noHem } */
function drawLegs(buf, P, opts, layer, spec) {
  const R = { p: rampOf(opts, 'primary', spec.defP), s: rampOf(opts, 'secondary', spec.defS) };
  const pat = spec.custom ? 'liso' : patternOf(opts);
  const grids = opts.custom;
  for (const part of partsOf(P)) {
    if (layer === 'backLeg' ? !part.back : part.back) continue;
    const { r } = part;
    const cov = spec.cover(part);
    if (!cov) continue;
    const seed = part.id.charCodeAt(0);
    for (let ly = 0; ly < cov.h; ly++)
      for (let lx = 0; lx < cov.w; lx++) {
        let s = part.horiz ? (ly === 0 ? 3 : ly === r.h - 1 ? 1 : 2) : r.w <= 1 ? 2 : lx === 0 ? 3 : lx === r.w - 1 ? 1 : 2;
        if (part.back) s = Math.max(0, s - 1);
        const u = part.horiz ? lx : ly, v = part.horiz ? ly : lx;
        const edge = part.kind === 'pelvis' ? 99 : part.horiz ? cov.w - 1 - lx : cov.h - 1 - ly;
        const waist = part.waist && ly === 0 && !part.horiz;
        let c;
        if (waist) c = (spec.band === 's' ? R.s : R.p)[s >= 3 ? 2 : 1];
        else {
          if (edge === 0 && !spec.noHem) s = Math.max(0, s - 1);
          const k = patPick(pat, u, v, seed);
          c = k === 0 ? R.p[s] : k === 1 ? R.s[s] : R.p[Math.max(0, s - 1)];
          const env = { part, lx, ly, u, v, s, edge, R, P, cov, c, T: clampT };
          const d = spec.deco?.(env);
          if (d === SKIP) continue;
          c = d ?? c;
          if (spec.custom) {
            const g = customCell(part, lx, ly, P, grids);
            if (g) c = shadeHex(g, (part.back ? 0.8 : 1) * (lx === r.w - 1 && !part.horiz ? 0.82 : 1) * (edge === 0 ? 0.86 : 1) * (lx === 0 && !part.horiz ? 1.05 : 1));
          }
        }
        dot(buf, r.x + lx, r.y + ly, c);
      }
    if (spec.ext && part.kind === 'leg' && !part.horiz) {
      // wide legs: extra pixels outward, growing toward the hem
      const leftSide = part.side ? part.back : part.id === 'L';
      for (let ly = 0; ly < cov.h; ly++) {
        const fromHem = cov.h - 1 - ly;
        const n = spec.ext(fromHem);
        for (let k = 1; k <= n; k++) {
          let s = leftSide ? (k === n ? 3 : 2) : (k === n ? 1 : 2);
          if (part.back) s = Math.max(0, s - 1);
          if (fromHem === 0) s = Math.max(0, s - 1);
          const kk = patPick(pat, ly, leftSide ? -k : r.w - 1 + k, part.id.charCodeAt(0));
          dot(buf, leftSide ? r.x - k : r.x + r.w - 1 + k, r.y + ly, kk === 1 ? R.s[s] : R.p[s]);
        }
      }
    }
    if (spec.flare && !part.side && part.kind === 'leg') {
      const y = r.y + cov.h - 1;
      dot(buf, part.id === 'L' ? r.x - 1 : r.x + r.w, y, R.p[1]);
    }
  }
}

// --- decorations ---------------------------------------------------------------------------------------
const GOLD = '#d8b35a';
const isDown = (e) => e.P.dir === 'down';
const isUp = (e) => e.P.dir === 'up';
const isSideLeg = (e) => e.part.side && !e.part.horiz && e.part.kind === 'leg';

/** Little back-pocket outline (jeans, cargo), 2x2 on each leg. */
function backPocket(e) {
  if (!isUp(e)) return undefined;
  if ((e.lx === 1 || e.lx === 2) && e.ly === 1) return e.R.p[clampT(e.s + 1)];
  if ((e.lx === 1 || e.lx === 2) && e.ly === 2) return e.R.p[clampT(e.s - 1)];
  return undefined;
}

function jeansDeco(e) {
  const { part, lx, ly, R, s } = e;
  const left = part.id === 'L';
  if (isDown(e)) {
    // button + fly seam at the center, pocket slashes (lighter stitching)
    if (!left && lx === 0 && ly === 0) return hex(GOLD);
    if (!left && lx === 0 && ly >= 1 && ly <= 3) return R.p[1];
    const pk = left ? [[0, 1], [1, 2], [2, 2]] : [[3, 1], [2, 2], [1, 2]];
    if (ly > 0 && pk.some(([a, b]) => a === lx && b === ly)) return R.p[clampT(s + 1)];
  }
  if (isSideLeg(e) && !part.back) {
    if ((lx === 0 && ly === 1) || (lx === 1 && ly === 2)) return R.p[clampT(s + 1)];
  }
  if (e.part.kind !== 'pelvis' && (lx === 1 || lx === 2) && ly === 4 && !e.part.horiz) return R.p[clampT(s + 1)]; // faded knee
  if (e.part.horiz && ly === 1 && lx > 1 && lx < 5) return R.p[clampT(s + 1)];
  return backPocket(e);
}

function sweatDeco(e) {
  const { part, lx, ly, R, s, edge, P } = e;
  if (part.horiz) return edge < 2 ? R.p[clampT(s - 1 + (edge === 0 && ly === 0 ? 1 : 0))] : undefined;
  if (part.kind === 'shin') return edge < 2 && (lx + edge) % 2 ? R.p[clampT(s - 1)] : undefined;
  if (part.kind === 'leg' && part.waist && P.dir === 'down' && ly === 1) {
    // drawstring hanging at the center
    const cx = Math.min(...P.legs.map((l) => l.x + l.w)) ;
    const x = part.r.x + lx;
    if (x === cx - 1 || x === cx) return R.p[4];
  }
  if (part.kind === 'leg' && edge < 2) {
    // ribbed ankle cuffs
    if (edge === 0) return (lx % 2 ? R.p[clampT(s - 1)] : R.p[s]);
    return lx % 2 ? R.p[s] : R.p[clampT(s + 1)];
  }
  if (part.kind === 'leg' && lx === 1 && ly >= 1 && ly <= 3 && !part.back) return R.p[clampT(s + 1)]; // soft fold
  return undefined;
}

function cargoDeco(e) {
  const { part, lx, ly, R, s, edge } = e;
  if (part.kind === 'pelvis' || part.horiz) return undefined;
  const left = part.id === 'L';
  let pocket = false;
  if (isDown(e)) pocket = left ? lx <= 1 : lx >= 2;
  else if (isSideLeg(e)) pocket = !part.back && lx <= 1;
  if (pocket && ly >= 2 && ly <= 5 && edge > 0) {
    const inner = isDown(e) ? (left ? lx === 1 : lx === 2) : lx === 1;
    if (ly === 2) return R.p[4 - 1];
    if (ly === 5) return R.p[1];
    if (inner) return R.p[clampT(s - 1)];
    return R.p[clampT(s + 1)];
  }
  if (isDown(e) && ly === 3 && (left ? lx === 1 : lx === 2) && false) return undefined;
  if (part.kind === 'leg' && edge === 1 && s !== 0) return R.p[clampT(s - 1 + 1)];
  return backPocket(e);
}

function gymDeco(e) {
  const { part, lx, ly, R, s, P } = e;
  if (part.kind === 'pelvis' || part.horiz) return undefined;
  const left = part.id === 'L';
  if (isDown(e) || isUp(e)) {
    if (left ? lx === 0 : lx === part.r.w - 1) return R.s[clampT(s)];
  } else if (isSideLeg(e) && lx === 1) return R.s[clampT(s)];
  if (part.waist && P.dir === 'down' && ly === 1) {
    const cx = Math.min(...P.legs.map((l) => l.x + l.w));
    const x = part.r.x + lx;
    if (x === cx - 1 || x === cx) return R.s[4];
  }
  return undefined;
}

// --- cover rules ---------------------------------------------------------------------------------------
const shortsCover = (n) => (part) => {
  const { r } = part;
  if (part.kind === 'shin') return null;
  if (part.horiz) return { w: r.w - 1, h: r.h };
  if (part.kind === 'pelvis') return { w: r.w, h: r.h };
  return { w: r.w, h: Math.min(r.h, n) };
};
const fullCover = (part) => ({ w: part.r.w, h: part.r.h });

// --- skirt ---------------------------------------------------------------------------------------------
function drawSkirt(buf, P, opts, layer) {
  if (layer === 'backLeg') return;
  const R = { p: rampOf(opts, 'primary', '#b0405a'), s: rampOf(opts, 'secondary', '#f0e6d2') };
  const pat = patternOf(opts);
  const tb = P.torso.y + P.torso.h;
  const side = P.dir === 'right' || P.dir === 'left';
  let rows;
  if (!side) rows = [[7, 16], [7, 16], [6, 17], [6, 17], [6, 17]];
  else if (P.pose === 'sit') rows = [[9, 15], [9, 15], [9, 19], [9, 19], [9, 19], [17, 19]];
  else {
    const sw = P.pose === 'walk' ? (P.frame === 0 ? 1 : P.frame === 2 ? -1 : 0) : 0;
    rows = [[8, 15], [8, 15], [7, 16], [7 + sw, 16 + sw], [7 + sw, 16 + sw]];
  }
  const sitSide = side && P.pose === 'sit';
  rows.forEach(([x0, x1], i) => {
    const y = sitSide && i === 5 ? tb + 5 : tb + i;
    const last = i === rows.length - 1;
    const w = x1 - x0 + 1;
    for (let x = x0; x <= x1; x++) {
      const k = x - x0;
      let s = k < w * 0.28 ? 3 : k >= w * 0.72 ? 1 : 2;
      if (sitSide) s = i <= 1 ? (k < 2 ? 3 : 2) : i === 2 ? 3 : i >= 4 ? 1 : 2;
      let c;
      if (i === 0) c = R.p[s >= 3 ? 2 : 1];
      else {
        if (last || (sitSide && i === 4 && x0 > 9)) s = Math.max(0, s - 1);
        const kk = patPick(pat, i, k, 7);
        c = kk === 0 ? R.p[s] : kk === 1 ? R.s[s] : R.p[Math.max(0, s - 1)];
        // pleats: a dark crease and a lit edge next to it
        if (!side && i >= 2 && (k === 3 || k === 8)) c = R.p[clampT(s - 1)];
        else if (!side && i >= 2 && (k === 4 || k === 9)) c = R.p[clampT(s + 1)];
        if (side && i >= 3 && k === 3) c = R.p[clampT(s - 1)];
      }
      dot(buf, x, y, c);
    }
  });
}

// --- round 2 decorations ---------------------------------------------------------------------------------
function skinnyDeco(e) {
  const { part, lx, ly, R, s } = e;
  if (part.kind === 'pelvis') return undefined;
  if (!part.horiz && ly === 3 && lx === 1 && !part.back) return R.p[clampT(s + 1)]; // knee highlight
  if (isDown(e) && part.waist && ly === 1 && part.id === 'R' && lx === 0) return R.p[clampT(s - 1)]; // fly seam
  return backPocket(e);
}

function leggingDeco(e) {
  const { part, lx, ly, R, s } = e;
  if (part.kind === 'pelvis' || part.horiz) return part.horiz && e.ly === 0 ? R.p[clampT(s + 1)] : undefined;
  if (lx === 1 && ly >= 1 && ly <= 4 && !part.back) return R.p[clampT(s + 1)]; // sheen
  return undefined;
}

function tailorDeco(e) {
  const { part, lx, ly, R, s } = e;
  if (part.kind === 'pelvis') return undefined;
  if (part.horiz) return ly === 1 && lx > 0 ? R.p[clampT(s + 1)] : undefined;
  if (isDown(e) && part.waist && ly === 1) {
    const left = part.id === 'L';
    if (left ? lx === 0 : lx === part.r.w - 1) return R.p[clampT(s - 2)]; // pocket mouth
  }
  if (ly >= 1 && (isDown(e) || isUp(e)) && lx === 1 && ly > 1) return R.p[clampT(s + 1)]; // crease
  if (isSideLeg(e) && ly >= 1 && lx === 1) return R.p[clampT(s + 1)];
  if (isUp(e) && ly === 1 && (lx === 1 || lx === 2)) return R.p[clampT(s - 2)]; // back pocket slit
  return undefined;
}

function frayDeco(e) { // frayed hem: ragged, lighter threads
  const { part, lx, ly, R, edge } = e;
  if (part.kind === 'pelvis' || part.horiz && false) return undefined;
  if (edge === 0) return (lx + ly + part.id.charCodeAt(0)) % 2 ? SKIP : R.p[4];
  if (edge === 1 && (lx + ly) % 3 === 0) return R.p[clampT(e.s + 1)];
  return undefined;
}
function shortJeansDeco(e) {
  const r = frayDeco(e);
  if (r !== undefined) return r;
  if (e.part.kind === 'pelvis') return undefined;
  if (isDown(e) && !e.part.horiz && e.part.id === 'R' && e.lx === 0 && e.ly === 0) return hex(GOLD);
  return backPocket(e);
}

/** Torn jeans: knee holes where the skin shows, with pale threads around. */
function ripDeco(e) {
  const { part, lx, ly, R, s } = e;
  if (part.kind === 'pelvis') return undefined;
  const holes = [];
  const threads = [];
  if (part.horiz) {
    if (ly === 1 && (lx === 3 || lx === 4)) return SKIP;
    if (ly === 1 && lx === 2) return R.p[4];
    return jeansDeco(e);
  }
  if (isDown(e)) {
    if (part.id === 'L') { holes.push([1, 3], [2, 3], [1, 4]); threads.push([0, 3], [3, 3], [2, 4], [1, 2], [2, 2]); }
    else { holes.push([1, 4], [2, 4]); threads.push([1, 3], [3, 4], [0, 4], [2, 3], [1, 5]); }
  } else if (isUp(e)) {
    if (part.id === 'R') { holes.push([1, 3], [2, 3]); threads.push([0, 3], [3, 3], [1, 4], [2, 2]); }
  } else if (part.kind === 'leg') {
    if (!part.back) { holes.push([1, 3], [1, 4]); threads.push([0, 3], [0, 4], [1, 2], [2, 3]); }
  } else if (part.kind === 'shin') { holes.push([1, 0]); threads.push([0, 0], [2, 0]); }
  if (holes.some(([a, b]) => a === lx && b === ly)) return SKIP;
  if (threads.some(([a, b]) => a === lx && b === ly)) return R.p[4];
  return jeansDeco(e);
}

/** A: ankle seam for tapered hems. */
const ankleTaper = (e) => (e.edge === 0 ? e.R.p[clampT(e.s - 1)] : undefined);

// --- cover rules (round 2) ------------------------------------------------------------------------------
const croppedCover = (part) => {
  const { r } = part;
  if (part.horiz) return { w: r.w, h: r.h };
  if (part.kind === 'pelvis') return { w: r.w, h: r.h };
  return { w: r.w, h: Math.max(1, r.h - 1) }; // leaves the ankle bare
};

// --- general skirt --------------------------------------------------------------------------------------
// spec: { len, ext[] (px beyond the torso per row), sitLen, sitThigh, sitDrape, kind, defP, defS }
function skirtGen(buf, P, opts, layer, spec) {
  if (layer === 'backLeg') return;
  const R = { p: rampOf(opts, 'primary', spec.defP), s: rampOf(opts, 'secondary', spec.defS) };
  const pat = spec.noPattern ? 'liso' : patternOf(opts);
  const tb = P.torso.y + P.torso.h;
  const side = P.dir === 'right' || P.dir === 'left';
  const sit = P.pose === 'sit';
  const ext = (i) => spec.ext[Math.min(i, spec.ext.length - 1)];
  const rows = []; // [x0, x1, y]
  if (!side) {
    const n = sit ? Math.min(spec.len, spec.sitLen) : spec.len;
    for (let i = 0; i < n; i++) {
      const e = sit ? Math.min(ext(i), 2) : ext(i);
      rows.push([7 - e, 16 + e, tb + i]);
    }
  } else if (sit) {
    rows.push([9, 15, tb], [9, 15, tb + 1]);
    for (let i = 0; i < spec.sitThigh; i++) rows.push([9, 19, tb + 2 + i]);
    for (let i = 0; i < spec.sitDrape; i++) rows.push([spec.kind === 'flow' ? 15 : 16, 19, tb + 2 + spec.sitThigh + i]);
  } else {
    const sw = P.pose === 'walk' ? (P.frame === 0 ? 1 : P.frame === 2 ? -1 : 0) : 0;
    for (let i = 0; i < spec.len; i++) {
      const e = ext(i);
      const se = e ? Math.min(3, Math.ceil(e * 0.7)) : 0;
      const sh = Math.round((sw * Math.max(0, i - 1)) / 2.5);
      rows.push([8 - se + sh, 15 + se + sh, tb + i]);
    }
  }
  const last = rows.length - 1;
  rows.forEach(([x0, x1, y], i) => {
    const w = x1 - x0 + 1;
    for (let x = x0; x <= x1; x++) {
      const k = x - x0;
      let s = k < w * 0.28 ? 3 : k >= w * 0.72 ? 1 : 2;
      if (side && sit) s = i <= 1 ? (k < 2 ? 3 : 2) : y === tb + 2 ? 3 : i === last || y > tb + 3 + spec.sitThigh - 1 ? 1 : 2;
      let c;
      if (i === 0) c = R.p[s >= 3 ? 2 : 1];
      else {
        if (i === last) s = Math.max(0, s - 1);
        const kk = patPick(pat, i, k, 7);
        c = kk === 0 ? R.p[s] : kk === 1 ? R.s[s] : R.p[Math.max(0, s - 1)];
        const fold = spec.kind === 'pleat' ? 3 : spec.kind === 'flow' ? 4 : 0;
        if (fold && i >= 1 && !(side && sit)) {
          const q = side ? k - 1 : k;
          if (q >= 0 && q % fold === (fold === 3 ? 0 : 2)) c = R.p[clampT(s - 1)];
          else if (q >= 0 && q % fold === (fold === 3 ? 1 : 3)) c = R.p[clampT(s + 1)];
        }
        if (spec.kind === 'pleat' && side && sit && i >= 2 && k % 3 === 0) c = R.p[clampT(s - 1)];
        if (spec.kind === 'denim') {
          if (i === last && !(side && sit)) c = (x + i) % 2 ? R.p[4] : R.p[clampT(s + 1)]; // frayed edge
          else if (i === last - 1 && !side && last >= 3) c = R.p[clampT(s + 1)]; // hem stitch
          if (!side && i === 1 && (k === 2 || k === w - 3)) c = R.p[clampT(s + 1)]; // pocket
          if (P.dir === 'down' && i === 1 && k === w >> 1) c = R.p[clampT(s - 1)]; // placket
          if (P.dir === 'up' && i === 1 && (k === 3 || k === 4 || k === w - 4 || k === w - 5)) c = R.p[clampT(s + 1)];
        }
        if (spec.kind === 'skort' && !side && i >= 1 && (k === (w >> 1) || k === (w >> 1) - 1)) c = R.p[clampT(s - 1)];
        if (spec.kind === 'skort' && !side && i === last) c = R.s[s];
        if (spec.kind === 'hem' && i === last) c = R.s[s];
      }
      dot(buf, x, y, c);
    }
  });
  // button on denim waist
  if (spec.kind === 'denim' && P.dir === 'down' && rows[0]) dot(buf, (rows[0][0] + rows[0][1] + 1) >> 1, rows[0][2], hex(GOLD));
}

// --- items ---------------------------------------------------------------------------------------------
const CUSTOM_SHORTS_ROWS = 5;
const LAYERS = ['backLeg', 'bottoms'];
const colors = (p, s, sl = 'Cor do padrão') => [
  { key: 'primary', label: 'Cor principal', default: p },
  { key: 'secondary', label: sl, default: s },
];
const std = (id, name, p, s, spec, extra = {}) => ({
  id, name, slot: 'bottom', layers: LAYERS, colors: colors(p, s), patterns: PATTERN_LIST, ...extra,
  draw: (buf, P, opts, layer) => drawLegs(buf, P, opts, layer, { defP: p, defS: s, ...spec }),
});

const G = { pants: 'Calças', shorts: 'Bermudas e shorts', skirts: 'Saias' };
const P3 = [PATTERN_LIST[0], PATTERN_LIST[1], PATTERN_LIST[3]];
const P2 = [PATTERN_LIST[0], PATTERN_LIST[1]];
const P_TAILOR = [PATTERN_LIST[0], { id: 'listras', name: 'Risca de giz' }, PATTERN_LIST[2]];
const skirtItem = (id, name, p, s, spec, extra = {}) => ({
  id, name, slot: 'bottom', layers: LAYERS, colors: colors(p, s, extra.sl ?? 'Cor do padrão'), patterns: PATTERN_LIST,
  tags: ['fem'], group: G.skirts, ...extra,
  draw: (buf, P, opts, layer) => skirtGen(buf, P, opts, layer, { defP: p, defS: s, ...spec }),
});

export const ITEMS = [
  std('shorts', 'Bermuda lisa', '#d2b483', '#7a5a3a', { cover: shortsCover(4), deco: (e) => (e.part.kind === 'pelvis' ? undefined : backPocket(e)) }, { tags: ['masc'], group: G.shorts }),
  {
    id: 'shorts-custom', name: 'Bermuda personalizada', slot: 'bottom', layers: LAYERS, tags: ['uni'], group: G.shorts,
    colors: [{ key: 'primary', label: 'Cor base', default: '#1c1c24' }],
    custom: { front: { w: 8, h: 7 }, back: { w: 8, h: 7 }, label: 'Estampa da bermuda (aparecem as 5 primeiras linhas)' },
    draw: (buf, P, opts, layer) => drawLegs(buf, P, opts, layer, { defP: '#1c1c24', defS: '#ffffff', cover: shortsCover(CUSTOM_SHORTS_ROWS), custom: true }),
  },
  std('jeans', 'Calça jeans', '#3d62a0', '#9bb8e0', { cover: fullCover, deco: jeansDeco }, { group: G.pants }),
  std('sweatpants', 'Calça de moletom', '#7b808c', '#c9ccd4', { cover: fullCover, deco: sweatDeco, noHem: true }, { group: G.pants }),
  std('cargo', 'Calça cargo', '#7c7a46', '#c8bf8a', { cover: fullCover, deco: cargoDeco }, { tags: ['masc'], group: G.pants }),
  {
    id: 'pants-custom', name: 'Calça personalizada', slot: 'bottom', layers: LAYERS, tags: ['uni'], group: G.pants,
    colors: [{ key: 'primary', label: 'Cor base', default: '#2a2a34' }],
    custom: { front: { w: 8, h: 7 }, back: { w: 8, h: 7 }, label: 'Estampa da calça' },
    draw: (buf, P, opts, layer) => drawLegs(buf, P, opts, layer, { defP: '#2a2a34', defS: '#ffffff', cover: fullCover, custom: true }),
  },
  {
    id: 'skirt', name: 'Saia', slot: 'bottom', layers: LAYERS, colors: colors('#b0405a', '#f0e6d2'),
    patterns: PATTERN_LIST, tags: ['fem'], group: G.skirts, draw: drawSkirt,
  },
  std('gym-shorts', 'Short de academia', '#2a50b0', '#f0f0f4', { cover: shortsCover(3), deco: gymDeco, band: 's', flare: true }, {
    colors: colors('#2a50b0', '#f0f0f4', 'Cor da faixa e do padrão'), group: G.shorts,
  }),

  // --- round 2: pants
  std('skinny', 'Calça skinny', '#2c2e3a', '#7d8296', { cover: croppedCover, deco: skinnyDeco }, { tags: ['uni'], group: G.pants, patterns: P2 }),
  std('tailored', 'Calça de alfaiataria', '#4b4f5c', '#1d1d22', { cover: fullCover, deco: tailorDeco, band: 's' }, {
    tags: ['uni'], group: G.pants, patterns: P_TAILOR, colors: colors('#4b4f5c', '#1d1d22', 'Cinto e padrão'),
  }),
  std('wide-pants', 'Pantalona', '#c9b48e', '#7a6644', { cover: fullCover, deco: (e) => (e.part.kind === 'pelvis' ? undefined : backPocket(e)), ext: (h) => (h <= 1 ? 2 : h <= 3 ? 1 : 0) }, {
    tags: ['fem'], group: G.pants,
  }),
  std('leggings', 'Legging', '#2b2433', '#5a4a72', { cover: fullCover, deco: leggingDeco, band: 's', noHem: true }, {
    tags: ['fem'], group: G.pants, patterns: P3, colors: colors('#2b2433', '#5a4a72', 'Cós e padrão'),
  }),
  std('ripped-jeans', 'Calça rasgada', '#4a6fa8', '#a8c0e4', { cover: fullCover, deco: ripDeco }, { tags: ['uni'], group: G.pants, patterns: P2 }),

  // --- round 2: shorts
  std('denim-shorts', 'Short jeans', '#4a74b8', '#a8c4e8', { cover: shortsCover(3), deco: shortJeansDeco, noHem: true }, {
    tags: ['fem'], group: G.shorts, patterns: P2,
  }),
  std('bike-shorts', 'Bermuda ciclista', '#22222a', '#e8457a', { cover: shortsCover(4), deco: (e) => (e.part.kind === 'pelvis' ? undefined : e.edge === 0 && !e.part.horiz ? e.R.s[clampT(e.s)] : e.part.horiz && e.lx === e.cov.w - 1 ? e.R.s[clampT(e.s)] : undefined), noHem: true, band: 's' }, {
    tags: ['fem'], group: G.shorts, patterns: P3, colors: colors('#22222a', '#e8457a', 'Barra e padrão'),
  }),

  // --- round 2: skirts
  skirtItem('miniskirt', 'Minissaia', '#c0467a', '#f2dce6', { len: 3, ext: [0, 1, 2], sitLen: 3, sitThigh: 2, sitDrape: 0, kind: 'plain' }),
  skirtItem('long-skirt', 'Saia longa', '#4a6a58', '#e8dcb8', { len: 7, ext: [0, 0, 1, 1, 2, 2, 3], sitLen: 6, sitThigh: 3, sitDrape: 2, kind: 'flow' }),
  skirtItem('pleated-skirt', 'Saia plissada', '#2c3a6a', '#e8e8f0', { len: 5, ext: [0, 0, 1, 2, 2], sitLen: 5, sitThigh: 3, sitDrape: 0, kind: 'pleat' }),
  skirtItem('denim-skirt', 'Saia jeans', '#4a74b8', '#a8c4e8', { len: 4, ext: [0, 0, 1, 1], sitLen: 4, sitThigh: 3, sitDrape: 0, kind: 'denim' }, { patterns: P2 }),
  skirtItem('skort', 'Short saia', '#8a3a58', '#f0e0c8', { len: 3, ext: [0, 1, 1], sitLen: 3, sitThigh: 3, sitDrape: 0, kind: 'skort' }, { sl: 'Barra e padrão' }),
];
