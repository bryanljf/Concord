// Jackets (slot 'top', group 'Jaquetas'): long sleeves, open or zipped fronts that show an inner shirt color.
// Torso/sleeve engine and helpers come from tops.js.
import { mk, PRIMARY, col2, F, A, SK } from './tops.js';

const ZIP = [[216, 220, 226, 255], [139, 144, 154, 255]];
const GOLD = { c: [232, 196, 92, 255] };
const zipAt = (j) => ({ c: ZIP[j % 2] });
const LONG = (C, extra = {}) => ({ len: Infinity, long: true, cuff: 'hem', ramp: () => C.ramps.primary, ...extra });

const denim = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, S = C.ramps.secondary;
    if (v === 'front') {
      if (j === 0) { if (i === 2 || i === 7) return F(R, 1); if (i === 3) return A(R, 4); if (i === 6) return A(R, 3); if (i === 4 || i === 5) return SK(C, 1); }
      if (j >= 1 && i === 3) return A(R, 3);
      if (j >= 1 && i === 6) return F(R, -1);
      if (j === 1 && (i === 4 || i === 5)) return A(S, 1);
      if (j >= 2 && (i === 4 || i === 5)) return F(S, i === 4 ? 1 : -1);
      if ((i === 1 || i === 2 || i === 7 || i === 8) && (j === 2 || j === 3)) {
        if (j === 3 && (i === 2 || i === 7)) return GOLD;
        return j === 2 ? A(R, 3) : F(R, -1); // chest pocket flap
      }
      if (j === h - 1) return F(R, -1);
    } else if (v === 'back') {
      if (j === 0 && i >= 3 && i <= 6) return A(R, 3);
      if (j === 2) return F(R, 1);
      if (j >= 3 && (i === 4 || i === 5)) return i === 4 ? F(R, -1) : F(R, 1);
      if (j === h - 2) return F(R, -1);
    } else {
      if (j === 0) { if (i === 3) return F(R, 1); if (i === 4) return SK(C, 1); if (i === 5) return A(R, 3); }
      if (j >= 1 && i === 6) return A(R, 3);
      if (j >= 1 && i === 7) return F(S, 0);
    }
    if ((i * 3 + j * 5) % 11 === 0) return F(R, 1); // faded streaks
    return undefined;
  },
};

const leather = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, S = C.ramps.secondary;
    if (v === 'front') {
      if (j === 0) { if (i === 2 || i === 7) return F(R, 1); if (i === 3) return A(R, 4); if (i === 6) return A(R, 2); if (i === 4 || i === 5) return SK(C, 1); }
      if (j === 1) { if (i === 3) return A(R, 3); if (i === 6) return F(R, -1); if (i === 4 || i === 5) return A(S, 1); }
      if (j === 2) { if (i === 3) return A(R, 3); if (i === 4 || i === 5) return A(S, i === 4 ? 2 : 1); if (i === 6) return F(R, -1); }
      if (j >= 3 && i === 4) return zipAt(j);
      if (j >= 3 && i === 5) return F(R, -1);
      if (j === 3 && i === 3) return A(R, 3);
      if (j === h - 2 && h >= 6) return F(R, -1); // belt
      if ((i === 1 && j === 1) || (i === 2 && j === 3) || (i === 8 && j === 2)) return A(R, 4); // shine
    } else if (v === 'back') {
      if (j === 0 && i >= 3 && i <= 6) return A(R, 3);
      if (j === 2) return F(R, 1);
      if (j === h - 2) return F(R, -1);
      if ((i === 2 && j === 1) || (i === 7 && j === 3)) return A(R, 4);
    } else {
      if (j === 0) { if (i === 3) return F(R, 1); if (i === 4) return SK(C, 1); if (i === 5) return A(R, 3); }
      if (j >= 1 && i === 6) return zipAt(j);
      if (j >= 1 && i === 7) return F(S, 0);
      if (i === 2 && j === 2) return A(R, 4);
    }
    return undefined;
  },
};

