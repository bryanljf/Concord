import { createBuffer, blit, fill } from '../gfx/draw.js';
import { writePng } from './png.mjs';
import { itemSprites } from '../systems/itemSprites.js';
const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim3/';
const s = itemSprites('popcorn');
const b = createBuffer(60, 16); fill(b, 0, 0, 60, 16, [90, 100, 110, 255]);
blit(b, s.icon, 2, 2); ['down', 'up', 'right'].forEach((d, k) => blit(b, s.held[d], 18 + k * 10, 4));
writePng(OUT + 'popcorn.png', b, 12);
