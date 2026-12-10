// node src/tools/preview-char3-effects.mjs [outDir] — effects sheet (down+right, 1x and zoomed).
import { mkdirSync } from 'node:fs';
import { createBuffer, blit } from '../gfx/draw.js';
import { createAvatar, DEFAULT_CONFIG } from '../character/avatar.js';
import { writePng } from './png.mjs';
const out = process.argv[2] ?? 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim3';
mkdirSync(out, { recursive: true });
const BG = [200, 230];
const ROWS = [
  { skin: 'tone1', eyes: 'redondos', c: '#2a7a4a' },
  { skin: 'tone10', eyes: 'amendoados', c: '#3a2a1a' },
  { skin: 'tone5', eyes: 'grandes', c: '#5a3820' },
  { skin: 'tone7', eyes: 'cilios', c: '#3a7bc8' },
  { skin: 'tone9', eyes: 'semicerrados', c: '#5a3820' },
  { skin: 'tone3', eyes: 'finos', c: '#5a3820' },
  { skin: 'tone6', eyes: 'sonolentos', c: '#2a7a4a' },
  { skin: 'tone4', eyes: 'brilhantes', c: '#5a3820' },
  { skin: 'tone8', eyes: 'heterocromia', c: '#2a7a4a' },
];
const COMBOS = [[], ['stoned'], ['drunk'], ['wired'], ['sick'], ['stoned', 'drunk'], ['drunk', 'sick'], ['stoned', 'wired']];
function crop(buf) { const o = createBuffer(24, 20); for (let y = 0; y < 20; y++) for (let x = 0; x < 24; x++) for (let k = 0; k < 4; k++) o.data[(y * 24 + x) * 4 + k] = buf.data[((y + 2) * buf.width + x) * 4 + k]; return o; }
function sheet(name, rows, scale, doCrop) {
  const cw = 26, ch = doCrop ? 22 : 38;
  const cols = COMBOS.length * 2;
  const s = createBuffer(cols * cw, rows.length * ch);
  rows.forEach((r, ri) => COMBOS.forEach((fx, ci) => {
    const cfg = { ...structuredClone(DEFAULT_CONFIG), hat: null, hair: { id: 'raspado', color: '#6a4a2a' }, beard: null, skin: r.skin, eyes: { id: r.eyes, color: r.c, color2: '#3a7bc8' } };
    const a = createAvatar(cfg);
    for (const e of fx) a.setEffect(e, true);
    ['down', 'right'].forEach((d, di) => { let f = a.frame(d, 'idle', 0); if (doCrop) f = crop(f); blit(s, f, (ci * 2 + di) * cw + 1, ri * ch + 1); });
  }));
  writePng(`${out}/${name}.png`, s, scale, BG);
}
sheet('effects-1x', ROWS, 1, false);
sheet('effects-3x', ROWS, 3, false);
sheet('effects-zoom', ROWS, 6, true);
