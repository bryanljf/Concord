// Preview for HATS agent round 2: node src/tools/preview-hats2-sheet.mjs [outDir]
// Renders every head item / accessory through createAvatar on 3 bodies x all dirs + walk + sit.
import { mkdirSync } from 'node:fs';
import { createBuffer, blit, ellipse } from '../gfx/draw.js';
import { createAvatar, DEFAULT_CONFIG, CATALOG } from '../character/avatar.js';
import { writePng } from './png.mjs';

const OUT = process.argv[2] ?? 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim2';
mkdirSync(OUT, { recursive: true });
const has = (slot, id) => CATALOG[slot].some((i) => i.id === id);
const pick = (slot, ids) => ids.find((i) => has(slot, i)) ?? CATALOG[slot][0]?.id;
const none = { custom: { front: null, back: null } };

const BODIES = [
  { name: 'A', cfg: { ...structuredClone(DEFAULT_CONFIG), hat: null } },
  { name: 'B', cfg: { ...structuredClone(DEFAULT_CONFIG), skin: 'tone4', beard: null, hat: null,
      hair: { id: pick('hair', ['longo', 'ondulado_longo']), color: '#2a1a14' },
      top: { id: pick('top', ['tee']), colors: { primary: '#e07a9a' }, ...none }, bottom: { id: pick('bottom', ['skirt', 'shorts']), colors: { primary: '#3a3a55' }, ...none } } },
  { name: 'C', cfg: { ...structuredClone(DEFAULT_CONFIG), skin: 'tone1', beard: null, hat: null,
      hair: { id: pick('hair', ['coque', 'curto']), color: '#c9892f' },
      top: { id: pick('top', ['tee']), colors: { primary: '#3f7fc4' }, ...none } } },
];
const COLS = [['down', 'idle', 0], ['up', 'idle', 0], ['right', 'idle', 0], ['left', 'idle', 0], ['down', 'walk', 1], ['right', 'walk', 0], ['down', 'sit', 0], ['right', 'sit', 0]];

function avatarFor(body, slot, item, colors) {
  const cfg = structuredClone(body.cfg);
  const piece = { id: item.id, colors: colors ?? Object.fromEntries(item.colors.map((c) => [c.key, c.default])), custom: { front: null } };
  if (slot === 'hat') cfg.hat = piece; else cfg.accessories = [piece];
  return createAvatar(cfg);
}
/** items: [{slot,item,colors?}] ; one row per item, 3 bodies x COLS columns */
function sheet(rows, file, bodies = BODIES, cols = COLS, scale = 4) {
  const W = 26, H = 38;
  const s = createBuffer(cols.length * bodies.length * W, rows.length * H);
  rows.forEach((r, ri) => bodies.forEach((b, bi) => {
    const av = r.avatar ? r.avatar(b) : avatarFor(b, r.slot, r.item, r.colors);
    cols.forEach(([d, p, f], ci) => {
      const x = (bi * cols.length + ci) * W;
      ellipse(s, x + 13, ri * H + 36, 6, 1, [0, 0, 0, 60]);
      blit(s, av.frame(d, p, f), x + 1, ri * H + 1);
    });
  }));
  writePng(`${OUT}/${file}`, s, scale, [200, 230]);
}
const hats = CATALOG.hat.map((item) => ({ slot: 'hat', item }));
const accs = CATALOG.accessory.map((item) => ({ slot: 'accessory', item }));
const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
chunk(hats, 6).forEach((c, i) => sheet(c, `hats-${i}.png`, BODIES, COLS, 3));
chunk(accs, 7).forEach((c, i) => sheet(c, `acc-${i}.png`, BODIES, COLS, 3));
// zoom: one body, down/up/right/left at 8x
const Z = [['down', 'idle', 0], ['up', 'idle', 0], ['right', 'idle', 0], ['left', 'walk', 1], ['down', 'sit', 0]];
chunk(hats, 5).forEach((c, i) => sheet(c, `zoom-hats-${i}.png`, [BODIES[1]], Z, 8));
chunk(accs, 5).forEach((c, i) => sheet(c, `zoom-acc-${i}.png`, [BODIES[0]], Z, 8));
console.log('hats', hats.length, 'acc', accs.length, '->', OUT);
