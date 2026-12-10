// Hair styles. Each style builds pixel sets per direction (relative to the head's bob) and paints them with
// the hair ramp (light from the upper left, clustered strands / curls / locks instead of single-pixel noise).
//   main  = drawn over the head ('hair' layer)         back = drawn behind the body ('backArm' layer, dimmed)
//   stub  = translucent stubble                         acc  = accessory colour (hair tie / band) = 'highlight'
//   hl    = predicate for coloured streaks (mechas) = 'highlight'
// With a hat only what shows below the brim is drawn; hats flagged `keepsHair` (tiara, bow, flower...) keep it all.
import { dot, tone } from '../../gfx/draw.js';
import { maskBuilder, ellipseSet, headSet, intersect, subtract, paintMask, isSide } from './body.js';

const dirKind = (P) => (isSide(P) ? 'side' : P.dir === 'up' ? 'up' : 'down');
const parse = (k) => k.split(',').map(Number);
const KEEP_IDS = new Set(['tiara', 'bow', 'clip', 'flower', 'headband', 'flower-crown']);
const clampT = (t) => Math.max(0, Math.min(4, t));

// ---------------------------------------------------------------------------------------------------------
// painter
// ---------------------------------------------------------------------------------------------------------
/**
 * Shades a pixel set. tex: 'strand' (brushed streaks), 'curl' (clustered curls), 'dread' (locks), 'braid', 'flat'.
 * curlSet: optional subset painted with the curl texture. hl/hlRamp: streak predicate + its ramp. dim: darken (back hair).
 */
function paintHair(buf, set, ramp, { clipY = -99, tex = 'strand', curlSet = null, hl = null, hlRamp = null, dim = false } = {}) {
  if (!set || !set.size) return;
  let x0 = 1e9, y0 = 1e9;
  for (const k of set) { const [x, y] = parse(k); if (x < x0) x0 = x; if (y < y0) y0 = y; }
  const has = (x, y) => set.has(`${x},${y}`);
  for (const k of set) {
    const [x, y] = parse(k);
    if (y <= clipY) continue;
    const up = has(x, y - 1), dn = has(x, y + 1), lf = has(x - 1, y), rt = has(x + 1, y);
    const u = Math.min(1, (x - x0) / 15), v = Math.min(1, (y - y0) / 15);
    const light = 1 - (0.5 * u + 0.62 * v);
    let t = light > 0.6 ? 3 : light > 0.28 ? 2 : 1;
    const tx = curlSet && curlSet.has(k) ? 'curl' : tex;
    if (tx === 'strand') {
      const s = (y + x * 3) % 8;
      if (t === 2 && s < 2) t = 3;
      else if (t === 3 && s >= 5 && s < 7) t = 2;
      else if (t === 2 && s === 4 && !(x & 1)) t = 1;
    } else if (tx === 'curl') {
      const lx = (x + (((y >> 2) & 1) * 2)) & 3, ly = y & 3;
      if (ly === 0 && lx < 2 || (ly === 1 && lx === 0)) t += 1;
      else if (ly === 3 && lx > 1 || (ly === 2 && lx === 3)) t -= 1;
    } else if (tx === 'dread') {
      const lx = x % 3;
      if (lx === 0) t += 1; else if (lx === 2) t -= 1;
      if (lx === 1 && y % 4 === 3) t -= 1;
    } else if (tx === 'braid') {
      let i = 0;
      while (has(x - 1 - i, y) && i < 3) i++;
      const ph = (y + i) & 3;
      t = (i + ph) % 3 === 0 ? 3 : 2;
      if (ph === 3) t = 1;
      if (i === 1 && ph === 1) t = 1;
      if (light < 0.25) t = Math.min(t, 2);
    }
    if (!up) t = Math.max(t, 3);
    if (!up && !lf && light > 0.5) t = 4;
    if ((!dn || !rt) && tx !== 'curl') t = Math.min(t, !dn && !up ? 2 : 1);
    else if (!dn && tx === 'curl') t = Math.min(t, 1);
    if (!lf && up && dn && tx !== 'braid') t = Math.max(t, 3);
    t = clampT(t);
    if (dim) t = Math.max(1, t - 1);
    const rp = hl && hlRamp && hl(x, y) ? hlRamp : ramp;
    dot(buf, x, y, tone(rp, t));
  }
}

function paintAcc(buf, set, ramp, clipY) {
  if (!set || !set.size) return;
  const has = (x, y) => set.has(`${x},${y}`);
  for (const k of set) {
    const [x, y] = parse(k);
    if (y <= clipY) continue;
    let t = 2;
    if (!has(x, y - 1)) t = 3;
    if (!has(x, y + 1) && has(x, y - 1)) t = 1;
    dot(buf, x, y, tone(ramp, t));
  }
}

// ---------------------------------------------------------------------------------------------------------
// original seven styles (geometry unchanged)
// ---------------------------------------------------------------------------------------------------------
function curtoBase(m, kind, top = true) {
  const { R } = m;
  if (kind === 'down') {
    if (top) R(3, 7, 16);
    R(4, 5, 18);
    R(5, 4, 19); R(6, 4, 19);
    R(7, 4, 8); R(7, 10, 13); R(7, 15, 19);
    for (const y of [8, 9, 10, 11]) { R(y, 5, 5); R(y, 18, 18); }
  } else if (kind === 'up') {
    if (top) R(3, 7, 16);
    R(4, 5, 18);
    for (let y = 5; y <= 9; y++) R(y, 4, 19);
    for (let y = 10; y <= 13; y++) R(y, 5, 18);
    R(14, 6, 17); R(15, 8, 15);
  } else {
    if (top) R(3, 8, 16);
    R(4, 6, 18); R(5, 5, 19); R(6, 5, 19); R(7, 5, 15); R(7, 17, 18);
    R(8, 5, 12); R(9, 5, 11); R(10, 5, 8); R(11, 5, 8);
    R(12, 5, 8); R(13, 5, 7); R(14, 6, 7);
  }
}

