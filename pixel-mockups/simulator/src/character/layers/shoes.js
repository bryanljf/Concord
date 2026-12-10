// Shoes: flip-flops, sneakers, high-tops, boots, dress shoes and a CUSTOM (pixel-paint) sneaker.
//
// Layers: ['backFoot', 'shoes']. The back foot of the side view (id 'B') is drawn in 'backFoot'.
// Each style is a set of 5x3 pixel maps (symbols below) anchored on the rig's foot rects (so they follow the
// walk lift automatically) plus an optional `shaft` that rises over the leg above the foot (high-tops/boots).
//
// Symbols: 0-4 = upper ramp tone, a/A/b = accent ramp tone 2/3/1 (colors.secondary), s/t/w/r = sole tone
// 2/3/4/1, '.' = transparent. Light comes from the upper left, so the left column is the lit one.
//
// 'sneakers-custom': CUSTOM front 5x3 grid painted on each foot (same cell on both feet, not mirrored);
// null cells keep the stock sneaker, the sole row is only tinted (55%) so it keeps its sole look.
import { dot, hex } from '../../gfx/draw.js';
import { rampFrom } from '../../gfx/palette.js';

const rampOf = (opts, key, def) => opts.ramps?.[key] ?? rampFrom(opts.colors?.[key] ?? def);
const mirror = (rows) => rows.map((r) => [...r].reverse().join(''));

