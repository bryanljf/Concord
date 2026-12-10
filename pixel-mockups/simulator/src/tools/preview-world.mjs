// Node preview of the WORLD rooms: node src/tools/preview-world.mjs hall|garden [scale] [t]
import { createBuffer, blit, cloneBuffer, dot, hex, fill } from '../gfx/draw.js';
import { writePng, crop } from './png.mjs';
const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim/';
const id = process.argv[2] ?? 'hall', scale = +(process.argv[3] ?? 2), time = +(process.argv[4] ?? 1.3);
const mod = (await import(`../world/rooms/${id}.js`)).default;
const rb = mod.build();
const img = cloneBuffer(rb.background);
const ctx = {
  globalAlpha: 1, _c: [255, 255, 255, 255], set fillStyle(v) { this._c = hex(v.startsWith('rgba') ? '#ffffff' : v); if (v.startsWith('rgba')) { const m = v.match(/[\d.]+/g); this._c = [+m[0], +m[1], +m[2], Math.round(+m[3] * 255)]; } },
  fillRect(x, y, w, h) { const c = [...this._c]; c[3] = Math.round(c[3] * this.globalAlpha); fill(img, Math.round(x), Math.round(y), w, h, c); },
  beginPath() {}, arc() {}, fill() {}, save() {}, restore() {},
};
const game = { time, dt: 0.016 };
const room = { id, w: rb.size.w, h: rb.size.h, x: 0, y: 0 };
mod.drawDynamic?.(game, room, 'floor', ctx);
const sorted = [...rb.props].sort((a, b) => (a.sortY ?? a.y + a.sprite.height) - (b.sortY ?? b.y + b.sprite.height));
for (const p of sorted) blit(img, p.frames ? p.frames[Math.floor(time * (p.fps ?? 1)) % p.frames.length] : p.sprite, p.x, p.y);
mod.drawDynamic?.(game, room, 'over', ctx);
writePng(OUT + `${id}.png`, img, scale);
// debug: solids + seats
const dbg = cloneBuffer(img);
for (const s of rb.solids) fill(dbg, s.x, s.y, s.w, s.h, [255, 0, 0, 90]);
for (const s of rb.seats ?? []) fill(dbg, s.x - 1, s.y - 1, 3, 3, [0, 255, 0, 255]);
writePng(OUT + `${id}-solids.png`, dbg, scale);
if (id === 'hall') for (let i = 0; i < 4; i++) writePng(OUT + `hall-${i}.png`, crop(img, i * 320, 0, 320, 128), 3);
console.log('ok', id, rb.size, 'props', rb.props.length, 'solids', rb.solids.length);
