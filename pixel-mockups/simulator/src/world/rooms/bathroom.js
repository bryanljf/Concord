// Banheiro (288x224): tile wall, checker floor, vanity with the big mirror (opens the avatar editor),
// toilet, shower stall with a curtain, towel rack, cabinet, bath mats, a plant and the wall speaker.
import { INK, block, createBuffer, createRand, dot, ellipse, fill, foliage, hline, light, rectOutline, tone, vline } from '../../gfx/draw.js';
import { RAMPS } from '../../gfx/palette.js';
import { backWall, caps, floor, shellSolids, speakerProp } from '../roomkit.js';

const W = 288, H = 224;
const DOOR = { x: 112, w: 64 };
const R = RAMPS;
const T = (ramp, i) => tone(ramp, i);
const make = (w, h, fn) => { const b = createBuffer(w, h); fn(b); return b; };
const FOAM = [
  [34, 82, 98, 255], [52, 118, 138, 255], [76, 152, 170, 255], [112, 188, 200, 255], [190, 232, 236, 255],
]; // towels / mats (teal)
const SAGE = [[44, 66, 52, 255], [66, 96, 74, 255], [92, 128, 98, 255], [126, 164, 126, 255], [168, 200, 156, 255]];
const ROSE = [[120, 80, 90, 255], [150, 100, 112, 255], [180, 124, 136, 255], [204, 148, 158, 255], [226, 176, 184, 255]];
const PORC = [[120, 130, 140, 255], [168, 178, 186, 255], [208, 216, 222, 255], [236, 241, 244, 255], [255, 255, 255, 255]];

// ---------------------------------------------------------------------------------------------
function mirrorSprite(frame, frames) {
  const w = 48, h = 44;
  return make(w, h, (b) => {
    block(b, 0, 0, w, h, R.cab, { top: 0 });
    fill(b, 3, 3, w - 6, h - 6, T(R.cab, 0));
    for (let y = 4; y < h - 4; y++) {
      const t = (y - 4) / (h - 8);
      hline(b, 4, y, w - 8, [Math.round(176 - t * 34), Math.round(214 - t * 30), Math.round(228 - t * 26), 255]);
    }
    // faint reflection of the room: pale doorway and a lamp-ish blob
    fill(b, 28, 12, 10, 26, [190, 226, 236, 255]);
    rectOutline(b, 28, 12, 10, 26, [150, 190, 206, 255]);
    ellipse(b, 12, 15, 3, 3, [214, 238, 240, 255]);
    // diagonal shimmer sweep
    const sweep = (frame / frames) * (w + h + 24) - 12;
    for (let y = 4; y < h - 4; y++)
      for (let x = 4; x < w - 4; x++) {
        const d = x + y - sweep;
        if (d >= 0 && d < 3) dot(b, x, y, [255, 255, 255, 140]);
        else if (d >= 4 && d < 5) dot(b, x, y, [255, 255, 255, 70]);
      }
    hline(b, 5, 5, 9, [255, 255, 255, 200]); vline(b, 5, 5, 6, [255, 255, 255, 200]);
    hline(b, 4, h - 5, w - 8, [96, 140, 160, 255]); vline(b, w - 5, 4, h - 8, [112, 156, 176, 255]);
    rectOutline(b, 3, 3, w - 6, h - 6, INK);
    rectOutline(b, 0, 0, w, h, INK);
  });
}

