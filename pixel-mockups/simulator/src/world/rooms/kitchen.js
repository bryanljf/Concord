// Cozinha (384x320): sage wall with cream subway-tile backsplash, wooden counters with sink, stove with
// range hood, microwave, coffee machine, hanging pans, a big double-door fridge (opens the drinks panel),
// a dining table with four seats, fruit bowl, little window, plants and the wall speaker.
import {
  INK, block, createBuffer, createRand, dither, dot, ellipse, fill, foliage, hline, light, line, rectOutline, tone, vline, SHADOW,
} from '../../gfx/draw.js';
import { RAMPS, rampFrom } from '../../gfx/palette.js';
import { backWall, caps, floor, shellSolids, speakerProp } from '../roomkit.js';
import { openFridge } from '../../ui/fridgePanel.js';
import { drawLightPatch, drawWindowFrame, drawWindowView, makeLightPatch } from '../props/window.js';

const W = 384, H = 320;
const DOOR = { x: 160, w: 64 };

const R = {
  ...RAMPS,
  tileWall: RAMPS.frame,
  red: rampFrom('#c8433a'),
  apple: rampFrom('#d63a32'),
  orange: rampFrom('#f08a24'),
  banana: rampFrom('#f2cf4a'),
  pear: rampFrom('#8cb83a'),
  bowl: rampFrom('#3f7f9a'),
  chair: rampFrom('#b5573a'),
  pink: rampFrom('#e07aa6'),
};
const WHITE = [255, 255, 255, 255];
const hexc = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16), 255];
const GOLD = hexc('#e9b25a');
const WIN = { x: 86, y: 14 }; // the shared window (props/window.js)
const LIGHT = makeLightPatch(WIN.x, 112, 110, 0.4); // daylight on the floor, drawn live (dimmer in rain)

const shadow = (buf, cx, cy, rx, ry = 2) => ellipse(buf, cx, cy, rx, ry, SHADOW);

// ------------------------------------------------------------------------------------------------
function subwayTiles(buf, x0, y0, x1, y1) {
  const T = R.tileWall;
  for (let y = y0; y < y1; y++)
    for (let x = x0; x < x1; x++) {
      const row = Math.floor((y - y0) / 5), off = row % 2 ? 5 : 0;
      const gx = (x - x0 + off) % 10, gy = (y - y0) % 5;
      let c = dither(x, y, ((x * 3 + y * 5) % 11) / 30, tone(T, 3), tone(T, 4));
      if (gy === 4 || gx === 9) c = tone(T, 1);
      else if (gy === 0) c = tone(T, 4);
      dot(buf, x, y, c);
    }
  // trim along the top and a shadow under it
  fill(buf, x0, y0 - 3, x1 - x0, 3, tone(R.wain, 3)); hline(buf, x0, y0 - 4, x1 - x0, INK); hline(buf, x0, y0, x1 - x0, INK);
  for (let k = 1; k < 6; k++) hline(buf, x0, y0 + k, x1 - x0, [0, 0, 0, 44 - k * 7]);
}

function counter(buf, x0, x1) {
  const w = x1 - x0;
  // top surface (stone), seen from above-front
  fill(buf, x0, 78, w, 13, tone(R.frame, 3));
  for (let x = x0; x < x1; x++) for (let y = 78; y < 91; y++) if (((x * 5 + y * 11) % 23) === 0) dot(buf, x, y, tone(R.frame, 2));
  hline(buf, x0, 78, w, tone(R.frame, 4)); hline(buf, x0, 79, w, tone(R.frame, 4));
  hline(buf, x0, 90, w, tone(R.frame, 1)); hline(buf, x0, 91, w, INK); hline(buf, x0, 77, w, INK);
  vline(buf, x0, 77, 15, INK); vline(buf, x1 - 1, 77, 15, INK);
  // cabinet front
  fill(buf, x0, 92, w, 20, tone(R.cab, 2));
  hline(buf, x0, 92, w, tone(R.cab, 4));
  // kick plate
  fill(buf, x0, 108, w, 4, tone(R.cab, 0));
  let doorX = x0 + 1;
  while (doorX < x1 - 2) {
    const dw = Math.min(28, x1 - 1 - doorX);
    if (dw < 10) break;
    fill(buf, doorX, 94, dw - 1, 14, tone(R.cab, 2));
    hline(buf, doorX, 94, dw - 1, tone(R.cab, 3)); vline(buf, doorX, 94, 14, tone(R.cab, 3));
    hline(buf, doorX, 107, dw - 1, tone(R.cab, 1)); vline(buf, doorX + dw - 2, 94, 14, tone(R.cab, 1));
    fill(buf, doorX + 3, 97, dw - 7, 8, tone(R.cab, 1));
    hline(buf, doorX + 3, 97, dw - 7, tone(R.cab, 0)); vline(buf, doorX + 3, 97, 8, tone(R.cab, 0));
    hline(buf, doorX + 4, 104, dw - 8, tone(R.cab, 3)); vline(buf, doorX + dw - 5, 98, 7, tone(R.cab, 3));
    fill(buf, doorX + dw - 7, 95, 2, 2, GOLD); dot(buf, doorX + dw - 7, 95, tone(R.lamp, 4));
    vline(buf, doorX + dw - 1, 93, 15, tone(R.cab, 0));
    doorX += dw;
  }
  hline(buf, x0, 112, w, INK); vline(buf, x0, 92, 20, INK); vline(buf, x1 - 1, 92, 20, INK);
  fill(buf, x0, 113, w, 4, [0, 0, 0, 80]); fill(buf, x0, 117, w, 2, [0, 0, 0, 40]);
}

