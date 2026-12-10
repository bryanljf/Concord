// Tops (slot 'top'): t-shirts, hawaiian shirt, tank, polo, team jersey. Light from the upper left.
// Also exports the shared torso/sleeve engine used by hoodies.js (the compositor only reads ITEMS).
//
// Layers drawn: 'backArm' (side view: sleeve of the arm behind the torso), 'top' (torso), 'sleeves'
// (front arm sleeves, after the front arm). Each item describes its torso with `cell(view, i, j, w, h, C)`
// returning a material: { r: ramp, t: toneOffset[, abs] } (shaded) | { c: color } (flat) | null (hole).
import { dot, tone } from '../../gfx/draw.js';
import { SKINS, rampFrom } from '../../gfx/palette.js';

export const TOP_LAYERS = ['backArm', 'top', 'sleeves'];

export const viewOf = (P) => (P.dir === 'down' ? 'front' : P.dir === 'up' ? 'back' : 'side');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// --- context ----------------------------------------------------------------------------------------
export function makeCtx(opts, defs) {
  const colors = opts?.colors ?? {};
  const ramps = {};
  for (const k of Object.keys(defs)) ramps[k] = opts?.ramps?.[k] ?? rampFrom(colors[k] ?? defs[k]);
  return { ramps, skin: opts?.skin ?? SKINS.tone2, custom: opts?.custom ?? null };
}
const defsOf = (colors) => Object.fromEntries(colors.map((c) => [c.key, c.default]));

// --- shading ----------------------------------------------------------------------------------------
function folds(view, w, h) {
  if (view === 'front') return { dark: [[2, h - 4], [3, h - 3], [w - 3, 3], [w - 4, 4]], light: [[1, 2]] };
  if (view === 'back') return { dark: [[3, 3], [4, 4], [w - 3, h - 4], [w - 4, h - 3]], light: [[1, 3]] };
  return { dark: [[2, 3], [3, 4], [w - 3, h - 3]], light: [[2, 1]] };
}
export function shadeDelta(view, i, j, w, h, calm = false) {
  let d = 0;
  if (i === 0) d += 1;
  if (i === w - 1) d -= 1;
  if (j === 0) d += 1;
  if (j === h - 1) d -= 1;
  if (i === w - 2 && j >= h / 2) d -= 1;
  if (calm) return clamp(d, -1, 1);
  const f = folds(view, w, h);
  if (f.dark.some(([a, b]) => a === i && b === j)) d -= 1;
  if (f.light.some(([a, b]) => a === i && b === j)) d += 1;
  return clamp(d, -1, 1);
}
const resolve = (m, delta) => (m.c ? m.c : tone(m.r, m.abs ? m.t : 2 + m.t + delta));

// --- sleeves ----------------------------------------------------------------------------------------
function bres(x0, y0, x1, y1) {
  const out = [];
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    out.push([x0, y0]);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
  return out;
}
/** Arm pixels grouped per step from the shoulder; the bare 2x2 hand is excluded. */
export function armSeq(arm) {
  const h = arm.hand;
  const inHand = (x, y) => x >= h.x && x <= h.x + 1 && y >= h.y && y <= h.y + 1;
  const seq = [];
  for (const [x, y] of bres(arm.shoulder.x, arm.shoulder.y, h.x, h.y)) {
    const cells = [];
    for (let k = 0; k < arm.width; k++) if (!inHand(x + k, y)) cells.push([x + k, y, k]);
    if (cells.length) seq.push(cells);
  }
  return seq;
}
/**
 * S = { len: steps (Infinity = long), ramp(i,k)→ramp, cuff: 'hem'|'rib'|null, hemRamp, print(i,k,n)→material|null,
 *       shadow: bool }   i = step from the shoulder.
 */
export function paintSleeves(buf, P, layer, C, S) {
  if (layer !== 'backArm' && layer !== 'sleeves') return;
  const wantBack = layer === 'backArm';
  for (const arm of P.arms) {
    if (!!arm.front === wantBack) continue;
    const seq = armSeq(arm);
    const n = Math.min(S.len, seq.length);
    const lit = arm.id === 'B' ? [2, 1] : arm.id === 'R' ? [3, 1] : arm.id === 'F' && S.long ? [1, 3] : [3, 2];
    const hx = arm.hand;
    const inHand = (x, y) => x >= hx.x && x <= hx.x + 1 && y >= hx.y && y <= hx.y + 1;
    for (let i = S.from ?? 0; i < n; i++) {
      for (const [x, y, k] of seq[i]) {
        let t = lit[k] ?? 2;
        if (i === 0) t += 1;
        if (S.cuff === 'hem' && i === n - 1) t -= 1;
        let ramp = S.ramp ? S.ramp(i, k) : C.ramps.primary;
        let col;
        if (S.cuff === 'rib' && i >= n - 2) {
          // ribbed cuff: vertical ribs, first row a touch darker (turned-over edge)
          const rb = (x + (arm.id === 'R' ? 1 : 0)) % 2 ? 2 : 1;
          col = tone(ramp, i === n - 2 ? rb - 1 + (k === 0 ? 1 : 0) : rb + (k === 0 ? 1 : 0));
        } else if (S.cuff === 'hem' && S.hemRamp && i === n - 1) {
          col = tone(S.hemRamp, t - 1);
        } else {
          if (S.long && i === Math.round(n * 0.5) && k === 0 && n > 5) t -= 1; // elbow fold
          col = tone(ramp, t - (arm.id === 'B' ? 0 : 0));
        }
        const pm = S.print?.(i, k, n, arm.id);
        if (pm) col = resolve(pm, clamp(t - 2, -1, 1));
        dot(buf, x, y, col);
        // wide sleeve: one extra px on the outer side (oversized, puffs, ruffles)
        const fl = S.flare;
        if (fl && i >= (fl.from ?? 1) && (fl.to == null || i <= fl.to) && k === (arm.id === 'L' || arm.id === 'F' ? 0 : arm.width - 1)) {
          const fx = arm.id === 'L' || arm.id === 'F' ? x - 1 : x + 1;
          if (!inHand(fx, y)) dot(buf, fx, y, tone(ramp, Math.max(0, t - 1)));
        }
      }
    }
    if (S.shadow !== false && !S.from && n < seq.length) for (const [x, y] of seq[n]) dot(buf, x, y, C.skin[1]);
  }
}

