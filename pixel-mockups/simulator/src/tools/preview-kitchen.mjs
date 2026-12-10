// Previews for the kitchen, grow room and item sprites. node src/tools/preview-kitchen.mjs [items|kitchen|grow]
import { createBuffer, blit, fill } from '../gfx/draw.js';
import { writePng } from './png.mjs';
import { itemSprites, ITEM_IDS } from '../systems/itemSprites.js';

const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim/';
const what = process.argv[2] ?? 'all';

if (what === 'all' || what === 'items') {
  const sheet = createBuffer(12 * 5 + 6 * 10, 12 * 4);
  fill(sheet, 0, 0, sheet.width, sheet.height, [90, 100, 110, 255]);
  ITEM_IDS.forEach((id, i) => {
    const s = itemSprites(id);
    blit(sheet, s.icon, 2 + i * 14, 2);
    ['down', 'up', 'right'].forEach((d, k) => blit(sheet, s.held[d], 2 + i * 14 + (k % 2) * 0, 16 + k * 0));
  });
  // layout: icons row, then held rows
  const s2 = createBuffer(5 * 14 + 4, 14 * 4 + 4);
  fill(s2, 0, 0, s2.width, s2.height, [90, 100, 110, 255]);
  ITEM_IDS.forEach((id, i) => {
    const s = itemSprites(id);
    blit(s2, s.icon, 3 + i * 14, 2);
    ['down', 'up', 'right'].forEach((d, k) => blit(s2, s.held[d], 3 + i * 14, 16 + k * 14 + (12 - s.held[d].height)));
  });
  writePng(OUT + 'items.png', s2, 12);
  console.log('items.png');
}

for (const id of ['kitchen', 'grow']) {
  if (what !== 'all' && what !== id) continue;
  let mod;
  try { mod = (await import(`../world/rooms/${id}.js`)).default; } catch (e) { console.log(id, 'skip:', e.message); continue; }
  const b = mod.build();
  const img = createBuffer(b.size.w, b.size.h);
  blit(img, b.background, 0, 0);
  const ps = [...b.props].sort((a, c) => (a.sortY ?? a.y + a.sprite.height) - (c.sortY ?? c.y + c.sprite.height));
  for (const p of ps) if (!p.hidden) blit(img, p.sprite, p.x, p.y);
  if (process.argv[3] === 'solids') for (const r of b.solids) fill(img, r.x, r.y, r.w, r.h, [255, 0, 0, 70]);
  writePng(OUT + `${id}.png`, img, 3);
  console.log(`${id}.png`);
}

if (what === 'all' || what === 'fridge') {
  const { fridgeInterior, CARD_SLOTS } = await import('../ui/fridgePanel.js');
  const { itemIcon } = await import('../systems/itemSprites.js');
  const f = fridgeInterior();
  ITEM_IDS.slice(0, 4).forEach((id, i) => blit(f, itemIcon(id), CARD_SLOTS[i].x + 18, CARD_SLOTS[i].y + 8));
  writePng(OUT + 'fridge.png', f, 4);
  console.log('fridge.png');
}
