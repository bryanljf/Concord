// Dresses, jumpsuit and overalls (slot 'top', fullBody: true). The torso/sleeves are drawn like any top; the
// lower part is drawn in the 'bottoms' layer (and 'backLeg' for the far leg of the jumpsuit/overall):
// skirts flare and follow walk/sit, jumpsuit/overall legs follow the leg rects.
import { dot, tone } from '../../gfx/draw.js';
import { mk, PRIMARY, col2, F, A, SK, crewCollar, neckCell, floralCell, DESIGNS } from './tops.js';

const DRESS_LAYERS = ['backArm', 'backLeg', 'top', 'sleeves', 'bottoms'];
const GOLD = { c: [232, 196, 92, 255] };
const isSide = (P) => P.dir === 'right' || P.dir === 'left';

// --- skirt ------------------------------------------------------------------------------------------------
/** Rows {y,x0,x1,r} of a skirt of `len` rows that flares by `flare` px per side at the hem (negative = tapers). */
function skirtRows(P, len, flare) {
  const tb = P.torso.y + P.torso.h;
  const rows = [];
  const grow = (r, n) => (n <= 1 ? 0 : Math.round((r * flare) / (n - 1)));
  const side = isSide(P), sit = P.pose === 'sit';
  if (!side) {
    const n = sit ? (P.dir === 'up' ? Math.min(len, 3) : Math.min(len, 6)) : len;
    for (let r = 0; r < n; r++) {
      const e = grow(r, len) + (sit && r >= 2 ? 1 : 0);
      rows.push({ y: tb + r, x0: 7 - e, x1: 16 + e, r, n });
    }
    return rows;
  }
  if (sit) {
    const f = flare > 0 ? 1 : 0;
    const n = Math.min(len, 7);
    for (let r = 0; r < n; r++) {
      let x0 = 8, x1 = r < 2 ? 15 : 19 + f;
      if (r === 5) x0 = 16;
      if (r === 6) x0 = 17;
      rows.push({ y: tb + r, x0, x1, r, n });
    }
    return rows;
  }
  const sw = P.pose === 'walk' ? (P.frame === 0 ? 1 : P.frame === 2 ? -1 : 0) : 0;
  for (let r = 0; r < len; r++) {
    const e = grow(r, len);
    const shift = Math.round((sw * r) / Math.max(1, len - 1));
    rows.push({ y: tb + r, x0: 8 - Math.max(0, e - 1) + shift, x1: 15 + e + shift, r, n: len });
  }
  return rows;
}

/** S = { len, flare, cell(x,y,k,w,r,n,C)→material|undefined, scallop, hemRamp, waist:ramp } */
function paintSkirt(buf, P, C, layer, S) {
  if (layer === 'backLeg') return;
  const R = C.ramps.primary;
  const side = isSide(P);
  for (const row of skirtRows(P, S.len, S.flare)) {
    const w = row.x1 - row.x0 + 1;
    for (let x = row.x0; x <= row.x1; x++) {
      const k = x - row.x0;
      const last = row.r === row.n - 1;
      if (last && S.scallop && k % 2 === 1 && w > 4) continue;
      let s = k < w * 0.28 ? 3 : k >= w * 0.72 ? 1 : 2;
      if (last) s -= 1;
      let c;
      if (row.r === 0) c = (S.waist ?? R)[s >= 3 ? 3 : 2];
      else {
        const m = S.cell?.(x, row.y, k, w, row.r, row.n, C);
        if (m) c = m.c ?? tone(m.r, m.abs ? m.t : 2 + m.t + (s - 2));
        else {
          c = tone(R, s);
          // soft folds: a dark crease with a lit neighbor
          if (!side && S.pleats !== false && row.r >= 1 && w >= 8) {
            if (k === Math.round(w * 0.33) || k === Math.round(w * 0.7)) c = tone(R, s - 1);
            else if (k === Math.round(w * 0.33) + 1) c = tone(R, s + 1);
          }
          if (side && row.r >= 2 && k === 2) c = tone(R, s - 1);
          if (last && S.hemRamp) c = tone(S.hemRamp, s + 1);
        }
      }
      dot(buf, x, row.y, c);
    }
  }
}

