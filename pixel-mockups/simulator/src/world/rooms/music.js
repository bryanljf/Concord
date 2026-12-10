// Sala de Música: a neon night club. Animated dance floor, DJ booth with a DJ NPC, pulsing speakers,
// disco ball, a bar with stools and a lounge sofa. build() is pure (Node-safe); the NPCs are added by
// install() (or createNpcs() in previews) because they need the avatar module.
import { INK, SHADOW, block, createBuffer, createRand, dither, dot, ellipse, fill, foliage, hex, hline, line, outlineSilhouette, rectOutline, tone, vline } from '../../gfx/draw.js';
import { RAMPS, rampFrom } from '../../gfx/palette.js';
import { backWall, caps, floor, groundShadow, shellSolids, speakerProp } from '../roomkit.js';

const W = 448, H = 320;
const DOOR = { x: 192, w: 64 };
const DF = { x: 112, y: 160, tx: 14, ty: 7 }; // dance floor (16 px tiles)
const BALL = { x: 224, y: 118, r: 10 };

const rp = (...cs) => cs.map(hex);
const CLUB_FLOOR = rp('#0b0816', '#130e24', '#1b1433', '#251c45', '#33275c');
const DESK = rp('#0d0a18', '#171229', '#241c40', '#352a5e', '#4d3f85');
const COUCH = rp('#2a1252', '#47208a', '#6d34c9', '#9b6bff', '#d2bdff');
const COUCH_PINK = rp('#4a0c33', '#85155a', '#c92580', '#ff5fae', '#ffb8dd');
const GLASS = RAMPS.glass;
const PINK = RAMPS.neonPink, CYAN = RAMPS.neonCyan, PURPLE = RAMPS.neonPurple;
const alpha = (c, a) => [c[0], c[1], c[2], a];

// ------------------------------------------------------------------------------------------------
// Neon text (3x5 glyphs)
// ------------------------------------------------------------------------------------------------
const GLYPH = {
  B: ['110', '101', '110', '101', '110'], A: ['010', '101', '111', '101', '101'], R: ['110', '101', '110', '101', '101'],
  D: ['110', '101', '101', '101', '110'], J: ['001', '001', '001', '101', '010'], C: ['011', '100', '100', '100', '011'],
  L: ['100', '100', '100', '100', '111'], U: ['101', '101', '101', '101', '111'],
};
function neonText(buf, text, x, y, ramp, s = 3) {
  const cells = [];
  [...text].forEach((ch, k) => GLYPH[ch].forEach((row, j) => [...row].forEach((v, i) => v === '1' && cells.push([x + k * (3 * s + s) + i * s, y + j * s]))));
  for (const [cx, cy] of cells) fill(buf, cx - 2, cy - 2, s + 4, s + 4, alpha(ramp[2], 26));
  for (const [cx, cy] of cells) {
    fill(buf, cx, cy, s, s, ramp[2]);
    hline(buf, cx, cy, s, ramp[3]);
    dot(buf, cx + (s >> 1), cy + (s >> 1), ramp[4]);
  }
}
function neonSign(buf, text, x, y, ramp, frame) {
  const w = text.length * 12 - 3, h = 15;
  fill(buf, x - 8, y - 6, w + 16, h + 12, [10, 6, 24, 235]);
  rectOutline(buf, x - 8, y - 6, w + 16, h + 12, INK);
  rectOutline(buf, x - 7, y - 5, w + 14, h + 10, frame[1]);
  hline(buf, x - 6, y - 4, w + 12, frame[3]);
  neonText(buf, text, x, y, ramp);
  return { cx: x + w / 2, cy: y + h / 2, w: w + 16 };
}

function bottle(buf, x, y, h, ramp) {
  fill(buf, x + 1, y, 2, 3, tone(ramp, 1));
  fill(buf, x, y + 3, 4, h - 3, tone(ramp, 2));
  vline(buf, x + 1, y + 4, h - 5, tone(ramp, 4));
  hline(buf, x, y + h - 1, 4, tone(ramp, 0));
  rectOutline(buf, x, y + 3, 4, h - 3, INK);
  hline(buf, x + 1, y, 2, INK);
  dot(buf, x + 1, y + h - 5, [255, 255, 255, 200]);
}

function vinyl(buf, cx, cy, r, label) {
  ellipse(buf, cx, cy, r + 1, r + 1, INK);
  ellipse(buf, cx, cy, r, r, hex('#15121f'));
  ellipse(buf, cx, cy, r - 2, r - 2, hex('#1d1930'));
  ellipse(buf, cx, cy, r - 4, r - 4, hex('#15121f'));
  ellipse(buf, cx, cy, 3, 3, label[2]);
  dot(buf, cx, cy, INK);
  line(buf, cx - r + 2, cy - 2, cx - 2, cy - r + 2, [255, 255, 255, 38]);
}