// --- torso ------------------------------------------------------------------------------------------
export function paintTorso(buf, P, C, design) {
  C.P = P;
  const view = viewOf(P);
  const T = P.torso;
  const { w, h } = T;
  const grid = C.custom ? (view === 'back' ? C.custom.back : C.custom.front) : null;
  const gx = view === 'side' ? 1 : 0;
  for (let j = 0; j < h; j++)
    for (let i = 0; i < w; i++) {
      let m = design.cell(view, i, j, w, h, C);
      if (m === null) continue;
      if (m === undefined) m = { r: C.ramps.primary, t: 0 };
      const delta = shadeDelta(view, i, j, w, h, design.calm);
      const g = grid?.[Math.min(j, grid.length - 1)]?.[i + gx];
      if (typeof g === 'string' && g) {
        dot(buf, T.x + i, T.y + j, g);
        if (delta > 0) dot(buf, T.x + i, T.y + j, [255, 250, 240, 30]);
        else if (delta < 0) dot(buf, T.x + i, T.y + j, [18, 12, 30, 46]);
      } else dot(buf, T.x + i, T.y + j, resolve(m, delta));
    }
  if (design.ext) paintExt(buf, P, C, design, view);
  design.post?.(buf, P, C, view);
}

/** Rows hanging below the torso (longer tops/jackets, drawn over the hips): design.ext = { n, pad, cell(view,i,r,w,n,C) }. */
function paintExt(buf, P, C, design, view) {
  const T = P.torso, { n, pad = 0 } = design.ext;
  for (let r = 0; r < n; r++)
    for (let i = -pad; i < T.w + pad; i++) {
      let m = design.ext.cell?.(view, i, r, T.w, n, C);
      if (m === null) continue;
      if (m === undefined) m = { r: C.ramps.primary, t: 0 };
      const right = view === 'side' ? i >= T.w - 2 : i >= T.w - 1;
      const d = (i <= 0 && view !== 'side' ? 1 : 0) - (right ? 1 : 0) - (r === n - 1 ? 1 : 0);
      dot(buf, T.x + i, T.y + T.h + r, resolve(m, clamp(d, -1, 1)));
    }
}

// --- shared bits --------------------------------------------------------------------------------------
export const SK = (C, n) => ({ c: C.skin[n] });
/** Pattern rows → material lookup. pat[j][i] chars; legend char → material factory. */
export const patAt = (pat, i, j) => pat[j]?.[i] ?? '.';

/** Draws a text-like bitmap (rows of '#'/'.') in a ramp-less color. */
export function stamp(buf, rows, x, y, color) {
  rows.forEach((r, j) => [...r].forEach((ch, i) => ch === '#' && dot(buf, x + i, y + j, color)));
}
const DIGITS = {
  0: ['###', '#.#', '#.#', '#.#', '###'],
  1: ['.#.', '##.', '.#.', '.#.', '###'],
  2: ['###', '..#', '###', '#..', '###'],
  7: ['###', '..#', '.#.', '.#.', '.#.'],
  9: ['###', '#.#', '###', '..#', '###'],
};

// crew collar shared by the tees
export function crewCollar(view, i, j, C, rim) {
  const R = C.ramps.primary;
  if (view === 'front') {
    if (j === 0) {
      if (i === 3 || i === 6) return { r: rim ?? R, t: -1 };
      if (i === 4 || i === 5) return SK(C, 1);
      if (i === 2 || i === 7) return { r: R, t: 1 };
    }
    if (j === 1 && (i === 4 || i === 5)) return { r: rim ?? R, t: -1 };
  } else if (view === 'back') {
    if (j === 0 && i >= 3 && i <= 6) return { r: rim ?? R, t: -1 };
    if (j === 1 && i >= 4 && i <= 5) return { r: R, t: -1 };
  } else {
    if (j === 0) {
      if (i === 3 || i === 5) return { r: rim ?? R, t: -1 };
      if (i === 4) return SK(C, 1);
    }
  }
  return undefined;
}