const OLD = {
  curto(P) {
    const m = maskBuilder(P);
    curtoBase(m, dirKind(P));
    return { main: m.s };
  },
  raspado(P) {
    const m = maskBuilder(P);
    const k = dirKind(P);
    const { R } = m;
    if (k === 'down') {
      R(4, 7, 16); R(5, 6, 17); R(6, 5, 18); R(7, 5, 18); R(8, 5, 7); R(8, 16, 18); R(9, 5, 5); R(9, 18, 18); R(10, 5, 5); R(10, 18, 18);
    } else if (k === 'up') {
      R(4, 7, 16); R(5, 6, 17);
      for (let y = 6; y <= 13; y++) R(y, 5, 18);
      R(14, 6, 17);
    } else {
      R(4, 8, 16); R(5, 7, 17); R(6, 6, 18); R(7, 5, 18); R(8, 5, 14); R(9, 5, 12); R(10, 5, 9); R(11, 5, 9); R(12, 5, 8); R(13, 5, 7); R(14, 6, 7);
    }
    return { stub: intersect(m.s, headSet(P)) };
  },
  black_power(P) {
    const m = maskBuilder(P);
    const k = dirKind(P);
    const { s, R, dy } = m;
    const cut = (fn) => { for (const kk of [...s]) { const [x, y] = parse(kk); if (fn(x, y - dy)) s.delete(kk); } };
    if (k === 'side') {
      ellipseSet(s, 11, 7 + dy, 10, 5);
      for (let y = 8; y <= 12; y++) R(y, 3, 9);
      R(13, 4, 8);
      cut((x, y) => y >= 8 && x >= 12);
    } else {
      ellipseSet(s, 12, 7 + dy, 10, 5);
      if (k === 'up') {
        for (let y = 8; y <= 13; y++) R(y, 4, 19);
        R(14, 5, 18); R(15, 7, 16);
      } else {
        for (let y = 8; y <= 10; y++) { R(y, 3, 5); R(y, 18, 20); }
        cut((x, y) => y >= 8 && x >= 6 && x <= 17);
      }
    }
    return { main: s, curl: s };
  },
  moicano(P) {
    const m = maskBuilder(P);
    const k = dirKind(P);
    const { R, s } = m;
    const sk = maskBuilder(P);
    if (k === 'down') {
      R(1, 11, 12); R(2, 10, 13);
      for (let y = 3; y <= 7; y++) R(y, 10, 13);
      R(8, 11, 12);
      sk.R(4, 7, 16); sk.R(5, 6, 17); sk.R(6, 5, 18); sk.R(7, 5, 18); sk.R(8, 5, 7); sk.R(8, 16, 18);
    } else if (k === 'up') {
      R(1, 11, 12); R(2, 10, 13);
      for (let y = 3; y <= 13; y++) R(y, 10, 13);
      R(14, 11, 12);
      sk.R(4, 7, 16); sk.R(5, 6, 17);
      for (let y = 6; y <= 13; y++) sk.R(y, 5, 18);
    } else {
      R(2, 9, 12); R(3, 7, 14); R(4, 6, 15); R(5, 6, 16); R(6, 6, 16);
      for (let y = 7; y <= 11; y++) R(y, 5, y < 10 ? 8 : 7);
      sk.R(4, 8, 16); sk.R(5, 7, 17); sk.R(6, 6, 18);
      for (let y = 7; y <= 11; y++) sk.R(y, 5, 14);
    }
    return { main: s, stub: subtract(intersect(sk.s, headSet(P)), s) };
  },
  longo(P) {
    const m = maskBuilder(P);
    const k = dirKind(P);
    const { R } = m;
    const back = maskBuilder(P);
    if (k === 'down') {
      curtoBase(m, 'down');
      for (let y = 12; y <= 18; y++) { R(y, 3, 5); R(y, 18, 20); }
      R(19, 3, 4); R(19, 19, 20); R(20, 3, 4); R(20, 19, 20);
      for (let y = 9; y <= 21; y++) back.R(y, 4, 19);
    } else if (k === 'up') {
      R(3, 7, 16); R(4, 5, 18);
      for (let y = 5; y <= 16; y++) R(y, 4, 19);
      for (let y = 17; y <= 20; y++) R(y, 5, 18);
      R(21, 6, 17); R(22, 8, 15);
    } else {
      curtoBase(m, 'side');
      for (let y = 7; y <= 13; y++) R(y, 4, 9);
      for (let y = 12; y <= 18; y++) back.R(y, 4, 9);
      back.R(19, 4, 9); back.R(20, 5, 8); back.R(21, 5, 7);
    }
    return { main: m.s, back: back.s };
  },
  coque(P) {
    const m = maskBuilder(P);
    const k = dirKind(P);
    curtoBase(m, k, false);
    const bun = maskBuilder(P);
    if (k === 'side') ellipseSet(bun.s, 8, 3 + bun.dy, 3, 3);
    else ellipseSet(bun.s, 12, 2 + bun.dy, 3, 2);
    return { main: new Set([...m.s, ...bun.s]), curl: bun.s };
  },
  careca() {
    return { shine: true };
  },
};

// ---------------------------------------------------------------------------------------------------------
// building blocks for the new styles
// ---------------------------------------------------------------------------------------------------------
/** Skull cap (rows 3..6), `vol` widens it by one pixel each side. */
function crown(m, k, o = {}) {
  const { R } = m;
  const v = o.vol ? 1 : 0;
  if (k === 'down') {
    R(3, 7 - v, 16 + v); R(4, 5 - v, 18 + v); R(5, 4 - v, 19 + v); R(6, 4 - v, 19 + v);
  } else if (k === 'up') {
    R(3, 7 - v, 16 + v); R(4, 5 - v, 18 + v);
    for (let y = 5; y <= 9; y++) R(y, 4 - v, 19 + v);
  } else {
    R(3, 8, 16 + v); R(4, 6 - v, 18 + v); R(5, 5 - v, 19 + v); R(6, 5 - v, 19 + v);
  }
}
/** Hairline / bangs (row 7+). */
function fringe(m, k, type) {
  const { R } = m;
  if (k === 'up') return;
  if (k === 'down') {
    if (type === 'side') { R(7, 4, 8); R(7, 10, 13); R(7, 15, 19); }
    else if (type === 'straight') { R(7, 4, 19); R(8, 6, 8); R(8, 11, 12); R(8, 15, 17); }
    else if (type === 'curtain') { R(7, 4, 8); R(7, 15, 19); R(8, 4, 7); R(8, 16, 19); R(9, 4, 6); R(9, 17, 19); }
    else if (type === 'sweep') { R(7, 4, 19); R(8, 4, 8); R(8, 11, 19); R(9, 14, 19); R(10, 17, 19); }
    else if (type === 'high') { R(7, 4, 6); R(7, 17, 19); }
  } else {
    if (type === 'side') { R(7, 5, 15); R(7, 17, 18); }
    else if (type === 'straight') { R(7, 5, 19); R(8, 15, 19); }
    else if (type === 'curtain') { R(7, 5, 18); R(8, 12, 18); R(9, 15, 18); }
    else if (type === 'sweep') { R(7, 5, 19); R(8, 12, 19); R(9, 15, 19); }
    else if (type === 'high') { R(7, 5, 8); }
  }
}
/** Hair beside the face (down view). */
function sides(m, n, w = 1, from = 8) {
  for (let i = 0; i < n; i++) { m.R(from + i, 5 - (w - 1), 5); m.R(from + i, 18, 18 + (w - 1)); }
}
/** Hair behind the ear (side view), rows 8..last. */
const SIDE_ENDS = [12, 11, 8, 8, 8, 7, 7];
function sideBack(m, last = 14, ends = SIDE_ENDS, x0 = 5) {
  for (let y = 8; y <= last; y++) m.R(y, x0, ends[Math.min(y - 8, ends.length - 1)] ?? 7);
}
/** Back of the head (up view) from row 10 to `last`, tapering. */
function nape(m, last = 15, x0 = 5, x1 = 18) {
  for (let y = 10; y <= last; y++) {
    const t = Math.max(0, y - (last - 3));
    m.R(y, x0 + t * 1, x1 - t * 1);
  }
}
const E = (m, cx, cy, rx, ry) => ellipseSet(m.s, cx, cy + m.dy, rx, ry);
const wave = (y, amp = 1) => [0, 1, 1, 0, -1, -1][((y % 6) + 6) % 6] * amp;
const ragged = (y, x) => ((x * 5 + y) % 3 === 0 ? 1 : 0);

