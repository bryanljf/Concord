// Eyes (shapes) and mouth. Brows live in brows.js. The stoned variant (opts.effects.stoned) is applied
// automatically for every shape.
import { dot, tone, INK } from '../../gfx/draw.js';
import { SKINS } from '../../gfx/palette.js';
import { isSide } from './body.js';
import { drawFaceEffects } from './face.js';

// pattern legend: K ink pupil, W sclera, C iris, c dark iris, L light iris, D lid/lash, G glint,
// R red sclera, B iris of the 2nd color (heterochromia), . nothing. Patterns describe the LEFT eye
// (front view); the right eye is mirrored. `ox` = x offset of column 0 relative to the eye rect.
const SHAPES = {
  redondos: { p: ['DDD', 'WKW', 'WCW'] },
  finos: { p: ['.K.', '.K.', '.C.'] },
  sonolentos: { p: ['...', 'DDD', 'WKW'] },
  brilhantes: { p: ['DDD', 'GKC', 'CCC'] },
  amendoados: {
    ox: -1,
    p: ['.DDD', 'DWKW', '..CC'],
    stoned: ['....', '.DDD', 'DRKR'],
  },
  grandes: {
    rows: 4,
    p: ['DDD', 'GKc', 'CKC', '.L.'],
    stoned: ['...', 'DDD', 'RKR', '...'],
  },
  semicerrados: { p: ['...', 'DDD', 'CKC'], stoned: ['...', 'DDD', 'DKD'] },
  cilios: { p: ['DDD', 'WKW', 'WCW'], lash: true },
  heterocromia: { p: ['DDD', 'WKW', 'WCW'], hetero: true },
};
const STONED = ['...', 'DDD', 'RKR'];
const SCLERA = [244, 238, 230, 255];
const RED = [226, 78, 96, 255];

function palette(ramp, ramp2) {
  const r = ramp ?? [[40, 24, 14, 255], [64, 40, 22, 255], [90, 56, 32, 255], [120, 80, 48, 255], [150, 110, 76, 255]];
  return {
    K: INK, W: SCLERA, C: r[2], c: r[1], L: r[3], D: INK, G: [255, 255, 255, 255], R: RED,
    B: (ramp2 ?? r)[2], b: (ramp2 ?? r)[1],
  };
}

const WIRED_OPEN = ['DDD', 'WWW', 'WKW', 'WWW'];
// drunk = the shape's own heavy-lid pattern with normal sclera; unfocused: left pupil drifts outward,
// the outer lid corner droops.
function drunkPattern(shape, idx, side) {
  const base = (shape.stoned ?? STONED).map((r) => r.replace(/R/g, 'W'));
  const last = base.length - 1;
  const k = base.findIndex((r) => r.includes('K'));
  return base.map((row, j) => {
    let r = row;
    if (j === k && !side && idx === 0) {
      const kk = r.indexOf('K');
      if (kk > 0 && r[kk - 1] !== '.' && r[kk - 1] !== 'D') r = r.slice(0, kk - 1) + 'K' + 'W' + r.slice(kk + 1);
    }
    if (j === last && !side && /[WKC]/.test(r[0] ?? '')) r = 'D' + r.slice(1);
    return r;
  });
}

function drawEyes(buf, P, opts, id) {
  const shape = SHAPES[id] ?? SHAPES.redondos;
  const fx = opts.effects ?? {};
  const stoned = !!fx.stoned;
  const drunk = !!fx.drunk;
  const wired = !!fx.wired && !stoned && !drunk;
  const side = isSide(P);
  const pal = palette(opts.ramps.color, shape.hetero ? opts.ramps.color2 : null);
  const pal2 = shape.hetero ? palette(opts.ramps.color2, null) : pal;
  P.eyes.forEach((e, idx) => {
    const second = !side && idx === 1; // right eye (front view): mirrored
    const pl = second && shape.hetero ? pal2 : pal;
    const ox = shape.ox ?? 0;
    let pat = shape.p, oy = 0;
    if (stoned) pat = shape.stoned ?? STONED;
    else if (drunk) pat = drunkPattern(shape, idx, side);
    else if (wired) { pat = WIRED_OPEN; oy = -1; }
    pat.forEach((row, j) => {
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if (ch === '.') continue;
        const x = second ? e.x + e.w - 1 - ox - c : e.x + ox + c;
        if (side && (x < e.x + ox || x > e.x + e.w - 1)) continue;
        dot(buf, x, e.y + j + oy, pl[ch]);
      }
    });
    if (shape.lash && !wired) {
      const lx = side || second ? e.x + e.w : e.x - 1;
      dot(buf, lx, e.y, INK);
      dot(buf, lx, e.y - 1, INK);
    }
    if (stoned || drunk) for (let i = 0; i < e.w; i++) dot(buf, e.x + i, e.y + (shape.rows ?? 3), stoned ? [78, 30, 70, 120] : [96, 56, 80, 95]);
  });
}