// --- flower print (hawaiian) ---------------------------------------------------------------------------
const FRONT_PRINT = [
  '..........',
  '..........',
  '.m.....pP.',
  '.k.w..pPyP',
  '..wyw.PrPq',
  '..x.ml.qq.',
  'mk...l.w..',
  '.l...wyw.k',
];
const BACK_PRINT = [
  '..........',
  '..w.......',
  '.wyw....m.',
  '..x...pP.k',
  '..m..pPyP.',
  'mk...PrPq.',
  '......qq..',
  '.l..w..l..',
];
function hawaiianPrint(C) {
  const pink = C.ramps.secondary, leaf = C.ramps.tertiary, white = rampFrom('#f4efe2'), gold = rampFrom('#f5c93a');
  return {
    p: { r: pink, t: 1 }, P: { r: pink, t: 0 }, q: { r: pink, t: -1 }, r: { r: pink, t: -2, abs: true },
    w: { r: white, t: 1 }, W: { r: white, t: 0 }, x: { r: white, t: -1 }, y: { r: gold, t: 0 },
    m: { r: leaf, t: 1 }, l: { r: leaf, t: 0 }, k: { r: leaf, t: -1 },
  };
}
function printCell(C, view, i, j, w) {
  const pat = view === 'back' ? BACK_PRINT : FRONT_PRINT;
  const gi = view === 'side' ? i + 1 : i;
  const ch = pat[j]?.[gi];
  if (!ch || ch === '.') return undefined;
  const M = (C._pm ??= hawaiianPrint(C));
  return M[ch];
}

// --- items ------------------------------------------------------------------------------------------
export const mk = (spec) => {
  const defs = defsOf(spec.colors);
  return {
    id: spec.id,
    name: spec.name,
    slot: 'top',
    tags: spec.tags ?? ['uni'],
    ...(spec.group ? { group: spec.group } : {}),
    layers: spec.layers ?? TOP_LAYERS,
    ...(spec.fullBody ? { fullBody: true } : {}),
    colors: spec.colors,
    ...(spec.custom ? { custom: spec.custom } : {}),
    draw(buf, P, opts, layer) {
      const C = makeCtx(opts, defs);
      if (layer === 'top') paintTorso(buf, P, C, spec.design);
      else if (layer === 'bottoms' || layer === 'backLeg') spec.lower?.(buf, P, C, layer);
      else paintSleeves(buf, P, layer, C, spec.sleeves(C));
    },
  };
};
export const PRIMARY = (def, label = 'Cor principal') => ({ key: 'primary', label, default: def });
const CUSTOM = { front: { w: 10, h: 8 }, back: { w: 10, h: 8 }, label: 'Estampa' };

const tee = { cell: (v, i, j, w, h, C) => crewCollar(v, i, j, C) };

const stripes = {
  cell(v, i, j, w, h, C) {
    const c = crewCollar(v, i, j, C);
    if (c) return c;
    if (j % 2 === 1) return { r: C.ramps.secondary, t: 0 };
    return undefined;
  },
};

const hawaiian = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary;
    if (v === 'front') {
      if (j === 0 && i >= 3 && i <= 6) return SK(C, 1);
      if (j === 1 && (i === 4 || i === 5)) return SK(C, 2);
      if (j === 0 && i === 2) return { r: R, t: 2 };
      if (j === 0 && i === 7) return { r: R, t: 1 };
      if (j === 1 && i === 3) return { r: R, t: 2 };
      if (j === 1 && i === 6) return { r: R, t: 1 };
      if ((j === 1 && (i === 2 || i === 7)) || (j === 2 && (i === 4 || i === 5))) return { r: R, t: -1 };
    } else if (v === 'back') {
      if (j === 0 && i >= 3 && i <= 6) return { r: R, t: -1 };
      if (j === 0 && (i === 2 || i === 7)) return { r: R, t: 1 };
      if (j === 1) return { r: R, t: 1 };
      return printCell(C, v, i, j, w);
    } else {
      if (j === 0 && i === 3) return { r: R, t: 2 };
      if (j === 0 && (i === 4 || i === 5)) return SK(C, 1);
      if (j === 0 && i === 6) return { r: R, t: -1 };
      if (j === 1 && i === 4) return { r: R, t: -1 };
    }
    return printCell(C, v, i, j, w);
  },
};

const tank = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary;
    const left = i < w / 2;
    if (v === 'side') {
      if (j <= 1 && i >= 5 && i <= 7) return SK(C, j ? 2 : 1);
      if (j === 2 && i >= 5 && i <= 6) return { r: R, t: -1 };
      if (j <= 3 && i >= 1 && i <= 3 && j + i <= 4 && v === 'side' && i > 0 && j < 1) return { r: R, t: 1 };
      return undefined;
    }
    // armholes
    if (j <= 3 && (i === 0 || i === w - 1)) return { c: left ? C.skin[2] : C.skin[1] };
    if (j >= 2 && j <= 3 && (i === 1 || i === w - 2)) return { r: R, t: -1 };
    if (v === 'front') {
      if (j <= 1 && i >= 3 && i <= 6) return { c: j ? C.skin[2] : C.skin[1] };
      if (j === 2 && i >= 4 && i <= 5) return { c: C.skin[2] };
      if ((j === 2 && (i === 3 || i === 6)) || (j === 3 && (i === 4 || i === 5))) return { r: R, t: -1 };
    } else {
      if (j === 0 && i >= 3 && i <= 6) return { c: C.skin[1] };
      if (j === 1 && i >= 4 && i <= 5) return { c: C.skin[2] };
      if ((j === 1 && (i === 3 || i === 6)) || (j === 2 && (i === 4 || i === 5))) return { r: R, t: -1 };
    }
    return undefined;
  },
};