/** defines a style from fn(kind, main, back, extras) → void; extras: acc, curl, stub (maskBuilders) */
const def = (fn, o = {}) => (P) => {
  const k = dirKind(P);
  const m = maskBuilder(P), b = maskBuilder(P), acc = maskBuilder(P), curl = maskBuilder(P), stub = maskBuilder(P);
  fn(k, m, b, { acc, curl, stub, P });
  const r = { main: m.s, back: b.s, acc: acc.s, curl: curl.s, stub: stub.s, dy: m.dy };
  if (r.stub.size) r.stub = subtract(intersect(r.stub, headSet(P)), r.main);
  return { ...r, ...o };
};

// ---------------------------------------------------------------------------------------------------------
// new styles
// ---------------------------------------------------------------------------------------------------------
const NEW = {
  franja: def((k, m) => {
    crown(m, k, { vol: true }); fringe(m, k, 'straight');
    if (k === 'down') sides(m, 6, 1, 8);
    else if (k === 'up') { nape(m, 14, 4, 19); }
    else sideBack(m, 13, [12, 11, 9, 8, 8, 7]);
  }),
  chanel: def((k, m, b) => {
    crown(m, k, { vol: true }); fringe(m, k, 'straight');
    if (k === 'down') {
      for (let y = 8; y <= 16; y++) { m.R(y, 3, 5); m.R(y, 18, 20); }
      m.R(17, 3, 4); m.R(17, 19, 20); // flipped-out tips
      for (let y = 9; y <= 17; y++) b.R(y, 4, 19);
    } else if (k === 'up') {
      for (let y = 10; y <= 16; y++) m.R(y, 3, 20);
      m.R(17, 3, 20); m.R(18, 4, 19);
    } else {
      for (let y = 7; y <= 16; y++) m.R(y, 4, y < 9 ? 12 : 11);
      m.R(17, 4, 10);
      for (let y = 10; y <= 17; y++) b.R(y, 3, 8);
    }
  }, { hl: 'streak' }),
  pixie: def((k, m) => {
    crown(m, k); fringe(m, k, 'sweep');
    if (k === 'down') { m.R(2, 9, 14); sides(m, 3, 1, 8); m.R(11, 4, 4); m.R(11, 19, 19); }
    else if (k === 'up') { m.R(2, 9, 14); nape(m, 12, 5, 18); m.R(13, 7, 9); m.R(13, 14, 16); m.R(14, 8, 8); m.R(14, 15, 15); }
    else { m.R(2, 9, 15); sideBack(m, 11, [11, 9, 8, 8]); m.R(12, 5, 6); m.R(13, 5, 5); }
  }, { hl: 'front' }),
  rabo(P) { return RABO(P); },
  chiquinha: def((k, m, b, x) => {
    crown(m, k, { vol: true });
    if (k === 'down') {
      fringe(m, k, 'curtain');
      m.R(7, 3, 4); m.R(7, 19, 20);
      x.acc.R(8, 2, 4); x.acc.R(9, 2, 4); x.acc.R(8, 19, 21); x.acc.R(9, 19, 21);
      for (let y = 10; y <= 19; y++) { const w = y > 17 ? 1 : 0; m.R(y, 1 + w, 4 - w); m.R(y, 19 + w, 22 - w); }
      m.R(20, 2, 3); m.R(20, 20, 21);
    } else if (k === 'up') {
      for (let y = 10; y <= 13; y++) m.R(y, 5, 18);
      m.R(14, 6, 17); m.R(15, 8, 15);
      m.R(7, 3, 4); m.R(7, 19, 20);
      x.acc.R(8, 2, 4); x.acc.R(9, 2, 4); x.acc.R(8, 19, 21); x.acc.R(9, 19, 21);
      for (let y = 10; y <= 19; y++) { const w = y > 17 ? 1 : 0; m.R(y, 1 + w, 4 - w); m.R(y, 19 + w, 22 - w); }
      m.R(20, 2, 3); m.R(20, 20, 21);
    } else {
      fringe(m, k, 'curtain'); sideBack(m, 12, [12, 11, 9, 8, 8]);
      x.acc.R(8, 7, 9); x.acc.R(9, 7, 9);
      for (let y = 10; y <= 19; y++) { const w = y > 17 ? 1 : 0; m.R(y, 6 + w, 10 - w); }
      m.R(20, 7, 9);
      for (let y = 9; y <= 20; y++) b.R(y, 3, 7);
    }
  }, { tieLabel: true }),
  'coque-alto': def((k, m, b, x) => {
    const { R } = m;
    if (k === 'down') { R(4, 6, 17); R(5, 4, 19); R(6, 4, 19); R(7, 4, 7); R(7, 16, 19); R(7, 8, 15); curtoSides(m, k); }
    else if (k === 'up') { R(4, 6, 17); for (let y = 5; y <= 9; y++) R(y, 4, 19); }
    else { R(4, 7, 17); R(5, 5, 19); R(6, 5, 19); fringe(m, k, 'side'); }
    if (k === 'up') { for (let y = 10; y <= 13; y++) m.R(y, 5, 18); m.R(14, 6, 17); m.R(15, 8, 15); }
    if (k === 'side') sideBack(m, 13);
    const bx = k === 'side' ? 9 : 12;
    E(x.curl, bx, 2, 3, 2);
    for (const kk of x.curl.s) m.s.add(kk);
    x.acc.R(4, bx - 2, bx + 2); x.acc.R(5, bx - 2, bx + 2);
  }, { tieLabel: true }),
  'coque-samurai': def((k, m, b, x) => {
    if (k === 'down') {
      m.R(4, 7, 16); m.R(5, 6, 17); m.R(6, 5, 18); m.R(7, 6, 8); m.R(7, 15, 17);
      x.stub.R(6, 4, 19); x.stub.R(7, 4, 19);
      for (let y = 8; y <= 11; y++) { x.stub.R(y, 4, 6); x.stub.R(y, 17, 19); }
    } else if (k === 'up') {
      m.R(4, 7, 16); m.R(5, 6, 17);
      for (let y = 6; y <= 9; y++) m.R(y, 5, 18);
      for (let y = 10; y <= 13; y++) x.stub.R(y, 5, 18);
      x.stub.R(14, 6, 17); x.stub.R(15, 8, 15);
      m.R(10, 8, 15); m.R(11, 8, 15); m.R(12, 9, 14);
    } else {
      m.R(4, 8, 16); m.R(5, 7, 17); m.R(6, 6, 18); m.R(7, 5, 14); m.R(8, 5, 8); m.R(9, 5, 7); m.R(10, 5, 6);
      for (let y = 7; y <= 14; y++) x.stub.R(y, 5, 11);
    }
    const bx = k === 'side' ? 8 : 12;
    E(x.curl, bx, 2, 3, 2); E(x.curl, bx, 3, 2, 2);
    for (const kk of x.curl.s) m.s.add(kk);
    x.acc.R(4, bx - 2, bx + 2);
  }, { tieLabel: true }),
  trança: def((k, m, b, x) => {
    crown(m, k, { vol: false });
    if (k === 'down') {
      fringe(m, k, 'curtain'); curtoSides(m, k);
      for (let y = 12; y <= 22; y++) { m.R(y, 16, 18); }
      m.R(23, 16, 18); x.acc.R(23, 16, 18); x.acc.R(24, 16, 18); m.R(25, 17, 17);
      for (let y = 8; y <= 11; y++) m.R(y, 17, 18);
    } else if (k === 'up') {
      for (let y = 10; y <= 13; y++) m.R(y, 5, 18);
      m.R(14, 6, 17); m.R(15, 8, 15);
      for (let y = 10; y <= 24; y++) m.R(y, 10, 13);
      x.acc.R(22, 10, 13); x.acc.R(23, 10, 13); m.R(24, 11, 12);
      // shorten: remove tail below the tie
      for (let y = 25; y <= 27; y++) m.R(y, 11, 12);
    } else {
      fringe(m, k, 'curtain'); sideBack(m, 12);
      for (let y = 10; y <= 22; y++) b.R(y, 4, 7);
      x.acc.R(21, 4, 7); x.acc.R(22, 4, 7); b.R(23, 5, 6);
    }
  }, { tex: 'braid', tieLabel: true }),
  'trancas-boxeadoras': def((k, m, b, x) => {
    crown(m, k, { vol: false });
    if (k === 'down') {
      m.R(7, 4, 19); m.R(8, 4, 6); m.R(8, 17, 19);
      for (let y = 9; y <= 21; y++) { m.R(y, 4, 6); m.R(y, 17, 19); }
      x.acc.R(21, 4, 6); x.acc.R(22, 4, 6); x.acc.R(21, 17, 19); x.acc.R(22, 17, 19);
      m.R(23, 5, 5); m.R(23, 18, 18);
    } else if (k === 'up') {
      for (let y = 10; y <= 13; y++) m.R(y, 5, 18);
      m.R(14, 6, 17); m.R(15, 8, 15);
      for (let y = 10; y <= 21; y++) { m.R(y, 7, 9); m.R(y, 14, 16); }
      x.acc.R(21, 7, 9); x.acc.R(22, 7, 9); x.acc.R(21, 14, 16); x.acc.R(22, 14, 16);
      m.R(23, 8, 8); m.R(23, 15, 15);
    } else {
      m.R(7, 5, 19); m.R(8, 5, 8);
      for (let y = 8; y <= 21; y++) m.R(y, 6, 9);
      x.acc.R(20, 6, 9); x.acc.R(21, 6, 9); m.R(22, 7, 8);
      for (let y = 8; y <= 20; y++) b.R(y, 9, 12);
    }
  }, { tex: 'braid', tieLabel: true }),
  'cacheado-curto': def((k, m, b, x) => {
    if (k === 'side') {
      E(m, 10, 6, 7, 4); m.R(3, 6, 15);
      for (let y = 8; y <= 11; y++) m.R(y, 4, 9);
      m.R(12, 5, 8); m.R(7, 15, 19); m.R(8, 16, 18);
    } else {
      E(m, 12, 6, 9, 4); m.R(3, 6, 17); m.R(2, 8, 15);
      if (k === 'up') { for (let y = 9; y <= 12; y++) m.R(y, 4, 19); m.R(13, 5, 18); m.R(14, 7, 16); }
      else { m.R(7, 4, 7); m.R(7, 16, 19); m.R(8, 3, 5); m.R(8, 18, 20); m.R(9, 3, 4); m.R(9, 19, 20); m.R(10, 4, 4); m.R(10, 19, 19); }
    }
    for (const kk of m.s) x.curl.s.add(kk);
  }, { tex: 'curl' }),
  'cacheado-longo': def((k, m, b, x) => {
    if (k === 'down') {
      E(m, 12, 6, 10, 4); m.R(2, 7, 16); m.R(3, 5, 18);
      m.R(7, 3, 7); m.R(7, 16, 20);
      for (let y = 8; y <= 20; y++) { const o = y > 15 ? y - 15 : 0; m.R(y, 1 + (o > 3 ? 1 : 0), 5); m.R(y, 18, 22 - (o > 3 ? 1 : 0)); }
      m.R(21, 2, 4); m.R(21, 19, 21);
      for (let y = 9; y <= 21; y++) b.R(y, 3, 20);
    } else if (k === 'up') {
      E(m, 12, 6, 10, 4); m.R(2, 7, 16);
      for (let y = 9; y <= 21; y++) m.R(y, 2 + (y > 18 ? 1 : 0), 21 - (y > 18 ? 1 : 0));
      m.R(22, 4, 19); m.R(23, 6, 17);
    } else {
      E(m, 10, 6, 8, 4); m.R(2, 7, 15); m.R(7, 15, 19); m.R(8, 16, 18);
      for (let y = 7; y <= 14; y++) m.R(y, 3, 9 + (y > 11 ? 0 : 1));
      for (let y = 12; y <= 21; y++) b.R(y, 2, 9);
      b.R(22, 3, 8);
    }
    for (const kk of m.s) x.curl.s.add(kk);
    for (const kk of b.s) x.curl.s.add(kk);
  }, { tex: 'curl' }),
  'ondulado-longo': def((k, m, b) => {
    crown(m, k, { vol: true }); fringe(m, k, 'curtain');
    if (k === 'down') {
      for (let y = 8; y <= 20; y++) { m.R(y, 3 + wave(y), 5); m.R(y, 18, 20 + wave(y + 3)); }
      for (let y = 9; y <= 21; y++) b.R(y, 4, 19);
    } else if (k === 'up') {
      for (let y = 10; y <= 20; y++) m.R(y, 3 + wave(y), 20 + wave(y + 3));
      m.R(21, 5, 18); m.R(22, 7, 16);
    } else {
      sideBack(m, 12, [12, 11, 9, 8, 8]);
      for (let y = 8; y <= 20; y++) m.R(y, 3 + wave(y), 8);
      for (let y = 12; y <= 22; y++) b.R(y, 3 + wave(y), 8);
    }
  }, { hl: 'streak', waves: true }),
  'liso-franja': def((k, m, b) => {
    crown(m, k, { vol: true }); fringe(m, k, 'straight');
    if (k === 'down') {
      for (let y = 8; y <= 20; y++) { m.R(y, 4, 5); m.R(y, 18, 19); }
      m.R(9, 3, 3); m.R(9, 20, 20);
      for (let y = 10; y <= 21; y++) b.R(y, 3, 20);
    } else if (k === 'up') {
      for (let y = 10; y <= 21; y++) m.R(y, 3, 20);
      m.R(22, 4, 19); m.R(23, 6, 17);
    } else {
      for (let y = 7; y <= 13; y++) m.R(y, 4, 9);
      for (let y = 12; y <= 22; y++) b.R(y, 3, 9);
      b.R(23, 4, 8);
    }
  }, { hl: 'streak' }),
  'afro-puff': def((k, m, b, x) => {
    const bx = k === 'side' ? 9 : 12;
    if (k === 'down') { m.R(4, 7, 16); m.R(5, 6, 17); m.R(6, 5, 18); m.R(7, 6, 8); m.R(7, 15, 17); x.stub.R(6, 4, 19); x.stub.R(7, 4, 19); for (let y = 8; y <= 10; y++) { x.stub.R(y, 4, 6); x.stub.R(y, 17, 19); } }
    else if (k === 'up') { m.R(4, 7, 16); m.R(5, 6, 17); for (let y = 6; y <= 9; y++) m.R(y, 5, 18); for (let y = 10; y <= 13; y++) m.R(y, 5, 18); m.R(14, 6, 17); }
    else { m.R(4, 8, 16); m.R(5, 7, 17); m.R(6, 6, 18); m.R(7, 5, 14); m.R(8, 5, 8); m.R(9, 5, 8); m.R(10, 5, 7); m.R(11, 5, 7); m.R(12, 5, 6); }
    E(x.curl, bx, 3, 6, 3); E(x.curl, bx, 4, 5, 3);
    for (const kk of x.curl.s) m.s.add(kk);
    if (k === 'down') x.curl.R(7, 8, 8);
  }, { tex: 'curl' }),
  dreads: def((k, m, b, x) => {
    crown(m, k, { vol: true });
    if (k === 'down') {
      m.R(7, 4, 5); m.R(7, 7, 8); m.R(7, 11, 12); m.R(7, 15, 16); m.R(7, 18, 19);
      m.R(8, 4, 5); m.R(8, 7, 7); m.R(8, 16, 16); m.R(8, 18, 19);
      for (let y = 9; y <= 20; y++) { m.R(y, 3, 5 - (y > 16 && y % 2 ? 0 : 0)); m.R(y, 18, 20); }
      for (let y = 21; y <= 23; y++) { if (y % 2) { m.R(y, 3, 3); m.R(y, 20, 20); } else { m.R(y, 4, 5); m.R(y, 18, 19); } }
      for (let y = 9; y <= 22; y++) for (let xx = 4; xx <= 19; xx++) if ((xx * 7 + y) % 11 < 8 || y < 18) b.s.add(`${xx},${y + b.dy}`);
      m.R(12, 3, 5);
    } else if (k === 'up') {
      for (let y = 10; y <= 20; y++) m.R(y, 3, 20);
      for (let xx = 3; xx <= 20; xx++) { const len = 21 + ((xx * 7) % 4); for (let y = 21; y <= len; y++) if (xx % 3 !== 2) m.s.add(`${xx},${y + m.dy}`); }
    } else {
      fringe(m, k, 'high'); m.R(7, 7, 8); m.R(7, 11, 12); m.R(7, 14, 15);
      for (let y = 8; y <= 18; y++) m.R(y, 3, 9 - (y > 14 ? 1 : 0));
      for (let y = 8; y <= 22; y++) for (let xx = 2; xx <= 9; xx++) if (xx % 3 !== 2 || y < 14) b.s.add(`${xx},${y + b.dy}`);
      for (let yy = 19; yy <= 22; yy++) m.R(yy, 3 + (yy % 2), 5);
    }
  }, { tex: 'dread', hl: 'tips' }),
  undercut: def((k, m, b, x) => {
    if (k === 'down') {
      m.R(2, 8, 15); m.R(3, 7, 16); m.R(4, 6, 17); m.R(5, 6, 17); m.R(6, 6, 17);
      m.R(7, 6, 9); m.R(7, 11, 16); m.R(8, 12, 16); m.R(8, 6, 7);
      x.stub.R(4, 4, 19); x.stub.R(5, 4, 19); x.stub.R(6, 4, 19);
      for (let y = 7; y <= 11; y++) { x.stub.R(y, 4, 6); x.stub.R(y, 17, 19); }
    } else if (k === 'up') {
      m.R(2, 8, 15); m.R(3, 7, 16); m.R(4, 6, 17);
      for (let y = 5; y <= 11; y++) m.R(y, 6, 17);
      m.R(12, 8, 15);
      for (let y = 4; y <= 14; y++) x.stub.R(y, 4, 19);
    } else {
      m.R(2, 9, 15); m.R(3, 7, 18); m.R(4, 6, 19); m.R(5, 6, 20); m.R(6, 7, 19); m.R(7, 12, 18); m.R(8, 15, 17);
      m.R(7, 8, 9);
      for (let y = 5; y <= 14; y++) x.stub.R(y, 5, 12);
    }
  }, { hl: 'streak' }),
  topete: def((k, m, b, x) => {
    if (k === 'down') {
      m.R(0, 9, 14); m.R(1, 7, 16); m.R(2, 6, 17); m.R(3, 5, 18); m.R(4, 4, 19); m.R(5, 4, 19); m.R(6, 4, 19);
      m.R(7, 4, 7); m.R(7, 11, 14); m.R(7, 17, 19);
      for (let y = 8; y <= 10; y++) { m.R(y, 4, 5); m.R(y, 18, 19); }
    } else if (k === 'up') {
      m.R(0, 9, 14); m.R(1, 7, 16); m.R(2, 6, 17); m.R(3, 5, 18);
      for (let y = 4; y <= 11; y++) m.R(y, 4, 19);
      for (let y = 12; y <= 13; y++) x.stub.R(y, 6, 17);
      m.R(12, 6, 17); m.R(13, 7, 16);
    } else {
      m.R(0, 12, 17); m.R(1, 9, 19); m.R(2, 7, 20); m.R(3, 6, 20); m.R(4, 5, 20); m.R(5, 5, 20); m.R(6, 5, 19);
      m.R(7, 5, 12); m.R(7, 17, 18); m.R(8, 5, 8); m.R(9, 5, 7); m.R(10, 5, 6); m.R(11, 5, 6);
    }
  }, { hl: 'streak' }),
  mullet: def((k, m, b, x) => {
    crown(m, k); fringe(m, k, 'side');
    if (k === 'down') {
      for (let y = 8; y <= 11; y++) { m.R(y, 4, 5); m.R(y, 18, 19); }
      for (let y = 12; y <= 18; y++) { m.R(y, 3 + ragged(y, 3), 4); m.R(y, 19, 20 - ragged(y, 7)); }
      for (let y = 9; y <= 20; y++) b.R(y, 4, 19);
    } else if (k === 'up') {
      for (let y = 10; y <= 20; y++) m.R(y, 4 - (y > 12 ? 1 : 0), 19 + (y > 12 ? 1 : 0));
      m.R(21, 6, 17); m.R(21, 8, 8); m.R(22, 7, 9); m.R(22, 14, 16);
    } else {
      sideBack(m, 12, [12, 11, 8, 8, 8]);
      for (let y = 10; y <= 20; y++) m.R(y, 3, 7);
      for (let y = 12; y <= 21; y++) b.R(y, 2 + (y > 17 ? 1 : 0), 6);
      m.R(21, 3, 5); m.R(22, 4, 4);
    }
  }, { hl: 'tips' }),
  emo: def((k, m, b, x) => {
    crown(m, k, { vol: true });
    if (k === 'down') {
      m.R(7, 3, 19); m.R(8, 3, 12); m.R(8, 18, 19); m.R(9, 4, 11); m.R(10, 4, 10); m.R(11, 4, 10); m.R(12, 4, 9); m.R(13, 4, 7);
      sides(m, 7, 1, 8);
      for (let y = 9; y <= 14; y++) b.R(y, 4, 19);
    } else if (k === 'up') {
      for (let y = 10; y <= 15; y++) m.R(y, 4, 19);
      m.R(16, 5, 18); m.R(17, 7, 16); m.R(18, 8, 14);
    } else {
      m.R(7, 5, 19); m.R(8, 12, 19); m.R(9, 14, 19); m.R(10, 15, 18); m.R(11, 15, 17);
      sideBack(m, 14, [12, 11, 9, 8, 8, 8, 7]);
      for (let y = 10; y <= 15; y++) b.R(y, 4, 8);
    }
  }, { hl: 'front' }),
  'wolf-cut': def((k, m, b, x) => {
    crown(m, k, { vol: true }); m.R(2, 8, 15); fringe(m, k, 'curtain');
    if (k === 'down') {
      for (let y = 9; y <= 17; y++) { m.R(y, 2 + (y % 3 === 0 ? 1 : 0), 5); m.R(y, 18, 21 - (y % 3 === 1 ? 1 : 0)); }
      m.R(18, 2, 3); m.R(18, 20, 21); m.R(16, 1, 2); m.R(19, 20, 20);
      for (let y = 9; y <= 17; y++) b.R(y, 3, 20);
    } else if (k === 'up') {
      for (let y = 10; y <= 16; y++) m.R(y, 3, 20);
      for (let xx = 3; xx <= 20; xx++) m.s.add(`${xx},${17 + ((xx * 5) % 3) + m.dy}`);
      for (let xx = 4; xx <= 19; xx++) if (xx % 2) m.s.add(`${xx},${18 + m.dy}`);
    } else {
      sideBack(m, 12, [12, 11, 9, 8, 8]);
      for (let y = 8; y <= 16; y++) m.R(y, 3 + (y % 3 === 0 ? 1 : 0), 8);
      for (let y = 11; y <= 18; y++) b.R(y, 2 + (y % 2), 7);
    }
  }, { hl: 'streak' }),
  militar: def((k, m, b, x) => {
    if (k === 'down') {
      m.R(2, 8, 15); m.R(3, 6, 17); m.R(4, 5, 18); m.R(5, 5, 18); m.R(6, 5, 18); m.R(7, 6, 8); m.R(7, 15, 17);
      x.stub.R(5, 4, 19); x.stub.R(6, 4, 19); x.stub.R(7, 4, 19);
      for (let y = 8; y <= 10; y++) { x.stub.R(y, 4, 6); x.stub.R(y, 17, 19); }
    } else if (k === 'up') {
      m.R(2, 8, 15); m.R(3, 6, 17); m.R(4, 5, 18); m.R(5, 5, 18); m.R(6, 5, 18);
      for (let y = 7; y <= 14; y++) x.stub.R(y, 5, 18);
      x.stub.R(5, 4, 19); x.stub.R(6, 4, 19);
    } else {
      m.R(2, 9, 16); m.R(3, 7, 18); m.R(4, 6, 19); m.R(5, 6, 19); m.R(6, 6, 19);
      for (let y = 6; y <= 13; y++) x.stub.R(y, 5, 11);
      x.stub.R(7, 12, 18);
    }
  }, { tex: 'flat' }),
  entradas: def((k, m, b, x) => {
    if (k === 'down') {
      m.R(4, 8, 9); m.R(4, 14, 15); m.R(5, 6, 7); m.R(5, 16, 17); m.R(6, 4, 6); m.R(6, 17, 19);
      m.R(7, 4, 5); m.R(7, 18, 19); m.R(6, 11, 12); m.R(7, 11, 12);
      for (let y = 8; y <= 11; y++) { m.R(y, 4, 5); m.R(y, 18, 19); }
      x.stub.R(5, 5, 6); x.stub.R(5, 17, 18);
    } else if (k === 'up') {
      m.R(4, 7, 16); m.R(5, 6, 17);
      for (let y = 6; y <= 9; y++) m.R(y, 4, 19);
      for (let y = 10; y <= 13; y++) m.R(y, 5, 18);
      m.R(14, 6, 17); m.R(15, 8, 15);
    } else {
      m.R(4, 6, 9); m.R(5, 5, 9); m.R(6, 5, 8); m.R(7, 5, 8); m.R(8, 5, 8); m.R(9, 5, 8); m.R(10, 5, 8); m.R(11, 5, 8); m.R(12, 5, 8); m.R(13, 5, 7); m.R(14, 6, 7);
      m.R(5, 17, 18); m.R(6, 18, 19);
    }
    x.shineTop = true;
  }, { shineBald: true }),
  'black-power-faixa': (P) => {
    const r = OLD.black_power(P);
    const k = dirKind(P);
    const a = maskBuilder(P);
    if (k === 'side') { a.R(6, 5, 19); a.R(7, 5, 19); a.R(8, 3, 6); a.R(9, 2, 5); } else { a.R(6, 3, 20); a.R(7, 3, 20); }
    return { main: new Set([...r.main, ...a.s]), curl: r.main, acc: a.s, tex: 'curl', hl: 'none' };
  },
};

