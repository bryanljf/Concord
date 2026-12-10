// Fallback avatar used when src/character/avatar.js is missing or fails: a flat body drawn from the
// frozen rig (same logic as src/tools/rig-preview.mjs, copied so the engine never imports a tool).
import { createBuffer, fill, line, outlineSilhouette, flipX } from '../gfx/draw.js';
import { pose, FRAME } from '../character/rig.js';

const SK = '#e3b48b', SKD = '#c48b66', SH = '#2ba5b6', PA = '#2c2c38', SO = '#f0f0f4', EY = '#120c14', HA = '#4e301d';

function draw(dir, poseName, f) {
  const p = pose(dir, poseName, f);
  const b = createBuffer(FRAME.w, FRAME.h);
  const drawArm = (a) => {
    for (let k = 0; k < a.width; k++) line(b, a.shoulder.x + k, a.shoulder.y, a.hand.x + k, a.hand.y, k ? SH : SK);
    fill(b, a.hand.x, a.hand.y, 2, 2, SK);
  };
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

export function createPlaceholderAvatar(config = {}) {
  const cache = new Map();
  return {
    config,
    placeholder: true,
    setConfig(c) { this.config = c; },
    setEffect() {},
    setHeld() {},
    frame(dir, poseName, f = 0) {
      const key = `${dir}/${poseName}/${f}`;
      let b = cache.get(key);
      if (!b) { b = draw(dir, poseName, f); cache.set(key, b); }
      return b;
    },
  };
}