const polo = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, K = C.ramps.secondary;
    if (v === 'front') {
      if (j === 0) {
        if (i >= 1 && i <= 3) return { r: K, t: 1 };
        if (i === 4 || i === 5) return SK(C, 1);
        if (i >= 6 && i <= 8) return { r: K, t: 0 };
      }
      if (j === 1) {
        if (i === 2 || i === 3) return { r: K, t: -1 };
        if (i === 6 || i === 7) return { r: K, t: -2, abs: true };
        if (i === 4) return { r: R, t: 1 };
        if (i === 5) return { r: R, t: -1 };
      }
      if (j >= 2 && j <= 4) {
        if (i === 4) return j === 3 ? { c: [244, 240, 226, 255] } : { r: R, t: 1 };
        if (i === 5) return j === 3 ? { c: [200, 194, 178, 255] } : { r: R, t: -1 };
      }
    } else if (v === 'back') {
      if (j === 0 && i >= 2 && i <= 7) return { r: K, t: i < 5 ? 1 : 0 };
      if (j === 1 && i >= 3 && i <= 6) return { r: R, t: -1 };
    } else {
      if (j === 0) {
        if (i === 3) return { r: K, t: 1 };
        if (i === 4) return SK(C, 1);
        if (i === 5) return { r: K, t: 0 };
        if (i === 2) return { r: K, t: 1 };
      }
      if (j === 1 && (i === 3 || i === 4)) return { r: K, t: -1 };
    }
    return undefined;
  },
};

const jersey = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, K = C.ramps.secondary;
    if (v === 'front') {
      if (j === 0 && i >= 3 && i <= 6) return SK(C, 1);
      if (j === 1 && (i === 4 || i === 5)) return SK(C, 2);
      if ((j === 0 && (i === 2 || i === 7)) || (j === 1 && (i === 3 || i === 6)) || (j === 2 && (i === 4 || i === 5)))
        return { r: K, t: i < 5 ? 0 : -1 };
      if (j === 2 && i <= 3 && i >= 2) return { r: K, t: 1 };
      if (j === 3 && i >= 2 && i <= 3) return { r: K, t: -1 };
      if (j === 3 && i === 1) return undefined;
    } else if (v === 'back') {
      if (j === 0 && i >= 3 && i <= 6) return { r: K, t: -1 };
      if (j === 0 && (i === 2 || i === 7)) return { r: K, t: 1 };
      // number "10": two 3x5 digits, 2 px gap, centered
      const nx = i - 1, ny = j - 1;
      const gl = nx < 3 ? DIGITS[1] : nx >= 5 && nx < 8 ? DIGITS[0] : null;
      const gi = nx < 3 ? nx : nx - 5;
      if (gl && ny >= 0 && ny < 5 && gl[ny][gi] === '#') return { r: K, t: 1 };
    } else {
      if (j === 0 && i === 3) return { r: K, t: 1 };
      if (j === 0 && i === 4) return SK(C, 1);
      if (j === 0 && i === 5) return { r: K, t: -1 };
    }
    return undefined;
  },
};

export const col2 = (key, label, def) => ({ key, label, default: def });

const BASE_ITEMS = [
  mk({
    id: 'tee', name: 'Camiseta lisa', colors: [PRIMARY('#3f7fc4')], design: tee,
    sleeves: (C) => ({ len: 3, cuff: 'hem', ramp: () => C.ramps.primary }),
  }),
  mk({
    id: 'tee-stripes', name: 'Camiseta listrada',
    colors: [PRIMARY('#2b4a7e'), col2('secondary', 'Listras', '#f1ede2')], design: stripes,
    sleeves: (C) => ({ len: 3, cuff: 'hem', ramp: (i) => (i % 2 === 1 ? C.ramps.secondary : C.ramps.primary) }),
  }),
  mk({
    id: 'tee-custom', name: 'Camiseta personalizada', colors: [PRIMARY('#e8e4da', 'Cor da base')], custom: CUSTOM, design: tee,
    sleeves: (C) => ({ len: 3, cuff: 'hem', ramp: () => C.ramps.primary }),
  }),
  mk({
    id: 'hawaiian', name: 'Camisa havaiana',
    colors: [PRIMARY('#2ba5b6', 'Tecido'), col2('secondary', 'Flores', '#f26d9a'), col2('tertiary', 'Folhas', '#2f8f4e')],
    design: hawaiian,
    sleeves: (C) => ({
      len: 3, cuff: 'hem',
      print: (i, k) => (i === 1 && k === 1 ? { r: C.ramps.secondary, t: 1 } : i === 0 && k === 0 ? { r: C.ramps.tertiary, t: 0 } : null),
    }),
  }),
  mk({
    id: 'tank', name: 'Regata', colors: [PRIMARY('#e6e1d3')], design: tank,
    sleeves: () => ({ len: 0 }),
  }),
  mk({
    id: 'polo', name: 'Polo',
    colors: [PRIMARY('#2f6b4f'), col2('secondary', 'Gola e punhos', '#efe9d6')], design: polo,
    sleeves: (C) => ({ len: 3, cuff: 'hem', hemRamp: C.ramps.secondary, ramp: () => C.ramps.primary }),
  }),
  mk({
    id: 'jersey', name: 'Camisa de time',
    colors: [PRIMARY('#c8382d'), col2('secondary', 'Detalhes e número', '#f4efe2')], design: jersey,
    sleeves: (C) => ({ len: 3, cuff: 'hem', hemRamp: C.ramps.secondary, ramp: (i, k) => (i === 0 && k === 0 ? C.ramps.secondary : C.ramps.primary) }),
  }),
];

