// node src/tools/preview-bottoms2-bottoms.mjs [outDir] [ids,comma] — round-2 bottoms on real avatars.
import { mkdirSync } from 'node:fs';
import { createBuffer, blit, fill } from '../gfx/draw.js';
import { createAvatar, DEFAULT_CONFIG, CATALOG, normalizeConfig } from '../character/avatar.js';
import { writePng } from './png.mjs';

const cw = 25, ch = 22, Y0 = 16;
const OUT = process.argv[2] ?? 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim2';
mkdirSync(OUT, { recursive: true });
const only = process.argv[3]?.split(',');
const ZOOM = !!process.env.ZOOM;
const BODIES = ZOOM ? [{ skin: 'tone2', top: 'camiseta-lisa', hair: 'curto', hc: '#3a2616' }] : [
  { skin: 'tone2', top: 'camiseta-lisa', hair: 'curto', hc: '#3a2616' },
  { skin: 'tone4', top: 'regata', hair: 'longo', hc: '#1c1410' },
];
const CELLS = ZOOM ? [['down', 'idle', 0], ['up', 'idle', 0], ['right', 'idle', 0], ['right', 'walk', 0], ['down', 'walk', 0], ['down', 'sit', 0], ['right', 'sit', 0]] : [['down', 'idle', 0], ['up', 'idle', 0], ['right', 'idle', 0], ['right', 'walk', 0], ['right', 'walk', 2], ['down', 'walk', 0], ['down', 'sit', 0], ['right', 'sit', 0], ['left', 'idle', 0]];
const shoeId = process.argv[4] ?? 'sneakers';

function cfgFor(body, bottomId, pattern) {
  const c = structuredClone(DEFAULT_CONFIG);
  c.skin = body.skin;
  const top = CATALOG.top.find((t) => t.id === body.top) ?? CATALOG.top[0];
  c.top = { id: top.id, colors: Object.fromEntries(top.colors.map((k) => [k.key, k.default])), custom: {} };
  if (CATALOG.hair.find((h) => h.id === body.hair)) c.hair = { id: body.hair, color: body.hc };
  c.hat = null; c.beard = null;
  const b = CATALOG.bottom.find((i) => i.id === bottomId);
  c.bottom = { id: b.id, colors: Object.fromEntries(b.colors.map((k) => [k.key, k.default])), custom: bottomId === 'shorts-custom' ? c.bottom.custom : {}, ...(pattern ? { pattern } : {}) };
  const sh = CATALOG.shoes.find((i) => i.id === shoeId);
  c.shoes = { id: sh.id, colors: Object.fromEntries(sh.colors.map((k) => [k.key, k.default])), custom: {} };
  return normalizeConfig(c);
}

function crop(b) {
  const o = createBuffer(b.width, b.height - Y0);
  o.data.set(b.data.subarray(Y0 * b.width * 4));
  return o;
}
const ids = only ?? CATALOG.bottom.map((b) => b.id);

for (let i = 0; i < ids.length; i += ZOOM ? 2 : 3) {
  const chunk = ids.slice(i, i + (ZOOM ? 2 : 3));
  const rows = chunk.length * BODIES.length;
  const s = createBuffer(CELLS.length * cw, rows * ch);
  fill(s, 0, 0, s.width, s.height, '#b8c8d8');
  chunk.forEach((id, a) => BODIES.forEach((body, bi) => {
    const av = createAvatar(cfgFor(body, id, process.argv[5]));
    CELLS.forEach(([d, p, f], c) => blit(s, crop(av.frame(d, p, f)), c * cw + 1, (a * BODIES.length + bi) * ch + 1));
  }));
  writePng(`${OUT}/b2-${chunk.join('+').slice(0, 60)}${ZOOM ? '-z' : ''}.png`, s, ZOOM ? 10 : 6);
  console.log(chunk.join(','));
}
