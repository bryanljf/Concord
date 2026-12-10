// Hoodies (slot 'top'): long sleeves with ribbed cuffs and hem, hood bunched behind the neck (visible in
// the back and side views). Torso/sleeve engine comes from tops.js.
import { dot, tone } from '../../gfx/draw.js';
import { TOP_LAYERS, makeCtx, paintTorso, paintSleeves, SK, F, A } from './tops.js';

const CORD = [[236, 230, 214, 255], [196, 189, 170, 255], [112, 106, 90, 255]];
const ZIP = [[216, 220, 226, 255], [139, 144, 154, 255], [242, 207, 90, 255]];

// Hood bunched at the nape: digits = ramp tone index, '.' = nothing.
const LUMP_BACK = [
  '.33322221.',
  '.33222211.',
  '..3322211.',
  '...32221..',
  '...1111...',
];
const LUMP_SIDE = [ // starts one column left of the torso (the hood sticks out behind)
  '.3321.',
  '33221.',
  '32221.',
  '.2211.',
  '..11..',
];
function stampTones(buf, rows, x, y, ramp) {
  rows.forEach((r, j) => [...r].forEach((ch, i) => ch !== '.' && dot(buf, x + i, y + j, tone(ramp, +ch))));
}

function ringCell(v, i, j, C) {
  const R = C.ramps.primary;
  if (v === 'front') {
    if (j === 0) {
      if (i === 1 || i === 2) return { r: R, t: 1 };
      if (i === 3 || i === 6) return { r: R, t: 1, abs: true };
      if (i === 4 || i === 5) return SK(C, 1);
      if (i === 7 || i === 8) return { r: R, t: 0 };
    }
    if (j === 1) {
      if (i === 4 || i === 5) return { r: R, t: 1, abs: true };
      if (i === 3 || i === 6) return { r: R, t: 2, abs: true };
      if (i === 1 || i === 2) return { r: R, t: 0 };
    }
  } else if (v === 'back') {
    if (j <= 4) return { r: R, t: 2, abs: true }; // under the lump
  } else {
    if (j === 0) {
      if (i === 4 || i === 5) return SK(C, 1);
      if (i === 6) return { r: R, t: 1, abs: true };
      if (i === 3) return { r: R, t: 1 };
    }
    if (j === 1 && (i === 4 || i === 5)) return { r: R, t: 1, abs: true };
  }
  return undefined;
}
function hemCell(i, j, h, C) {
  if (j !== h - 1) return undefined;
  return { r: C.ramps.primary, t: i % 2 ? 1 : 2, abs: true };
}
function pocketCell(v, i, j, h, C) {
  if (v !== 'front' || h < 7) return undefined;
  const R = C.ramps.primary;
  if (j === h - 4 && i >= 2 && i <= 7) return { r: R, t: 1, abs: true };
  if ((j === h - 3 || j === h - 2) && i >= 1 && i <= 8) {
    if (i === 1) return { r: R, t: 3, abs: true };
    if (i === 8) return { r: R, t: 1, abs: true };
    if (j === h - 2) return { r: R, t: 2, abs: true };
    return { r: R, t: 2 + (i < 4 ? 1 : 0), abs: true };
  }
  return undefined;
}

function hoodPost(buf, P, C, v) {
  const T = P.torso;
  if (v === 'back') stampTones(buf, LUMP_BACK, T.x, T.y, C.ramps.primary);
  else if (v === 'side') stampTones(buf, LUMP_SIDE, T.x - 1, T.y, C.ramps.primary);
}

const base = (extra) => ({
  calm: true,
  cell(v, i, j, w, h, C) {
    const pre = extra?.pre?.(v, i, j, w, h, C);
    if (pre !== undefined) return pre;
    const hem = hemCell(i, j, h, C);
    if (hem) return hem;
    // armpit seam: separates the long sleeves from the body
    if (v !== 'side' && (i === 0 || i === w - 1) && j >= 2 && j < h - 1) return { r: C.ramps.primary, t: i ? 1 : 2, abs: true };
    const e = extra?.(v, i, j, w, h, C);
    return e !== undefined ? e : ringCell(v, i, j, C);
  },
  post(buf, P, C, v) {
    hoodPost(buf, P, C, v);
    this.extra?.(buf, P, C, v);
  },
  extra: null,
});

const plain = base();

const strings = base((v, i, j, w, h, C) => pocketCell(v, i, j, h, C) ?? ringCell(v, i, j, C));
strings.extra = (buf, P, C, v) => {
  if (v !== 'front') return;
  const T = P.torso;
  const lim = T.h - 1;
  const put = (i, j, c) => j < lim && dot(buf, T.x + i, T.y + j, c);
  for (let j = 1; j <= 4; j++) put(3, j, j === 4 ? CORD[2] : CORD[0]);
  for (let j = 1; j <= 3; j++) put(6, j, j === 3 ? CORD[2] : CORD[1]);
};

const zip = base((v, i, j, w, h, C) => {
  const R = C.ramps.primary;
  if (v === 'front') {
    if (j >= 1 && j <= h - 2) {
      if (i === 4) return { c: j === 1 ? ZIP[0] : j === 2 ? ZIP[2] : j % 2 ? ZIP[0] : ZIP[1] };
      if (i === 5) return { r: R, t: 1, abs: true };
      if (i === 3 && j >= 2) return { r: R, t: 3, abs: true };
    }
    if (h >= 7 && i === 2 && (j === h - 4 || j === h - 3)) return { r: R, t: 1, abs: true };
    if (h >= 7 && i === 7 && (j === h - 4 || j === h - 3)) return { r: R, t: 1, abs: true };
  }
  return ringCell(v, i, j, C);
});