// --- full legs (jumpsuit / overall) -----------------------------------------------------------------------
function paintLegs(buf, P, C, layer, S) {
  const R = C.ramps.primary;
  const side = isSide(P), sit = P.pose === 'sit';
  const tb = P.torso.y + P.torso.h;
  const legs = P.legs;
  if (!legs.length) {
    if (layer === 'bottoms') for (let x = 7; x <= 16; x++) for (let y = tb; y < tb + 2; y++) dot(buf, x, y, tone(R, x < 10 ? 3 : x > 13 ? 1 : 2)); // seat (sit from behind)
    return;
  }
  for (const l of legs) {
    const back = l.front === false;
    if ((layer === 'backLeg') !== back) continue;
    const horiz = side && sit && l.id !== 'S';
    for (let ly = 0; ly < l.h; ly++)
      for (let lx = 0; lx < l.w; lx++) {
        let s = horiz ? (ly === 0 ? 3 : ly === l.h - 1 ? 1 : 2) : l.w <= 1 ? 2 : lx === 0 ? 3 : lx === l.w - 1 ? 1 : 2;
        if (back) s = Math.max(0, s - 1);
        const edge = horiz ? l.w - 1 - lx : l.h - 1 - ly;
        let c = tone(R, edge === 0 ? s - 1 : s);
        if (S.cuff && edge === 0 && !horiz) c = tone(S.cuff, s + 1); // rolled cuff
        else if (!horiz && !side && lx === (l.id === 'L' ? l.w - 1 : 0) && ly > 0 && ly < l.h - 1 && ly % 3 === 1) c = tone(R, s - 1); // crease
        dot(buf, l.x + lx, l.y + ly, c);
      }
    if (S.flare && !side && !horiz && l.h >= 4) {
      for (let ly = l.h - 3; ly < l.h; ly++) dot(buf, l.id === 'L' ? l.x - 1 : l.x + l.w, l.y + ly, tone(R, l.id === 'L' ? 3 : 1));
    }
  }
  // pelvis between the torso and the legs (sitting)
  if (layer === 'bottoms') {
    const top = Math.min(...legs.map((l) => l.y));
    if (top > tb) {
      const x0 = side ? P.torso.x + 1 : Math.min(...legs.map((l) => l.x));
      const x1 = side ? P.torso.x + P.torso.w - 1 : Math.max(...legs.map((l) => l.x + l.w)) - 1;
      for (let y = tb; y < top; y++) for (let x = x0; x <= x1; x++) dot(buf, x, y, tone(R, x < x0 + 3 ? 3 : x > x1 - 3 ? 1 : 2));
    }
  }
}

const asTee = (C) => (C._tee ??= { ...C, ramps: { ...C.ramps, primary: C.ramps.secondary } });
const waistSeam = (j, h, R) => (j === h - 1 && h >= 4 ? F(R, -1) : undefined);

// --- torsos -------------------------------------------------------------------------------------------------
const shortTop = { cell: (v, i, j, w, h, C) => waistSeam(j, h, C.ramps.primary) ?? neckCell(v, i, j, C, 'scoop') };
const tubeTop = { cell: (v, i, j, w, h, C) => waistSeam(j, h, C.ramps.primary) ?? neckCell(v, i, j, C, 'square') };
const longTop = {
  cell(v, i, j, w, h, C) {
    const m = DESIGNS.camisole.cell(v, i, j, w, h, C);
    return m !== undefined ? m : waistSeam(j, h, C.ramps.primary);
  },
};
const floralTop = {
  cell(v, i, j, w, h, C) {
    const n = neckCell(v, i, j, C, 'v');
    if (n !== undefined) return n;
    return waistSeam(j, h, C.ramps.primary) ?? floralCell(i, j, C);
  },
};
const partyTop = { // strapless sweetheart bodice with sparkles
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, K = C.ramps.secondary;
    if (j <= 1) return null;
    if (v === 'side') { if (j === 2) return i >= 5 ? null : A(R, 3); }
    else if (j === 2) return (i === 4 || i === 5) && v === 'front' ? null : A(R, i < 5 ? 4 : 3);
    if (j === h - 1 && h >= 4) return F(K, 0); // sash
    if ((i * 7 + j * 3) % 11 === 0) return A(K, 4);
    return undefined;
  },
};
const jumpTop = {
  cell(v, i, j, w, h, C) {
    const K = C.ramps.secondary;
    if (j === h - 1 && h >= 4) return i === 4 && v === 'front' ? GOLD : F(K, 0); // belt
    return neckCell(v, i, j, C, 'v');
  },
};
const overallTop = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, T = asTee(C);
    const tee = (m) => m ?? F(C.ramps.secondary, 0);
    if (v === 'front') {
      if (j <= 1) {
        if (i === 2 || i === 7) return F(R, i < 5 ? 1 : 0);
        return tee(crewCollar(v, i, j, T));
      }
      if (j === h - 1 && h >= 3) return F(R, -1);
      if (i >= 2 && i <= 7) {
        if (j === 2) return i === 2 || i === 7 ? GOLD : A(R, 3);
        if (j === 4 && (i === 4 || i === 5)) return A(R, 3); // pocket top
        if (j === 5 && (i === 4 || i === 5)) return F(R, -1);
        if (j === 5 && (i === 3 || i === 6)) return undefined;
        return F(R, 0);
      }
      return j >= h - 2 ? F(R, 0) : tee();
    }
    if (v === 'back') {
      if (j === 0 && i >= 3 && i <= 6) return tee(crewCollar(v, i, j, T));
      const strap = [[2, 0], [3, 1], [4, 2], [7, 0], [6, 1], [5, 2]];
      if (j <= 2 && strap.some(([a, b]) => a === i && b === j)) return F(R, 1);
      if (j <= 2) return tee();
      if (j === h - 1) return F(R, -1);
      return i === 0 || i === w - 1 ? (j >= h - 2 ? F(R, 0) : tee()) : F(R, 0);
    }
    if (j <= 1) { if (i === 2) return F(R, 1); return tee(crewCollar(v, i, j, T)); }
    if (i >= 3 && j >= 2) return j === 2 ? A(R, 3) : F(R, 0);
    return tee();
  },
};
const sunTop = {
  cell(v, i, j, w, h, C) {
    const m = DESIGNS.strapTop.cell(v, i, j, w, h, C);
    return m !== undefined ? m : waistSeam(j, h, C.ramps.primary);
  },
};

