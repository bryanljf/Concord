// node src/tools/preview-core2-faces.mjs [outDir] — skins, eyes (+stoned), brows, face traits, beards.
import { mkdirSync } from 'node:fs';
import { createBuffer, blit } from '../gfx/draw.js';
import { createAvatar, DEFAULT_CONFIG, CATALOG, CATALOG_ERRORS } from '../character/avatar.js';
import { writePng } from './png.mjs';

const out = process.argv[2] ?? 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim2';
mkdirSync(out, { recursive: true });
const BG = [200, 230];
const base = () => ({ ...structuredClone(DEFAULT_CONFIG), hat: null, hair: { id: 'raspado', color: '#d9a441' }, beard: null });

function headCrop(buf) { const o = createBuffer(24, 20); for (let y = 0; y < 20; y++) for (let x = 0; x < 24; x++) for (let k = 0; k < 4; k++) o.data[(y * 24 + x) * 4 + k] = buf.data[((y + 2) * buf.width + x) * 4 + k]; return o; }
function sheet(name, cells, perRow, scale = 4, crop = false) {
  if (crop) cells = cells.map(headCrop);
  const cw = 26, ch = crop ? 22 : 38;
  const rows = Math.ceil(cells.length / perRow);
  const s = createBuffer(perRow * cw, rows * ch);
  cells.forEach((buf, k) => blit(s, buf, (k % perRow) * cw + 1, Math.floor(k / perRow) * ch + 1));
  writePng(`${out}/${name}.png`, s, scale, BG);
}
const views = (cfg, effects = {}) => {
  const a = createAvatar(cfg);
  for (const [k, v] of Object.entries(effects)) a.setEffect(k, v);
  return ['down', 'right', 'up'].map((d) => a.frame(d, 'idle', 0));
};
const down = (cfg) => createAvatar(cfg).frame('down', 'idle', 0);
const tag = (slot, id) => CATALOG[slot].find((i) => i.id === id)?.name;

// skins
sheet('skins', CATALOG.skin.flatMap((s) => views({ ...base(), skin: s.id, face: [{ id: 'sardas', colors: {} }] })), 6, 4);
// eyes (+ stoned), down/right
{
  const cells = [];
  for (const it of CATALOG.eyes) {
    const cfg = { ...base(), eyes: { id: it.id, color: '#2a7a4a', color2: '#3a7bc8' } };
    cells.push(...views(cfg).slice(0, 2), ...views(cfg, { stoned: true }).slice(0, 2));
  }
  sheet('eyes', cells, 8, 8, true);
  sheet('eyes-close', CATALOG.eyes.map((it) => down({ ...base(), eyes: { id: it.id, color: '#2a7a4a', color2: '#3a7bc8' } })), 9, 10, true);
}
// brows
sheet('brows', CATALOG.brows.flatMap((it) => views({ ...base(), brows: { id: it.id, color: '#2a160e' } }).slice(0, 2)), 8, 8, true);
sheet('brows-hat', CATALOG.brows.map((it) => down({ ...structuredClone(DEFAULT_CONFIG), brows: { id: it.id, color: '#2a160e' } })), 9, 5);
// face traits
sheet('face', CATALOG.face.flatMap((it) => views({ ...base(), face: [{ id: it.id, colors: {} }] }).slice(0, 2)), 8, 8, true);
sheet('face-fem', CATALOG.face.map((it) => down({ ...base(), skin: 'tone7', hair: { id: 'raspado', color: '#b8791f' }, eyes: { id: 'redondos', color: '#3a7bc8' }, brows: { id: 'finas', color: '#6a4a22' }, face: [{ id: it.id, colors: {} }] })), 7, 10, true);
sheet('face-dark', CATALOG.face.map((it) => down({ ...base(), skin: 'tone11', face: [{ id: it.id, colors: {} }] })), 7, 10, true);
// beards
sheet('beards', CATALOG.beard.flatMap((it) => views({ ...base(), beard: { id: it.id, color: it.colors[0].default } })), 9, 5);
// 1x
sheet('onex', [down(DEFAULT_CONFIG), ...views({ ...base(), eyes: { id: 'grandes', color: '#2a7a4a' }, face: [{ id: 'blush', colors: {} }, { id: 'batom', colors: {} }, { id: 'sombra', colors: {} }, { id: 'gatinho', colors: {} }] })], 4, 1);

console.log('catalog:', Object.fromEntries(Object.entries(CATALOG).map(([k, v]) => [k, v.length])));
if (CATALOG_ERRORS.length) console.log('CATALOG_ERRORS:', CATALOG_ERRORS);