// ponytail: needs the tail on the back layer (side/down) or over the back (up)
function RABO(P) {
  const k = dirKind(P);
  const m = maskBuilder(P), b = maskBuilder(P), acc = maskBuilder(P);
  crown(m, k);
  if (k === 'down') {
    fringe(m, k, 'curtain'); m.R(7, 4, 19); m.R(8, 4, 5); m.R(8, 18, 19);
    for (let y = 8; y <= 10; y++) { m.R(y, 5, 5); m.R(y, 18, 18); }
    for (let y = 5; y <= 19; y++) b.R(y, 19 + (y > 15 ? -1 : 0), 21 - (y > 17 ? 1 : 0));
    b.R(20, 20, 20);
  } else if (k === 'up') {
    for (let y = 10; y <= 13; y++) m.R(y, 5, 18);
    m.R(14, 6, 17); m.R(15, 8, 15);
    acc.R(5, 10, 13); acc.R(6, 10, 13);
    for (let y = 7; y <= 22; y++) { const w = y < 10 ? 3 : y < 18 ? 3 : 2; const c = 12 + (y > 14 ? (y > 18 ? 1 : 0) : 0); m.R(y, c - w, c + w - 1); }
    m.R(23, 11, 12);
  } else {
    fringe(m, k, 'side'); m.R(7, 5, 19); sideBack(m, 11, [12, 10, 8, 7]);
    for (let y = 3; y <= 22; y++) {
      const x0 = y < 5 ? 3 : y < 8 ? 2 : y < 14 ? 1 : 1 + (y > 17 ? 1 : 0);
      b.R(y, x0, 4 + (y < 8 ? 1 : 0) - (y > 16 ? 1 : 0));
    }
    acc.R(4, 3, 5); acc.R(5, 3, 5);
  }
  return { main: m.s, back: b.s, acc: acc.s, curl: new Set(), stub: new Set(), dy: m.dy, tieLabel: true, hl: 'none' };
}