// ------------------------------------------------------------------------------------------------
// Background
// ------------------------------------------------------------------------------------------------
function buildBackground() {
  const buf = createBuffer(W, H);
  floor(buf, 8, 96, W - 16, 216, { style: 'dance', ramp: CLUB_FLOOR });
  backWall(buf, { style: 'dark', seed: 11 });
  fill(buf, 8, 60, W - 16, 36, [8, 4, 20, 96]); // tame the purple wainscot
  caps(buf, { bottomDoor: DOOR });

  // wall: vertical neon tubes, vinyl records, bar back shelf
  for (const tx of [281, 423]) {
    fill(buf, tx - 3, 12, 8, 47, alpha(PINK[2], 30));
    fill(buf, tx - 1, 14, 4, 43, INK);
    fill(buf, tx, 15, 2, 41, PINK[3]);
    vline(buf, tx, 15, 41, PINK[4]);
  }
  vinyl(buf, 176, 40, 10, [0, 0, PINK[3]]);
  vinyl(buf, 267, 36, 8, [0, 0, CYAN[3]]);

  // bar back shelf (x 22..138)
  fill(buf, 22, 27, 116, 32, hex('#0d0a18')); rectOutline(buf, 22, 27, 116, 32, INK);
  fill(buf, 23, 28, 114, 30, alpha(PURPLE[1], 120));
  const rand = createRand(5);
  const bottleRamps = [RAMPS.neonPink, RAMPS.neonCyan, RAMPS.beer, RAMPS.leaf, RAMPS.terracotta, GLASS, RAMPS.neonPurple];
  for (const [sy, top] of [[41, 29], [56, 44]]) {
    for (let x = 26; x < 130; x += 6 + Math.floor(rand() * 4)) bottle(buf, x, sy - 8 - Math.floor(rand() * 5), 8 + Math.floor(rand() * 5) + 0, bottleRamps[Math.floor(rand() * bottleRamps.length)]);
    fill(buf, 23, sy, 114, 2, tone(RAMPS.wain, 3)); hline(buf, 23, sy + 2, 114, INK);
    void top;
  }
  fill(buf, 23, 28, 114, 2, alpha(CYAN[3], 90)); // backlight

  // signs
  const signs = {
    club: neonSign(buf, 'CLUB', 201, 20, PINK, CYAN),
    dj: neonSign(buf, 'DJ', 352 - 10, 18, CYAN, PINK),
    bar: neonSign(buf, 'BAR', 64, 9, CYAN, PURPLE),
  };

  // dance floor: neon frame + dark glassy tiles (the lit colors are drawn per frame)
  const fx = DF.x, fy = DF.y, fw = DF.tx * 16, fh = DF.ty * 16;
  fill(buf, fx - 6, fy - 6, fw + 12, fh + 12, alpha(PURPLE[2], 40));
  fill(buf, fx - 4, fy - 4, fw + 8, fh + 8, INK);
  for (let i = 0; i < fw + 4; i++) { dot(buf, fx - 3 + i, fy - 3, i % 8 < 4 ? PINK[3] : PINK[2]); dot(buf, fx - 3 + i, fy + fh + 2, i % 8 < 4 ? CYAN[3] : CYAN[2]); }
  for (let j = 0; j < fh + 4; j++) { dot(buf, fx - 3, fy - 3 + j, j % 8 < 4 ? CYAN[3] : CYAN[2]); dot(buf, fx + fw + 2, fy - 3 + j, j % 8 < 4 ? PINK[3] : PINK[2]); }
  for (let ty = 0; ty < DF.ty; ty++)
    for (let tx = 0; tx < DF.tx; tx++) {
      const x = fx + tx * 16, y = fy + ty * 16;
      fill(buf, x, y, 16, 16, hex('#0e0a1e'));
      fill(buf, x + 1, y + 1, 14, 14, (tx + ty) % 2 ? hex('#150f2c') : hex('#1a1336'));
      hline(buf, x + 1, y + 1, 14, hex('#2f2358')); vline(buf, x + 1, y + 1, 14, hex('#2a2050'));
      hline(buf, x + 1, y + 14, 14, hex('#07040f')); vline(buf, x + 14, y + 1, 14, hex('#07040f'));
    }

  // booth rug (under the DJ), entrance runner, lounge rug
  fill(buf, 266, 96, 172, 56, hex('#1a1033')); rectOutline(buf, 266, 96, 172, 56, INK);
  for (let i = 0; i < 172; i += 2) { dot(buf, 266 + i, 149, PINK[2]); dot(buf, 266 + i, 150, PINK[1]); }
  for (let i = 0; i < 56; i += 2) { dot(buf, 267, 96 + i, PINK[1]); dot(buf, 436, 96 + i, PINK[1]); }
  fill(buf, DOOR.x + 6, 268, DOOR.w - 12, 44, hex('#3a0f2a')); rectOutline(buf, DOOR.x + 6, 268, DOOR.w - 12, 44, INK);
  rectOutline(buf, DOOR.x + 9, 271, DOOR.w - 18, 38, PINK[2]);
  for (let y = 274; y < 308; y += 6) hline(buf, DOOR.x + 12, y, DOOR.w - 24, alpha(PINK[3], 60));
  fill(buf, 366, 232, 74, 40, hex('#1b1030')); rectOutline(buf, 366, 232, 74, 40, INK);
  rectOutline(buf, 369, 235, 68, 34, alpha(CYAN[2], 140));

  // under-bar neon glow on the floor
  for (let j = 0; j < 14; j++) hline(buf, 24, 140 + j, 116, alpha(PURPLE[3], 40 - j * 3));
  return { buf, signs };
}

