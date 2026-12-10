// node src/tools/preview-char.mjs [outDir] — renders character sheets (see CHAR-CORE).
import { mkdirSync } from 'node:fs';
import { createBuffer, blit, fill } from '../gfx/draw.js';
import { createAvatar, DEFAULT_CONFIG, CATALOG, CATALOG_ERRORS } from '../character/avatar.js';
import { POSES } from '../character/rig.js';
import { writePng } from './png.mjs';

const out = process.argv[2] ?? 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim';
mkdirSync(out, { recursive: true });
const BG = [200, 230];
const cfgWith = (patch) => ({ ...structuredClone(DEFAULT_CONFIG), ...patch });

function sheet(name, cells, perRow, scale = 4) {
  const cw = 26, ch = 38;
  const rows = Math.ceil(cells.length / perRow);
  const s = createBuffer(perRow * cw, rows * ch);
  cells.forEach((buf, k) => blit(s, buf, (k % perRow) * cw + 1, Math.floor(k / perRow) * ch + 1));
  writePng(`${out}/${name}.png`, s, scale, BG);
}

// 1. default config: dirs x poses x frames (+ stoned row)
{
  const a = createAvatar(DEFAULT_CONFIG);
  const cells = [];
  for (const d of ['down', 'up', 'right', 'left']) for (const [p, n] of Object.entries(POSES)) for (let f = 0; f < n; f++) cells.push(a.frame(d, p, f));
  a.setEffect('stoned', true);
  for (const d of ['down', 'right', 'left']) for (let f = 0; f < 2; f++) cells.push(a.frame(d, 'idle', f));
  sheet('char-default', cells, 9);
  // big close-up 1 frame per dir at 10x
  const b = createAvatar(DEFAULT_CONFIG);
  sheet('char-default-big', ['down', 'up', 'right', 'left'].map((d) => b.frame(d, 'idle', 0)), 4, 10);
  const c = createAvatar(DEFAULT_CONFIG); c.setEffect('stoned', true);
  sheet('char-stoned-big', ['down', 'right'].map((d) => c.frame(d, 'idle', 0)), 2, 10);
  sheet('char-1x', [b.frame('down', 'idle', 0), b.frame('right', 'idle', 0), c.frame('down', 'idle', 0)], 3, 1);
}

// 2. every hair / beard / eye option, down + right + up
for (const [slot, key] of [['hair', 'hair'], ['beard', 'beard'], ['eyes', 'eyes']]) {
  const cells = [];
  for (const it of CATALOG[slot]) {
    const cfg = cfgWith({});
    if (slot !== 'hair') cfg.hat = null; else cfg.hat = null;
    if (slot === 'beard') cfg.hair = { id: 'curto', color: '#4e301d' };
    cfg[key] = { id: it.id, color: it.colors[0].default };
    if (slot === 'eyes') cfg.beard = null;
    if (slot === 'hair') cfg.beard = null;
    const a = createAvatar(cfg);
    for (const d of ['down', 'right', 'up']) cells.push(a.frame(d, 'idle', 0));
  }
  sheet(`opt-${slot}`, cells, 3 * 4, 4);
}
// hair with hat, and long/black-power/bun variants in colors
{
  const cells = [];
  for (const it of CATALOG.hair) {
    const a = createAvatar(cfgWith({ hair: { id: it.id, color: '#b8791f' }, beard: null }));
    for (const d of ['down', 'right', 'up']) cells.push(a.frame(d, 'idle', 0));
  }
  sheet('opt-hair-hat', cells, 3 * 4, 4);
}

// 3. skins + random configs
{
  const cells = [];
  for (const sk of ['tone1', 'tone2', 'tone3', 'tone4', 'tone5']) cells.push(createAvatar(cfgWith({ skin: sk, hat: null })).frame('down', 'idle', 0));
  let seed = 7;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  const col = () => '#' + [0, 0, 0].map(() => Math.floor(rnd() * 200 + 30).toString(16).padStart(2, '0')).join('');
  const piece = (slot) => { const it = pick(CATALOG[slot]); return it ? { id: it.id, colors: Object.fromEntries(it.colors.map((c) => [c.key, col()])), custom: {} } : null; };
  for (let i = 0; i < 3; i++) {
    const hair = pick(CATALOG.hair), eyes = pick(CATALOG.eyes), beard = rnd() < 0.5 ? pick(CATALOG.beard) : null;
    const cfg = {
      skin: pick(['tone1', 'tone2', 'tone3', 'tone4', 'tone5']),
      eyes: { id: eyes.id, color: col() }, hair: { id: hair.id, color: col() }, beard: beard ? { id: beard.id, color: col() } : null,
      hat: rnd() < 0.5 ? piece('hat') : null, top: piece('top'), bottom: piece('bottom'), shoes: piece('shoes'),
      accessories: rnd() < 0.5 ? [piece('accessory')] : [],
    };
    const a = createAvatar(cfg);
    for (const d of ['down', 'right', 'up']) cells.push(a.frame(d, 'idle', 0));
    cells.push(a.frame('down', 'walk', 1));
  }
  sheet('char-random', cells, 5, 5);
}
console.log('catalog:', Object.fromEntries(Object.entries(CATALOG).map(([k, v]) => [k, v.length])));
if (CATALOG_ERRORS.length) console.log('errors:', CATALOG_ERRORS);
