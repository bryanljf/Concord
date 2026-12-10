// Eyebrows (slot 'brows', drawn in the 'eyes' layer right after the eyes). Hats overdraw them where they cover.
import { dot, tone } from '../../gfx/draw.js';
import { isSide } from './body.js';

// Shapes describe the LEFT eye (front view) as [dx, dy, toneIndex]: dx from the eye's left column
// (outer side), dy 0 = the row above the eye. The right eye is mirrored; the side view clips dx.
const T = 2, D = 1;
const row = (dx0, dx1, dy, t = T) => Array.from({ length: dx1 - dx0 + 1 }, (_, i) => [dx0 + i, dy, t]);
const thick = [...row(-1, 2, 0, D), ...row(0, 2, -1)];
const SHAPES = {
  grossas: () => thick,
  finas: () => row(0, 2, 0),
  arqueadas: () => [[-1, 0, T], [0, -1, T], [1, -1, T], [2, 0, T]],
  retas: () => row(-1, 2, -1),
  monocelha: () => [...thick, ...row(3, 4, 0, D), ...row(3, 4, -1, T)],
  falhada: () => [[-1, 0, D], [0, 0, D], [2, 0, D], [0, -1, T], [2, -1, T], [-1, -1, T]],
  bravas: () => [[-1, -1, T], [0, -1, T], [1, 0, T], [2, 0, T], [2, 1, D]],
  caidas: () => [[-1, 0, T], [0, 0, T], [1, -1, T], [2, -1, T]],
  levantada: (i) => (i === 0 ? [[-1, -1, T], [0, -2, T], [1, -2, T], [2, -1, T]] : row(-1, 2, 0)),
};

function draw(buf, P, opts, id) {
  if (P.dir === 'up' || !P.eyes.length) return;
  const side = isSide(P);
  const ramp = opts.ramps.color;
  const lower = opts.effects?.stoned ? 1 : 0; // heavy lids pull the brows down a bit
  P.eyes.forEach((e, idx) => {
    for (const [dx, dy, t] of SHAPES[id](side ? 1 : idx)) {
      if (side && dx > 2) continue;
      const x = !side && idx === 1 ? e.x + e.w - 1 - dx : e.x + dx;
      dot(buf, x, e.y - 1 + dy + lower, tone(ramp, t));
    }
  });
}

const mk = (id, name, tags = ['uni']) => ({
  id, name, slot: 'brows', layers: ['eyes'], tags, group: 'Sobrancelhas',
  colors: [{ key: 'color', label: 'Cor das sobrancelhas', default: '#3a2415' }],
  draw(buf, P, opts) { draw(buf, P, opts, id); },
});

export const ITEMS = [
  mk('grossas', 'Grossas'),
  mk('finas', 'Finas', ['fem']),
  mk('arqueadas', 'Arqueadas', ['fem']),
  mk('retas', 'Retas'),
  mk('monocelha', 'Monocelha'),
  mk('falhada', 'Falhada'),
  mk('bravas', 'Bravas'),
  mk('caidas', 'Caídas'),
  mk('levantada', 'Sobrancelha levantada'),
];