// =====================================================================================================
// Round 2: more tops (feminine, layered, long-sleeved). Shared helpers are exported for jackets.js /
// dresses.js. Skin windows are `null` cells (the body layer's torso skin shows through).
// =====================================================================================================
export const F = (r, t = 0) => ({ r, t });
export const A = (r, t) => ({ r, t, abs: true });
const FEM = ['fem'];

/** Neckline cells shared by the new designs. kind: 'crew' | 'v' | 'scoop' | 'square'. */
export function neckCell(v, i, j, C, kind = 'crew', rimR) {
  if (kind === 'crew') return crewCollar(v, i, j, C, rimR);
  const R = C.ramps.primary, dark = { r: rimR ?? R, t: -1 };
  if (v === 'front') {
    if (kind === 'v') {
      if (j === 0) { if (i >= 3 && i <= 6) return SK(C, 1); if (i === 2 || i === 7) return F(R, 1); }
      if (j === 1) { if (i === 4 || i === 5) return SK(C, 2); if (i === 3 || i === 6) return dark; }
      if (j === 2 && (i === 4 || i === 5)) return dark;
    } else {
      const x0 = kind === 'square' ? 2 : 3, x1 = 9 - x0;
      if (j === 0) { if (i >= x0 && i <= x1) return SK(C, 1); if (i === x0 - 1 || i === x1 + 1) return F(R, 1); }
      if (j === 1 && i >= x0 && i <= x1) return SK(C, 2);
      if (j === 1 && kind === 'scoop' && (i === 2 || i === 7)) return dark;
      if (j === 2 && i >= x0 && i <= x1) return dark;
    }
  } else if (v === 'back') {
    if (kind === 'v') return crewCollar(v, i, j, C, rimR);
    const x0 = kind === 'square' ? 2 : 3, x1 = 9 - x0;
    if (j === 0 && i >= x0 && i <= x1) return SK(C, 1);
    if (j === 1 && i >= x0 && i <= x1) return dark;
  } else {
    if (j === 0) { if (i === 3) return F(R, 1); if (i === 4) return SK(C, 1); if (i === 5) return kind === 'v' ? dark : SK(C, 1); }
    if (j === 1 && i === 5) return dark;
    if (j === 1 && i === 4 && kind !== 'v') return SK(C, 2);
  }
  return undefined;
}

/** Shared plaid (flannel): vertical bands, horizontal bands, darker crossings, a thin-line dot. */
export function plaidCell(i, j, C) {
  const R = C.ramps.primary, K = C.ramps.secondary, L = C.ramps.tertiary;
  const vb = i % 4 < 2, hb = j % 4 < 2;
  if (vb && hb) return F(K, -1);
  if (hb) return F(K, 1);
  if (vb) return F(K, 0);
  if (i % 4 === 3 && j % 4 === 3) return F(L, 0);
  return F(R, 0);
}
/** Shared knit texture: vertical ribs shifted every two rows (zigzag). */
export const knitCell = (i, j, R) => ((i + ((j >> 1) & 1)) % 2 === 0 ? F(R, 0) : F(R, 1));
/** Shared scattered flower print (dresses): deterministic dots on a 5-px lattice. */
export function floralCell(i, j, C) {
  const F1 = C.ramps.secondary, G = C.ramps.tertiary, R = C.ramps.primary;
  const a = (i + 2 * j) % 5, b = (3 * i + j) % 7;
  if (a === 0 && b % 2 === 0) return F(F1, 1);
  if ((a === 1 && b % 2 === 0) || (a === 4 && b % 2 === 0) || (a === 0 && b === 3)) return F(F1, -1);
  if (a === 2 && b === 5) return F(G, 0);
  return F(R, 0);
}

const cropTop = {
  cell: (v, i, j, w, h, C) => (j >= 4 ? null : j === 3 ? F(C.ramps.primary, -1) : neckCell(v, i, j, C, 'scoop')),
  post(buf, P, C, v) { if (v === 'front' && P.torso.h >= 8) dot(buf, P.torso.x + 5, P.torso.y + 6, C.skin[1]); },
};

const offShoulder = {
  ext: { n: 1 },
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary;
    if (j === 0) return null;
    if (j === 1) return F(R, i % 2 ? 1 : 0);
    if (j === 2) return F(R, -1);
    return undefined;
  },
};