function vanitySprite() {
  const w = 64, h = 46;
  return make(w, h, (b) => {
    block(b, 3, 12, w - 6, h - 12, R.cab);
    for (const dx of [4, 33]) {
      fill(b, dx, 16, 26, h - 20, T(R.cab, 2));
      rectOutline(b, dx, 16, 26, h - 20, T(R.cab, 0));
      hline(b, dx + 1, 17, 24, T(R.cab, 3)); vline(b, dx + 1, 17, h - 22, T(R.cab, 3));
      fill(b, dx + 5, 22, 16, h - 32, T(R.cab, 1));
      rectOutline(b, dx + 5, 22, 16, h - 32, T(R.cab, 0));
      hline(b, dx + 6, 23, 14, T(R.cab, 3));
    }
    for (const x of [26, 36]) { fill(b, x, 26, 2, 5, T(R.steel, 3)); dot(b, x, 26, T(R.steel, 4)); }
    fill(b, 5, h - 3, 6, 3, INK); fill(b, w - 11, h - 3, 6, 3, INK);
    rectOutline(b, 3, 12, w - 6, h - 12, INK);
    // porcelain countertop + basin
    fill(b, 0, 7, w, 6, PORC[3]); hline(b, 0, 7, w, PORC[4]); hline(b, 0, 12, w, PORC[1]); rectOutline(b, 0, 6, w, 8, INK);
    ellipse(b, 32, 9, 12, 3, PORC[2]); ellipse(b, 32, 9, 10, 2, PORC[1]);
    ellipse(b, 31, 9, 8, 1, PORC[0]); dot(b, 32, 9, INK);
    // tap
    fill(b, 31, 1, 3, 5, T(R.steel, 3)); hline(b, 29, 1, 7, T(R.steel, 4)); vline(b, 33, 2, 4, T(R.steel, 1));
    rectOutline(b, 28, 0, 9, 3, INK); hline(b, 29, 1, 7, T(R.steel, 4));
    fill(b, 25, 4, 2, 3, T(R.steel, 2)); fill(b, 37, 4, 2, 3, T(R.steel, 2));
    // soap bottle + toothbrush cup
    fill(b, 51, 0, 4, 7, [226, 150, 80, 255]); vline(b, 51, 1, 6, [250, 190, 120, 255]); fill(b, 51, 0, 4, 2, T(R.steel, 4));
    rectOutline(b, 50, 0, 6, 8, INK);
    fill(b, 6, 2, 5, 5, T(R.glass, 3)); rectOutline(b, 5, 1, 7, 6, INK); vline(b, 7, 0, 2, [230, 90, 100, 255]); vline(b, 9, 0, 2, T(R.glass, 1));
  });
}

function toiletSprite() {
  const w = 28, h = 44;
  return make(w, h, (b) => {
    fill(b, 3, 0, 22, 15, PORC[2]); fill(b, 4, 1, 20, 3, PORC[4]); vline(b, 4, 1, 13, PORC[3]); hline(b, 3, 14, 22, PORC[0]);
    vline(b, 23, 4, 10, PORC[1]); rectOutline(b, 3, 0, 22, 15, INK);
    fill(b, 20, 1, 3, 2, T(R.steel, 3)); dot(b, 20, 1, T(R.steel, 4));
    fill(b, 2, 14, 24, 6, PORC[1]); rectOutline(b, 2, 14, 24, 7, INK);
    ellipse(b, 14, 22, 12, 6, INK);
    ellipse(b, 14, 22, 11, 5, PORC[3]); ellipse(b, 14, 23, 7, 3, PORC[0]); ellipse(b, 14, 23, 6, 2, [96, 150, 190, 255]);
    hline(b, 6, 19, 6, PORC[4]);
    fill(b, 4, 25, 20, 12, PORC[2]); fill(b, 4, 25, 3, 12, PORC[3]); fill(b, 20, 25, 4, 12, PORC[1]);
    hline(b, 4, 36, 20, PORC[0]);
    rectOutline(b, 3, 25, 22, 13, INK);
    fill(b, 8, 38, 12, 5, PORC[1]); fill(b, 8, 38, 3, 5, PORC[2]); rectOutline(b, 7, 38, 14, 6, INK);
  });
}

function cabinetSprite() {
  const w = 36, h = 48;
  return make(w, h, (b) => {
    block(b, 0, 8, w, h - 8, R.cab, { top: 3 });
    for (let k = 0; k < 2; k++) {
      const x = 3 + k * 16;
      fill(b, x, 14, 14, 18, T(R.cab, 2)); rectOutline(b, x, 14, 14, 18, T(R.cab, 0));
      hline(b, x + 1, 15, 12, T(R.cab, 3)); vline(b, x + 1, 15, 16, T(R.cab, 3));
      fill(b, x + (k ? 2 : 10), 22, 2, 4, T(R.steel, 3));
    }
    fill(b, 3, 35, 30, 9, T(R.cab, 2)); rectOutline(b, 3, 35, 30, 9, T(R.cab, 0)); hline(b, 4, 36, 28, T(R.cab, 3));
    fill(b, 15, 39, 6, 2, T(R.steel, 3));
    fill(b, 2, h - 2, 4, 2, INK); fill(b, w - 6, h - 2, 4, 2, INK);
    // folded towels + a candle on top
    fill(b, 2, 2, 14, 6, FOAM[2]); hline(b, 2, 2, 14, FOAM[4]); hline(b, 2, 4, 14, FOAM[1]); hline(b, 2, 7, 14, FOAM[0]); rectOutline(b, 1, 1, 16, 8, INK);
    fill(b, 24, 3, 5, 5, T(R.pot, 3)); rectOutline(b, 23, 2, 7, 6, INK); dot(b, 26, 1, [255, 206, 90, 255]); dot(b, 26, 0, [255, 150, 60, 255]);
    rectOutline(b, 0, 8, w, h - 8, INK);
    hline(b, 1, 9, w - 2, T(R.cab, 4));
  });
}

