// node src/tools/preview-hair-sheet.mjs [scale] [only-ids,comma] — every hair style: down/up/right/walk/sit + hat variants.
import { mkdirSync } from 'node:fs';
import { createBuffer, blit } from '../gfx/draw.js';
import { createAvatar, DEFAULT_CONFIG, CATALOG } from '../character/avatar.js';
import { writePng } from './png.mjs';

const out = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim2';
mkdirSync(out, { recursive: true });
const scale = Number(process.argv[2] ?? 4);
const only = process.argv[3]?.split(',');
const colors = ['#4e301d', '#1c1613', '#c9893a', '#8a2f22'];
const ids = CATALOG.hair.filter((h) => !only || only.includes(h.id));
console.log(ids.map((h, i) => `${i}:${h.id}`).join(' '));
const cw = 26, ch = 38;
function sheet(name, rows, perRow) {
  const w = perRow, h = rows.length;
  const s = createBuffer(w * cw, h * ch);
  rows.forEach((cells, r) => cells.forEach((b, c) => blit(s, b, c * cw + 1, r * ch + 1)));
  writePng(`${out}/${name}.png`, s, scale, [200, 230]);
}
const mk = (id, color, extra = {}) => {
  const it = CATALOG.hair.find((h) => h.id === id);
  const hair = { id, color };
  if (it.colors[1]) hair.highlight = it.colors[1].default;
  return createAvatar({ ...structuredClone(DEFAULT_CONFIG), hat: null, beard: null, hair, ...extra });
};
const chunk = 6;
for (let i = 0; i < ids.length; i += chunk) {
  const rows = [];
  ids.slice(i, i + chunk).forEach((it, k) => {
    const a = mk(it.id, colors[(i + k) % colors.length]);
    rows.push([a.frame('down', 'idle', 0), a.frame('up', 'idle', 0), a.frame('right', 'idle', 0), a.frame('down', 'walk', 1), a.frame('right', 'walk', 0), a.frame('right', 'sit', 0), a.frame('down', 'use', 1)]);
  });
  sheet(`hair-${i / chunk}`, rows, 7);
}
// hats
const hats = ['cap', 'beanie', 'bandana', 'bucket'].filter((h) => CATALOG.hat.some((x) => x.id === h));
{
  const rows = [];
  for (const it of ids) {
    const row = [];
    for (const h of hats.slice(0, 2)) {
      const hi = CATALOG.hat.find((x) => x.id === h);
      const colors2 = Object.fromEntries(hi.colors.map((c) => [c.key, c.default]));
      const a = mk(it.id, '#7a4a28', { hat: { id: h, colors: colors2, custom: {} } });
      row.push(a.frame('down', 'idle', 0), a.frame('right', 'idle', 0), a.frame('up', 'idle', 0));
    }
    rows.push(row);
  }
  for (let i = 0; i < rows.length; i += 8) sheet(`hat-${i / 8}`, rows.slice(i, i + 8), 6);
}
