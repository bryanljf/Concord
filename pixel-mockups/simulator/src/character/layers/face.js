// Face traits (slot 'face', multi-select, layer 'face': drawn on the skin, under eyes/brows/hair/hats).
// Positions follow P.eyes / P.mouth, so they bob with the head. Nothing is drawn from behind.
import { dot, tone } from '../../gfx/draw.js';
import { isSide } from './body.js';

const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const withA = (c, a) => [c[0], c[1], c[2], a];
const mix = (a, b, t) => a.slice(0, 3).map((v, i) => Math.round(v + (b[i] - v) * t));
const luma = (c) => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11;

/** pt(i, dx, dy): dx counts from the OUTER side of eye i toward the nose; dy from the eye's top row. */
function ctx(P) {
  const side = isSide(P);
  const eyes = P.eyes;
  const pt = (i, dx, dy) => {
    const e = eyes[i];
    if (!e) return null;
    const x = side ? e.x + dx : i === 0 ? e.x + dx : e.x + e.w - 1 - dx;
    return [x, e.y + dy];
  };
  return { side, eyes, pt, each: (f) => eyes.forEach((_, i) => f(i)) };
}
const spots = (buf, pts, col) => { for (const p of pts) if (p) dot(buf, p[0], p[1], col); };
const darkSkin = (S) => luma(S[2]) < 110;

