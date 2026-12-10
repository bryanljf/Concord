// Node preview of the TV room with every seat occupied by an avatar (sit pose) and the hotspot / highlight / solid overlays.
// node src/tools/preview-tv2-seats.mjs [all|empty|one]  → scratchpad sim2/tv2-*.png
import { mkdirSync } from 'node:fs';
import { createBuffer, blit, fill, rectOutline } from '../gfx/draw.js';
import { writePng } from './png.mjs';
import room from '../world/rooms/tv.js';
import { createAvatar, DEFAULT_CONFIG } from '../character/avatar.js';

const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim2/';
mkdirSync(OUT, { recursive: true });
const b = room.build();
const av = createAvatar(DEFAULT_CONFIG);

function compose({ occupied, overlay }) {
  const img = createBuffer(b.size.w, b.size.h);
  blit(img, b.background, 0, 0);
  const items = b.props.map((p) => ({ y: p.sortY ?? p.y + p.sprite.height, draw: () => blit(img, p.sprite, Math.round(p.x), Math.round(p.y)) }));
  if (occupied) {
    for (const s of b.seats) {
      if (occupied !== true && !occupied.includes(s.id)) continue;
      const f = av.frame(s.dir, 'sit', 0);
      items.push({ y: s.y, draw: () => {
        const sub = createBuffer(24, s.hideLegs ? 28 : 36);
        for (let j = 0; j < sub.height; j++) for (let i = 0; i < 24; i++) for (let c = 0; c < 4; c++) sub.data[(j * 24 + i) * 4 + c] = f.data[(j * 24 + i) * 4 + c];
        blit(img, sub, s.x - 12, s.y - 35);
      } });
    }
  }
  items.sort((a, c) => a.y - c.y);
  for (const it of items) it.draw();
  if (overlay) {
    for (const p of b.props) if (p.solid) rectOutline(img, p.solid.x, p.solid.y, p.solid.w, p.solid.h, [255, 60, 60, 255]);
    for (const s of b.solids.slice(5)) rectOutline(img, s.x, s.y, s.w, s.h, [255, 60, 60, 255]);
    for (const p of b.props) { const it = p.interact; if (it?.action === 'sit') { const h = it.hl ?? it; rectOutline(img, h.x, h.y, h.w, h.h, [255, 232, 150, 255]); } }
    for (const s of b.seats) fill(img, s.x - 1, s.y - 1, 3, 3, [80, 255, 120, 255]);
    fill(img, 192, 312, 64, 8, [80, 160, 255, 160]);
  }
  return img;
}
writePng(OUT + 'tv2-empty.png', compose({ occupied: null }), 2);
writePng(OUT + 'tv2-all.png', compose({ occupied: true }), 2);
writePng(OUT + 'tv2-overlay.png', compose({ occupied: null, overlay: true }), 2);
console.log('seats', b.seats.length, 'props', b.props.length);

// close-ups: left side sofa, right side sofa, the step loveseats
function crop(img, x, y, w, h) { const o = createBuffer(w, h); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) for (let c = 0; c < 4; c++) o.data[(j * w + i) * 4 + c] = img.data[((y + j) * img.width + x + i) * 4 + c]; return o; }
const full = compose({ occupied: true });
writePng(OUT + 'tv2-zoom-left.png', crop(full, 0, 140, 110, 110), 5);
writePng(OUT + 'tv2-zoom-right.png', crop(full, 338, 140, 110, 110), 5);
writePng(OUT + 'tv2-zoom-row2.png', crop(full, 90, 210, 270, 100), 4);