// ------------------------------------------------------------------------------------------------
// Props
// ------------------------------------------------------------------------------------------------
function barCounter() {
  const b = createBuffer(116, 44);
  groundShadow(b, 58, 42, 56, 2);
  block(b, 0, 20, 116, 22, DESK);
  for (let x = 6; x < 112; x += 8) { vline(b, x, 23, 14, DESK[1]); vline(b, x + 1, 23, 14, DESK[3]); }
  hline(b, 1, 38, 114, PINK[2]); hline(b, 1, 39, 114, alpha(PINK[3], 150));
  block(b, 0, 10, 116, 11, rp('#17142a', '#242046', '#34306a', '#4b4a94', '#7a78c4'), { top: 6 });
  hline(b, 1, 20, 114, CYAN[3]);
  // bottles, glasses, shaker
  bottle(b, 10, 0, 12, RAMPS.beer); bottle(b, 16, 2, 10, RAMPS.neonPink);
  bottle(b, 96, 1, 11, RAMPS.leaf);
  for (const gx of [34, 44, 74]) { fill(b, gx, 4, 5, 7, alpha(GLASS[3], 150)); rectOutline(b, gx, 4, 5, 7, INK); hline(b, gx + 1, 6, 3, RAMPS.beer[3]); }
  fill(b, 56, 1, 6, 10, RAMPS.steel[2]); rectOutline(b, 56, 1, 6, 10, INK); hline(b, 57, 2, 4, RAMPS.steel[4]);
  return b;
}
function stool() {
  const b = createBuffer(12, 16);
  ellipse(b, 6, 14, 5, 1, SHADOW);
  vline(b, 3, 8, 6, INK); vline(b, 8, 8, 6, INK);
  vline(b, 4, 8, 6, RAMPS.steel[2]); vline(b, 7, 8, 6, RAMPS.steel[1]);
  hline(b, 2, 14, 8, INK);
  fill(b, 0, 3, 12, 6, PINK[2]); rectOutline(b, 0, 3, 12, 6, INK);
  hline(b, 1, 4, 10, PINK[3]); hline(b, 1, 7, 10, PINK[1]);
  return b;
}
function bigSpeaker(level) {
  const b = createBuffer(28, 54);
  groundShadow(b, 14, 52, 14, 2);
  block(b, 0, 0, 28, 52, RAMPS.metal, { top: 4 });
  hline(b, 1, 5, 26, alpha(PINK[2], 200));
  rectOutline(b, 3, 8, 22, 40, tone(RAMPS.metal, 0));
  fill(b, 4, 9, 20, 38, tone(RAMPS.metal, 1));
  // tweeter
  ellipse(b, 14, 16, 5, 5, INK); ellipse(b, 14, 16, 4, 4, tone(RAMPS.metal, 3)); ellipse(b, 14, 16, 2, 2, level ? PINK[3] : tone(RAMPS.metal, 0));
  dot(b, 12, 14, tone(RAMPS.metal, 4));
  // woofer: the cone grows with the beat
  const r = 8 + level;
  ellipse(b, 14, 34, 10, 10, INK);
  ellipse(b, 14, 34, 9, 9, tone(RAMPS.metal, 3));
  ellipse(b, 14, 34, r - 1, r - 1, level === 2 ? CYAN[2] : tone(RAMPS.metal, 2));
  ellipse(b, 14, 34, r - 3, r - 3, tone(RAMPS.metal, 0));
  ellipse(b, 14, 34, 3, 3, tone(RAMPS.metal, level + 2));
  dot(b, 12, 32, level ? CYAN[4] : tone(RAMPS.metal, 4));
  vline(b, 1, 7, 42, alpha(PINK[2], level ? 220 : 120));
  vline(b, 26, 7, 42, alpha(CYAN[2], level ? 220 : 120));
  return b;
}