function towelRackSprite() {
  const w = 36, h = 30;
  return make(w, h, (b) => {
    fill(b, 0, 0, 3, 4, T(R.steel, 2)); fill(b, w - 3, 0, 3, 4, T(R.steel, 2));
    hline(b, 0, 3, w, T(R.steel, 4)); hline(b, 0, 4, w, T(R.steel, 1)); hline(b, 0, 5, w, INK);
    fill(b, 4, 4, 17, 24, FOAM[2]); fill(b, 4, 4, 17, 3, FOAM[3]);
    vline(b, 4, 4, 24, FOAM[3]); vline(b, 20, 6, 22, FOAM[1]);
    for (let x = 5; x < 20; x += 2) vline(b, x, 24, 4, x % 4 === 1 ? FOAM[1] : [226, 232, 235, 255]);
    hline(b, 4, 22, 17, FOAM[4]); hline(b, 4, 23, 17, FOAM[1]);
    rectOutline(b, 4, 4, 17, 24, INK);
    fill(b, 24, 4, 9, 14, [236, 224, 196, 255]); vline(b, 24, 4, 14, [250, 242, 222, 255]); vline(b, 32, 5, 13, [200, 186, 158, 255]);
    hline(b, 24, 15, 9, [214, 120, 120, 255]); rectOutline(b, 24, 4, 9, 14, INK);
  });
}

function showerSprite() {
  const w = 62, h = 80;
  return make(w, h, (b) => {
    fill(b, 3, 3, w - 6, h - 12, T(R.tile, 3));
    for (let y = 3; y < h - 9; y++) for (let x = 3; x < w - 3; x++) if ((x - 3) % 8 === 0 || (y - 3) % 8 === 0) dot(b, x, y, T(R.tile, 1));
    for (let y = 3; y < 28; y++) hline(b, 3, y, w - 6, [255, 255, 255, 18]);
    // tray
    fill(b, 1, h - 12, w - 2, 12, T(R.steel, 3)); hline(b, 1, h - 12, w - 2, T(R.steel, 4)); hline(b, 1, h - 3, w - 2, T(R.steel, 1)); hline(b, 1, h - 2, w - 2, T(R.steel, 0));
    ellipse(b, 31, h - 8, 5, 1, T(R.steel, 1)); dot(b, 31, h - 8, INK);
    rectOutline(b, 0, h - 13, w, 13, INK);
    // posts + rail
    for (const x of [0, w - 3]) { fill(b, x, 0, 3, h - 12, T(R.steel, 2)); vline(b, x, 0, h - 12, T(R.steel, 4)); vline(b, x + 2, 0, h - 12, T(R.steel, 0)); }
    fill(b, 0, 0, w, 3, T(R.steel, 3)); hline(b, 0, 0, w, T(R.steel, 4)); hline(b, 0, 2, w, T(R.steel, 1));
    rectOutline(b, 0, 0, w, h - 12, INK);
    // shower head + faint spray
    fill(b, 44, 3, 2, 8, T(R.steel, 3)); ellipse(b, 45, 12, 5, 2, T(R.steel, 2)); hline(b, 41, 11, 8, T(R.steel, 4));
    rectOutline(b, 39, 10, 13, 5, INK);
    for (let k = 0; k < 7; k++) vline(b, 41 + k * 2, 17 + (k % 3) * 4, 8, [200, 235, 250, 60]);
    // glass door highlights (right half)
    fill(b, 32, 4, w - 35, h - 18, [210, 238, 250, 40]);
    for (let k = 0; k < 8; k++) dot(b, 36 + k * 2, 8 + k * 2, [255, 255, 255, 120]);
    vline(b, 34, 6, 20, [255, 255, 255, 90]);
    // curtain pulled to the left, hung from rings
    const cw = 30;
    for (let x = 4; x < 4 + cw; x++) {
      const fold = Math.floor((x - 4) / 5), off = (x - 4) % 5;
      const c = off === 0 || off === 4 ? T(R.curtain, 1) : off === 1 ? T(R.curtain, 3) : T(R.curtain, 2);
      const len = h - 20 + ((x + fold) % 2 === 0 ? 0 : 1);
      vline(b, x, 4, len, c);
      if (off === 2) for (let y = 14; y < len; y += 11) dot(b, x, 4 + y, T(R.curtain, 4));
    }
    hline(b, 4, h - 17, cw, T(R.curtain, 0));
    vline(b, 3, 4, h - 19, INK); vline(b, 4 + cw, 4, h - 19, INK); hline(b, 4, h - 16, cw, INK);
    for (let x = 6; x < 4 + cw; x += 5) { dot(b, x, 2, T(R.steel, 4)); dot(b, x, 3, T(R.steel, 4)); }
    // rubber duck on the tray
    fill(b, 46, h - 15, 5, 3, [250, 214, 70, 255]); dot(b, 50, h - 17, [250, 214, 70, 255]); dot(b, 51, h - 16, [240, 120, 40, 255]);
    hline(b, 46, h - 12, 5, INK);
  });
}

