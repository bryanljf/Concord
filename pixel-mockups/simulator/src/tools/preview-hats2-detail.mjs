// Close-ups (12x) of small accessories: node src/tools/preview-hats2-detail.mjs id1,id2,... [outDir]
import { mkdirSync } from 'node:fs';
import { createBuffer, blit } from '../gfx/draw.js';
import { createAvatar, DEFAULT_CONFIG, CATALOG } from '../character/avatar.js';
import { writePng } from './png.mjs';
const OUT = (process.argv[3] && process.argv[3] !== '-' ? process.argv[3] : null) ?? 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim2';
mkdirSync(OUT, { recursive: true });
const ids = (process.argv[2] ?? 'pearls,choker,ring,smartwatch').split(',');
const body = { ...structuredClone(DEFAULT_CONFIG), hat: null, skin: 'tone3', beard: null, top: { id: 'tee', colors: { primary: '#3f7fc4' }, custom: {} } };
const COLS = [['down', 'idle', 0], ['up', 'idle', 0], ['right', 'idle', 0], ['right', 'walk', 0], ['down', 'use', 1], ['down', 'sit', 0]];
const crop = process.argv[4] === 'low' ? [14, 18] : [4, 22]; // y0, h
const W = 24, H = crop[1];
const s = createBuffer(COLS.length * W, ids.length * H);
ids.forEach((id, r) => {
  const item = [...CATALOG.accessory, ...CATALOG.hat].find((i) => i.id === id);
  const cfg = structuredClone(body);
  const piece = { id, colors: Object.fromEntries(item.colors.map((c) => [c.key, c.default])), custom: {} };
  if (item.slot === 'hat') cfg.hat = piece; else cfg.accessories = [piece];
  const av = createAvatar(cfg);
  COLS.forEach(([d, p, f], c) => {
    const b = av.frame(d, p, f);
    const part = createBuffer(W, H);
    blit(part, b, 0, -crop[0]);
    blit(s, part, c * W, r * H);
  });
});
writePng(`${OUT}/detail-${ids[0]}.png`, s, 12, [200, 230]);