const TRAITS = {
  sardas(buf, P, o) {
    const { each, pt, side } = ctx(P);
    const S = o.skin;
    const c = withA(darkSkin(S) ? mix(S[2], [20, 8, 4], 0.35) : mix(S[2], [150, 70, 30], 0.55), 255);
    each((i) => spots(buf, [pt(i, 0, 3), pt(i, 2, 3), pt(i, 1, 4), side ? null : pt(i, 3, 2)], c));
    if (!side) spots(buf, [[11, P.eyes[0].y + 2], [12, P.eyes[0].y + 2]], withA(c, 190));
  },
  pintas(buf, P, o) {
    const { pt, side } = ctx(P);
    const c = withA(darkSkin(o.skin) ? tone(o.skin, 0) : [86, 46, 30], 245);
    if (side) spots(buf, [pt(0, 0, 4), pt(0, 1, 6)], c);
    else spots(buf, [pt(0, 0, 4), pt(1, 1, 5), pt(0, 3, 6)], c);
  },
  blush(buf, P, o) {
    const { each, pt, side } = ctx(P);
    const c = hexRgb(o.colors.color);
    each((i) => {
      for (let dx = -1; dx <= 3; dx++) for (let dy = 3; dy <= 4; dy++) {
        if (side && dx < 0) continue;
        spots(buf, [pt(i, dx, dy)], withA(c, dx === -1 || dx === 3 || dy === 4 ? 60 : 105));
      }
    });
  },
  batom(buf, P, o) {
    const m = P.mouth;
    if (!m) return;
    const c = hexRgb(o.colors.color), dk = mix(c, [40, 0, 20], 0.35), lt = mix(c, [255, 255, 255], 0.3);
    const lip = (x, y, col) => dot(buf, x, y, withA(col, 255));
    if (m.w >= 4) {
      for (let i = 0; i < 4; i++) lip(m.x + i, m.y, i === 1 || i === 2 ? dk : c);
      lip(m.x + 1, m.y + 1, c); lip(m.x + 2, m.y + 1, lt);
    } else {
      lip(m.x, m.y, dk); lip(m.x + 1, m.y, c); lip(m.x, m.y + 1, c); lip(m.x + 1, m.y + 1, lt);
    }
  },
  gatinho(buf, P, o) {
    const { each, pt, side } = ctx(P);
    const c = withA(hexRgb(o.colors.color), 255);
    each((i) => {
      spots(buf, [pt(i, -1, 0), pt(i, -2, -1)], c);
      if (!side) spots(buf, [pt(i, -1, 1)], withA(c, 120));
    });
  },
  sombra(buf, P, o) {
    const { each, pt, side } = ctx(P);
    const c = hexRgb(o.colors.color);
    each((i) => {
      for (let dx = -1; dx <= 3; dx++) for (let dy = -1; dy <= 0; dy++) {
        if (side && dx > 2) continue;
        spots(buf, [pt(i, dx, dy)], withA(c, dy === 0 ? 215 : 150));
      }
    });
  },
  cicatriz(buf, P, o) {
    const S = o.skin;
    const sc = darkSkin(S) ? tone(S, 4) : [176, 84, 84];
    const e = P.eyes[P.eyes.length - 1];
    const x0 = e.x + 3, y0 = e.y + 3; // diagonal cut down the cheek (down-left)
    for (let k = 0; k < 3; k++) dot(buf, x0 - k, y0 + k, withA(sc, 255));
    dot(buf, x0 - 2, y0, withA(sc, 200)); dot(buf, x0, y0 + 2, withA(sc, 200)); // stitch ticks
  },
  olheiras(buf, P, o) {
    const { each, pt } = ctx(P);
    const c = mix(o.skin[1], [70, 40, 110], 0.55);
    each((i) => { for (let dx = 0; dx <= 2; dx++) spots(buf, [pt(i, dx, 3)], withA(c, dx === 1 ? 190 : 150)); });
  },
  bochechas(buf, P, o) {
    const { each, pt } = ctx(P);
    const c = hexRgb(o.colors.color);
    each((i) => {
      spots(buf, [pt(i, 0, 3), pt(i, 1, 3), pt(i, 0, 4), pt(i, 1, 4)], withA(c, 190));
      spots(buf, [pt(i, 0, 3)], withA(mix(c, [255, 255, 255], 0.45), 235));
    });
  },
  glitter(buf, P, o) {
    const { each, pt } = ctx(P);
    const a = hexRgb(o.colors.color);
    each((i) => {
      spots(buf, [pt(i, 0, 3)], withA(a, 255)); spots(buf, [pt(i, 2, 4)], [255, 255, 255, 255]);
      spots(buf, [pt(i, 1, -1)], [255, 150, 225, 235]); spots(buf, [pt(i, -1, 2)], [140, 225, 255, 235]);
      spots(buf, [pt(i, 1, 3)], withA(a, 170));
    });
  },
  pinta(buf, P, o) {
    const m = P.mouth;
    if (!m) return;
    dot(buf, m.x - 2, m.y - 1, withA(darkSkin(o.skin) ? tone(o.skin, 0) : [60, 34, 26], 255));
  },
  rugas(buf, P, o) {
    const { each, pt, side } = ctx(P);
    const c = withA(tone(o.skin, 1), 200);
    each((i) => {
      spots(buf, [pt(i, -1, 2), pt(i, -2, 3)], c); // crow's feet
      spots(buf, [pt(i, 2, 4), pt(i, 2, 5)], withA(c, 170)); // smile line
    });
    if (!side) { const y = P.eyes[0].y - 3; for (const x of [9, 10, 11, 13, 14]) dot(buf, x, y, withA(c, 150)); }
  },
  curativo(buf, P) {
    const e = P.eyes[P.eyes.length - 1];
    const x = isSide(P) ? e.x - 1 : e.x, y = e.y + 3;
    const sk = [238, 204, 164, 255], ed = [196, 150, 108, 255];
    for (let j = 0; j < 2; j++) for (let i = 0; i < 4; i++) dot(buf, x + i, y + j, j === 1 ? ed : sk);
    dot(buf, x + 1, y, ed); dot(buf, x + 2, y, ed);
    dot(buf, x + 1, y + 1, [210, 170, 128, 255]);
  },
  coracao(buf, P, o) {
    const e = P.eyes[P.eyes.length - 1];
    const c = withA(hexRgb(o.colors.color), 255);
    const x = isSide(P) ? e.x - 1 : e.x, y = e.y + 3;
    for (const [dx, dy] of [[0, 0], [2, 0], [0, 1], [1, 1], [2, 1], [1, 2]]) dot(buf, x + dx, y + dy, c);
    dot(buf, x, y, withA(mix(c, [255, 255, 255], 0.4), 255));
  },
};