function drawTurntable(b, x, y, ang) {
  block(b, x, y, 34, 15, RAMPS.metal);
  fill(b, x + 24, y + 2, 7, 3, tone(RAMPS.metal, 3)); // pitch slider
  ellipse(b, x + 14, y + 7, 13, 6, INK);
  ellipse(b, x + 14, y + 7, 12, 5, hex('#16121f'));
  ellipse(b, x + 14, y + 7, 8, 3, hex('#211c33'));
  const lx = x + 14 + Math.cos(ang) * 6, ly = y + 7 + Math.sin(ang) * 2.4;
  ellipse(b, x + 14, y + 7, 3, 2, PINK[2]);
  dot(b, lx, ly, [255, 255, 255, 235]);
  dot(b, x + 14 + Math.cos(ang + 3.14) * 9, y + 7 + Math.sin(ang + 3.14) * 3.6, [255, 255, 255, 90]);
  line(b, x + 30, y + 2, x + 24, y + 8, RAMPS.steel[3]); dot(b, x + 30, y + 2, RAMPS.steel[4]);
}
function djDeskFrames() {
  const base = createBuffer(160, 54);
  groundShadow(base, 80, 52, 78, 2);
  block(base, 0, 14, 160, 38, DESK, { top: 17 });
  // front: padded panel + neon strips + equalizer LEDs
  hline(base, 2, 33, 156, PINK[2]); hline(base, 2, 34, 156, alpha(PINK[3], 120));
  hline(base, 2, 49, 156, CYAN[2]);
  const rand = createRand(9);
  for (let x = 8; x < 152; x += 4) {
    const h = 2 + Math.floor(rand() * 9);
    for (let k = 0; k < h; k++) fill(base, x, 47 - k * 1.2, 2, 1, k > 7 ? PINK[3] : k > 4 ? PURPLE[3] : CYAN[3]);
  }
  // mixer
  block(base, 68, 15, 24, 16, RAMPS.metal);
  for (let k = 0; k < 4; k++) { vline(base, 72 + k * 5, 18, 8, tone(RAMPS.metal, 0)); dot(base, 72 + k * 5, 19 + (k * 3) % 5, [255, 255, 255, 255]); }
  for (let k = 0; k < 3; k++) dot(base, 74 + k * 6, 28, [PINK[3], CYAN[3], hex('#59d36b')][k]);
  // headphones lying on the desk (left) + laptop (right, we see its back)
  ellipse(base, 14, 24, 7, 3, INK); ellipse(base, 14, 24, 6, 2, tone(RAMPS.metal, 2)); ellipse(base, 14, 24, 3, 1, tone(RAMPS.metal, 0));
  fill(base, 8, 22, 3, 5, PINK[2]); fill(base, 18, 22, 3, 5, PINK[2]);
  block(base, 132, 1, 24, 15, RAMPS.steel);
  fill(base, 141, 6, 6, 5, PINK[3]); dot(base, 144, 8, [255, 255, 255, 255]); // logo
  block(base, 130, 16, 28, 5, RAMPS.steel);
  const frames = [];
  for (let i = 0; i < 8; i++) {
    const f = { width: base.width, height: base.height, data: new Uint8Array(base.data) };
    drawTurntable(f, 32, 15, (i / 8) * Math.PI * 2);
    drawTurntable(f, 94, 15, (i / 8) * Math.PI * 2 + 1.1);
    frames.push(f);
  }
  return frames;
}

function sofaBack() {
  const b = createBuffer(60, 24);
  block(b, 0, 0, 60, 22, COUCH, { top: 3 });
  for (const x of [3, 31]) { block(b, x, 3, 26, 18, COUCH_PINK, { top: 0 }); hline(b, x + 2, 9, 22, COUCH_PINK[3]); }
  return b;
}
function sofaFront() {
  const b = createBuffer(60, 40);
  groundShadow(b, 30, 38, 30, 2);
  for (const x of [8, 31]) { block(b, x, 14, 21, 22, COUCH_PINK, { top: 5 }); hline(b, x + 3, 22, 15, COUCH_PINK[3]); }
  block(b, 0, 6, 9, 30, COUCH, { top: 4 });
  block(b, 51, 6, 9, 30, COUCH, { top: 4 });
  return b;
}
function lowTable() {
  const b = createBuffer(40, 22);
  groundShadow(b, 20, 20, 18, 2);
  block(b, 3, 14, 34, 6, DESK);
  block(b, 0, 6, 40, 10, rp('#17142a', '#242046', '#34306a', '#4b4a94', '#7a78c4'), { top: 6 });
  hline(b, 1, 15, 38, CYAN[3]);
  fill(b, 10, 1, 5, 7, alpha(GLASS[3], 160)); rectOutline(b, 10, 1, 5, 7, INK); hline(b, 11, 3, 3, PINK[3]);
  fill(b, 24, 3, 5, 5, alpha(GLASS[3], 160)); rectOutline(b, 24, 3, 5, 5, INK); hline(b, 25, 5, 3, RAMPS.beer[3]);
  return b;
}
function plant(seed, w = 28, h = 44) {
  const b = createBuffer(w, h);
  groundShadow(b, w / 2, h - 2, 11, 2);
  const rand = createRand(seed);
  foliage(b, 14, 14, 11, RAMPS.leaf, rand);
  foliage(b, 8, 20, 7, RAMPS.leaf, rand);
  foliage(b, 20, 21, 7, RAMPS.leaf, rand);
  block(b, 6, 30, 16, 12, RAMPS.terracotta, { top: 3 });
  hline(b, 8, 36, 12, tone(RAMPS.terracotta, 1));
  hline(b, 5, 29, 18, INK);
  return b;
}