function stove(buf, x0) {
  const w = 48;
  // top: black enamel with 4 burners
  fill(buf, x0, 78, w, 13, tone(R.metal, 2));
  hline(buf, x0, 78, w, tone(R.metal, 4)); hline(buf, x0, 90, w, tone(R.metal, 0));
  for (const [cx, cy] of [[x0 + 12, 82], [x0 + 36, 82], [x0 + 12, 87], [x0 + 36, 87]]) {
    ellipse(buf, cx, cy, 6, 2, tone(R.metal, 0));
    ellipse(buf, cx, cy, 4, 1, tone(R.metal, 3));
    ellipse(buf, cx, cy, 2, 1, tone(R.metal, 0));
  }
  rectOutline(buf, x0, 77, w, 15);
  // front panel with knobs
  fill(buf, x0, 92, w, 20, tone(R.steel, 2));
  hline(buf, x0, 92, w, tone(R.steel, 4)); vline(buf, x0 + 1, 93, 18, tone(R.steel, 3)); vline(buf, x0 + w - 2, 93, 18, tone(R.steel, 1));
  for (let k = 0; k < 4; k++) {
    const kx = x0 + 7 + k * 11;
    ellipse(buf, kx, 95, 2, 2, tone(R.metal, 1)); dot(buf, kx - 1, 94, tone(R.metal, 4)); dot(buf, kx, 96, tone(R.red, 3));
  }
  // oven door: handle + window with a warm glow
  fill(buf, x0 + 5, 98, w - 10, 2, tone(R.metal, 2)); hline(buf, x0 + 5, 98, w - 10, tone(R.metal, 4));
  fill(buf, x0 + 5, 101, w - 10, 9, tone(R.metal, 0));
  fill(buf, x0 + 6, 102, w - 12, 7, hexc('#3a2a24'));
  fill(buf, x0 + 8, 105, w - 16, 3, hexc('#7a4a22'));
  fill(buf, x0 + 9, 106, w - 18, 1, hexc('#d9822f'));
  for (let k = 0; k < 6; k++) dot(buf, x0 + 8 + k, 103 - (k >> 1) * 0, [255, 255, 255, 40 - k * 5]);
  rectOutline(buf, x0, 92, w, 20);
  fill(buf, x0, 113, w, 4, [0, 0, 0, 80]);
  // pot on the back-left burner
  ellipse(buf, x0 + 12, 83, 7, 2, tone(R.metal, 0));
  fill(buf, x0 + 5, 70, 14, 13, tone(R.steel, 2));
  vline(buf, x0 + 6, 71, 11, tone(R.steel, 4)); vline(buf, x0 + 7, 71, 11, tone(R.steel, 3));
  vline(buf, x0 + 17, 71, 11, tone(R.steel, 1)); vline(buf, x0 + 18, 71, 11, tone(R.steel, 0));
  hline(buf, x0 + 5, 70, 14, tone(R.steel, 4)); hline(buf, x0 + 5, 81, 14, tone(R.steel, 0));
  rectOutline(buf, x0 + 5, 69, 14, 14);
  fill(buf, x0 + 2, 73, 3, 2, tone(R.metal, 2)); fill(buf, x0 + 19, 73, 3, 2, tone(R.metal, 2)); // handles
  rectOutline(buf, x0 + 2, 72, 3, 4); rectOutline(buf, x0 + 19, 72, 3, 4);
  hline(buf, x0 + 4, 68, 16, tone(R.steel, 2)); hline(buf, x0 + 4, 67, 16, INK); // lid
  dot(buf, x0 + 12, 66, tone(R.metal, 3)); dot(buf, x0 + 12, 65, INK);
  // pan on the front-right burner
  ellipse(buf, x0 + 36, 87, 8, 2, tone(R.metal, 1));
  ellipse(buf, x0 + 36, 86, 7, 2, tone(R.metal, 3));
  ellipse(buf, x0 + 35, 86, 4, 1, tone(R.metal, 0));
  fill(buf, x0 + 42, 85, 6, 2, tone(R.metal, 1)); rectOutline(buf, x0 + 42, 84, 7, 4);
}

function hood(buf, x0) {
  // chimney
  block(buf, x0 + 16, 8, 16, 18, R.steel);
  // canopy: trapezoid, wider at the bottom
  for (let y = 24; y < 46; y++) {
    const k = (y - 24) / 21;
    const hw = Math.round(11 + k * 12);
    const cx = x0 + 24;
    for (let x = cx - hw; x < cx + hw; x++) {
      const t = (x - (cx - hw)) / (2 * hw);
      const idx = t < 0.12 ? 4 : t < 0.35 ? 3 : t > 0.88 ? 0 : t > 0.65 ? 1 : 2;
      dot(buf, x, y, tone(R.steel, idx));
    }
    dot(buf, cx - hw - 1, y, INK); dot(buf, cx + hw, y, INK);
  }
  hline(buf, x0 + 12, 23, 24, INK); hline(buf, x0, 46, 48, INK);
  fill(buf, x0 + 1, 44, 46, 2, tone(R.steel, 1));
  fill(buf, x0 + 5, 45, 38, 1, hexc('#ffe9b0')); // work light
  for (let k = 0; k < 5; k++) hline(buf, x0 + 14 + k * 5, 33, 3, tone(R.steel, 1)); // grease filter slots
  dot(buf, x0 + 40, 40, tone(R.neonCyan, 3));
}

function microwave(buf, x, y) {
  const w = 34, h = 26;
  ellipse(buf, x + w / 2, y + h + 1, 17, 2, SHADOW);
  block(buf, x, y, w, h, R.steel);
  // window
  fill(buf, x + 3, y + 4, 20, 17, tone(R.metal, 0));
  fill(buf, x + 4, y + 5, 18, 15, hexc('#23303a'));
  for (let k = 0; k < 8; k++) { dot(buf, x + 5 + k, y + 6 + (k >> 1), [200, 220, 240, 70 - k * 6]); }
  fill(buf, x + 8, y + 15, 10, 4, hexc('#c8a36a')); ellipse(buf, x + 13, y + 15, 5, 1, hexc('#e6c88a')); // a plate inside
  rectOutline(buf, x + 3, y + 4, 20, 17, INK);
  // control panel
  fill(buf, x + 25, y + 4, 7, 17, tone(R.steel, 1));
  fill(buf, x + 26, y + 5, 5, 4, tone(R.metal, 0)); hline(buf, x + 27, y + 7, 3, hexc('#59d36b')); dot(buf, x + 27, y + 6, hexc('#59d36b')); dot(buf, x + 29, y + 6, hexc('#59d36b'));
  for (let j = 0; j < 3; j++) for (let i = 0; i < 2; i++) dot(buf, x + 26 + i * 3, y + 11 + j * 3, tone(R.metal, 2));
  dot(buf, x + 28, y + 19, tone(R.red, 3));
  vline(buf, x + 24, y + 4, 17, INK);
  hline(buf, x + 2, y + h - 1, 4, INK); hline(buf, x + w - 6, y + h - 1, 4, INK); // feet
}