function curtoSides(m, k) {
  if (k === 'down') for (const y of [8, 9, 10, 11]) { m.R(y, 5, 5); m.R(y, 18, 18); }
}

// ---------------------------------------------------------------------------------------------------------
// item factory
// ---------------------------------------------------------------------------------------------------------
const shifted = (ramp, d) => ramp.map((_, i) => tone(ramp, i + d));

function hlPredicate(mode, dy, kind) {
  if (mode === 'streak') return (x, y) => { const ry = y - dy; return ry >= 3 && (x + 3 * (ry >> 3)) % 7 < 2; };
  if (mode === 'tips') return (x, y) => y - dy >= 19;
  if (mode === 'front') return (x, y) => {
    const ry = y - dy;
    if (kind === 'side') return ry >= 6 && ry <= 10 && (x === 14 || (x === 15 && ry >= 8));
    return ry >= 5 && ry <= 11 && (x === 8 || (x === 9 && ry >= 8) || x === 15);
  };
  return null;
}

const mk = (id, name, build, { def: dcol = '#4e301d', tags = ['uni'], group, hlDef = null, hlLabel = 'Mechas' } = {}) => ({
  id, name, slot: 'hair', layers: ['backArm', 'hair'], tags, group,
  colors: [
    { key: 'color', label: 'Cor do cabelo', default: dcol },
    ...(hlDef ? [{ key: 'highlight', label: hlLabel, default: hlDef }] : []),
  ],
  draw(buf, P, opts, layer) {
    const ramp = opts.ramps.color;
    const r = build(P);
    const hatItem = opts.hatItem;
    const keeps = hatItem !== undefined ? !!hatItem?.keepsHair : KEEP_IDS.has(opts.config.hat?.id);
    const clipY = opts.config.hat && !keeps ? P.brimY : -99;
    const hlRamp = opts.ramps.highlight ?? (r.tieLabel ? shifted(ramp, 1) : shifted(ramp, 1));
    const tex = r.tex ?? 'strand';
    const hl = r.hl && r.hl !== 'none' && hlDef ? hlPredicate(r.hl, r.dy ?? 0, dirKind(P)) : null;
    if (layer === 'backArm') {
      if (r.back && r.back.size) paintHair(buf, r.back, ramp, { tex: tex === 'flat' ? 'strand' : tex, curlSet: r.curl?.size ? r.curl : null, dim: true, hl, hlRamp });
      return;
    }
    if (r.shine) {
      // bald: a soft highlight on the crown
      if (!keeps || true) {
        if (!(opts.config.hat && !keeps) && P.dir !== 'up' && opts.skin) {
          const y = P.head.y + 2;
          const x = P.dir === 'down' ? 8 : 9;
          dot(buf, x, y + 1, tone(opts.skin, 4)); dot(buf, x + 1, y, tone(opts.skin, 4)); dot(buf, x, y + 2, tone(opts.skin, 3));
        }
      }
      return;
    }
    if (r.shineBald && !(opts.config.hat && !keeps) && P.dir !== 'up' && opts.skin) {
      const y = P.head.y + 1;
      const x = P.dir === 'down' ? 9 : 10;
      dot(buf, x, y + 1, tone(opts.skin, 4)); dot(buf, x + 1, y, tone(opts.skin, 4)); dot(buf, x, y + 2, tone(opts.skin, 3));
    }
    if (r.stub && r.stub.size) paintMask(buf, r.stub, ramp, { stub: true, clipY });
    if (r.main && r.main.size) {
      // soft shadow cast on the forehead by the bangs
      if (P.dir !== 'up' && opts.skin && !r.shine) {
        const dy = P.head.y - 4;
        for (const k of headSet(P)) {
          const [x, y] = parse(k);
          if (y <= clipY || y - dy < 7 || y - dy > 8 || r.main.has(k) || !r.main.has(`${x},${y - 1}`)) continue;
          const c = tone(opts.skin, 1);
          dot(buf, x, y, [c[0], c[1], c[2], 105]);
        }
      }
      paintHair(buf, r.main, ramp, { clipY, tex: r.tex ?? tex, curlSet: r.curl && r.curl.size && !r.tex ? r.curl : null, hl, hlRamp });
      if (r.acc && r.acc.size) paintAcc(buf, r.acc, opts.ramps.highlight ?? shifted(ramp, 0), clipY);
    } else if (r.acc && r.acc.size) paintAcc(buf, r.acc, opts.ramps.highlight ?? ramp, clipY);
  },
});

