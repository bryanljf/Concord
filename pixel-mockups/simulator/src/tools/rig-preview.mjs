// Geometry check: draws a flat placeholder body from the rig for every dir × pose × frame.
// node src/tools/rig-preview.mjs → rig-preview.png
import { createBuffer, fill, line, ellipse, outlineSilhouette, blit, flipX } from '../gfx/draw.js';
import { pose, POSES, FRAME } from '../character/rig.js';
import { writePng } from './png.mjs';

const SK = '#e3b48b', SKD = '#c48b66', SH = '#2ba5b6', PA = '#2c2c38', SO = '#f0f0f4', EY = '#120c14', HA = '#4e301d';

export function placeholder(dir, poseName, f) {
  const p = pose(dir, poseName, f);
  const b = createBuffer(FRAME.w, FRAME.h);
  const drawArm = (a) => { for (let k = 0; k < a.width; k++) line(b, a.shoulder.x + k, a.shoulder.y, a.hand.x + k, a.hand.y, k ? SH : SK); fill(b, a.hand.x, a.hand.y, 2, 2, SK); };
  p.arms.filter((a) => !a.front).forEach(drawArm);
  p.legs.forEach((l) => fill(b, l.x, l.y, l.w, l.h, PA));
  p.feet.forEach((ft) => fill(b, ft.x, ft.y, ft.w, ft.h, SO));
  fill(b, p.torso.x, p.torso.y, p.torso.w, p.torso.h, SH);
  p.arms.filter((a) => a.front).forEach(drawArm);
  const h = p.head;
  fill(b, h.x + 1, h.y, h.w - 2, h.h, SK);
  fill(b, h.x, h.y + 1, h.w, h.h - 2, SK);
  fill(b, h.x + 1, h.y, h.w - 2, 4, HA);
  p.eyes.forEach((e) => fill(b, e.x + 1, e.y, 1, 2, EY));
  if (p.dir === 'up') fill(b, h.x, h.y, h.w, h.h - 2, HA);
  if (p.mouth) fill(b, p.mouth.x, p.mouth.y, p.mouth.w, 1, SKD);
  outlineSilhouette(b);
  return p.mirrored ? flipX(b) : b;
}

if (process.argv[1]?.endsWith('rig-preview.mjs')) {
  const dirs = ['down', 'up', 'right', 'left'];
  const cells = [];
  for (const d of dirs) for (const [ps, n] of Object.entries(POSES)) for (let f = 0; f < n; f++) cells.push([d, ps, f]);
  const perRow = 9;
  const rows = dirs.length;
  const sheet = createBuffer(perRow * 28, rows * 40);
  cells.forEach(([d, ps, f], k) => {
    const row = dirs.indexOf(d), col = k % perRow;
    ellipse(sheet, col * 28 + 14, row * 40 + 37, 6, 1, [0, 0, 0, 60]);
    blit(sheet, placeholder(d, ps, f), col * 28 + 2, row * 40 + 2);
  });
  writePng(process.argv[2] ?? 'rig-preview.png', sheet, 5, [200, 230]);
  console.log('wrote rig preview');
}