const STYLES = {
  flipflops: {
    sole: 'primary',
    side: ['..a..', '..a.a', 'tssrr'],
    frontL: ['.a.a.', '..a..', 'tsssr'],
    back: ['.....', 'a...a', 'tsssr'],
    shaft: 0,
  },
  sneakers: {
    sole: 'light',
    side: ['433A.', '3AA21', 'ttttt'],
    frontL: ['.3442', 'A3441', 'ttttt'],
    frontR: ['3441.', '3441A', 'ttttt'],
    back: ['.3A2.', '34A21', 'ttttt'],
    shaft: 0,
  },
  hightops: {
    sole: 'light',
    side: ['433A.', '322AA', 'ttttt'],
    frontL: ['.3442', '34A41', 'ttttt'],
    frontR: ['3441.', '34A41', 'ttttt'],
    back: ['.3A2.', '34A21', 'ttttt'],
    shaftSide: ['443', '3A2'],
    shaftFront: ['4442', '3A41'],
    shaft: 2,
  },
  boots: {
    sole: 'accent',
    side: ['3322.', '32221', 'bbbbb'],
    frontL: ['33221', '34221', 'bbbbb'],
    frontR: ['33221', '34221', 'bbbbb'],
    back: ['33221', '32221', 'bbbbb'],
    shaftSide: ['443', '322', '321', '3A1'],
    shaftFront: ['3442', '3321', '3321', '3A21'],
    shaft: 4,
  },
  dress: {
    sole: 'accent',
    side: ['322..', '34211', 'aaaaa'],
    frontL: ['.3221', '34221', 'a aaa'.replace(' ', '')],
    frontR: ['.3221', '34221', 'a aaa'.replace(' ', '')],
    back: ['.322.', '33221', 'aaaaa'],
    shaft: 0,
  },
};
Object.assign(STYLES, {
  heels: { // stiletto: only the heel and the toe touch the ground, the arch is in shadow
    sole: 'accent',
    side: ['3A2..', '34221', 'srrtt'],
    frontL: ['.3441', '34441', 'rrtrr'],
    back: ['.3A2.', '33221', 'rrsrr'],
    shaft: 0,
  },
  flats: { // ballet flat: low cut, bare instep, little bow
    sole: 'primary',
    side: ['.....', '3322A', 'sssss'],
    frontL: ['.....', '33A41', 'sssss'],
    back: ['.....', '33221', 'sssss'],
    shaft: 0,
  },
  sandal: { // block sole, instep + ankle straps, bare toes
    sole: 'primary',
    side: ['.aA..', '...aA', 'ttttt'],
    frontL: ['.aAa.', 'a...a', 'ttttt'],
    back: ['.....', 'a...a', 'ttttt'],
    shaftSide: ['aAa'],
    shaftFront: ['aAaA'],
    shaft: 1,
  },
  thong: { // flat strappy sandal (rasteirinha): thin sole, crossed straps
    sole: 'primary',
    side: ['.a...', '.aA.a', 'sssss'],
    frontL: ['.a.a.', '..A..', 'sssss'],
    back: ['.....', 'a...a', 'sssss'],
    shaft: 0,
  },
  tallboots: {
    sole: 'accent',
    side: ['3322.', '32221', 'bbbbb'],
    frontL: ['33221', '34221', 'bbbbb'],
    frontR: ['33221', '34221', 'bbbbb'],
    back: ['33221', '32221', 'bbbbb'],
    shaftSide: ['443', '322', '322', '321', '321', '3A1'],
    shaftFront: ['4442', '3442', '3321', '3321', '3321', '3A21'],
    shaft: 6,
  },
  combat: { // lace-up combat boot with lugged sole
    sole: 'dark',
    side: ['3A22.', '3A221', 'wtwtw'],
    frontL: ['3A441', '3A441', 'wtwtw'],
    frontR: ['3A441', '3A441', 'wtwtw'],
    back: ['33221', '32221', 'wtwtw'],
    shaftSide: ['43A', '3A2', '3A1', '3A1'],
    shaftFront: ['4A32', '3A21', '3AA1', '3A21'],
    shaft: 4,
  },
  clog: { // crocs: holes on the upper, heel strap
    sole: 'primary',
    side: ['.343.', 'a3030', 'ttttt'],
    frontL: ['.3403', '34041', 'ttttt'],
    back: ['.343.', 'a3a21', 'ttttt'],
    shaft: 0,
  },
  slipper: { // fluffy slipper
    sole: 'accent',
    side: ['.4343', '43434', 'bbbbb'],
    frontL: ['43434', '3A3A1', 'bbbbb'],
    back: ['43434', '34343', 'bbbbb'],
    shaftSide: ['434'],
    shaftFront: ['4343'],
    shaft: 1,
  },
  platform: { // chunky platform sneaker
    sole: 'light',
    side: ['3AA21', 'wwwww', 'ttttt'],
    frontL: ['34A41', 'wwwww', 'ttttt'],
    frontR: ['34A41', 'wwwww', 'ttttt'],
    back: ['3AA21', 'wwwww', 'ttttt'],
    shaftSide: ['433'],
    shaftFront: ['3442'],
    shaft: 1,
  },
  allstar: { // low canvas sneaker with a rubber toe cap and stripe
    sole: 'accent',
    side: ['4332.', '322AB', 'BAABB'],
    frontL: ['.3442', '3BBB1', 'BBBBB'],
    frontR: ['3441.', '1BBB3', 'BBBBB'],
    back: ['.3A2.', '34221', 'BAAAB'],
    shaft: 0,
  },
  loafer: { // penny loafer
    sole: 'dark',
    side: ['..32.', '3AA21', 'sssss'],
    frontL: ['.3A2.', '34441', 'sssss'],
    back: ['.....', '33221', 'sssss'],
    shaft: 0,
  },
});
STYLES.dress.frontL = ['.322.', '34221', 'aaaaa'];
STYLES.dress.frontR = ['.322.', '34221', 'aaaaa'];

function palette(opts, st, def, dark) {
  const U = rampOf(opts, 'primary', def.p);
  const S = rampOf(opts, 'secondary', def.s);
  const L = rampFrom('#efece4');
  const K = rampFrom('#25222a');
  const so = st.sole === 'primary' ? U : st.sole === 'accent' ? S : st.sole === 'dark' ? K : L;
  const d = dark ? 1 : 0;
  const T = (r, i) => r[Math.max(0, Math.min(4, i - d))];
  return {
    0: T(U, 0), 1: T(U, 1), 2: T(U, 2), 3: T(U, 3), 4: T(U, 4),
    a: T(S, 2), A: T(S, 3), B: T(S, 4), b: T(S, 1),
    r: T(so, 1), s: T(so, 2), t: T(so, 3), w: T(so, 4),
  };
}