function coffeeMachine(buf, x, y) {
  const w = 22, h = 30;
  ellipse(buf, x + w / 2, y + h + 1, 11, 2, SHADOW);
  block(buf, x, y, w, 6, R.metal);                     // head
  block(buf, x + 2, y + 6, w - 4, 4, R.metal);         // nozzle
  block(buf, x, y + 10, 4, 20, R.metal);               // column
  block(buf, x, y + h - 4, w, 4, R.metal);             // base
  // water tank (glass) on the back
  fill(buf, x + 14, y + 7, 7, 14, tone(R.glass, 3)); fill(buf, x + 14, y + 14, 7, 7, tone(R.glass, 1));
  vline(buf, x + 15, y + 8, 12, tone(R.glass, 4)); rectOutline(buf, x + 13, y + 6, 9, 16);
  // carafe with coffee
  fill(buf, x + 6, y + 15, 9, 11, tone(R.glass, 4)); fill(buf, x + 7, y + 20, 7, 6, hexc('#4a2a16'));
  hline(buf, x + 7, y + 20, 7, hexc('#7a4a26')); vline(buf, x + 7, y + 16, 9, [255, 255, 255, 140]);
  rectOutline(buf, x + 5, y + 14, 11, 13); hline(buf, x + 6, y + 13, 9, INK);
  dot(buf, x + 17, y + 3, tone(R.metal, 4)); // led spot (animated on top)
  dot(buf, x + 4, y + 3, tone(R.metal, 4)); dot(buf, x + 6, y + 3, tone(R.metal, 4));
}

function hangingPans(buf, x0, y0) {
  // rail
  fill(buf, x0, y0, 84, 2, tone(R.metal, 3)); rectOutline(buf, x0 - 1, y0 - 1, 86, 4);
  fill(buf, x0 - 2, y0 - 2, 3, 6, tone(R.metal, 2)); fill(buf, x0 + 83, y0 - 2, 3, 6, tone(R.metal, 2));
  const hook = (x, len) => { vline(buf, x, y0 + 2, len, tone(R.metal, 4)); dot(buf, x, y0 + 2 + len, tone(R.metal, 4)); };
  // frying pan
  hook(x0 + 8, 3);
  fill(buf, x0 + 7, y0 + 5, 3, 9, tone(R.cab, 1)); vline(buf, x0 + 7, y0 + 5, 9, tone(R.cab, 3)); rectOutline(buf, x0 + 6, y0 + 4, 5, 11);
  ellipse(buf, x0 + 8, y0 + 22, 8, 8, tone(R.metal, 1)); ellipse(buf, x0 + 8, y0 + 22, 6, 6, tone(R.metal, 2));
  ellipse(buf, x0 + 6, y0 + 20, 2, 2, tone(R.metal, 4)); dot(buf, x0 + 9, y0 + 25, tone(R.metal, 0));
  // saucepan
  hook(x0 + 28, 2);
  fill(buf, x0 + 20, y0 + 4, 16, 3, tone(R.steel, 2)); // handle bar
  block(buf, x0 + 21, y0 + 8, 14, 12, R.steel);
  hline(buf, x0 + 22, y0 + 10, 12, tone(R.steel, 4));
  // ladle + spatula
  hook(x0 + 46, 3);
  vline(buf, x0 + 46, y0 + 5, 14, tone(R.metal, 4)); vline(buf, x0 + 47, y0 + 5, 14, tone(R.metal, 2));
  ellipse(buf, x0 + 47, y0 + 22, 4, 3, tone(R.steel, 2)); ellipse(buf, x0 + 46, y0 + 21, 2, 1, tone(R.steel, 4)); rectOutline(buf, x0 + 42, y0 + 18, 10, 9, [0, 0, 0, 0]);
  hook(x0 + 60, 3);
  fill(buf, x0 + 59, y0 + 5, 2, 10, tone(R.wain, 3)); rectOutline(buf, x0 + 58, y0 + 4, 4, 12);
  fill(buf, x0 + 56, y0 + 16, 8, 7, tone(R.red, 2)); hline(buf, x0 + 56, y0 + 16, 8, tone(R.red, 4)); rectOutline(buf, x0 + 55, y0 + 15, 10, 9);
  for (let k = 0; k < 3; k++) vline(buf, x0 + 58 + k * 2, y0 + 19, 4, tone(R.red, 0));
  // whisk
  hook(x0 + 74, 3);
  fill(buf, x0 + 73, y0 + 5, 3, 7, tone(R.metal, 3)); rectOutline(buf, x0 + 72, y0 + 4, 5, 9);
  ellipse(buf, x0 + 74, y0 + 19, 4, 6, [0, 0, 0, 0]);
  for (const dx of [-3, -1, 1, 3]) line(buf, x0 + 74, y0 + 13, x0 + 74 + dx, y0 + 24, tone(R.steel, 3));
  line(buf, x0 + 71, y0 + 19, x0 + 77, y0 + 19, tone(R.steel, 2));
  // soft shadows behind the pans
  for (let k = 0; k < 20; k++) hline(buf, x0, y0 + 30 + k, 0, [0, 0, 0, 0]);
}

