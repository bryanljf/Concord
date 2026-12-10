// Node preview of the TV room: renders background + sprites with fake gradient "streams" on the screen.
// node src/tools/preview-tv.mjs  → scratchpad sim/tv-*.png
import { mkdirSync } from 'node:fs';
import { createBuffer, blit } from '../gfx/draw.js';
import { writePng } from './png.mjs';
import room, { SCREEN, drawScreen } from '../world/rooms/tv.js';

const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim/';
mkdirSync(OUT, { recursive: true });

function fakeStream(seed, user, title) {
  const w = 320, h = 180, data = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4;
    data[i] = 40 + (x / w) * 200 * (seed % 2 ? 1 : 0.3) + (Math.floor(x / 40 + y / 30) % 2) * 20;
    data[i + 1] = 60 + (y / h) * 150 * (seed > 1 ? 1 : 0.4);
    data[i + 2] = 90 + ((x + y) / (w + h)) * 150 * (seed % 3 === 0 ? 0.3 : 1);
    data[i + 3] = 255;
  }
  return { pixels: () => ({ width: w, height: h, data }), user, title };
}
const S = [fakeStream(0, 'Paçoquinha', 'Rally'), fakeStream(1, 'Capivara_Sniper', 'FPS'), fakeStream(2, 'TioBlocão', 'Blocos'), fakeStream(3, 'Dona_Jabuticaba', 'Chat')];

const b = room.build();
function compose(n, t) {
  const img = createBuffer(b.size.w, b.size.h);
  blit(img, b.background, 0, 0);
  const sc = createBuffer(SCREEN.w, SCREEN.h);
  drawScreen(sc, S.slice(0, n), t);
  blit(img, sc, SCREEN.x, SCREEN.y);
  for (const p of [...b.props].sort((a, c) => (a.sortY ?? a.y + a.sprite.height) - (c.sortY ?? c.y + c.sprite.height))) blit(img, p.sprite, p.x, p.y);
  return img;
}
for (const n of [0, 1, 2, 3, 4]) writePng(OUT + `tv-${n}.png`, compose(n, 1), n === 2 ? 3 : 2);
console.log('props', b.props.length, 'solids', b.solids.length);