const blazer = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, S = C.ramps.secondary, T = C.ramps.tertiary;
    if (v === 'front') {
      if (j === 0) { if (i === 2 || i === 7) return F(R, 1); if (i === 3) return A(S, 4); if (i === 6) return A(S, 3); if (i === 4 || i === 5) return SK(C, 1); }
      if (j === 1) { if (i === 3) return A(R, 3); if (i === 6) return F(R, -1); if (i === 4 || i === 5) return F(T, i === 4 ? 1 : 0); }
      if (j === 2) { if (i === 3) return A(R, 3); if (i === 6) return F(R, -1); if (i === 4 || i === 5) return F(T, i === 4 ? 0 : -1); }
      if (j === 3) { if (i === 4) return A(R, 3); if (i === 5) return F(R, -1); if (i === 3) return F(R, 1); if (i === 7) return { c: S[4] }; } // closing + pocket square
      if (j >= 4 && i === 4) return A(R, 3);
      if (j >= 4 && i === 5) return j === 4 ? { c: R[4] } : F(R, -1);
      if (j === h - 3 && h >= 6 && (i === 1 || i === 2 || i === 7 || i === 8)) return F(R, -1); // pocket flaps
    } else if (v === 'back') {
      if (j === 0 && i >= 3 && i <= 6) return A(S, 3);
      if (j === 1 && i >= 3 && i <= 6) return F(R, 1);
      if (j >= 3 && (i === 4 || i === 5)) return i === 4 ? F(R, -1) : F(R, 1); // center vent seam
    } else {
      if (j === 0) { if (i === 3) return F(R, 1); if (i === 4) return SK(C, 1); if (i === 5) return A(S, 3); }
      if (j >= 1 && j <= 2 && i === 5) return A(R, 3);
      if (j >= 1 && i === 6) return A(R, 3);
      if (j >= 1 && i === 7) return F(R, -1);
    }
    return undefined;
  },
};

const windbreaker = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, K = C.ramps.secondary;
    if (j >= h - 1 && h >= 5) return A(R, i % 2 ? 1 : 2); // elastic hem
    if (v === 'front') {
      if (j === 0) { if (i === 2 || i === 7) return F(R, 1); if (i >= 3 && i <= 6) return A(R, i === 3 ? 4 : i === 6 ? 2 : 3); }
      if (j >= 1 && i === 4) return zipAt(j);
      if (j >= 1 && i === 5) return F(R, -1);
      if (j === 1 && i === 3) return A(R, 3);
      if (j >= 1 && j <= 2 && (i <= 2 || i >= 7)) return F(K, i <= 2 ? 1 : -1); // shoulder color block
      if (j === 4 && i >= 1 && i <= 8) return F(K, 0);
    } else if (v === 'back') {
      if (j === 0 && i >= 2 && i <= 7) return A(R, i < 5 ? 3 : 2);
      if (j >= 1 && j <= 2 && (i <= 2 || i >= 7)) return F(K, i <= 2 ? 1 : -1);
      if (j === 4 && i >= 1 && i <= 8) return F(K, 0);
    } else {
      if (j === 0 && i >= 3 && i <= 5) return A(R, 3);
      if (j >= 1 && i === 6) return zipAt(j);
      if (j === 4) return F(K, 0);
    }
    return undefined;
  },
};

const bomber = {
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary, K = C.ramps.secondary;
    if (j >= h - 1 && h >= 5) return A(K, i % 2 ? 1 : 2); // rib hem
    if (v === 'front') {
      if (j === 0) { if (i >= 2 && i <= 7) return A(K, i % 2 ? 3 : 2); }
      if (j === 1 && i >= 3 && i <= 6 && i !== 4 && i !== 5) return A(K, 1);
      if (j >= 1 && i === 4) return zipAt(j);
      if (j >= 1 && i === 5) return F(R, -1);
      if (j === h - 3 && h >= 6 && ((i >= 1 && i <= 2) || (i >= 7 && i <= 8))) return F(R, -1); // pocket slash
    } else if (v === 'back') {
      if (j === 0 && i >= 2 && i <= 7) return A(K, i % 2 ? 3 : 2);
      if (j === 1 && i >= 3 && i <= 6) return A(K, 1);
    } else {
      if (j === 0 && i >= 3 && i <= 5) return A(K, i % 2 ? 3 : 2);
      if (j >= 1 && i === 6) return zipAt(j);
    }
    return undefined;
  },
};