function sink(buf, x) {
  // basin on the countertop + gooseneck faucet
  fill(buf, x, 79, 32, 11, tone(R.steel, 2));
  fill(buf, x + 2, 80, 28, 9, tone(R.steel, 0));
  fill(buf, x + 3, 81, 26, 7, tone(R.steel, 1));
  for (let k = 0; k < 22; k++) dot(buf, x + 5 + k, 81, [255, 255, 255, 50 - (k >> 1) * 4]);
  ellipse(buf, x + 24, 85, 1, 1, tone(R.metal, 0)); // drain
  rectOutline(buf, x, 78, 32, 13);
  // faucet
  fill(buf, x + 14, 68, 4, 11, tone(R.steel, 3)); vline(buf, x + 14, 68, 11, tone(R.steel, 4)); vline(buf, x + 17, 68, 11, tone(R.steel, 1));
  fill(buf, x + 14, 66, 12, 3, tone(R.steel, 3)); hline(buf, x + 14, 66, 12, tone(R.steel, 4));
  fill(buf, x + 23, 69, 3, 3, tone(R.steel, 2));
  rectOutline(buf, x + 13, 65, 14, 5, [0, 0, 0, 0]);
  hline(buf, x + 13, 65, 14, INK); vline(buf, x + 13, 65, 14, INK); vline(buf, x + 18, 69, 10, INK); vline(buf, x + 26, 65, 8, INK); hline(buf, x + 23, 72, 4, INK);
  fill(buf, x + 11, 70, 2, 4, tone(R.red, 2)); fill(buf, x + 19, 70, 2, 4, tone(R.neonCyan, 2)); // taps
  rectOutline(buf, x + 10, 69, 4, 6); rectOutline(buf, x + 19, 69, 4, 6);
  // sponge + soap bottle
  fill(buf, x + 3, 82, 5, 3, tone(R.pear, 3)); fill(buf, x + 3, 82, 5, 1, tone(R.banana, 3));
  block(buf, x - 6, 70, 6, 12, R.neonPink); fill(buf, x - 5, 68, 4, 3, tone(R.metal, 3));
}

function dishRack(buf, x, y) {
  fill(buf, x, y + 12, 24, 3, tone(R.steel, 1)); rectOutline(buf, x, y + 11, 24, 5);
  for (let k = 0; k < 5; k++) {
    const px = x + 2 + k * 4;
    ellipse(buf, px, y + 5, 1, 6, tone(R.frame, k % 2 ? 3 : 4));
    vline(buf, px + 1, y, 11, tone(R.frame, 1));
  }
  hline(buf, x + 1, y + 10, 22, tone(R.steel, 3));
  // a mug
  block(buf, x + 26, y + 6, 7, 8, R.bowl); dot(buf, x + 34, y + 9, tone(R.bowl, 1));
}

function cuttingBoard(buf, x, y) {
  block(buf, x, y, 20, 8, R.wain, { top: 2 });
  fill(buf, x + 4, y + 3, 4, 3, tone(R.apple, 2)); fill(buf, x + 8, y + 3, 4, 3, tone(R.apple, 3)); dot(buf, x + 5, y + 3, tone(R.apple, 4));
  fill(buf, x + 13, y + 3, 6, 1, tone(R.steel, 4)); hline(buf, x + 12, y + 4, 4, tone(R.steel, 2)); hline(buf, x + 16, y + 4, 4, tone(R.wain, 0));
}

function canisters(buf, x, y) {
  for (const [dx, dh, r] of [[0, 14, R.terracotta], [11, 10, R.bowl], [21, 16, R.pear]]) {
    block(buf, x + dx, y + 16 - dh, 9, dh, r, { top: 3 });
    fill(buf, x + dx + 1, y + 16 - dh - 2, 7, 2, tone(R.wain, 3)); rectOutline(buf, x + dx + 1, y + 16 - dh - 3, 7, 3);
    fill(buf, x + dx + 2, y + 16 - dh + 5, 5, 3, tone(R.frame, 4)); dot(buf, x + dx + 3, y + 16 - dh + 6, tone(R.metal, 2));
  }
}

function spiceShelf(buf, x, y, w) {
  fill(buf, x, y + 12, w, 3, tone(R.wain, 3)); hline(buf, x, y + 12, w, tone(R.wain, 4)); hline(buf, x, y + 15, w, INK); vline(buf, x, y + 12, 3, INK); vline(buf, x + w - 1, y + 12, 3, INK);
  fill(buf, x + 2, y + 15, 2, 3, tone(R.wain, 1)); fill(buf, x + w - 4, y + 15, 2, 3, tone(R.wain, 1));
  const cols = [R.red, R.pear, R.banana, R.orange, R.bowl, R.apple];
  let px = x + 3, k = 0;
  while (px < x + w - 7) {
    const jh = 8 + (k % 3);
    const r = cols[k % cols.length];
    block(buf, px, y + 12 - jh, 6, jh, R.glass);
    fill(buf, px + 1, y + 12 - jh + 4, 4, jh - 5, tone(r, 2)); hline(buf, px + 1, y + 12 - jh + 4, 4, tone(r, 4));
    fill(buf, px + 1, y + 12 - jh - 1, 4, 2, tone(R.metal, 2));
    px += 8; k++;
  }
}

function clock(buf, cx, cy) {
  ellipse(buf, cx, cy, 8, 8, INK); ellipse(buf, cx, cy, 7, 7, tone(R.frame, 2)); ellipse(buf, cx, cy, 6, 6, tone(R.frame, 4));
  ellipse(buf, cx - 2, cy - 2, 2, 2, WHITE);
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; dot(buf, cx + Math.round(Math.sin(a) * 5), cy - Math.round(Math.cos(a) * 5), tone(R.metal, 2)); }
  line(buf, cx, cy, cx + 2, cy - 3, INK); line(buf, cx, cy, cx - 3, cy + 1, INK); dot(buf, cx, cy, tone(R.red, 2));
}