// ------------------------------------------------------------------------------------------------
// NPCs (avatar module is optional: a tiny fallback figure keeps previews/offline working)
// ------------------------------------------------------------------------------------------------
function fallbackAvatar(shirt, hair) {
  const cache = new Map();
  return {
    frame(dir, pose, i) {
      const key = `${dir}${pose}${i}`;
      if (cache.has(key)) return cache.get(key);
      const b = createBuffer(24, 36), bob = pose === 'walk' && i % 2 ? 1 : 0;
      const sk = RAMPS.terracotta, sh = rampFrom(shirt), hr = rampFrom(hair);
      fill(b, 8, 26 + bob, 3, 8 - bob, tone(RAMPS.metal, 2)); fill(b, 13, 26 - bob, 3, 8 + bob, tone(RAMPS.metal, 2));
      fill(b, 7, 18, 10, 9, tone(sh, 2)); fill(b, 7, 18, 10, 2, tone(sh, 3)); fill(b, 5, 19, 2, 7, tone(sh, 1)); fill(b, 17, 19, 2, 7, tone(sh, 1));
      fill(b, 4, 4, 16, 14, tone(sk, 3)); fill(b, 4, 3, 16, 5, tone(hr, 1));
      fill(b, 8, 11, 2, 3, INK); fill(b, 14, 11, 2, 3, INK);
      outlineSilhouette(b);
      cache.set(key, b);
      return b;
    },
  };
}
const DJ_SPEC = {
  skin: 'tone3', hair: { id: 'black-power', color: '#1d1316' }, beard: null, hat: null,
  top: { id: 'hoodie-zip', colors: { primary: '#2a1d4a', secondary: '#ff6fb9' }, custom: { front: null, back: null } },
  bottom: { id: 'pants-custom', colors: { primary: '#15121f' }, custom: { front: null, back: null } },
  shoes: { id: 'sneakers', colors: { primary: '#ff6fb9', secondary: '#fff' }, custom: { front: null } },
  accessories: [{ id: 'sunglasses', colors: {} }, { id: 'headphones', colors: {} }],
};
const DANCER_SPECS = [
  {
    skin: 'tone4', hair: { id: 'coque', color: '#ff5fb0' }, beard: null, hat: null,
    top: { id: 'tank', colors: { primary: '#62e3ff' }, custom: { front: null, back: null } },
    bottom: { id: 'skirt', colors: { primary: '#b0405a', secondary: '#f0e6d2' }, custom: { front: null, back: null } },
    shoes: { id: 'sneakers', colors: { primary: '#f4f4f8' }, custom: { front: null } },
    accessories: [{ id: 'earring', colors: {} }],
  },
  {
    skin: 'tone1', hair: { id: 'moicano', color: '#59d36b' }, beard: null, hat: null,
    top: { id: 'tee', colors: { primary: '#ffd27a' }, custom: { front: null, back: null } },
    bottom: { id: 'pants-custom', colors: { primary: '#2b2b3a' }, custom: { front: null, back: null } },
    shoes: { id: 'sneakers', colors: { primary: '#222' }, custom: { front: null } },
    accessories: [{ id: 'sunglasses', colors: {} }],
  },
];

let npcs = null; // set by createNpcs
let deskProp = null, deskFrames = null, speakerProps = [], speakerFrames = null;

