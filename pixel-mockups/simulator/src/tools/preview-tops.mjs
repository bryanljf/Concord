// Preview for tops/hoodies on a placeholder body. node src/tools/preview-tops.mjs [outDir]
import { createBuffer, fill, line, ellipse, outlineSilhouette, blit, flipX } from '../gfx/draw.js';
import { rampFrom, SKINS } from '../gfx/palette.js';
import { pose, POSES, FRAME } from '../character/rig.js';
import { writePng } from './png.mjs';
import { ITEMS as TOPS } from '../character/layers/tops.js';
import { ITEMS as HOODIES } from '../character/layers/hoodies.js';

const OUT = process.argv[2] ?? 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim';
const SK = '#e3b48b', SKD = '#c48b66', PA = '#2c2c38', SO = '#f0f0f4', EY = '#120c14', HA = '#4e301d';

function sample(w, h, a, b, fn) {
  return Array.from({ length: h }, (_, j) => Array.from({ length: w }, (_, i) => fn(i, j) ? a : b));
}
const CUSTOM = {
  front: sample(10, 8, '#ffd23a', null, (i, j) => (i === 4 || i === 5) && j > 0 && j < 6 || (j === 3 && i > 2 && i < 8)),
  back: sample(10, 8, '#ff5fa2', null, (i, j) => (i + j) % 4 === 0 && j > 0),
};
const GRID_FILL = (g, base) => g.map((r) => r.map((c) => c ?? null));

export function render(item, dir, poseName, f, { colors, custom } = {}) {
  const P = pose(dir, poseName, f);
  const b = createBuffer(FRAME.w, FRAME.h);
  const cols = colors ?? Object.fromEntries(item.colors.map((c) => [c.key, c.default]));
  const ramps = Object.fromEntries(Object.entries(cols).map(([k, v]) => [k, rampFrom(v)]));
  const opts = { colors: cols, ramps, custom, skin: SKINS.tone2, effects: {} };
  const drawArm = (a) => { for (let k = 0; k < a.width; k++) line(b, a.shoulder.x + k, a.shoulder.y, a.hand.x + k, a.hand.y, SK); };
  const handOf = (a) => fill(b, a.hand.x, a.hand.y, 2, 2, SK);
  const L = (name) => item.layers.includes(name) && item.draw(b, P, opts, name);
  P.arms.filter((a) => !a.front).forEach(drawArm); L('backArm'); P.arms.filter((a) => !a.front).forEach(handOf);
  P.legs.forEach((l) => fill(b, l.x, l.y, l.w, l.h, PA));
  P.feet.forEach((ft) => fill(b, ft.x, ft.y, ft.w, ft.h, SO));
  fill(b, P.torso.x, P.torso.y, P.torso.w, P.torso.h, SK);
  L('top');
  P.arms.filter((a) => a.front).forEach(drawArm); L('sleeves'); P.arms.filter((a) => a.front).forEach(handOf);
  const h = P.head;
  fill(b, h.x + 1, h.y, h.w - 2, h.h, SK); fill(b, h.x, h.y + 1, h.w, h.h - 2, SK);
  fill(b, h.x + 1, h.y, h.w - 2, 4, HA);
  P.eyes.forEach((e) => fill(b, e.x + 1, e.y, 1, 2, EY));
  if (dir === 'up') fill(b, h.x, h.y, h.w, h.h - 2, HA);
  if (P.mouth) fill(b, P.mouth.x, P.mouth.y, P.mouth.w, 1, SKD);
  outlineSilhouette(b);
  return P.mirrored ? flipX(b) : b;
}

if (process.argv[1]?.endsWith("preview-tops.mjs")) await main();
async function main() {
const cells = [];
for (const d of ['down', 'up', 'right', 'left']) {
  const row = [['idle', 0], ['idle', 1], ['walk', 0], ['walk', 1], ['walk', 2], ['walk', 3], ['sit', 0], ['use', 0], ['use', 1]];
  cells.push(row.map(([p, f]) => [d, p, f]));
}
function sheet(items, name, optsFor = () => ({})) {
  const W = 9 * 26, H = 4 * 38;
  const out = createBuffer(W, H * items.length);
  items.forEach((it, n) => {
    cells.forEach((row, r) => row.forEach(([d, p, f], c) => {
      const x = c * 26, y = n * H + r * 38;
      ellipse(out, x + 13, y + 36, 6, 1, [0, 0, 0, 60]);
      blit(out, render(it, d, p, f, optsFor(it)), x + 1, y + 1);
    }));
  });
  writePng(`${OUT}/${name}.png`, out, 4, [58, 66, 78]);
}
const all = [...TOPS, ...HOODIES];
for (const it of all) sheet([it], `tops-${it.id}`, (i) => (i.custom ? { custom: CUSTOM } : {}));
// close-ups: idle down/up/right of every item, scale 8
{
  const out = createBuffer(all.length * 26, 38);
  all.forEach((it, n) => blit(out, render(it, 'down', 'idle', 0, it.custom ? { custom: CUSTOM } : {}), n * 26 + 1, 1));
  writePng(`${OUT}/tops-front-all.png`, out, 8, [58, 66, 78]);
  const o2 = createBuffer(all.length * 26, 38);
  all.forEach((it, n) => blit(o2, render(it, 'up', 'idle', 0, it.custom ? { custom: CUSTOM } : {}), n * 26 + 1, 1));
  writePng(`${OUT}/tops-back-all.png`, o2, 8, [58, 66, 78]);
  const o3 = createBuffer(all.length * 26, 38);
  all.forEach((it, n) => blit(o3, render(it, 'right', 'idle', 0, it.custom ? { custom: CUSTOM } : {}), n * 26 + 1, 1));
  writePng(`${OUT}/tops-side-all.png`, o3, 8, [58, 66, 78]);
}
console.log('wrote previews to', OUT);
}