// ------------------------------------------------------------------------------------------------
function makeBackground() {
  const buf = createBuffer(W, H);
  floor(buf, 0, 96, W, H - 96, { style: 'checker', ramp: [hexc('#6a3a24'), hexc('#a8603f'), hexc('#c9a27a'), hexc('#dcc19a'), hexc('#efdcb6')] });
  backWall(buf, { style: 'green', seed: 4 });

  subwayTiles(buf, 70, 40, W - 8, 90);
  subwayTiles(buf, 8, 40, 12, 90);

  drawWindowFrame(buf, WIN.x, WIN.y);
  hangingPans(buf, 208, 20);
  clock(buf, 336, 28);
  spiceShelf(buf, 316, 36, 56);

  // counters (stove sits between them)
  counter(buf, 72, 156);
  counter(buf, 204, W - 8);
  sink(buf, 90);
  dishRack(buf, 126, 62);
  stove(buf, 156);
  hood(buf, 156);
  microwave(buf, 214, 57);
  coffeeMachine(buf, 258, 54);
  canisters(buf, 320, 62 + 0);
  // counter plant (herbs) at the right end
  block(buf, 350, 71, 10, 10, R.terracotta, { top: 3 });
  foliage(buf, 355, 66, 6, R.weed, createRand(9)); foliage(buf, 351, 69, 4, R.leaf, createRand(10));

  // long striped runner in front of the counters
  const rx = 84, ry = 124, rw = 150, rh = 18;
  fill(buf, rx, ry, rw, rh, tone(R.rug, 0));
  for (let y = ry + 2; y < ry + rh - 2; y++)
    for (let x = rx + 2; x < rx + rw - 2; x++) {
      const stripe = Math.floor((x - rx) / 10) % 2;
      dot(buf, x, y, stripe ? dither(x, y, 0.3, tone(R.terracotta, 2), tone(R.terracotta, 3)) : dither(x, y, 0.3, tone(R.frame, 3), tone(R.frame, 4)));
    }
  rectOutline(buf, rx, ry, rw, rh);
  for (let y = ry + 1; y < ry + rh - 1; y += 2) { hline(buf, rx - 3, y, 3, tone(R.frame, 3)); hline(buf, rx + rw, y, 3, tone(R.frame, 3)); }

  // round braided rug on the open side of the room
  {
    const cx = 282, cy = 206, rx = 58, ry = 26;
    ellipse(buf, cx, cy + 2, rx + 2, ry + 2, [0, 0, 0, 60]);
    ellipse(buf, cx, cy, rx, ry, INK);
    const rings = [R.rug[1], R.frame[3], R.rug[2], R.frame[4], R.terracotta[2], R.frame[3]];
    rings.forEach((c, i) => ellipse(buf, cx, cy, rx - 1 - i * 5, Math.max(1, ry - 1 - Math.round(i * 2.2)), c));
    for (let a = 0; a < 40; a++) {
      const t = (a / 40) * Math.PI * 2;
      dot(buf, cx + Math.cos(t) * (rx - 3), cy + Math.sin(t) * (ry - 3), R.frame[4]);
    }
  }

  // light: window patch on the floor, hood glow on the stove front, soft vignette near the speaker
  light(buf, (x, y) => { const d = Math.hypot(x - 180, (y - 100) * 1.4); return y > 94 && d < 40 ? 1 - d / 40 : 0; }, [255, 214, 140], 0.22);

  caps(buf, { bottomDoor: DOOR });
  return buf;
}

// ------------------------------------------------------------------------------------------------
function makeFridge() {
  const w = 58, h = 112;
  const b = createBuffer(w, h + 4);
  shadow(b, w / 2, h + 1, 29, 3);
  const body = (x, y, bw, bh) => {
    fill(b, x, y, bw, bh, tone(R.steel, 2));
    for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) if (dither(x + i, y + j, ((i + j) % 9) / 40, 0, 1)) dot(b, x + i, y + j, tone(R.steel, 3));
    vline(b, x, y, bh, tone(R.steel, 4)); vline(b, x + 1, y, bh, tone(R.steel, 3));
    vline(b, x + bw - 1, y, bh, tone(R.steel, 0)); vline(b, x + bw - 2, y, bh, tone(R.steel, 1));
    hline(b, x, y, bw, tone(R.steel, 4)); hline(b, x, y + bh - 1, bw, tone(R.steel, 0)); hline(b, x, y + bh - 2, bw, tone(R.steel, 1));
  };
  fill(b, 0, 0, w, h, INK);
  body(1, 1, 27, 69); body(29, 1, 28, 69);          // upper doors
  body(1, 72, 56, 38);                              // freezer drawer
  fill(b, 28, 1, 1, 69, INK);
  hline(b, 1, 70, 56, INK); hline(b, 1, 71, 56, INK);
  // handles
  for (const hx of [23, 31]) {
    fill(b, hx, 18, 3, 28, tone(R.metal, 2)); vline(b, hx, 18, 28, tone(R.metal, 4)); vline(b, hx + 2, 18, 28, tone(R.metal, 0));
    rectOutline(b, hx - 1, 17, 5, 30);
    fill(b, hx - 2, 20, 1, 2, tone(R.metal, 1)); fill(b, hx - 2, 41, 1, 2, tone(R.metal, 1));
  }
  fill(b, 14, 76, 30, 3, tone(R.metal, 2)); hline(b, 14, 76, 30, tone(R.metal, 4)); rectOutline(b, 13, 75, 32, 5);
  // water/ice dispenser on the left door
  fill(b, 5, 12, 12, 16, tone(R.metal, 1)); rectOutline(b, 4, 11, 14, 18);
  fill(b, 7, 14, 8, 5, hexc('#2a5a7a')); hline(b, 8, 15, 4, hexc('#7fd0ff')); dot(b, 13, 16, hexc('#7fd0ff'));
  fill(b, 8, 22, 6, 3, tone(R.metal, 0)); dot(b, 9, 23, tone(R.neonCyan, 3));
  // magnets, photo, note on the right door
  fill(b, 36, 14, 12, 14, WHITE); rectOutline(b, 35, 13, 14, 16, tone(R.frame, 1));
  fill(b, 38, 16, 8, 7, tone(R.glass, 2)); fill(b, 38, 20, 8, 3, tone(R.leaf, 2)); ellipse(b, 41, 18, 1, 1, [255, 214, 120, 255]); fill(b, 38, 25, 8, 1, tone(R.metal, 3));
  fill(b, 43, 38, 11, 11, hexc('#ffe27a')); hline(b, 44, 41, 8, tone(R.banana, 0)); hline(b, 44, 44, 8, tone(R.banana, 0)); hline(b, 44, 47, 5, tone(R.banana, 0));
  rectOutline(b, 42, 37, 13, 13, tone(R.banana, 1));
  for (const [mx, my, c] of [[40, 13, R.apple], [45, 12, R.bowl], [49, 36, R.pear], [41, 36, R.neonPink]]) { fill(b, mx, my, 3, 3, tone(c, 2)); dot(b, mx, my, tone(c, 4)); }
  // bottom feet
  fill(b, 3, h - 2, 6, 3, INK); fill(b, w - 9, h - 2, 6, 3, INK);
  // rim light on top
  hline(b, 2, 2, 25, tone(R.steel, 4)); hline(b, 30, 2, 26, tone(R.steel, 4));
  return b;
}

