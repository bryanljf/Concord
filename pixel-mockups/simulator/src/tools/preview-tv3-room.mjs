// Node preview for round 3: full TV room + zooms of the window and the banner.
import { mkdirSync } from 'node:fs';
import { createBuffer, blit } from '../gfx/draw.js';
import { writePng } from './png.mjs';
import room, { SCREEN, drawScreen } from '../world/rooms/tv.js';
const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim3/';
mkdirSync(OUT, { recursive: true });
const b = room.build();
const img = createBuffer(b.size.w, b.size.h);
blit(img, b.background, 0, 0);
const sc = createBuffer(SCREEN.w, SCREEN.h); drawScreen(sc, [], 1); blit(img, sc, SCREEN.x, SCREEN.y);
for (const p of [...b.props].sort((a, c) => (a.sortY ?? a.y + a.sprite.height) - (c.sortY ?? c.y + c.sprite.height))) blit(img, p.sprite, p.x, p.y);
writePng(OUT + 'tv3-room.png', img, 2);
const crop = (x, y, w, h) => { const o = createBuffer(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const s = ((y + j) * img.width + x + i) * 4, d = (j * w + i) * 4; for (let k = 0; k < 4; k++) o.data[d + k] = img.data[s + k]; } return o; };
writePng(OUT + 'tv3-window.png', crop(4, 4, 130, 92), 6);
writePng(OUT + 'tv3-banner.png', crop(90, 0, 70, 100), 8);
writePng(OUT + 'tv3-1x.png', crop(0, 0, 448, 180), 1);