const puffer = {
  ext: { n: 2, pad: 1, cell: (v, i, r, w, n, C) => F(C.ramps.primary, r === 0 ? 1 : -1) },
  cell(v, i, j, w, h, C) {
    const R = C.ramps.primary;
    if (j === 0) { // high collar
      if (v === 'side') return i >= 3 && i <= 6 ? A(R, 3) : undefined;
      return i >= 2 && i <= 7 ? A(R, i < 5 ? 4 : 3) : undefined;
    }
    if (v === 'front' && i === 4) return zipAt(j);
    if (v === 'front' && i === 5) return F(R, -1);
    if (v === 'side' && i === 6) return zipAt(j);
    return F(R, j % 2 === 1 ? -1 : 1); // quilting: a seam every second row, puffs lit on top
  },
};

const J = { group: 'Jaquetas' };
export const ITEMS = [
  mk({
    id: 'jacket-denim', name: 'Jaqueta jeans', ...J,
    colors: [PRIMARY('#4a76b0'), col2('secondary', 'Camiseta por baixo', '#f1ede2')], design: denim,
    sleeves: (C) => LONG(C, { hemRamp: C.ramps.primary, print: (i, k, n) => (i === n - 2 ? F(C.ramps.primary, 1) : null) }),
  }),
  mk({
    id: 'jacket-leather', name: 'Jaqueta de couro', ...J,
    colors: [PRIMARY('#2a2630'), col2('secondary', 'Camiseta por baixo', '#d8d2c4')], design: leather,
    sleeves: (C) => LONG(C, { print: (i, k, n) => (i === n - 2 && k === 0 ? { c: ZIP[0] } : i === 1 && k === 0 ? F(C.ramps.primary, 2) : null) }),
  }),
  mk({
    id: 'blazer', name: 'Blazer', ...J,
    colors: [PRIMARY('#2c3a52'), col2('secondary', 'Camisa', '#f0ece0'), col2('tertiary', 'Gravata', '#a8323e')], design: blazer,
    sleeves: (C) => LONG(C, { hemRamp: C.ramps.secondary }),
  }),
  mk({
    id: 'windbreaker', name: 'Corta-vento', ...J,
    colors: [PRIMARY('#2f7fc4'), col2('secondary', 'Detalhes', '#f4f0e0')], design: windbreaker,
    sleeves: (C) => LONG(C, {
      cuff: 'rib',
      print: (i, k, n, id) => ((id === 'L' || id === 'F' ? k === 0 : k === 1) && i > 0 && i < n - 2 ? F(C.ramps.secondary, 0) : null),
    }),
  }),
  mk({
    id: 'bomber', name: 'Jaqueta bomber', ...J,
    colors: [PRIMARY('#4b5d3a'), col2('secondary', 'Ribana', '#d9742c')], design: bomber,
    sleeves: (C) => LONG(C, { cuff: 'rib', print: (i, k, n) => (i >= n - 2 ? F(C.ramps.secondary, (i + k) % 2 ? 1 : 0) : null) }),
  }),
  mk({
    id: 'puffer', name: 'Puffer', ...J, colors: [PRIMARY('#d9553c')], design: puffer,
    sleeves: (C) => LONG(C, {
      cuff: 'rib', flare: { from: 1 },
      print: (i) => (i > 0 && i % 2 === 1 ? F(C.ramps.primary, -1) : i > 0 ? F(C.ramps.primary, 1) : null),
    }),
  }),
];