function fit(rows, w) {
  if (w >= 5) return rows;
  return rows.map((r) => r.slice(0, 2) + r.slice(3)); // 4-wide back foot: drop the middle column
}

function drawShoes(buf, P, opts, layer, def, styleKey, custom) {
  const st = STYLES[styleKey];
  const side = P.dir === 'right' || P.dir === 'left';
  const grid = custom ? opts.custom?.front : null;
  for (const f of P.feet) {
    const isBack = side && f.id === 'B';
    if (layer === 'backFoot' ? !isBack : isBack) continue;
    const pal = palette(opts, st, def, isBack);
    let rows;
    if (side) rows = st.side;
    else if (P.dir === 'up') rows = st.back;
    else rows = f.id === 'R' ? st.frontR ?? mirror(st.frontL) : st.frontL;
    rows = fit(rows, f.w);
    // shaft over the leg above the foot
    let n = st.shaft ?? 0;
    if (P.pose === 'sit') n = side ? Math.min(n, 3) : 0;
    if (n) {
      const src = side ? st.shaftSide : st.shaftFront;
      const rowsS = src.slice(src.length - n);
      let x0 = f.x;
      if (!side) {
        const lg = P.legs.find((l) => l.id === f.id);
        x0 = lg ? lg.x : f.x + (f.id === 'L' ? 1 : 0);
      }
      rowsS.forEach((r, j) => [...r].forEach((ch, i) => dot(buf, x0 + i, f.y - n + j, pal[ch])));
    }
    rows.forEach((r, j) =>
      [...r].forEach((ch, i) => {
        if (ch === '.') return;
        let c = pal[ch];
        const g = grid && P.dir !== 'up' ? grid[j]?.[i] : null;
        if (g) {
          const sole = 'strtwb'.includes(ch) && j === 2;
          if (sole) {
            const [r0, g0, b0] = hex(g);
            c = [Math.round(c[0] * 0.45 + r0 * 0.55), Math.round(c[1] * 0.45 + g0 * 0.55), Math.round(c[2] * 0.45 + b0 * 0.55), 255];
          } else {
            const k = (isBack ? 0.8 : 1) * (i === f.w - 1 ? 0.84 : 1) * (j === 2 ? 0.9 : 1) * (i === 0 ? 1.05 : 1);
            const [r0, g0, b0] = hex(g);
            c = [Math.min(255, Math.round(r0 * k)), Math.min(255, Math.round(g0 * k)), Math.min(255, Math.round(b0 * k)), 255];
          }
        }
        dot(buf, f.x + i, f.y + j, c);
      }),
    );
  }
}

const LAYERS = ['backFoot', 'shoes'];
const colors = (p, s, sl) => [
  { key: 'primary', label: 'Cor principal', default: p },
  { key: 'secondary', label: sl, default: s },
];
const item = (id, name, styleKey, p, s, sl, extra = {}) => ({
  id, name, slot: 'shoes', layers: LAYERS, colors: colors(p, s, sl), ...extra,
  draw: (buf, P, opts, layer) => drawShoes(buf, P, opts, layer, { p, s }, styleKey, !!extra.custom),
});

const GS = { sneakers: 'Tênis', boots: 'Botas', sandals: 'Sandálias e chinelos', formal: 'Sociais', other: 'Outros' };