function makeTable() {
  const w = 112, h = 48;
  const b = createBuffer(w, h);
  shadow(b, w / 2, h - 5, 52, 3);
  // top surface
  fill(b, 0, 0, w, 22, tone(R.cab, 3));
  for (let y = 0; y < 22; y++) for (let x = 0; x < w; x++) {
    if (y % 7 === 6) dot(b, x, y, tone(R.cab, 2));
    else if (((x + (y >> 3) * 17) % 41) === 0) dot(b, x, y, tone(R.cab, 2));
  }
  hline(b, 1, 1, w - 2, tone(R.cab, 4)); hline(b, 0, 21, w, tone(R.cab, 1));
  // apron + legs
  fill(b, 1, 22, w - 2, 7, tone(R.cab, 2)); hline(b, 1, 22, w - 2, tone(R.cab, 3)); hline(b, 1, 28, w - 2, tone(R.cab, 0));
  for (const lx of [4, w - 9]) {
    fill(b, lx, 29, 5, 16, tone(R.cab, 2)); vline(b, lx, 29, 16, tone(R.cab, 3)); vline(b, lx + 4, 29, 16, tone(R.cab, 0)); rectOutline(b, lx - 1, 29, 7, 17);
  }
  rectOutline(b, 0, 0, w, 29);
  // runner cloth
  fill(b, 10, 7, w - 20, 8, tone(R.rug, 2)); hline(b, 10, 7, w - 20, tone(R.rug, 3)); hline(b, 10, 14, w - 20, tone(R.rug, 0));
  for (let x = 12; x < w - 12; x += 6) dot(b, x, 11, tone(R.rug, 4));
  // fruit bowl (center)
  const bx = 47, by = 4;
  ellipse(b, bx + 10, by + 12, 12, 3, [0, 0, 0, 70]);
  const fr = [[bx + 4, by + 2, 4, R.apple], [bx + 10, by + 1, 4, R.orange], [bx + 15, by + 3, 3, R.pear], [bx + 8, by + 4, 3, R.apple]];
  for (const [fx, fy, r, rp] of fr) { ellipse(b, fx, fy, r, r - 1 || 1, tone(rp, 0)); ellipse(b, fx, fy, r - 1, Math.max(1, r - 2), tone(rp, 2)); dot(b, fx - 1, fy - 1, tone(rp, 4)); }
  dot(b, bx + 4, by - 2, tone(R.leaf, 3)); dot(b, bx + 4, by - 1, tone(R.wain, 1));
  // banana
  line(b, bx + 14, by + 1, bx + 19, by + 4, tone(R.banana, 3)); line(b, bx + 14, by + 2, bx + 19, by + 5, tone(R.banana, 1));
  // bowl body
  for (let j = 0; j < 7; j++) { const hw = 11 - Math.floor(j * 0.9); fill(b, bx + 10 - hw, by + 6 + j, hw * 2, 1, tone(R.bowl, j < 2 ? 3 : j < 5 ? 2 : 1)); }
  hline(b, bx - 1, by + 6, 22, tone(R.bowl, 4)); hline(b, bx, by + 12, 20, INK);
  vline(b, bx - 1, by + 6, 1, INK); vline(b, bx + 20, by + 6, 1, INK);
  for (let j = 1; j < 6; j++) { dot(b, bx + 10 - (11 - Math.floor(j * 0.9)) - 1, by + 6 + j, INK); dot(b, bx + 10 + (11 - Math.floor(j * 0.9)), by + 6 + j, INK); }
  dot(b, bx + 3, by + 8, WHITE);
  // plates + mugs (left) and vase with flowers (right)
  for (const px of [14, 26]) { ellipse(b, px, 12, 6, 2, tone(R.frame, 4)); ellipse(b, px, 12, 3, 1, tone(R.frame, 2)); hline(b, px - 6, 13, 12, tone(R.frame, 1)); }
  block(b, 36, 8, 5, 6, R.red); dot(b, 41, 10, tone(R.red, 1));
  block(b, 90, 8, 8, 8, R.glass);
  for (const [fx, fy, c] of [[91, 2, R.neonPink], [95, 0, R.banana], [97, 4, R.pink]]) { vline(b, fx + 1, fy + 2, 7, tone(R.leaf, 2)); ellipse(b, fx + 1, fy + 1, 2, 2, tone(c, 3)); dot(b, fx + 1, fy + 1, tone(c, 0)); }
  return b;
}

function makeChair(facing) {
  const w = 20, h = 28;
  const b = createBuffer(w, h);
  shadow(b, w / 2, h - 2, 8, 2);
  const slat = (x, y, sw, sh) => { fill(b, x, y, sw, sh, tone(R.chair, 2)); hline(b, x, y, sw, tone(R.chair, 4)); vline(b, x, y, sh, tone(R.chair, 3)); vline(b, x + sw - 1, y, sh, tone(R.chair, 1)); hline(b, x, y + sh - 1, sw, tone(R.chair, 0)); };
  if (facing === 'down') {
    // person sits facing us: backrest behind, seat in front, legs below
    for (const lx of [3, 15]) { fill(b, lx, 20, 2, 7, tone(R.wain, 1)); rectOutline(b, lx - 1, 20, 4, 8); fill(b, lx, 20, 2, 7, tone(R.wain, 2)); }
    block(b, 2, 14, 16, 8, R.chair, { top: 3 });
    hline(b, 3, 15, 14, tone(R.chair, 4));
    block(b, 2, 0, 16, 14, R.wain);
    for (let k = 0; k < 3; k++) slat(4 + k * 5, 2, 4, 10);
    rectOutline(b, 2, 0, 16, 14);
  } else {
    // seen from behind: backrest in front of the seated person
    for (const lx of [2, 16]) { fill(b, lx, 18, 2, 8, tone(R.wain, 1)); rectOutline(b, lx - 1, 18, 4, 9); fill(b, lx, 18, 2, 8, tone(R.wain, 2)); }
    block(b, 1, 0, 18, 18, R.wain);
    for (let k = 0; k < 4; k++) slat(3 + k * 4, 2, 3, 14);
    rectOutline(b, 1, 0, 18, 18);
    hline(b, 1, 1, 18, tone(R.wain, 4));
  }
  return b;
}