const camisole = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary;
    if (v === 'side') {
      if (j <= 1) return i === 3 ? F(R, 1) : null;
      if (j === 2) return i === 0 || i === 7 ? null : i === 5 || i === 6 ? F(R, -1) : undefined;
      if (j === 3 && i === 0) return null;
      return undefined;
    }
    if (j <= 1) {
      if (v === 'back' && i >= 3 && i <= 6 && j === 1) return F(R, -1);
      return (i >= 1 && i <= 2) || (i >= 7 && i <= 8) ? F(R, i < 5 ? 1 : 0) : null;
    }
    if (j <= 3 && (i === 0 || i === w - 1)) return null;
    if (v === 'front') {
      if (j === 2 && (i === 4 || i === 5)) return null;
      if ((j === 2 && (i === 3 || i === 6)) || (j === 3 && (i === 4 || i === 5))) return F(R, -1);
    } else if (j === 2 && i >= 3 && i <= 6) return F(R, -1);
    return undefined;
  },
};

const strapTop = { // blusa de alcinha: spaghetti straps, lace trim (secondary)
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, K = C.ramps.secondary;
    if (v === 'side') {
      if (j <= 1) return i === 3 ? F(R, 1) : null;
      if (j === 2) return i <= 6 ? F(K, i % 2) : null;
    } else {
      if (j <= 1) return i === 2 || i === 7 ? F(R, i < 5 ? 1 : 0) : null;
      if (j === 2) return F(K, i % 2 ? 1 : 0);
    }
    if (j === h - 1) return F(K, i % 2 ? 0 : -1);
    return undefined;
  },
};

const sportTop = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, K = C.ramps.secondary;
    if (j >= 4) return null;
    if (v === 'side') {
      if (j <= 1) return i === 3 || i === 4 ? F(R, 1) : null;
      if (j === 2) return F(R, 0);
      return F(K, 0);
    }
    if (v === 'back') {
      if (j === 0) return (i >= 1 && i <= 2) || (i >= 7 && i <= 8) ? F(R, 1) : null;
      if (j === 1) return (i >= 2 && i <= 3) || (i >= 6 && i <= 7) ? F(R, 0) : null;
      if (j === 2) return i >= 3 && i <= 6 ? F(R, 0) : null;
      return i >= 1 && i <= 8 ? F(K, 0) : null;
    }
    if (j <= 1) return (i >= 1 && i <= 2) || (i >= 7 && i <= 8) ? F(R, i < 5 ? 1 : 0) : null;
    if (i === 0 || i === 9) return null;
    if (j === 2) return i === 4 || i === 5 ? F(R, -1) : F(R, 1);
    return F(K, i < 5 ? 0 : -1);
  },
};

const oversized = {
  ext: { n: 2, pad: 1 },
  cell(v, i, j, w, h, C) {
    if (j === 1 && v !== 'side' && (i === 0 || i === w - 1)) return F(C.ramps.primary, -1); // dropped-shoulder seam
    return crewCollar(v, i, j, C);
  },
};

const shirtCollar = (v, i, j, w, h, C, R) => {
  if (v === 'front') {
    if (j === 0) {
      if (i === 2 || i === 7) return F(R, 1);
      if (i === 3) return A(R, 4);
      if (i === 6) return A(R, 3);
      if (i === 4 || i === 5) return SK(C, 1);
    }
    if (j === 1) {
      if (i === 3) return A(R, 3);
      if (i === 6) return A(R, 2);
      if (i === 4 || i === 5) return SK(C, 2);
    }
  } else if (v === 'back') {
    if (j === 0) return i >= 3 && i <= 6 ? A(R, 3) : i === 2 || i === 7 ? F(R, 1) : undefined;
    if (j === 1 && i >= 3 && i <= 6) return F(R, -1);
  } else {
    if (j === 0) { if (i === 3) return F(R, 1); if (i === 4) return SK(C, 1); if (i === 5) return A(R, 2); }
    if (j === 1 && i === 5) return F(R, -1);
  }
  return undefined;
};

const dressShirt = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, K = C.ramps.secondary;
    const c = shirtCollar(v, i, j, w, h, C, R);
    if (c !== undefined) return c;
    if (v === 'front' && j >= 2) {
      if (i === 4) return j === 3 || j === 5 ? { c: K[3] } : A(R, 3);
      if (i === 5) return F(R, -1);
    }
    if (v === 'back' && j === 2) return F(R, -1); // yoke seam
    if (v === 'front' && (i === 6 || i === 7) && (j === 3 || j === 4)) return j === 3 ? A(R, 3) : F(R, -1); // breast pocket
    return undefined;
  },
};

const flannel = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary;
    const c = shirtCollar(v, i, j, w, h, C, R);
    if (c !== undefined) return c;
    if (v === 'front' && j >= 2 && i === 4) return j === 3 || j === 5 ? { c: C.ramps.tertiary[3] } : A(R, 3);
    if (v === 'front' && j >= 2 && i === 5) return F(R, -1);
    return plaidCell(i, j, C);
  },
};

const sweater = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary;
    if (j >= h - 2 && h >= 5) return A(R, i % 2 ? 1 : 2); // ribbed hem
    const c = crewCollar(v, i, j, C, R);
    if (c !== undefined) return c;
    if (j === 0) return A(R, i % 2 ? 3 : 2); // chunky neck rib
    return knitCell(i, j, R);
  },
};