/** Adds the DJ and two dancers as props. `avatarMod` = the avatar.js module (or null for the fallback figure). */
export function createNpcs(build, avatarMod) {
  const make = (spec, fbShirt, fbHair) => {
    try {
      if (avatarMod) return avatarMod.createAvatar(avatarMod.normalizeConfig(spec));
    } catch (e) { console.warn('[music] avatar failed, using fallback figure', e); }
    return fallbackAvatar(fbShirt, fbHair);
  };
  const mk = (id, avatar, fx, fy) => {
    const prop = { id, x: fx - 12, y: fy - 35, sprite: avatar.frame('down', 'idle', 0), sortY: fy, npc: true };
    build.props.push(prop);
    return { prop, avatar, fx, fy, dir: 'down', pose: 'idle', frame: 0 };
  };
  npcs = {
    dj: mk('dj', make(DJ_SPEC, '#2a1d4a', '#1d1316'), 352, 101),
    dancers: [
      mk('dancer-1', make(DANCER_SPECS[0], '#62e3ff', '#ff5fb0'), 178, 214),
      mk('dancer-2', make(DANCER_SPECS[1], '#ffd27a', '#59d36b'), 268, 228),
    ],
    lastCount: -1, flip: 0, toggle: 0,
  };
  return npcs;
}

// ------------------------------------------------------------------------------------------------
function build() {
  const { buf, signs } = buildBackground();
  const props = [];
  const sp = speakerProp('music-wall-speaker', 150, 28);
  props.push(sp);

  props.push({ id: 'bar-counter', x: 24, y: 96, sprite: barCounter(), sortY: 138, solid: { x: 24, y: 108, w: 116, h: 30 } });
  const seats = [];
  [[44, 'stool1'], [82, 'stool2'], [120, 'stool3']].forEach(([x, id]) => {
    props.push({
      id, x: x - 6, y: 138, sprite: stool(), sortY: 151,
      interact: { label: 'Sentar no banco', action: 'sit', seat: id, x: x - 8, y: 136, w: 16, h: 18 },
    });
    seats.push({ id, x, y: 152, dir: 'up' });
  });

  // DJ booth
  deskFrames = djDeskFrames();
  deskProp = {
    id: 'dj-desk', x: 272, y: 84, sprite: deskFrames[0], sortY: 136,
    solid: { x: 272, y: 100, w: 160, h: 34 },
    interact: { label: 'Mesa de DJ', action: 'dj:open', x: 272, y: 100, w: 160, h: 34, radius: 34 },
  };
  props.push(deskProp);

  // big speakers
  speakerFrames = [bigSpeaker(0), bigSpeaker(1), bigSpeaker(2)];
  speakerProps = [[78, 'music-speaker-l'], [344, 'music-speaker-r']].map(([x, id]) => {
    const p = { id, x, y: 180, sprite: speakerFrames[0], sortY: 232, bigSpeaker: true, solid: { x, y: 212, w: 28, h: 20 } };
    props.push(p);
    return p;
  });

  // lounge
  props.push({
    id: 'sofa-back', x: 376, y: 186, sprite: sofaBack(), sortY: 200,
    interact: { label: 'Sentar no sofá', action: 'sit', seat: 'sofa1', x: 376, y: 196, w: 30, h: 30 },
  });
  props.push({
    id: 'sofa-front', x: 376, y: 192, sprite: sofaFront(), sortY: 226, solid: { x: 376, y: 200, w: 60, h: 26 },
    interact: { label: 'Sentar no sofá', action: 'sit', seat: 'sofa2', x: 406, y: 196, w: 30, h: 30 },
  });
  seats.push({ id: 'sofa1', x: 391, y: 218, dir: 'down', hideLegs: true }, { id: 'sofa2', x: 421, y: 218, dir: 'down', hideLegs: true });
  props.push({ id: 'low-table', x: 388, y: 242, sprite: lowTable(), sortY: 262, solid: { x: 390, y: 252, w: 36, h: 10 } });

  // plants
  props.push({ id: 'plant-1', x: 14, y: 262, sprite: plant(3), sortY: 306, solid: { x: 20, y: 292, w: 16, h: 12 } });
  props.push({ id: 'plant-2', x: 404, y: 270, sprite: plant(8), sortY: 308, solid: { x: 410, y: 296, w: 16, h: 12 } });
  props.push({ id: 'plant-3', x: 146, y: 108, sprite: plant(5, 28, 44), sortY: 150, solid: { x: 152, y: 138, w: 16, h: 10 } });

  return {
    size: { w: W, h: H },
    background: buf,
    props,
    solids: shellSolids(W, H, { bottomDoor: DOOR }),
    seats,
    signs,
  };
}

