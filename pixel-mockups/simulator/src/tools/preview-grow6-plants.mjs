// node src/tools/preview-grow6-plants.mjs -> every plant stage x sway frame next to the default avatar, plus the room
import { createBuffer, blit, fill } from '../gfx/draw.js';
import { writePng } from './png.mjs';
import { createAvatar, DEFAULT_CONFIG } from '../character/avatar.js';
import grow from '../world/rooms/grow.js';
import { mkdirSync } from 'node:fs';
const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim6/';
mkdirSync(OUT, { recursive: true });
const av = createAvatar(DEFAULT_CONFIG);
const b = grow.build();
const room = { build: b };
const sheet = createBuffer(48 * 8 + 40, 70);
fill(sheet, 0, 0, sheet.width, sheet.height, [70, 56, 92, 255]);
blit(sheet, av.frame('down', 'idle', 0), 0, 70 - 36 - 1);
// drive the real module: set each plant to a stage via update() time
const stages = [0, 12, 32, 60];
let x = 28;
const probe = b.props.filter((p) => p.plant);
for (const v of [0, 1]) {
  const p = probe[v];
  for (let si = 0; si < 4; si++) {
    p.plant.t = stages[si] + 0.1;
    grow.update(null, room, 0);
    const fr = p.frames;
    if (v === 0 || si === 3) { blit(sheet, fr[0], x, 3); x += 48; }
    if (v === 0 && si === 3) { blit(sheet, fr[1], x, 3); x += 48; blit(sheet, fr[2], x, 3); x += 48; }
  }
}
writePng(OUT + 'sheet-x1.png', sheet, 1);
writePng(OUT + 'sheet-x4.png', sheet, 4);
// room with avatar for scale
const img = createBuffer(b.size.w, b.size.h);
blit(img, b.background, 0, 0);
const items = [...b.props.map((p) => ({ sy: p.sortY ?? p.y + p.sprite.height, f: () => blit(img, p.sprite, p.x, p.y) })),
  { sy: 190, f: () => blit(img, av.frame('down', 'idle', 0), 100 - 12, 190 - 35) }];
for (const i of items.sort((a, d) => a.sy - d.sy)) i.f();
writePng(OUT + 'room-x3.png', img, 3);
console.log('done');