function drawMouth(buf, P, opts) {
  if (!P.mouth) return;
  const m = P.mouth;
  const S = opts.skin ?? SKINS.tone2;
  const c = [112, 52, 52, 255];
  const stoned = !!opts.effects?.stoned;
  const fx = opts.effects ?? {};
  if (fx.sick) {
    const o = [78, 30, 44, 255];
    if (m.w >= 4) { dot(buf, m.x + 1, m.y, o); dot(buf, m.x + 2, m.y, o); dot(buf, m.x, m.y + 1, c); dot(buf, m.x + 3, m.y + 1, c); dot(buf, m.x + 1, m.y + 1, o); dot(buf, m.x + 2, m.y + 1, o); }
    else { dot(buf, m.x, m.y, o); dot(buf, m.x + 1, m.y, o); dot(buf, m.x + 1, m.y + 1, o); }
    return;
  }
  if (fx.drunk && !stoned) {
    if (m.w >= 4) { dot(buf, m.x, m.y + 1, c); dot(buf, m.x + 1, m.y, c); dot(buf, m.x + 2, m.y, c); dot(buf, m.x + 3, m.y - 1, c); dot(buf, m.x + 2, m.y + 1, [200, 90, 90, 255]); }
    else { dot(buf, m.x, m.y, c); dot(buf, m.x + 1, m.y - 1, c); dot(buf, m.x, m.y + 1, [200, 90, 90, 255]); }
    return;
  }
  if (m.w >= 4) {
    dot(buf, m.x + 1, m.y, c); dot(buf, m.x + 2, m.y, c);
    if (stoned) { dot(buf, m.x, m.y - 1, tone(S, 0)); dot(buf, m.x + 3, m.y - 1, tone(S, 0)); dot(buf, m.x + 1, m.y + 1, [200, 90, 90, 255]); dot(buf, m.x + 2, m.y + 1, [200, 90, 90, 255]); }
  } else {
    dot(buf, m.x, m.y, c); dot(buf, m.x + 1, m.y, c);
    if (stoned) dot(buf, m.x + 1, m.y - 1, tone(S, 0));
  }
}

const mk = (id, name, extra = {}) => ({
  id, name, slot: 'eyes', layers: ['face', 'eyes'], tags: ['uni'], group: 'Olhos',
  colors: [{ key: 'color', label: 'Cor dos olhos', default: '#5a3820' }, ...(extra.colors ?? [])],
  ...(extra.tags ? { tags: extra.tags } : {}),
  draw(buf, P, opts, layer) {
    if (P.dir === 'up') return;
    if (layer === 'face') { drawFaceEffects(buf, P, opts); drawMouth(buf, P, opts); }
    else drawEyes(buf, P, opts, id);
  },
});

export const ITEMS = [
  mk('redondos', 'Redondos'),
  mk('finos', 'Finos'),
  mk('sonolentos', 'Sonolentos'),
  mk('brilhantes', 'Brilhantes'),
  mk('amendoados', 'Amendoados'),
  mk('grandes', 'Grandes (anime)'),
  mk('semicerrados', 'Semicerrados'),
  mk('cilios', 'Com cílios', { tags: ['fem'] }),
  mk('heterocromia', 'Heterocromia', { colors: [{ key: 'color2', label: 'Segundo olho', default: '#3a7bc8' }] }),
];
