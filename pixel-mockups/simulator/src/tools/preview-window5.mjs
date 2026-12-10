import { mkdirSync } from 'node:fs';
import { createBuffer, blit } from '../gfx/draw.js';
import { writePng } from './png.mjs';
import { drawWindowFrame, renderWindowView, WINDOW_GLASS, GW, GH, FW, WIN_W, WIN_H } from '../world/props/window.js';
import { createWeather } from '../systems/weather.js';
const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim5';
mkdirSync(OUT, { recursive: true });
function compose(buf, x, y, t, k, scene) {
  const w = createWeather(); w.intensity = k;
  const V = createBuffer(GW, GH); renderWindowView(V, t, w, scene);
  for (const p of WINDOW_GLASS.panes) for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) {
    const o = ((p.y + j) * GW + p.x + i) * 4; const d = ((y + FW + p.y + j) * buf.width + x + FW + p.x + i) * 4;
    for (let c = 0; c < 4; c++) buf.data[d + c] = V.data[o + c];
  }
}
const sheet = createBuffer(4 * 100, 2 * 70);
let n = 0;
for (const scene of ['jardim-botanico', 'quintal']) for (const [t, k] of [[0, 0], [30, 0], [50, 0.5], [70, 1]]) {
  const x = (n % 4) * 100 + 20, y = Math.floor(n / 4) * 70 + 14;
  for (let i = 0; i < sheet.data.length; i += 4) { /* bg */ }
  const bx = (n % 4) * 100, by = Math.floor(n / 4) * 70;
  for (let j = 0; j < 70; j++) for (let i = 0; i < 100; i++) { const o = ((by + j) * sheet.width + bx + i) * 4; sheet.data.set([160, 150, 120, 255], o); }
  drawWindowFrame(sheet, x, y);
  compose(sheet, x, y, t, k, scene); n++;
}
writePng(OUT + '/windows.png', sheet, 4);
console.log('ok');
