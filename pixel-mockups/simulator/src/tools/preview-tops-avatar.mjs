import { createBuffer, blit } from '../gfx/draw.js';
import { writePng } from './png.mjs';
import * as A from '../character/avatar.js';
const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim';
await (A.catalogReady ?? A.ready ?? Promise.resolve());
const tops = (A.CATALOG.top ?? []);
console.log(tops.map((t) => t.id).join(','), A.CATALOG_ERRORS);
const sheet = createBuffer(tops.length * 26, 4 * 38);
tops.forEach((t, n) => ['down', 'up', 'right', 'left'].forEach((d, r) => {
  const cfg = JSON.parse(JSON.stringify(A.DEFAULT_CONFIG));
  cfg.top = { id: t.id, colors: Object.fromEntries(t.colors.map((c) => [c.key, c.default])), custom: { front: null, back: null } };
  blit(sheet, A.createAvatar(cfg).frame(d, 'walk', 1), n * 26 + 1, r * 38 + 1);
}));
writePng(`${OUT}/avatar-tops.png`, sheet, 5, [58, 66, 78]);
