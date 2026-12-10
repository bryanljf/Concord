// Beards: bigode (handlebar), cavanhaque, barba cheia, barba por fazer, costeletas. Not visible from behind.
import { maskBuilder, headSet, intersect, paintMask, isSide } from './body.js';

function fullBeard(P, mouthGap) {
  const { s, R } = maskBuilder(P);
  if (!isSide(P)) {
    for (let y = 9; y <= 12; y++) {
      R(y, 5, 5); R(y, 18, 18);
      if (y >= 11) { R(y, 6, 6); R(y, 17, 17); }
    }
    R(13, 5, 6); R(13, 17, 18); R(13, 8, 15);
    R(14, 5, 18);
    if (mouthGap) { R(15, 5, 9); R(15, 14, 18); } else R(15, 5, 18);
    R(16, 6, 17); R(17, 8, 15);
  } else {
    for (let y = 9; y <= 11; y++) R(y, 12, 13);
    R(12, 12, 14); R(13, 12, 19); R(14, 9, 19);
    if (mouthGap) R(15, 9, 16); else R(15, 9, 19);
    R(16, 9, 17); R(17, 10, 16);
  }
  return intersect(s, headSet(P));
}

const STYLES = {
  bigode(P) {
    const { s, R } = maskBuilder(P);
    if (!isSide(P)) {
      R(13, 8, 15); R(14, 7, 16); R(15, 6, 7); R(15, 16, 17); R(16, 6, 6); R(16, 17, 17);
    } else {
      R(13, 15, 19); R(14, 13, 19); R(15, 13, 14);
    }
    return { main: s };
  },
  cavanhaque(P) {
    const { s, R } = maskBuilder(P);
    if (!isSide(P)) {
      R(14, 9, 14); R(15, 9, 9); R(15, 14, 14); R(16, 9, 14); R(17, 10, 13);
    } else {
      R(14, 15, 19); R(15, 15, 15); R(16, 14, 18); R(17, 13, 16);
    }
    return { main: intersect(s, headSet(P)) };
  },
  barba_cheia: (P) => ({ main: fullBeard(P, true) }),
  barba_por_fazer: (P) => ({ stub: fullBeard(P, false) }),
  bigode_fino(P) {
    const { s, R } = maskBuilder(P);
    if (!isSide(P)) {
      R(14, 8, 15); R(15, 7, 7); R(15, 16, 16);
    } else {
      R(14, 14, 18); R(15, 14, 14);
    }
    return { main: s };
  },
  bode(P) {
    const { s, R } = maskBuilder(P);
    if (!isSide(P)) {
      R(14, 8, 15); R(15, 8, 9); R(15, 14, 15);
      R(16, 9, 14); R(17, 10, 13); R(18, 11, 12); R(19, 11, 12); R(20, 12, 12);
    } else {
      R(14, 14, 18); R(15, 14, 15); R(16, 13, 17); R(17, 12, 16); R(18, 12, 14); R(19, 12, 13); R(20, 12, 12);
    }
    return { main: s };
  },
  lenhador(P) {
    const { s, R } = maskBuilder(P);
    if (!isSide(P)) {
      for (let y = 8; y <= 12; y++) { R(y, 5, 6); R(y, 17, 18); }
      R(13, 5, 7); R(13, 16, 18); R(13, 8, 15);
      R(14, 5, 18); R(15, 5, 9); R(15, 14, 18);
      R(16, 5, 18); R(17, 6, 17); R(18, 6, 17); R(19, 7, 16); R(20, 8, 15); R(21, 9, 14); R(22, 11, 12);
    } else {
      for (let y = 8; y <= 11; y++) R(y, 11, 13);
      R(12, 11, 14); R(13, 11, 19); R(14, 8, 19); R(15, 8, 11); R(15, 14, 19);
      R(16, 8, 19); R(17, 8, 18); R(18, 8, 18); R(19, 9, 17); R(20, 10, 16); R(21, 11, 15); R(22, 12, 14);
    }
    return { main: s };
  },
  costeletas(P) {
    const { s, R } = maskBuilder(P);
    if (!isSide(P)) {
      for (let y = 9; y <= 11; y++) { R(y, 5, 6); R(y, 17, 18); }
      for (const y of [12, 13, 14]) { R(y, 5, 5); R(y, 18, 18); }
    } else {
      for (let y = 9; y <= 12; y++) R(y, 12, 13);
      R(13, 12, 12); R(14, 12, 12);
    }
    return { main: s };
  },
};

const mk = (id, name, build, def = '#2c1810', tags = ['masc']) => ({
  id, name, slot: 'beard', layers: ['beard'], tags, group: 'Barbas',
  colors: [{ key: 'color', label: 'Cor da barba', default: def }],
  draw(buf, P, opts) {
    if (P.dir === 'up') return;
    const r = build(P);
    const ramp = opts.ramps.color;
    if (r.stub) paintMask(buf, r.stub, ramp, { stub: true });
    if (r.main) paintMask(buf, r.main, ramp);
  },
});

export const ITEMS = [
  mk('bigode', 'Bigode', STYLES.bigode),
  mk('cavanhaque', 'Cavanhaque', STYLES.cavanhaque),
  mk('barba-cheia', 'Barba cheia', STYLES.barba_cheia),
  mk('barba-por-fazer', 'Barba por fazer', STYLES.barba_por_fazer),
  mk('costeletas', 'Costeletas', STYLES.costeletas),
  mk('bigode-fino', 'Bigode fino', STYLES.bigode_fino),
  mk('barba-bode', 'Barba de bode', STYLES.bode),
  mk('barba-lenhador', 'Barba lenhador', STYLES.lenhador, '#6a3a1a'),
];