// ------------------------------------------------------------------------------------------------
// Runtime
// ------------------------------------------------------------------------------------------------
const hsla = (h, s, l, a) => `hsla(${Math.round(h) % 360},${s}%,${l}%,${a.toFixed(3)})`;
const NEON_HUES = [330, 185, 270, 50, 140, 20];
const hash = (a, b, c) => {
  let h = Math.imul(a + 1, 374761393) ^ Math.imul(b + 7, 668265263) ^ Math.imul(c + 13, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};

function tilePattern(mode, tx, ty, n, bi) {
  switch (mode) {
    case 0: return (tx + ty + bi) & 1 ? 1 : 0.12;
    case 1: { const d = Math.hypot(tx - 6.5, (ty - 3) * 1.4); return (((d - n * 0.3) % 3) + 3) % 3 < 1.1 ? 1 : 0.1; }
    case 2: { const pos = Math.abs(((n * 0.45) % 26) - 13) + 0.5; return Math.max(0.08, 1 - Math.abs(tx - pos) / 3); }
    case 3: return ((ty + bi) % 7 === 0 || (ty + bi + 3) % 7 === 0) ? 1 : 0.1;
    case 4: return hash(tx, ty, n >> 1) > 0.72 ? 1 : 0.08;
    default: { const d = Math.abs(tx - 6.5) + Math.abs(ty - 3) * 1.6; return (((d - n * 0.35) % 6) + 6) % 6 < 1.6 ? 1 : 0.1; }
  }
}

function glow(ctx, x, y, rx, color, a) {
  const g = ctx.createRadialGradient(x, y, 1, x, y, rx);
  g.addColorStop(0, `rgba(${color},${a.toFixed(3)})`);
  g.addColorStop(1, `rgba(${color},0)`);
  ctx.fillStyle = g;
  ctx.fillRect(x - rx, y - rx, rx * 2, rx * 2);
}

const fxState = { phi: 0 };
let signsRef = null;

function musicState(game) {
  const m = game.music;
  const b = m?.beat ?? { pulse: 0, snare: 0, count: 0, bar: 0, loop: 0, step: 0 };
  return { playing: !!m?.playing, b };
}

export default {
  id: 'music',
  name: 'Sala de Música',
  build() {
    const bld = build();
    signsRef = bld.signs;
    return bld;
  },

  install(game, room) {
    game.interactions.on('dj:open', async (g) => {
      const mod = await import('../../ui/djPanel.js');
      mod.openDjPanel(g);
    });
    import('../../character/avatar.js')
      .then((m) => createNpcs(room.build, m), () => createNpcs(room.build, null))
      .catch((e) => { console.warn('[music] npc setup failed', e); });
    // the wall speaker of this room is always on
  },

  update(game, room, dt) {
    const { playing, b } = musicState(game);
    fxState.phi += dt * (playing ? 5.2 : 0);
    if (deskProp && deskFrames) deskProp.sprite = deskFrames[Math.floor((fxState.phi / (Math.PI * 2)) * 8) % 8];
    const lvl = playing ? (b.pulse > 0.72 ? 2 : b.pulse > 0.3 ? 1 : 0) : 0;
    for (const p of speakerProps) p.sprite = speakerFrames[lvl];
    if (!npcs) return;
    const changed = b.count !== npcs.lastCount;
    if (changed) {
      npcs.lastCount = b.count;
      if (b.count % 2 === 0) npcs.toggle ^= 1;
      if (b.count % 32 === 0) npcs.flip ^= 1;
    }
    const t = game.time ?? 0;
    // DJ: head-bob on the beat, alternating "scratch" poses
    const dj = npcs.dj;
    if (playing) {
      dj.prop.sprite = dj.avatar.frame('down', 'use', npcs.toggle);
      dj.prop.y = dj.fy - 35 + (b.pulse > 0.55 ? 1 : 0);
    } else {
      dj.prop.sprite = dj.avatar.frame('down', 'idle', Math.floor(t * 1.2) % 2);
      dj.prop.y = dj.fy - 35;
    }
    npcs.dancers.forEach((d, i) => {
      if (playing) {
        const dir = (npcs.flip ^ i) ? 'right' : (i ? 'left' : 'down');
        d.prop.sprite = d.avatar.frame(dir, 'walk', (b.count >> 1) % 4);
        d.prop.y = d.fy - 35 - (b.pulse > 0.5 ? 2 : 0);
        d.prop.x = d.fx - 12 + (npcs.toggle ? 1 : -1) * (i ? -1 : 1);
      } else {
        d.prop.sprite = d.avatar.frame('down', 'idle', Math.floor(t * 1.1 + i) % 2);
        d.prop.y = d.fy - 35; d.prop.x = d.fx - 12;
      }
    });
  },

  drawDynamic(game, room, layer, ctx) {
    const { playing, b } = musicState(game);
    const t = game.time ?? 0;
    const pulse = playing ? b.pulse : 0;
    if (layer === 'floor') {
      // dance floor tiles
      const n = b.count, bi = Math.floor(n / 4);
      const mode = playing ? (b.loop * 4 + b.bar) % 6 : -1;
      for (let ty = 0; ty < DF.ty; ty++)
        for (let tx = 0; tx < DF.tx; tx++) {
          let v, hue;
          if (playing) {
            v = tilePattern(mode, tx, ty, n, bi) * (0.5 + 0.5 * Math.min(1, pulse + 0.35));
            hue = NEON_HUES[(bi + mode + ((tx + ty) >> 3)) % NEON_HUES.length] + tx * 3;
          } else {
            const w = Math.sin(t * 0.8 + tx * 0.5 + ty * 0.35);
            v = w > 0.55 ? (w - 0.55) * 1.2 : 0; hue = 270 + tx * 6;
          }
          if (v < 0.04) continue;
          const x = DF.x + tx * 16, y = DF.y + ty * 16, a = Math.min(0.9, v * 0.85);
          ctx.fillStyle = hsla(hue, 100, 52, a);
          ctx.fillRect(x + 2, y + 2, 12, 12);
          if (v > 0.55) { ctx.fillStyle = hsla(hue, 100, 82, a * 0.7); ctx.fillRect(x + 5, y + 5, 6, 6); }
        }
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      // disco-ball light spots wandering over the floor
      const spotA = playing ? 0.2 + pulse * 0.1 : 0.05;
      for (let k = 0; k < 6; k++) {
        const ang = t * 0.55 + k * 1.05;
        const cx = 224 + Math.cos(ang * 1.3 + k) * 98, cy = 216 + Math.sin(ang + k * 0.7) * 46;
        const r = 12 + (k % 3) * 5;
        ctx.fillStyle = hsla(k * 60 + t * 30, 100, 62, spotA);
        ctx.beginPath(); ctx.ellipse(cx, cy, r, r * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      }
      // neon glows
      const flick = 0.85 + 0.15 * Math.sin(t * 7.3) * Math.sin(t * 2.1);
      const gA = (playing ? 0.22 + pulse * 0.2 : 0.16) * flick;
      if (signsRef) {
        glow(ctx, signsRef.club.cx, signsRef.club.cy, 64, '255,111,185', gA);
        glow(ctx, signsRef.dj.cx, signsRef.dj.cy, 40, '98,227,255', gA);
        glow(ctx, signsRef.bar.cx, signsRef.bar.cy, 48, '98,227,255', gA * 0.9);
      }
      glow(ctx, 352, 146, 90, '255,111,185', playing ? 0.14 + pulse * 0.2 : 0.07);
      glow(ctx, 82, 148, 70, '155,107,255', 0.1);
      for (const p of speakerProps) glow(ctx, p.x + 14, p.y + 50, 26 + pulse * 10, '98,227,255', playing ? 0.12 + pulse * 0.25 : 0.04);
      ctx.restore();
    } else if (layer === 'over') {
      // disco ball
      const { x, y, r } = BALL;
      ctx.fillStyle = 'rgba(30,26,44,0.9)';
      ctx.fillRect(x, 0, 1, y - r);
      ctx.fillStyle = '#120c14';
      ctx.beginPath(); ctx.arc(x + 0.5, y + 0.5, r + 1, 0, Math.PI * 2); ctx.fill();
      const rot = t * (playing ? 1.6 : 0.4);
      for (let j = -r; j <= r; j += 2)
        for (let i = -r; i <= r; i += 2) {
          if (i * i + j * j > r * r) continue;
          const lat = j / r, lon = Math.asin(Math.max(-1, Math.min(1, i / (r * Math.sqrt(1 - lat * lat) || 1)))) + rot;
          const sh = 0.5 + 0.5 * Math.sin(lon * 3 + lat * 4);
          const lit = Math.max(0, 1 - Math.hypot(i + 3, j + 3) / (r * 1.4));
          const v = 70 + sh * 70 + lit * 60 + (playing ? pulse * 25 : 0);
          ctx.fillStyle = `rgb(${v | 0},${(v * 0.98) | 0},${Math.min(255, v * 1.15) | 0})`;
          ctx.fillRect(x + i, y + j, 2, 2);
          if ((i + j + r) % 4 === 0) { ctx.fillStyle = 'rgba(18,12,20,0.6)'; ctx.fillRect(x + i, y + j + 1, 2, 1); }
        }
      ctx.fillStyle = '#fff';
      ctx.fillRect(x - 4, y - 5, 2, 2);
      if (playing) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let k = 0; k < 5; k++) {
          const a = t * 2.3 + k * 1.9, sx = x + Math.cos(a) * 16, sy = y + Math.sin(a * 1.2) * 14;
          const tw = 0.5 + 0.5 * Math.sin(t * 9 + k * 2.4);
          ctx.fillStyle = `rgba(255,255,255,${(0.25 + tw * 0.6).toFixed(2)})`;
          ctx.fillRect(sx, sy - 2, 1, 5); ctx.fillRect(sx - 2, sy, 5, 1);
        }
        glow(ctx, x, y, 38, '200,180,255', 0.1 + pulse * 0.12);
        ctx.restore();
      }
    }
  },
};
