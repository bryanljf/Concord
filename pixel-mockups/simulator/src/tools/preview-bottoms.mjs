// Preview for bottoms + shoes on the rig placeholder. node src/tools/preview-bottoms.mjs [outDir]
import { createBuffer, blit, flipX, outlineSilhouette, ellipse, fill, INK } from '../gfx/draw.js';
import { SKINS } from '../gfx/palette.js';
import { pose, POSES, FRAME, ORDER } from '../character/rig.js';
import { placeholder } from './rig-preview.mjs';
import { writePng } from './png.mjs';
import { ITEMS as BOTTOMS } from '../character/layers/bottoms.js';
import { ITEMS as SHOES } from '../character/layers/shoes.js';
import { mkdirSync } from 'node:fs';

const OUT = process.argv[2] ?? 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim';
mkdirSync(OUT, { recursive: true });
const SK = SKINS.tone2;
const same = (c, h) => c[0] === h[0] && c[1] === h[1] && c[2] === h[2];

// custom grids: black shorts with a small white tick grid
const TICK = Array.from({ length: 7 }, (_, r) => Array.from({ length: 8 }, (_, c) => (r % 2 === 1 && c % 2 === 0 ? '#ffffff' : null)));
const SHOE_GRID = [['#e8c020', null, '#e8c020', null, '#e8c020'], [null, '#d8402f', null, '#d8402f', null], [null, null, null, null, null]];
const CUSTOM = { front: TICK, back: TICK };

function bodyRaw(dir, ps, f) {
  const b = placeholder(dir === 'left' ? 'right' : dir, ps, f);
  for (let i = 0; i < b.data.length; i += 4) {
    const px = [b.data[i], b.data[i + 1], b.data[i + 2]];
    let c = null;
    if (b.data[i + 3] && same(px, [0x12, 0x0c, 0x14])) { b.data[i + 3] = 0; continue; }
    if (same(px, [0x2c, 0x2c, 0x38])) c = SK[2];
    else if (same(px, [0xf0, 0xf0, 0xf4])) c = SK[1];
    if (c) { b.data[i] = c[0]; b.data[i + 1] = c[1]; b.data[i + 2] = c[2]; }
  }
  return b;
}

export function frame(dir, ps, f, bottom, shoe, cfg = {}) {
  const P = pose(dir, ps, f);
  const buf = bodyRaw(dir, ps, f);
  const mk = (it, extra = {}) => {
    const colors = {}; it.colors.forEach((c) => (colors[c.key] = cfg[it.id]?.colors?.[c.key] ?? c.default));
    return { colors, config: { bottom: { pattern: cfg.pattern ?? 'liso' } }, custom: it.custom ? (it.id === 'sneakers-custom' ? { front: SHOE_GRID } : CUSTOM) : undefined, ...extra };
  };
  const layers = { backLeg: [bottom], backFoot: [shoe], bottoms: [bottom], shoes: [shoe] };
  for (const l of ['backLeg', 'backFoot', 'bottoms', 'shoes']) for (const it of layers[l]) if (it) it.draw(buf, P, mk(it), l);
  outlineSilhouette(buf);
  return dir === 'left' ? flipX(buf) : buf;
}

function sheet(name, bottom, shoe, cfg, scale = 5) {
  const dirs = ['down', 'up', 'right', 'left'];
  const cells = [['idle', 0], ['walk', 0], ['walk', 1], ['walk', 2], ['walk', 3], ['sit', 0]];
  const W = 28, H = 40;
  const s = createBuffer(cells.length * W, dirs.length * H);
  fill(s, 0, 0, s.width, s.height, '#8a6a4a');
  dirs.forEach((d, r) => cells.forEach(([ps, f], c) => {
    ellipse(s, c * W + 14, r * H + 37, 6, 1, [0, 0, 0, 60]);
    blit(s, frame(d, ps, f, bottom, shoe, cfg), c * W + 2, r * H + 2);
  }));
  writePng(`${OUT}/${name}.png`, s, scale);
}

const B = Object.fromEntries(BOTTOMS.map((i) => [i.id, i]));
const S = Object.fromEntries(SHOES.map((i) => [i.id, i]));
const only = process.argv[3];
if (!only || only === 'bottoms') {
  for (const b of BOTTOMS) sheet(`bottom-${b.id}`, b, S.sneakers, {});
  for (const p of ['listras', 'xadrez', 'camuflado']) {
    // overview of patterns on shorts/jeans/skirt/gym
    for (const id of ['shorts', 'jeans', 'skirt', 'gym-shorts', 'cargo', 'sweatpants']) sheet(`pat-${p}-${id}`, B[id], S.sneakers, { pattern: p, [id]: { colors: { secondary: p === 'camuflado' ? '#3e5a2a' : '#c0392b' } } });
  }
}
if (!only || only === 'shoes') for (const s of SHOES) sheet(`shoe-${s.id}`, B.jeans, s, {});
if (!only || only === 'shoes') for (const s of SHOES) sheet(`shoeS-${s.id}`, B.shorts, s, {});

// overview: all bottoms x (down idle, up idle, right walk0, right sit, down sit)
const ov = createBuffer(BOTTOMS.length * 28, 5 * 40);
fill(ov, 0, 0, ov.width, ov.height, '#8a6a4a');
BOTTOMS.forEach((b, c) => [['down', 'idle', 0], ['up', 'idle', 0], ['right', 'walk', 0], ['right', 'sit', 0], ['down', 'sit', 0]].forEach(([d, ps, f], r) => blit(ov, frame(d, ps, f, b, S.sneakers, {}), c * 28 + 2, r * 40 + 2)));
writePng(`${OUT}/bottoms-overview.png`, ov, 4);
const ovs = createBuffer(SHOES.length * 28, 5 * 40);
fill(ovs, 0, 0, ovs.width, ovs.height, '#8a6a4a');
SHOES.forEach((sh, c) => [['down', 'idle', 0], ['up', 'idle', 0], ['right', 'walk', 0], ['right', 'sit', 0], ['down', 'sit', 0]].forEach(([d, ps, f], r) => blit(ovs, frame(d, ps, f, B.shorts, sh, {}), c * 28 + 2, r * 40 + 2)));
writePng(`${OUT}/shoes-overview.png`, ovs, 4);
console.log('ok');
