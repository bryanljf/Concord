// node src/tools/preview-bottoms2-shoes.mjs [outDir] [ids,comma] — round-2 shoes on real avatars (lower body zoom).
import { mkdirSync } from 'node:fs';
import { createBuffer, blit, fill } from '../gfx/draw.js';
import { createAvatar, DEFAULT_CONFIG, CATALOG, normalizeConfig } from '../character/avatar.js';
import { writePng } from './png.mjs';

const OUT = process.argv[2] ?? 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim2';
mkdirSync(OUT, { recursive: true });
const only = process.argv[3]?.split(',');
const CELLS = [['down', 'idle', 0], ['up', 'idle', 0], ['right', 'idle', 0], ['right', 'walk', 0], ['right', 'walk', 1], ['right', 'walk', 2], ['down', 'walk', 0], ['down', 'walk', 2], ['down', 'sit', 0], ['right', 'sit', 0]];
const BOTS = ['shorts', 'jeans'];
const Y0 = 26, cw = 25, ch = 11;
function cfgFor(bottomId, shoeId, skin) {
  const c = structuredClone(DEFAULT_CONFIG);
  c.skin = skin; c.hat = null; c.beard = null;
  const b = CATALOG.bottom.find((i) => i.id === bottomId);
  c.bottom = { id: b.id, colors: Object.fromEntries(b.colors.map((k) => [k.key, k.default])), custom: {} };
  const sh = CATALOG.shoes.find((i) => i.id === shoeId);
  c.shoes = { id: sh.id, colors: Object.fromEntries(sh.colors.map((k) => [k.key, k.default])), custom: {} };
  return normalizeConfig(c);
}
const crop = (b) => { const o = createBuffer(b.width, b.height - Y0); o.data.set(b.data.subarray(Y0 * b.width * 4)); return o; };
const ids = only ?? CATALOG.shoes.map((s) => s.id);
for (let i = 0; i < ids.length; i += 3) {
  const chunk = ids.slice(i, i + 3);
  const rows = chunk.length * BOTS.length;
  const s = createBuffer(CELLS.length * cw, rows * ch);
  fill(s, 0, 0, s.width, s.height, '#b8c8d8');
  chunk.forEach((id, a) => BOTS.forEach((bt, bi) => {
    const av = createAvatar(cfgFor(bt, id, bi === 1 ? 'tone4' : 'tone2'));
    CELLS.forEach(([d, p, f], c) => blit(s, crop(av.frame(d, p, f)), c * cw + 1, (a * BOTS.length + bi) * ch + 1));
  }));
  writePng(`${OUT}/s2-${chunk.join('+')}.png`, s, 12);
  console.log(chunk.join(','));
}
