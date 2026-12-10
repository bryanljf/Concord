// node src/tools/preview-grow4-bong.mjs -> bong+table next to the default avatar (x1, x8) and the room (x3)
import { createBuffer, blit, fill } from '../gfx/draw.js';
import { writePng } from './png.mjs';
import { createAvatar, DEFAULT_CONFIG } from '../character/avatar.js';
import grow, { makeBongSprite } from '../world/rooms/grow.js';
import { mkdirSync } from 'node:fs';
const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim4/';
mkdirSync(OUT, { recursive: true });
const av = createAvatar(DEFAULT_CONFIG);
const s = makeBongSprite();
const c = createBuffer(64, 46); fill(c, 0, 0, 64, 46, [58, 48, 74, 255]);
blit(c, s, 2, 4); blit(c, av.frame('left', 'idle', 0), 32, 4 + 34 - 35);
writePng(OUT + 'scale-x1.png', c, 1);
writePng(OUT + 'scale-x10.png', c, 10);
const b = grow.build();
const img = createBuffer(b.size.w, b.size.h);
blit(img, b.background, 0, 0);
const items = [...b.props.map((p) => ({ sy: p.sortY ?? p.y + p.sprite.height, f: () => blit(img, p.sprite, p.x, p.y) })),
  { sy: 124, f: () => blit(img, av.frame('left', 'idle', 0), 46 - 12, 124 - 35) }];
for (const i of items.sort((a, d) => a.sy - d.sy)) i.f();
writePng(OUT + 'grow-room.png', img, 3);
console.log('done');