const N = (fn, id) => fn;
export const ITEMS = [
  mk('curto', 'Curto', OLD.curto, { tags: ['uni'], group: 'Curtos' }),
  mk('raspado', 'Raspado', OLD.raspado, { tags: ['masc'], group: 'Raspados' }),
  mk('black-power', 'Black power', OLD.black_power, { tags: ['uni'], group: 'Cacheados e crespos' }),
  mk('moicano', 'Moicano', OLD.moicano, { tags: ['masc'], group: 'Curtos' }),
  mk('longo', 'Longo', OLD.longo, { tags: ['uni'], group: 'Longos' }),
  mk('coque', 'Coque', OLD.coque, { tags: ['uni'], group: 'Presos' }),
  mk('careca', 'Careca', OLD.careca, { tags: ['masc'], group: 'Raspados' }),

  mk('franja', 'Franja', NEW.franja, { tags: ['fem'], group: 'Curtos', def: '#5a3a24' }),
  mk('chanel', 'Chanel', NEW.chanel, { tags: ['fem'], group: 'Médios', def: '#2a1a14', hlDef: '#8a5a3a' }),
  mk('pixie', 'Pixie', NEW.pixie, { tags: ['fem'], group: 'Curtos', def: '#b8793a', hlDef: '#e0b070' }),
  mk('rabo-de-cavalo', 'Rabo de cavalo', NEW.rabo, { tags: ['uni'], group: 'Presos', def: '#6b3f22', hlDef: '#e0457b', hlLabel: 'Elástico' }),
  mk('maria-chiquinha', 'Maria-chiquinha', NEW.chiquinha, { tags: ['fem'], group: 'Presos', def: '#8a4a22', hlDef: '#e0457b', hlLabel: 'Laços' }),
  mk('coque-alto', 'Coque alto', NEW['coque-alto'], { tags: ['fem'], group: 'Presos', def: '#3a2418', hlDef: '#c2417a', hlLabel: 'Elástico' }),
  mk('coque-samurai', 'Coque samurai', NEW['coque-samurai'], { tags: ['masc'], group: 'Presos', def: '#2a1a14', hlDef: '#b8322a', hlLabel: 'Elástico' }),
  mk('tranca-unica', 'Trança única', NEW['trança'], { tags: ['fem'], group: 'Presos', def: '#c9893a', hlDef: '#e0457b', hlLabel: 'Elástico' }),
  mk('trancas-boxeadoras', 'Tranças boxeadoras', NEW['trancas-boxeadoras'], { tags: ['uni'], group: 'Presos', def: '#1c1613', hlDef: '#f2c14a', hlLabel: 'Elástico' }),
  mk('cacheado-curto', 'Cacheado curto', NEW['cacheado-curto'], { tags: ['uni'], group: 'Cacheados e crespos', def: '#3a2216' }),
  mk('cacheado-longo', 'Cacheado longo', NEW['cacheado-longo'], { tags: ['fem'], group: 'Cacheados e crespos', def: '#4a2a18' }),
  mk('ondulado-longo', 'Ondulado longo', NEW['ondulado-longo'], { tags: ['fem'], group: 'Longos', def: '#7a4a28', hlDef: '#d9a05a' }),
  mk('liso-franja', 'Liso longo com franja', NEW['liso-franja'], { tags: ['fem'], group: 'Longos', def: '#1c1613', hlDef: '#4a78c0' }),
  mk('afro-puff', 'Afro puff', NEW['afro-puff'], { tags: ['uni'], group: 'Cacheados e crespos', def: '#1c1613' }),
  mk('dreads', 'Dreads', NEW.dreads, { tags: ['uni'], group: 'Cacheados e crespos', def: '#2a1a10', hlDef: '#d9a05a', hlLabel: 'Pontas' }),
  mk('undercut', 'Undercut', NEW.undercut, { tags: ['masc'], group: 'Curtos', def: '#2a1a14', hlDef: '#7a6a9a' }),
  mk('topete', 'Topete', NEW.topete, { tags: ['masc'], group: 'Curtos', def: '#4a2a18', hlDef: '#b8793a' }),
  mk('mullet', 'Mullet', NEW.mullet, { tags: ['masc'], group: 'Médios', def: '#5a3420', hlDef: '#c9893a', hlLabel: 'Pontas' }),
  mk('emo', 'Emo / franja lateral', NEW.emo, { tags: ['uni'], group: 'Médios', def: '#14101a', hlDef: '#c2417a' }),
  mk('wolf-cut', 'Wolf cut', NEW['wolf-cut'], { tags: ['uni'], group: 'Médios', def: '#3a2a22', hlDef: '#c98a4b' }),
  mk('militar', 'Corte militar', NEW.militar, { tags: ['masc'], group: 'Raspados', def: '#3a2418' }),
  mk('entradas', 'Entradas', NEW.entradas, { tags: ['masc'], group: 'Curtos', def: '#3a2418' }),
  mk('black-power-faixa', 'Black power com faixa', NEW['black-power-faixa'], { tags: ['uni'], group: 'Cacheados e crespos', def: '#1c1613', hlDef: '#d9402f', hlLabel: 'Faixa' }),
];
