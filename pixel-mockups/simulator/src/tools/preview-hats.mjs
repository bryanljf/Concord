// Preview for hats + accessories: node src/tools/preview-hats.mjs [outDir]
import { mkdirSync } from 'node:fs';
import { createBuffer, blit, flipX, outlineSilhouette, ellipse, INK } from '../gfx/draw.js';
import { rampFrom } from '../gfx/palette.js';
import { pose } from '../character/rig.js';
import { placeholder } from './rig-preview.mjs';
import { writePng } from './png.mjs';
import { ITEMS as HATS } from '../character/layers/hats.js';
import { ITEMS as ACC } from '../character/layers/accessories.js';

const OUT = process.argv[2] ?? 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim';
mkdirSync(OUT, { recursive: true });

const Y = '#f2c230', RD = '#c63a2f';
// Tiny yellow hammer & sickle on red (10x5)
const SAMPLE = [
  [RD, RD, Y, Y, Y, RD, RD, RD, RD, RD],
  [RD, Y, RD, RD, Y, RD, Y, Y, RD, RD],
  [RD, RD, RD, Y, Y, Y, RD, Y, RD, RD],
  [RD, RD, Y, RD, Y, Y, RD, RD, Y, RD],
  [RD, RD, RD, RD, RD, Y, RD, RD, RD, RD],
];

function stripOutline(b) {
  const solid = (x, y) => x >= 0 && y >= 0 && x < b.width && y < b.height && b.data[(y * b.width + x) * 4 + 3] > 0;
  const kill = [];
  for (let y = 0; y < b.height; y++) for (let x = 0; x < b.width; x++) {
    const i = (y * b.width + x) * 4;
    if (b.data[i + 3] && b.data[i] === INK[0] && b.data[i + 1] === INK[1] && b.data[i + 2] === INK[2] &&
        (!solid(x + 1, y) || !solid(x - 1, y) || !solid(x, y + 1) || !solid(x, y - 1))) kill.push(i);
  }
  kill.forEach((i) => b.data.fill(0, i, i + 4));
}

function compose(items, dir, ps, f) {
  const P = pose(dir, ps, f);
  let base = placeholder(dir, ps, f);
  if (P.mirrored) base = flipX(base);
  stripOutline(base);
  for (const { item, colors, custom } of items) {
    const ramps = {};
    for (const [k, v] of Object.entries(colors)) ramps[k] = rampFrom(v);
    item.draw(base, P, { colors, ramps, custom: custom ?? {}, skin: null, config: {}, effects: {} }, item.layers[0]);
  }
  outlineSilhouette(base);
  return P.mirrored ? flipX(base) : base;
}

const COLS = [['down', 'idle', 0], ['down', 'idle', 1], ['down', 'walk', 0], ['down', 'walk', 1], ['down', 'sit', 0],
  ['up', 'idle', 0], ['up', 'walk', 1], ['right', 'idle', 0], ['right', 'walk', 0], ['right', 'walk', 1], ['right', 'sit', 0], ['left', 'idle', 0], ['down', 'use', 1]];

function sheet(rows, file) {
  const W = 26, H = 38;
  const s = createBuffer(COLS.length * W, rows.length * H);
  rows.forEach((items, r) => COLS.forEach(([d, ps, f], c) => {
    ellipse(s, c * W + 13, r * H + 36, 6, 1, [0, 0, 0, 60]);
    blit(s, compose(items, d, ps, f), c * W + 1, r * H + 1);
  }));
  writePng(`${OUT}/${file}`, s, 4, [200, 230]);
}

const dflt = (item) => ({ item, colors: Object.fromEntries(item.colors.map((c) => [c.key, c.default])) });
const hatRows = HATS.map((h) => [{ ...dflt(h), custom: h.id === 'cap' ? { front: SAMPLE } : {} }]);
sheet(hatRows, 'hats.png');
sheet(ACC.map((a) => [dflt(a)]), 'accessories.png');
// variations: hats with other colors, cap without custom, accessories all together
const col = (item, colors, custom) => ({ item, colors, custom });
const [cap, capFlat, beanie, bucket, cowboy, visor, bandana] = HATS;
sheet([
  [col(cap, { primary: '#2b5a8c', secondary: '#f2efe6' }, { front: null })],
  [col(beanie, { primary: '#2d2d38', secondary: '#e9b25a' })],
  [col(bandana, { primary: '#2b5a8c', secondary: '#f2efe6' })],
  [col(cowboy, { primary: '#d8c9a0', secondary: '#7a3b2a' })],
  [col(capFlat, { primary: '#c63a2f', secondary: '#1f1f27' })],
  [col(cap, { primary: '#c63a2f', secondary: '#a82d25' }, { front: SAMPLE }), dflt(ACC[3]), dflt(ACC[0]), dflt(ACC[1]), dflt(ACC[2]), dflt(ACC[4])],
  [dflt(bucket), dflt(ACC[5]), dflt(ACC[6])],
  [col(visor, { primary: '#f2efe6', secondary: '#2b5a8c' }), dflt(ACC[3])],
], 'variants.png');
console.log('wrote previews to', OUT);

// Zoomed heads/torsos: down, up, right, left for each row (8x)
function zoom(rows, file, h = 30) {
  const Z = [['down', 'idle', 0], ['up', 'idle', 0], ['right', 'idle', 0], ['left', 'walk', 1], ['down', 'walk', 1]];
  const W = 26;
  const s = createBuffer(Z.length * W, rows.length * h);
  rows.forEach((items, r) => Z.forEach(([d, ps, f], c) => {
    const b = compose(items, d, ps, f);
    const crop = createBuffer(W, h);
    blit(crop, b, 1, 1);
    blit(s, crop, c * W, r * h);
  }));
  writePng(`${OUT}/${file}`, s, 8, [200, 230]);
}
zoom(hatRows.slice(0, 4), 'zoom-hats-a.png');
zoom(hatRows.slice(4), 'zoom-hats-b.png');
zoom(ACC.map((a) => [dflt(a)]).slice(0, 4), 'zoom-acc-a.png');
zoom(ACC.map((a) => [dflt(a)]).slice(4), 'zoom-acc-b.png');
