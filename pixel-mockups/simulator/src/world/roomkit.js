// Shared room-building kit: walls, floors, side caps, doorways and the wall speaker every room has.
// FROZEN conventions (see CONTRACT.md): back wall = top 96 px; side caps 8 px; bottom cap 8 px.
import { INK, SHADOW, block, createBuffer, createRand, dither, dot, ellipse, fill, hline, rectOutline, tone, vline } from '../gfx/draw.js';
import { RAMPS } from '../gfx/palette.js';

export const TILE = 32;
export const WALL_H = 96; // back wall face height
export const CAP = 8;     // side / bottom wall cap thickness

const WALL_STYLES = {
  paint: { wall: RAMPS.wall, wain: RAMPS.wain },
  tile: { wall: RAMPS.tile, wain: RAMPS.steel },
  brick: { wall: RAMPS.terracotta, wain: RAMPS.wain },
  dark: { wall: RAMPS.metal, wain: RAMPS.neonPurple },
  green: { wall: [[70, 92, 64, 255], [88, 114, 80, 255], [106, 135, 96, 255], [124, 153, 112, 255], [146, 172, 132, 255]], wain: RAMPS.wain },
};

/**
 * Back wall across the room's top WALL_H px: crown, textured face, picture rail, wainscot panels,
 * baseboard and the floor's contact shadow. `door` = { x, w } cuts a doorway (walkable; frame drawn).
 * Styles: 'paint' | 'tile' | 'brick' | 'dark' | 'green'.
 */
export function backWall(buf, { style = 'paint', door = null, seed = 1, x0 = 0, width = buf.width } = {}) {
  const s = WALL_STYLES[style] ?? WALL_STYLES.paint;
  const rand = createRand(seed);
  for (let y = 0; y < 88; y++)
    for (let x = x0; x < x0 + width; x++) {
      let c = dither(x, y, ((x * 7 + y * 13) % 17) / 40, tone(s.wall, 2), tone(s.wall, 3));
      if (style === 'tile') c = (x % 12 === 0 || y % 12 === 0) ? tone(s.wall, 1) : ((x + y) % 24 < 2 ? tone(s.wall, 4) : tone(s.wall, 3));
      if (style === 'brick') {
        const row = Math.floor(y / 6), off = row % 2 ? 6 : 0;
        c = y % 6 === 5 || (x + off) % 12 === 11 ? tone(s.wall, 0) : dither(x, y, rand() * 0.3, tone(s.wall, 2), tone(s.wall, 3));
      }
      dot(buf, x, y, c);
    }
  fill(buf, x0, 0, width, 6, tone(RAMPS.wain, 1)); hline(buf, x0, 6, width, tone(RAMPS.wain, 3)); hline(buf, x0, 7, width, INK);
  for (let y = 8; y < 14; y++) hline(buf, x0, y, width, [0, 0, 0, 40 - (y - 8) * 6]);
  hline(buf, x0, 59, width, INK);
  fill(buf, x0, 60, width, 3, tone(s.wain, 4)); hline(buf, x0, 63, width, tone(s.wain, 2));
  fill(buf, x0, 64, width, 24, tone(s.wain, 2));
  for (let x = x0 + 4; x < x0 + width - 30; x += 36) {
    fill(buf, x, 67, 30, 17, tone(s.wain, 1));
    hline(buf, x, 67, 30, tone(s.wain, 0)); vline(buf, x, 67, 17, tone(s.wain, 0));
    hline(buf, x + 1, 83, 29, tone(s.wain, 3)); vline(buf, x + 29, 68, 16, tone(s.wain, 3));
    fill(buf, x + 2, 69, 26, 13, tone(s.wain, 2));
  }
  hline(buf, x0, 88, width, INK);
  fill(buf, x0, 89, width, 6, tone(RAMPS.wain, 1)); hline(buf, x0, 89, width, tone(RAMPS.wain, 3)); hline(buf, x0, 95, width, INK);
  if (door) doorway(buf, door.x, door.w);
}

/** A doorway through the back wall: dark frame, open floor beyond (walkable). */
export function doorway(buf, x, w) {
  fill(buf, x, 8, w, 88, tone(RAMPS.floor, 1));
  for (let y = 8; y < 96; y += 8) hline(buf, x, y, w, tone(RAMPS.floor, 0));
  for (let y = 8; y < 40; y++) hline(buf, x, y, w, [0, 0, 0, 120 - (y - 8) * 3]);
  block(buf, x - 5, 4, 5, 92, RAMPS.cab);
  block(buf, x + w, 4, 5, 92, RAMPS.cab);
  block(buf, x - 5, 2, w + 10, 7, RAMPS.cab, { top: 3 });
}

/**
 * Floor fill. Styles: 'planks' (32x8 boards), 'tiles' (16 px ceramic), 'checker', 'concrete',
 * 'grass', 'dance' (base for an animated dance floor), 'carpet'. `ramp` overrides the color.
 */