// --- round 2 variants -------------------------------------------------------------------------------------
const cropFn = (v, i, j, w, h, C) => ringCell(v, i, j, C);
cropFn.pre = (v, i, j, w, h, C) => {
  if (j >= 5) return null; // midriff shows
  if (j === 4) return { r: C.ramps.primary, t: i % 2 ? 1 : 2, abs: true }; // ribbed cropped hem
  return undefined;
};
const cropHood = base(cropFn);
cropHood.extra = strings.extra;
const twoTone = base((v, i, j, w, h, C) => pocketCell(v, i, j, h, C) ?? ringCell(v, i, j, C));
const origTwoPost = twoTone.post;
twoTone.post = function (buf, P, C, v) {
  const T = P.torso;
  // hood in the second color
  if (v === 'back') stampTones(buf, LUMP_BACK, T.x, T.y, C.ramps.secondary);
  else if (v === 'side') stampTones(buf, LUMP_SIDE, T.x - 1, T.y, C.ramps.secondary);
  if (v === 'front') for (let i = 3; i <= 6; i++) dot(buf, T.x + i, T.y, i === 3 || i === 6 ? tone(C.ramps.secondary, 3) : C.skin[1]);
};
const halfZip = base((v, i, j, w, h, C) => {
  const R = C.ramps.primary;
  if (v === 'front') {
    if (j === 0) { if (i >= 2 && i <= 7) return i === 4 || i === 5 ? SK(C, 1) : { r: R, t: 3, abs: true }; }
    if (j >= 1 && j <= 3 && i === 4) return { c: j === 1 ? ZIP[0] : j === 3 ? ZIP[2] : ZIP[1] };
    if (j === 1 && i >= 2 && i <= 7 && i !== 4) return { r: R, t: 3, abs: true };
    if (j === 2 && (i === 3 || i === 5)) return { r: R, t: 1, abs: true };
    if (j === h - 4 && i >= 2 && i <= 7) return { r: R, t: 1, abs: true };
    if ((j === h - 3 || j === h - 2) && i >= 1 && i <= 8) return { r: R, t: j === h - 2 ? 2 : 3, abs: true };
  }
  return ringCell(v, i, j, C);
});
const overHood = base((v, i, j, w, h, C) => pocketCell(v, i, j, h, C) ?? ringCell(v, i, j, C));
overHood.ext = { n: 2, pad: 1, cell: (v, i, r, w, n, C) => (r === n - 1 ? { r: C.ramps.primary, t: i % 2 ? 1 : 2, abs: true } : undefined) };

const defs = (cs) => Object.fromEntries(cs.map((c) => [c.key, c.default]));
const mk = (spec) => {
  const d = defs(spec.colors);
  return {
    id: spec.id,
    name: spec.name,
    slot: 'top',
    tags: spec.tags ?? ['uni'],
    group: 'Moletons',
    layers: TOP_LAYERS,
    colors: spec.colors,
    ...(spec.custom ? { custom: spec.custom } : {}),
    draw(buf, P, opts, layer) {
      const C = makeCtx(opts, d);
      if (layer === 'top') paintTorso(buf, P, C, spec.design);
      else paintSleeves(buf, P, layer, C, spec.sleeves ? spec.sleeves(C) : { len: Infinity, long: true, cuff: 'rib', ramp: () => C.ramps.primary });
    },
  };
};

export const ITEMS = [
  mk({ id: 'hoodie', name: 'Moletom liso', colors: [{ key: 'primary', label: 'Cor principal', default: '#7a4fa8' }], design: plain }),
  mk({ id: 'hoodie-strings', name: 'Moletom com capuz e cordão', colors: [{ key: 'primary', label: 'Cor principal', default: '#c9553a' }], design: strings }),
  mk({ id: 'hoodie-zip', name: 'Moletom de zíper', colors: [{ key: 'primary', label: 'Cor principal', default: '#3d4a5c' }], design: zip }),
  mk({
    id: 'hoodie-custom', name: 'Moletom personalizado',
    colors: [{ key: 'primary', label: 'Cor da base', default: '#8a8f98' }],
    custom: { front: { w: 10, h: 8 }, back: { w: 10, h: 8 }, label: 'Estampa' }, design: plain,
  }),
  mk({
    id: 'hoodie-crop', name: 'Moletom cropped', tags: ['fem'], colors: [{ key: 'primary', label: 'Cor principal', default: '#e58aa8' }],
    design: cropHood,
  }),
  mk({
    id: 'hoodie-twotone', name: 'Moletom bicolor',
    colors: [{ key: 'primary', label: 'Corpo', default: '#2f4f7a' }, { key: 'secondary', label: 'Mangas e capuz', default: '#e8e2d0' }],
    design: twoTone, sleeves: (C) => ({ len: Infinity, long: true, cuff: 'rib', ramp: () => C.ramps.secondary }),
  }),
  mk({
    id: 'hoodie-halfzip', name: 'Moletom meio zíper',
    colors: [{ key: 'primary', label: 'Cor principal', default: '#5b7f6a' }], design: halfZip,
  }),
  mk({
    id: 'hoodie-oversized', name: 'Moletom oversized', colors: [{ key: 'primary', label: 'Cor principal', default: '#a58f7a' }],
    design: overHood, sleeves: (C) => ({ len: Infinity, long: true, cuff: 'rib', flare: { from: 1, to: 5 }, ramp: () => C.ramps.primary }),
  }),
];