/** Barefoot: the body's own feet show; only toenails are painted (natural color by default). */
function drawBare(buf, P, opts, layer) {
  const side = P.dir === 'right' || P.dir === 'left';
  const nail = hex(opts.colors?.primary ?? '#e6b8a0');
  for (const f of P.feet) {
    const isBack = side && f.id === 'B';
    if (layer === 'backFoot' ? !isBack : isBack) continue;
    const c = isBack ? [nail[0] * 0.8, nail[1] * 0.8, nail[2] * 0.8, 255].map(Math.round) : nail;
    if (P.dir === 'up') continue;
    if (side) dot(buf, f.x + f.w - 1, f.y + f.h - 2, c);
    else for (const i of f.id === 'L' ? [0, 2] : [2, 4]) dot(buf, f.x + i, f.y + f.h - 1, c);
  }
}

export const ITEMS = [
  item('flipflops', 'Chinelo', 'flipflops', '#2f7fd0', '#f2f0e8', 'Cor da tira', { tags: ['uni'], group: GS.sandals }),
  item('sneakers', 'Tênis', 'sneakers', '#f4f4f8', '#d8402f', 'Cor do detalhe', { tags: ['uni'], group: GS.sneakers }),
  item('hightops', 'Tênis cano alto', 'hightops', '#c8372d', '#f4f4f8', 'Cor da biqueira', { tags: ['uni'], group: GS.sneakers }),
  item('boots', 'Bota', 'boots', '#7a4a28', '#2a1c14', 'Cor da sola', { tags: ['uni'], group: GS.boots }),
  item('dress-shoes', 'Sapato social', 'dress', '#2b1d1f', '#7a5232', 'Cor da sola', { tags: ['masc'], group: GS.formal }),
  item('sneakers-custom', 'Tênis personalizado', 'sneakers', '#f4f4f8', '#d8402f', 'Cor do detalhe', {
    custom: { front: { w: 5, h: 3 }, label: 'Estampa do tênis' }, tags: ['uni'], group: GS.sneakers,
  }),

  // --- round 2
  item('high-heels', 'Salto alto', 'heels', '#b01c3a', '#5a0f1e', 'Cor da sola e do salto', { tags: ['fem'], group: GS.formal }),
  item('ballet-flats', 'Sapatilha', 'flats', '#e8a0b8', '#f4f0f4', 'Cor do laço', { tags: ['fem'], group: GS.formal }),
  item('sandals', 'Sandália', 'sandal', '#7a4a2a', '#ecdcb4', 'Cor das tiras', { tags: ['fem'], group: GS.sandals }),
  item('strappy-flats', 'Rasteirinha', 'thong', '#d8b070', '#a8402a', 'Cor das tiras', { tags: ['fem'], group: GS.sandals }),
  item('tall-boots', 'Bota cano alto', 'tallboots', '#2a2226', '#120e10', 'Cor da sola', { tags: ['fem'], group: GS.boots }),
  item('combat-boots', 'Coturno', 'combat', '#26221f', '#d8cfa8', 'Cor do cadarço', { tags: ['uni'], group: GS.boots }),
  item('crocs', 'Crocs', 'clog', '#4cc0a0', '#f2f0e8', 'Cor do tirante', { tags: ['uni'], group: GS.sandals }),
  item('slippers', 'Pantufa', 'slipper', '#f2a8c8', '#c0587a', 'Cor da sola e do nariz', { tags: ['uni'], group: GS.other }),
  item('platform-sneakers', 'Tênis plataforma', 'platform', '#f4f4f8', '#e86a9a', 'Cor do detalhe', { tags: ['fem'], group: GS.sneakers }),
  item('allstar-low', 'All-star cano baixo', 'allstar', '#c8372d', '#f4f0e4', 'Cor da biqueira e sola', { tags: ['uni'], group: GS.sneakers }),
  item('loafers', 'Mocassim', 'loafer', '#8a4a24', '#d8b35a', 'Cor do detalhe', { tags: ['uni'], group: GS.formal }),
  {
    id: 'barefoot', name: 'Descalço', slot: 'shoes', layers: LAYERS, tags: ['uni'], group: GS.other,
    colors: [{ key: 'primary', label: 'Unha / esmalte', default: '#e6b8a0' }],
    draw: drawBare,
  },
];
