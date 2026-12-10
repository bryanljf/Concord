// usage: node preview-tops2-sheet.mjs [skin] [bottom] [out] [filter-regex]
import { createBuffer, blit } from '../gfx/draw.js';
import { writePng } from './png.mjs';
import { TOPS, render } from './preview-tops2-lib.mjs';
const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim2';
import { mkdirSync } from 'node:fs';
mkdirSync(OUT, { recursive: true });
const [skin = 'tone2', bottom = 'jeans', name = 'tops', filter = '.'] = process.argv.slice(2);
const items = TOPS.filter((t) => new RegExp(filter).test(t.id));
const views = [['down', 'idle', 0], ['up', 'idle', 0], ['right', 'idle', 0], ['down', 'walk', 0], ['right', 'walk', 0], ['right', 'walk', 2], ['down', 'sit', 0], ['right', 'sit', 0], ['down', 'use', 1], ['right', 'use', 0]];
const per = 8;
for (let page = 0; page * per < items.length; page++) {
  const its = items.slice(page * per, page * per + per);
  const sheet = createBuffer(views.length * 26 + 1, its.length * 38 + 1);
  its.forEach((t, r) => views.forEach(([d, p, f], c) => blit(sheet, render(t, { skin, bottom, dir: d, pose: p, frame: f }), c * 26 + 1, r * 38 + 1)));
  writePng(`${OUT}/${name}-${page}.png`, sheet, 5, [58, 66, 78]);
  console.log(`${name}-${page}.png`, its.map((i) => i.id).join(','));
}