const vest = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, S = C.ramps.secondary;
    if (v === 'side') {
      if (j === 0) { if (i === 3) return F(R, 1); if (i === 4) return SK(C, 1); if (i === 5) return A(S, 3); }
      if (j === 1 && i === 5) return F(S, 0);
      if (j <= 3 && i === 0) return F(S, 0);
      return undefined;
    }
    if (j <= 3 && (i === 0 || i === w - 1)) return F(S, i ? -1 : 1); // shirt sleeve in the armhole
    if (v === 'front') {
      if (j === 0) { if (i === 3) return A(S, 4); if (i === 6) return A(S, 3); if (i === 4 || i === 5) return SK(C, 1); }
      if (j === 1 && i >= 3 && i <= 6) return i === 3 || i === 6 ? F(R, -1) : F(S, 0);
      if (j === 2 && (i === 4 || i === 5)) return F(S, -1);
      if (j === 3 && (i === 4 || i === 5)) return F(R, -1);
      if (j >= 4 && i === 4) return F(R, -1);
      if (j >= 4 && i === 5 && j % 2 === 0) return A(R, 4);
    } else if (j === 0 && i >= 3 && i <= 6) return A(S, 3);
    return undefined;
  },
};

const cardigan = {
  ext: { n: 1 },
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, S = C.ramps.secondary;
    if (j >= h - 2 && v !== 'side' && !(v === 'front' && (i === 4 || i === 5)) && h >= 5) return A(R, i % 2 ? 1 : 2);
    if (v === 'front') {
      if (j === 0) { if (i === 4 || i === 5) return SK(C, 1); if (i === 3 || i === 6) return A(R, i < 5 ? 3 : 1); }
      if (j >= 1 && i === 3) return A(R, 3);
      if (j >= 1 && i === 6) return A(R, 1);
      if (j === 1 && (i === 4 || i === 5)) return A(S, 1);
      if (j >= 2 && (i === 4 || i === 5)) return F(S, i === 4 ? 1 : -1);
      if (j === 5 && ((i >= 1 && i <= 2) || (i >= 7 && i <= 8))) return F(R, -1);
    } else if (v === 'back') {
      if (j === 0 && i >= 3 && i <= 6) return F(R, -1);
      if (j === 1 && (i === 4 || i === 5)) return A(R, 2);
    } else {
      if (j === 0) { if (i === 3) return F(R, 1); if (i === 4) return SK(C, 1); if (i === 5) return F(R, -1); }
      if (j >= 1 && i === 6) return A(R, 3);
      if (j >= 1 && i === 7) return F(S, 0);
    }
    return knitCell(i, j, R);
  },
};

const HEART = ['#.#', '.#.'];
const babyLook = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, K = C.ramps.secondary;
    if (j >= 6) return null;
    if (j === 5) return F(R, -1);
    const n = neckCell(v, i, j, C, 'scoop');
    if (n !== undefined) return n;
    if (v === 'front' && j >= 3 && j <= 4 && i >= 2 && i <= 4 && HEART[j - 3][i - 2] === '#') return F(K, 0);
    return undefined;
  },
};

const SKULL = ['.####.', '#.##.#', '.####.', '..##..'];
const BANDTXT = ['#.##.#.#', '.#..##.#'];
const bandTee = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, K = C.ramps.secondary;
    const c = crewCollar(v, i, j, C);
    if (c) return c;
    if (v === 'front') {
      if (j >= 2 && j <= 5 && i >= 2 && i <= 7 && SKULL[j - 2][i - 2] === '#') return j === 3 && (i === 3 || i === 6) ? A(R, 0) : F(K, 0);
      if (j === 6 && i >= 1 && i <= 8 && BANDTXT[0][i - 1] === '#') return F(K, -1);
    } else if (v === 'back') {
      if (j >= 2 && j <= 3 && i >= 1 && i <= 8 && BANDTXT[j - 2][i - 1] === '#') return F(K, 0);
    }
    return undefined;
  },
};

const bodysuit = {
  cell(v, i, j, w, h, C) {
    if (j === h - 1 && h >= 5 && v !== 'side' && (i <= 1 || i >= w - 2)) return null; // high-cut leg openings
    if (j === h - 1 && h >= 5 && v === 'side' && i === 0) return null;
    return neckCell(v, i, j, C, 'square', C.ramps.primary);
  },
};

const teeV = { cell: (v, i, j, w, h, C) => neckCell(v, i, j, C, 'v') };