function makeBigPlant() {
  const w = 40, h = 60;
  const b = createBuffer(w, h);
  shadow(b, 20, 56, 15, 3);
  const rand = createRand(31);
  foliage(b, 14, 26, 11, R.leaf, rand);
  foliage(b, 27, 28, 10, R.leaf, rand);
  foliage(b, 20, 14, 9, R.leaf, rand);
  foliage(b, 10, 38, 7, R.leaf, rand);
  foliage(b, 31, 40, 7, R.leaf, rand);
  block(b, 9, 42, 22, 14, R.terracotta, { top: 4 });
  for (let x = 12; x < 29; x += 4) vline(b, x, 48, 7, tone(R.terracotta, 1));
  return b;
}

function makeBin() {
  const b = createBuffer(16, 22);
  shadow(b, 8, 20, 7, 2);
  block(b, 1, 4, 14, 16, R.steel);
  hline(b, 1, 3, 14, INK); block(b, 0, 0, 16, 4, R.steel, { top: 1 });
  for (let x = 4; x < 13; x += 3) vline(b, x, 7, 11, tone(R.steel, 1));
  fill(b, 6, 8, 4, 4, tone(R.neonCyan, 2)); rectOutline(b, 5, 7, 6, 6, tone(R.neonCyan, 0));
  return b;
}

// ------------------------------------------------------------------------------------------------
// Popcorn maker: compact red/white countertop popper with a clear dome, kernels popping inside.
const POPR = [hexc('#d9a441'), hexc('#f0c860'), hexc('#ffe39a'), hexc('#fff1c4'), hexc('#fffbe8')];
const MW = 26, MH = 30;
const PM = { x: 290, y: 56 }; // sprite origin (room-local); the base sits on the counter top

function makePopcornMachine(frame = 0) {
  const b = createBuffer(MW, MH);
  ellipse(b, MW / 2, MH - 2, 12, 2, SHADOW);
  const baseY = 19;
  fill(b, 3, baseY, 20, 10, tone(R.red, 2));
  vline(b, 3, baseY, 10, tone(R.red, 4)); vline(b, 4, baseY, 10, tone(R.red, 3));
  vline(b, 22, baseY, 10, tone(R.red, 0)); vline(b, 21, baseY, 10, tone(R.red, 1));
  hline(b, 3, baseY, 20, tone(R.red, 4)); hline(b, 3, baseY + 9, 20, tone(R.red, 0));
  rectOutline(b, 3, baseY, 20, 10);
  fill(b, 5, baseY + 3, 16, 2, tone(R.frame, 4)); hline(b, 5, baseY + 5, 16, tone(R.frame, 2));
  ellipse(b, 8, baseY + 7, 1, 1, tone(R.metal, 3)); dot(b, 7, baseY + 6, tone(R.metal, 4));
  dot(b, 16, baseY + 7, hexc('#ffb347')); dot(b, 17, baseY + 7, hexc('#ff6a3a'));
  hline(b, 4, MH - 1, 3, INK); hline(b, 19, MH - 1, 3, INK);
  const cx = 13, cy = 11, rx = 10, ry = 9;
  ellipse(b, cx, cy, rx + 1, ry + 1, INK);
  for (let j = -ry; j <= ry; j++) for (let i = -rx; i <= rx; i++) {
    if ((i * i) / (rx * rx) + (j * j) / (ry * ry) > 1) continue;
    const k = (j + ry) / (2 * ry);
    dot(b, cx + i, cy + j, dither(cx + i, cy + j, k * 0.9, [150, 200, 220, 255], [186, 224, 238, 255]));
  }
  for (let i = -8; i <= 8; i++) {
    const top = cy + 4 - Math.round(3 * (1 - Math.abs(i) / 9));
    for (let j = top; j <= cy + 8; j++) if (Math.hypot(i / rx, (j - cy) / ry) < 0.97) dot(b, cx + i, j, dither(i, j, 0.5, tone(POPR, 1), tone(POPR, 2)));
  }
  const rand = createRand(5 + frame);
  for (let i = 0; i < 6; i++) { const px = cx - 6 + Math.floor(rand() * 12), py = cy + 5 + Math.floor(rand() * 3); dot(b, px, py, tone(POPR, 4)); dot(b, px + 1, py + 1, tone(POPR, 0)); }
  const pr = createRand(40 + frame * 7);
  for (let i = 0; i < 3; i++) {
    const px = cx - 6 + Math.floor(pr() * 11), py = cy - 6 + Math.floor(pr() * 10);
    fill(b, px, py, 2, 2, tone(POPR, 3)); dot(b, px, py, WHITE); dot(b, px + 1, py + 1, tone(POPR, 1));
  }
  for (let k = 0; k < 5; k++) dot(b, cx - 7 + k, cy - 5 + k, [255, 255, 255, 150 - k * 20]);
  dot(b, cx + 7, cy - 2, [255, 255, 255, 90]); dot(b, cx + 7, cy - 1, [255, 255, 255, 70]);
  fill(b, cx - 5, 0, 10, 3, tone(R.frame, 3)); hline(b, cx - 5, 0, 10, tone(R.frame, 4)); hline(b, cx - 5, 2, 10, tone(R.frame, 1));
  rectOutline(b, cx - 5, 0, 10, 3);
  fill(b, cx - 8, 2, 16, 1, tone(R.frame, 2)); hline(b, cx - 8, 3, 16, INK);
  fill(b, 0, baseY + 2, 3, 2, tone(R.metal, 3)); rectOutline(b, 0, baseY + 1, 4, 4);
  return b;
}

