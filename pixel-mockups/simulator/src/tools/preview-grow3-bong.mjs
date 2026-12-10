// node src/tools/preview-grow3-bong.mjs  -> bong close-up (x8) and the room with the bong (x3)
import { createBuffer, blit, fill } from '../gfx/draw.js';
import { writePng } from './png.mjs';
import grow, { makeBongSprite } from '../world/rooms/grow.js';
const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim3/';
import { mkdirSync } from 'node:fs';
mkdirSync(OUT, { recursive: true });
const s = makeBongSprite();
const c = createBuffer(48, 56); fill(c, 0, 0, 48, 56, [58, 48, 74, 255]); blit(c, s, 8, 4);
writePng(OUT + 'bong-closeup.png', c, 10);
const b = grow.build();
const img = createBuffer(b.size.w, b.size.h);
blit(img, b.background, 0, 0);
for (const p of [...b.props].sort((a, d) => (a.sortY ?? a.y + a.sprite.height) - (d.sortY ?? d.y + d.sprite.height))) if (!p.hidden) blit(img, p.sprite, p.x, p.y);
writePng(OUT + 'grow-room.png', img, 3);
const z = createBuffer(1, 1);
console.log('done');