function plantSprite() {
  const w = 30, h = 44;
  return make(w, h, (b) => {
    const rand = createRand(77);
    foliage(b, 15, 17, 9, R.leaf, rand);
    foliage(b, 8, 22, 6, R.leaf, rand);
    foliage(b, 22, 22, 6, R.leaf, rand);
    foliage(b, 15, 10, 5, R.leaf, rand);
    vline(b, 15, 24, 4, T(R.leaf, 0));
    block(b, 7, 28, 16, 15, SAGE, { top: 3 });
    hline(b, 6, 28, 18, T(SAGE, 4)); rectOutline(b, 6, 27, 18, 4, INK);
  });
}

// ---------------------------------------------------------------------------------------------
function mat(b, x, y, w, h, ramp) {
  fill(b, x, y, w, h, T(ramp, 2));
  hline(b, x, y, w, T(ramp, 3)); hline(b, x, y + h - 1, w, T(ramp, 1));
  for (let i = x + 2; i < x + w - 1; i += 3) vline(b, i, y + 2, h - 4, T(ramp, 3));
  for (let i = x; i < x + w; i += 2) { dot(b, i, y - 1, T(ramp, 1)); dot(b, i, y + h, T(ramp, 1)); }
  rectOutline(b, x, y, w, h, T(ramp, 0));
}

function background() {
  const b = createBuffer(W, H);
  floor(b, 8, 96, W - 16, H - 96 - 8, { style: 'checker' });
  backWall(b, { style: 'tile', door: DOOR, seed: 9 });
  caps(b, {});
  light(b, (x, y) => { const d = Math.hypot((x - 144) / 120, (y - 150) / 70); return d < 1 ? (1 - d) * 0.9 : 0; }, '#fff6d8', 0.22);
  mat(b, 40, 106, 52, 14, FOAM);
  mat(b, 18, 202, 58, 10, SAGE);
  mat(b, 190, 106, 30, 12, ROSE);
  ellipse(b, 150, 176, 6, 3, T(R.steel, 1)); ellipse(b, 150, 176, 5, 2, T(R.steel, 2)); // floor drain
  for (let k = -3; k <= 3; k += 2) dot(b, 150 + k, 176, INK);
  return b;
}

export default {
  id: 'bathroom',
  name: 'Banheiro',
  build() {
    const frames = 8;
    const mirrorFrames = Array.from({ length: frames }, (_, i) => mirrorSprite(i, frames));
    const props = [
      { id: 'mirror', x: 36, y: 12, sprite: mirrorFrames[0], frames: mirrorFrames, fps: 3, sortY: 96,
        interact: { label: 'Mirar-se no espelho (editar personagem)', action: 'mirror:edit', x: 28, y: 12, w: 64, h: 90, radius: 30 } },
      { id: 'vanity', x: 28, y: 52, sprite: vanitySprite(), sortY: 98, solid: { x: 28, y: 76, w: 64, h: 24 } },
      { id: 'toilet', x: 190, y: 52, sprite: toiletSprite(), sortY: 98, solid: { x: 192, y: 76, w: 24, h: 22 } },
      { id: 'cabinet', x: 232, y: 50, sprite: cabinetSprite(), sortY: 98, solid: { x: 232, y: 76, w: 36, h: 22 } },
      { id: 'towels', x: 232, y: 20, sprite: towelRackSprite(), sortY: 96 },
      { id: 'shower', x: 14, y: 124, sprite: showerSprite(), sortY: 204, solid: { x: 14, y: 164, w: 62, h: 40 } },
      { id: 'plant', x: 248, y: 172, sprite: plantSprite(), sortY: 212, solid: { x: 252, y: 196, w: 22, h: 14 } },
      speakerProp('speaker', 140 + 60, 30),
    ];
    const solids = [...shellSolids(W, H, { topDoor: DOOR }), ...props.filter((p) => p.solid).map((p) => p.solid)];
    return { size: { w: W, h: H }, background: background(), props, solids };
  },
  install(game) {
    game.interactions.on('mirror:edit', async () => {
      const { openEditor } = await import('../../ui/editor.js');
      openEditor(game);
    });
  },
  update() {},
};