function makeProps() {
  const props = [];
  const fridge = makeFridge();
  props.push({
    id: 'fridge', x: 10, y: 8, sprite: fridge, sortY: 122,
    interact: { label: 'Abrir a geladeira', action: 'fridge:open', x: 10, y: 10, w: 58, h: 112, radius: 12, clickRadius: 14 },
  });
  props.push({ id: 'speaker', ...speakerProp('speaker', 304, 22) });
  props.push({ id: 'table', x: 48, y: 166, sprite: makeTable(), sortY: 208 });

  const seats = [];
  const chairs = [
    { id: 'c1', sx: 78, sy: 172, dir: 'down' },
    { id: 'c2', sx: 130, sy: 172, dir: 'down' },
    { id: 'c3', sx: 78, sy: 218, dir: 'up' },
    { id: 'c4', sx: 130, sy: 218, dir: 'up' },
  ];
  for (const c of chairs) {
    const down = c.dir === 'down';
    const sprite = makeChair(down ? 'down' : 'up');
    const x = c.sx - 10, y = down ? c.sy - 22 : c.sy - 18;
    seats.push({ id: c.id, x: c.sx, y: c.sy, dir: c.dir, hideLegs: down });
    props.push({
      id: `chair_${c.id}`, x, y, sprite, sortY: down ? c.sy - 1 : c.sy + 1,
      interact: { label: 'Sentar', action: 'sit', seat: c.id, x, y: y + 6, w: 20, h: 24, radius: 24 },
    });
  }
  const mframes = [0, 1, 2, 3].map(makePopcornMachine);
  props.push({
    id: 'popcorn', x: PM.x, y: PM.y, sprite: mframes[0], frames: mframes, fps: 6, sortY: 92,
    // rect spans the machine down to the counter front so the floor in front of the counter is within reach
    interact: { label: 'Pegar pipoca', action: 'popcorn:take', x: PM.x, y: PM.y + 6, w: MW, h: 42, radius: 14, clickRadius: 24 },
  });
  props.push({ id: 'plant', x: 336, y: 236, sprite: makeBigPlant(), sortY: 292 });
  props.push({ id: 'bin', x: 354, y: 122, sprite: makeBin(), sortY: 144 });
  return { props, seats };
}

const SOLIDS = [
  ...shellSolids(W, H, { bottomDoor: DOOR }),
  { x: 10, y: 96, w: 58, h: 26 },     // fridge
  { x: 72, y: 96, w: 304, h: 17 },    // counters + stove
  { x: 50, y: 174, w: 108, h: 32 },   // dining table
  { x: 344, y: 276, w: 28, h: 14 },   // plant pot
  { x: 355, y: 134, w: 14, h: 10 },   // bin
];

export default {
  id: 'kitchen',
  name: 'Cozinha',
  build() {
    const { props, seats } = makeProps();
    return { size: { w: W, h: H }, background: makeBackground(), props, solids: SOLIDS.map((r) => ({ ...r })), seats };
  },
  install(game, room0) {
    game.interactions.on('fridge:open', () => openFridge(game));
    game.interactions.on('popcorn:take', () => {
      const ok = game.inventory?.add?.('popcorn');
      game.ui?.toast?.(ok ? 'Você pegou: Pipoca' : 'Mochila cheia (5/5)');
      if (ok) for (let i = 0; i < 6; i++) game.particles?.emit?.('crumb', room0.x + PM.x + 13 + (Math.random() - 0.5) * 12, room0.y + PM.y + 20, { vx: (Math.random() - 0.5) * 40, vy: -30 - Math.random() * 30 });
    });
  },
  drawDynamic(game, room, layer, ctx) {
    const t = game.time ?? 0;
    if (layer === 'floor') {
      drawWindowView(ctx, game, WIN.x, WIN.y, 'quintal');
      drawLightPatch(ctx, game, LIGHT);
      return;
    }
    if (layer !== 'over') return;
    // a kernel now and then pops out of the dome, arcs and lands on the counter
    for (let i = 0; i < 2; i++) {
      const ph = (t * 0.7 + i * 0.5) % 1, cyc = Math.floor(t * 0.7 + i * 0.5);
      const dir = (cyc + i) % 2 ? 1 : -1, kx = PM.x + 13 + dir * ph * (9 + (cyc % 3) * 2);
      const ky = PM.y + 6 - Math.sin(ph * Math.PI) * 12 + ph * ph * 22;
      if (ky > PM.y + 29) continue;
      ctx.fillStyle = '#fffbe8'; ctx.fillRect(Math.round(kx), Math.round(ky), 2, 2);
      ctx.fillStyle = '#f0c860'; ctx.fillRect(Math.round(kx) + 1, Math.round(ky) + 1, 1, 1);
    }
    // steam from the pot on the stove
    for (let i = 0; i < 5; i++) {
      const ph = (t * 0.45 + i * 0.2) % 1;
      const x = Math.round(168 + Math.sin(ph * 7 + i * 2) * 3);
      const y = Math.round(63 - ph * 24);
      const a = (1 - ph) * 0.55;
      const r = 1 + Math.floor(ph * 3);
      ctx.fillStyle = `rgba(235,238,245,${a.toFixed(3)})`;
      ctx.fillRect(x - r, y, r * 2 + 1, Math.max(1, r));
      ctx.fillStyle = `rgba(255,255,255,${(a * 0.7).toFixed(3)})`;
      ctx.fillRect(x - r + 1, y - 1, Math.max(1, r * 2 - 1), 1);
    }
    // coffee machine led + microwave clock blink
    if (Math.floor(t * 1.2) % 2 === 0) { ctx.fillStyle = '#e8434b'; ctx.fillRect(275, 57, 1, 1); }
    ctx.fillStyle = '#59d36b';
    if (Math.floor(t) % 2 === 0) ctx.fillRect(242, 64, 1, 1);
  },
};
