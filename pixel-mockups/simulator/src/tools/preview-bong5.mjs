import { mkdirSync } from 'node:fs';
import { createBuffer, blit } from '../gfx/draw.js';
import { writePng } from './png.mjs';
import tv from '../world/rooms/tv.js';
import grow from '../world/rooms/grow.js';
const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim5/';
mkdirSync(OUT, { recursive: true });
function shot(room, name, crop, sc) {
  const b = room.build();
  const img = createBuffer(b.size.w, b.size.h);
  blit(img, b.background, 0, 0);
  for (const p of [...b.props].sort((a, c) => (a.sortY ?? a.y + a.sprite.height) - (c.sortY ?? c.y + c.sprite.height))) blit(img, p.sprite, p.x, p.y);
  if (crop) { const c = createBuffer(crop.w, crop.h); for (let y = 0; y < crop.h; y++) for (let x = 0; x < crop.w; x++) { const si = ((crop.y + y) * img.width + crop.x + x) * 4, di = (y * crop.w + x) * 4; for (let k = 0; k < 4; k++) c.data[di + k] = img.data[si + k]; } writePng(OUT + name, c, sc); }
  else writePng(OUT + name, img, sc);
}
shot(tv, 'tv.png', null, 2);
shot(tv, 'tv-table.png', { x: 170, y: 110, w: 130, h: 80 }, 6);
shot(grow, 'grow.png', null, 3);