const polka = (C) => (x, y, k) => (((x + (y >> 1)) % 3 === 0) && y % 2 === 0 ? F(C.ramps.secondary, 0) : undefined);
const SLEEVE_SHORT = (C) => ({ len: 2, cuff: 'hem', ramp: () => C.ramps.primary });
const NONE = () => ({ len: 0, shadow: false });
const D = { group: 'Vestidos e macacões', tags: ['fem'], fullBody: true, layers: DRESS_LAYERS };

export const ITEMS = [
  mk({
    id: 'dress-short', name: 'Vestido curto', ...D, colors: [PRIMARY('#d4476b')], design: shortTop, sleeves: SLEEVE_SHORT,
    lower: (b, P, C, l) => paintSkirt(b, P, C, l, { len: 4, flare: 2 }),
  }),
  mk({
    id: 'dress-long', name: 'Vestido longo', ...D, colors: [PRIMARY('#3a5f8f')], design: longTop, sleeves: NONE,
    lower: (b, P, C, l) => paintSkirt(b, P, C, l, { len: 7, flare: 2 }),
  }),
  mk({
    id: 'dress-floral', name: 'Vestido floral', ...D,
    colors: [PRIMARY('#f1e3c4', 'Tecido'), col2('secondary', 'Flores', '#d9577a'), col2('tertiary', 'Folhas', '#4a8a52')],
    design: floralTop,
    sleeves: (C) => ({ len: 2, cuff: 'hem', flare: { from: 1 }, ramp: () => C.ramps.primary, print: (i, k) => (k === 1 && i === 1 ? F(C.ramps.secondary, 0) : null) }),
    lower: (b, P, C, l) => paintSkirt(b, P, C, l, { len: 5, flare: 2, pleats: false, cell: (x, y, k, w, r) => floralCell(x, y, C) }),
  }),
  mk({
    id: 'dress-tube', name: 'Tubinho', ...D, colors: [PRIMARY('#7a2f4f')], design: tubeTop, sleeves: SLEEVE_SHORT,
    lower: (b, P, C, l) => paintSkirt(b, P, C, l, { len: 5, flare: -1, pleats: false }),
  }),
  mk({
    id: 'dress-party', name: 'Vestido de festa', ...D,
    colors: [PRIMARY('#7b2fb0'), col2('secondary', 'Faixa e brilho', '#f2d27a')], design: partyTop, sleeves: NONE,
    lower: (b, P, C, l) => paintSkirt(b, P, C, l, {
      len: 5, flare: 3, scallop: true, waist: C.ramps.secondary, hemRamp: C.ramps.secondary,
      cell: (x, y, k, w, r) => ((x * 5 + y * 7) % 13 === 0 ? A(C.ramps.secondary, 4) : undefined),
    }),
  }),
  mk({
    id: 'jumpsuit', name: 'Macacão', ...D,
    colors: [PRIMARY('#3f6b57'), col2('secondary', 'Cinto', '#e6d3a8')], design: jumpTop, sleeves: SLEEVE_SHORT,
    lower: (b, P, C, l) => paintLegs(b, P, C, l, { flare: true }),
  }),
  mk({
    id: 'overall', name: 'Jardineira', ...D, tags: ['uni'],
    colors: [PRIMARY('#42689f', 'Jeans'), col2('secondary', 'Camiseta', '#f1ede2')], design: overallTop,
    sleeves: (C) => ({ len: 3, cuff: 'hem', ramp: () => C.ramps.secondary }),
    lower: (b, P, C, l) => paintLegs(b, P, C, l, { cuff: C.ramps.primary }),
  }),
  mk({
    id: 'dress-summer', name: 'Vestido de verão', ...D,
    colors: [PRIMARY('#f2cf5b'), col2('secondary', 'Bolinhas e renda', '#fff7e0')], design: sunTop, sleeves: NONE,
    lower: (b, P, C, l) => paintSkirt(b, P, C, l, { len: 5, flare: 2, scallop: true, pleats: false, cell: polka(C) }),
  }),
];
