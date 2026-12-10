import { createBuffer, blit, fill } from '../gfx/draw.js';
import { writePng } from './png.mjs';
const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim4/';
const mod = (await import('../world/rooms/kitchen.js')).default;
const b = mod.build();
const img = createBuffer(b.size.w, b.size.h);
blit(img, b.background, 0, 0);
for (const p of [...b.props].sort((a, c) => (a.sortY ?? a.y + a.sprite.height) - (c.sortY ?? c.y + c.sprite.height))) if (!p.hidden) blit(img, p.sprite, p.x, p.y);
writePng(OUT + 'kitchen1x.png', img, 2);
const crop = createBuffer(150, 70);
for (let y = 0; y < 70; y++) for (let x = 0; x < 150; x++) { const i = ((y + 40) * img.width + x + 210) * 4, o = (y * 150 + x) * 4; for (let k = 0; k < 4; k++) crop.data[o + k] = img.data[i + k]; }
writePng(OUT + 'kitchen-zoom.png', crop, 8);
const hs = b.props.filter((p) => p.interact && ['fridge', 'popcorn'].includes(p.id)).map((p) => [p.id, p.interact]);
console.log(JSON.stringify(hs));