const mk = (id, name, trait, { tags = ['uni'], group = 'Marcas', color = null } = {}) => ({
  id, name, slot: 'face', layers: ['face'], tags, group,
  colors: color ? [{ key: 'color', label: 'Cor', default: color }] : [],
  draw(buf, P, opts) {
    if (P.dir === 'up' || !P.eyes.length) return;
    trait(buf, P, { ...opts, colors: opts.colors ?? {} });
  },
});

export const ITEMS = [
  mk('sardas', 'Sardas', TRAITS.sardas),
  mk('pintas', 'Pintas', TRAITS.pintas),
  mk('pinta-beleza', 'Pinta de beleza', TRAITS.pinta, { tags: ['fem'] }),
  mk('cicatriz', 'Cicatriz', TRAITS.cicatriz, { tags: ['masc'] }),
  mk('rugas', 'Rugas leves', TRAITS.rugas),
  mk('olheiras', 'Olheiras', TRAITS.olheiras),
  mk('curativo', 'Curativo', TRAITS.curativo),
  mk('blush', 'Blush', TRAITS.blush, { group: 'Maquiagem', tags: ['fem'], color: '#e8607a' }),
  mk('bochechas', 'Bochechas rosadas', TRAITS.bochechas, { group: 'Maquiagem', color: '#f0708c' }),
  mk('batom', 'Batom', TRAITS.batom, { group: 'Maquiagem', tags: ['fem'], color: '#c42a4a' }),
  mk('gatinho', 'Delineado gatinho', TRAITS.gatinho, { group: 'Maquiagem', tags: ['fem'], color: '#2e2a78' }),
  mk('sombra', 'Sombra', TRAITS.sombra, { group: 'Maquiagem', tags: ['fem'], color: '#8a5bd6' }),
  mk('glitter', 'Maquiagem glitter', TRAITS.glitter, { group: 'Maquiagem', tags: ['fem'], color: '#ffd84a' }),
  mk('coracao', 'Coração pintado', TRAITS.coracao, { group: 'Maquiagem', color: '#e83a5a' }),
];

/** Effect marks drawn under the face traits: drunk flush (cheeks + nose), sick sweat drop. Works with any face config. */
export function drawFaceEffects(buf, P, opts) {
  const fx = opts.effects ?? {};
  if (P.dir === 'up' || !P.eyes.length) return;
  const { each, pt, side } = ctx(P);
  if (fx.sick) {
    const e = P.eyes[P.eyes.length - 1];
    const x = side ? e.x - 3 : e.x + e.w, y = e.y - 1;
    dot(buf, x, y, [200, 240, 255, 255]); dot(buf, x, y + 1, [120, 200, 240, 255]); dot(buf, x, y + 2, [70, 150, 215, 255]);
    return;
  }
  if (fx.drunk) {
    const c = [232, 70, 84];
    each((i) => {
      for (let dx = -1; dx <= 3; dx++) for (let dy = 3; dy <= 4; dy++) {
        if (side && dx < 0) continue;
        const edge = dx === -1 || dx === 3 || (dy === 4 && dx === 2);
        spots(buf, [pt(i, dx, dy)], withA(c, edge ? 105 : 175));
      }
    });
    if (!side) { const y = P.eyes[0].y + 3; spots(buf, [[11, y], [12, y]], withA([226, 60, 70], 170)); }
    else { const e = P.eyes[0]; spots(buf, [[e.x + e.w, e.y + 3]], withA([226, 60, 70], 170)); }
  }
}