const NEW_ITEMS = [
  mk({
    id: 'tee-v', name: 'Camiseta gola V', group: 'Camisetas', colors: [PRIMARY('#6a8f5f')], design: teeV,
    sleeves: (C) => ({ len: 3, cuff: 'hem', ramp: () => C.ramps.primary }),
  }),
  mk({
    id: 'tee-long', name: 'Camiseta manga longa', group: 'Camisetas', colors: [PRIMARY('#c7a24a')], design: tee,
    sleeves: (C) => ({ len: Infinity, long: true, cuff: 'hem', ramp: () => C.ramps.primary }),
  }),
  mk({
    id: 'cropped', name: 'Cropped', tags: FEM, group: 'Femininos', colors: [PRIMARY('#e0708f')], design: cropTop,
    sleeves: (C) => ({ len: 3, cuff: 'hem', ramp: () => C.ramps.primary }),
  }),
  mk({
    id: 'off-shoulder', name: 'Blusa ombro a ombro', tags: FEM, group: 'Femininos', colors: [PRIMARY('#f0e2d0')], design: offShoulder,
    sleeves: (C) => ({ from: 1, len: 3, shadow: false, flare: { from: 1 }, ramp: () => C.ramps.primary }),
  }),
  mk({
    id: 'camisole', name: 'Regata feminina', tags: FEM, group: 'Femininos', colors: [PRIMARY('#7b5fc2')], design: camisole,
    sleeves: () => ({ len: 0, shadow: false }),
  }),
  mk({
    id: 'strap-top', name: 'Blusa de alcinha', tags: FEM, group: 'Femininos',
    colors: [PRIMARY('#f2a7c3'), col2('secondary', 'Renda', '#fff3f6')], design: strapTop,
    sleeves: () => ({ len: 0, shadow: false }),
  }),
  mk({
    id: 'sport-top', name: 'Top esportivo', tags: FEM, group: 'Femininos',
    colors: [PRIMARY('#25252d'), col2('secondary', 'Faixa', '#e8467c')], design: sportTop,
    sleeves: () => ({ len: 0, shadow: false }),
  }),
  mk({
    id: 'baby-look', name: 'Baby look', tags: FEM, group: 'Femininos',
    colors: [PRIMARY('#f4b6cd'), col2('secondary', 'Coração', '#c8305e')], design: babyLook,
    sleeves: (C) => ({ len: 2, cuff: 'hem', ramp: () => C.ramps.primary }),
  }),
  mk({
    id: 'bodysuit', name: 'Body', tags: FEM, group: 'Femininos', colors: [PRIMARY('#2c2a34')], design: bodysuit,
    sleeves: (C) => ({ len: Infinity, long: true, cuff: 'hem', ramp: () => C.ramps.primary }),
  }),
  mk({
    id: 'tee-oversized', name: 'Camiseta oversized', group: 'Camisetas', colors: [PRIMARY('#9bb0a3')], design: oversized,
    sleeves: (C) => ({ len: 4, cuff: 'hem', flare: { from: 1 }, ramp: () => C.ramps.primary }),
  }),
  mk({
    id: 'tee-band', name: 'Camiseta de banda', group: 'Camisetas',
    colors: [PRIMARY('#26242c'), col2('secondary', 'Estampa', '#d9d2c0')], design: bandTee,
    sleeves: (C) => ({ len: 3, cuff: 'hem', ramp: () => C.ramps.primary }),
  }),
  mk({
    id: 'dress-shirt', name: 'Camisa social', group: 'Camisas',
    colors: [PRIMARY('#9cc3e6'), col2('secondary', 'Botões', '#f4efe2')], design: dressShirt,
    sleeves: (C) => ({ len: Infinity, long: true, cuff: 'hem', ramp: () => C.ramps.primary }),
  }),
  mk({
    id: 'flannel', name: 'Camisa xadrez de flanela', group: 'Camisas',
    colors: [PRIMARY('#b8352f'), col2('secondary', 'Xadrez', '#2a2230'), col2('tertiary', 'Linha fina', '#e9d9b0')], design: flannel,
    sleeves: (C) => ({
      len: Infinity, long: true, cuff: 'hem', ramp: () => C.ramps.primary,
      print: (i, k) => { const vb = k === 0, hb = i % 4 < 2; return vb && hb ? F(C.ramps.secondary, -1) : hb ? F(C.ramps.secondary, 1) : vb ? F(C.ramps.secondary, 0) : null; },
    }),
  }),
  mk({
    id: 'sweater', name: 'Suéter', group: 'Malhas', colors: [PRIMARY('#b5654a')], design: sweater,
    sleeves: (C) => ({
      len: Infinity, long: true, cuff: 'rib', ramp: () => C.ramps.primary,
      print: (i, k) => ((i + k) % 2 === 0 ? F(C.ramps.primary, 1) : null),
    }),
  }),
  mk({
    id: 'vest', name: 'Colete', group: 'Malhas',
    colors: [PRIMARY('#4a5568'), col2('secondary', 'Camisa por baixo', '#e8e2d4')], design: vest,
    sleeves: (C) => ({ len: Infinity, long: true, cuff: 'hem', ramp: () => C.ramps.secondary }),
  }),
  mk({
    id: 'cardigan', name: 'Cardigã', tags: FEM, group: 'Malhas',
    colors: [PRIMARY('#b08a5e'), col2('secondary', 'Camiseta por baixo', '#f1ede2')], design: cardigan,
    sleeves: (C) => ({ len: Infinity, long: true, cuff: 'rib', ramp: () => C.ramps.primary }),
  }),
];

const GROUPS = { tee: 'Camisetas', 'tee-stripes': 'Camisetas', 'tee-custom': 'Camisetas', tank: 'Camisetas', hawaiian: 'Camisas', polo: 'Camisas', jersey: 'Camisas' };
for (const it of BASE_ITEMS) it.group = GROUPS[it.id] ?? it.group;

export const ITEMS = [...BASE_ITEMS, ...NEW_ITEMS];

/** Reusable round-2 torso designs for dresses.js. */
export const DESIGNS = { camisole, strapTop, offShoulder, teeV, babyLook, crew: { cell: (v, i, j, w, h, C) => crewCollar(v, i, j, C) } };