export function floor(buf, x, y, w, h, { style = 'planks', ramp = null, seed = 5 } = {}) {
  const rand = createRand(seed);
  const r = (i) => tone(ramp ?? (style === 'tiles' || style === 'checker' ? RAMPS.tile : style === 'grass' ? RAMPS.grass : style === 'concrete' ? RAMPS.steel : style === 'dance' ? RAMPS.metal : style === 'carpet' ? RAMPS.rug : RAMPS.floor), i);
  if (style === 'planks') {
    for (let row = 0; row * 8 < h; row++) {
      const yy = y + row * 8;
      fill(buf, x, yy, w, Math.min(8, h - row * 8), row % 3 === 1 ? r(2) : r(3));
      hline(buf, x, yy, w, r(4));
      if (row * 8 + 7 < h) hline(buf, x, yy + 7, w, r(0));
      for (let xx = x + ((row * 37) % 64); xx < x + w; xx += 64) { vline(buf, xx, yy + 1, 6, r(0)); vline(buf, xx + 1, yy + 1, 6, r(4)); }
      for (let k = 0; k < w / 11; k++) hline(buf, x + Math.floor(rand() * w), yy + 2 + Math.floor(rand() * 4), 3 + Math.floor(rand() * 8), rand() > 0.5 ? r(1) : r(4));
    }
  } else if (style === 'tiles' || style === 'checker') {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const tx = Math.floor(i / 16), ty = Math.floor(j / 16);
      let c = style === 'checker' ? ((tx + ty) % 2 ? r(1) : r(4)) : r(3);
      if (i % 16 === 0 || j % 16 === 0) c = r(1);
      else if (i % 16 === 1 || j % 16 === 1) c = style === 'checker' ? c : r(4);
      dot(buf, x + i, y + j, c);
    }
  } else if (style === 'grass') {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(buf, x + i, y + j, dither(i, j, rand() * 0.5, r(2), r(3)));
    for (let k = 0; k < (w * h) / 40; k++) {
      const gx = x + Math.floor(rand() * w), gy = y + Math.floor(rand() * h);
      dot(buf, gx, gy, r(4)); dot(buf, gx, gy + 1, r(1)); dot(buf, gx + 1, gy - 1, r(4));
    }
  } else {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(buf, x + i, y + j, dither(i, j, ((i * 5 + j * 3) % 9) / 22, r(2), r(3)));
    if (style === 'dance') for (let j = 0; j < h; j += 16) for (let i = 0; i < w; i += 16) rectOutline(buf, x + i, y + j, 16, 16, r(0));
  }
  for (let k = 0; k < 8; k++) hline(buf, x, y + k, w, [0, 0, 0, 90 - k * 11]); // contact shadow
}

/** Side caps (left/right, full height) and the bottom cap with an optional doorway gap. */
export function caps(buf, { bottomDoor = null, bottom = true, left = true, right = true } = {}) {
  const w = buf.width, h = buf.height;
  const cap = (x, y, cw, ch) => { fill(buf, x, y, cw, ch, tone(RAMPS.wain, 1)); fill(buf, x + 1, y + 1, cw - 2, 2, tone(RAMPS.wain, 3)); rectOutline(buf, x, y, cw, ch); };
  if (left) cap(0, 0, CAP, h);
  if (right) cap(w - CAP, 0, CAP, h);
  if (bottom) {
    if (bottomDoor) {
      cap(0, h - CAP, bottomDoor.x, CAP);
      cap(bottomDoor.x + bottomDoor.w, h - CAP, w - bottomDoor.x - bottomDoor.w, CAP);
    } else cap(0, h - CAP, w, CAP);
  }
}

/** Solids for the standard shell: back wall face, side caps, bottom cap (minus door gaps). */
export function shellSolids(w, h, { bottomDoor = null, topDoor = null, bottom = true, backWall: hasWall = true } = {}) {
  const s = [{ x: 0, y: 0, w: CAP, h }, { x: w - CAP, y: 0, w: CAP, h }];
  if (hasWall) {
    if (topDoor) {
      s.push({ x: 0, y: 0, w: topDoor.x, h: WALL_H });
      s.push({ x: topDoor.x + topDoor.w, y: 0, w: w - topDoor.x - topDoor.w, h: WALL_H });
    } else s.push({ x: 0, y: 0, w, h: WALL_H });
  }
  if (bottom) {
    if (bottomDoor) {
      s.push({ x: 0, y: h - CAP, w: bottomDoor.x, h: CAP });
      s.push({ x: bottomDoor.x + bottomDoor.w, y: h - CAP, w: w - bottomDoor.x - bottomDoor.w, h: CAP });
    } else s.push({ x: 0, y: h - CAP, w, h: CAP });
  }
  return s;
}

/** The small wall speaker every room has (12x16): muted by default; click/E toggles it. */
export function speakerSprite({ on = false } = {}) {
  const b = createBuffer(12, 16);
  block(b, 0, 0, 12, 16, RAMPS.metal);
  for (let y = 3; y < 13; y += 2) for (let x = 3; x < 10; x += 2) dot(b, x, y, tone(RAMPS.metal, 1));
  ellipse(b, 6, 6, 3, 3, tone(RAMPS.metal, 0));
  ellipse(b, 5, 5, 1, 1, tone(RAMPS.metal, 4));
  dot(b, 9, 13, on ? [89, 211, 107, 255] : [232, 67, 75, 255]); // status LED
  return b;
}
/** A speaker prop at room-local (x, y), mounted on the back wall (y ≈ 30–60). */
export function speakerProp(id, x, y) {
  return {
    id, x, y, sprite: speakerSprite(), sortY: 96, speaker: true,
    interact: { label: 'Ligar/desligar a caixa de som', action: 'speaker:toggle', x: x - 4, y: y - 4, w: 20, h: 24, radius: 80 },
  };
}

/** Soft elliptical ground shadow. */
export const groundShadow = (buf, cx, cy, rx, ry = 2) => ellipse(buf, cx, cy, rx, ry, SHADOW);
