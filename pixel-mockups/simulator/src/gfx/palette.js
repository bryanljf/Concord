// Shared ramps (darkest → lightest, 5 tones) and a ramp generator for user-picked colors.
// FROZEN: add new ramps freely in your own modules; don't change these.
import { hex } from './draw.js';

const ramp = (...cs) => cs.map(hex);

export const RAMPS = {
  wall: ramp('#8f7d64', '#a8957a', '#bfac90', '#cfbea3', '#ddcfb6'),
  wain: ramp('#3e2718', '#573722', '#6f4a2f', '#8a5f3e', '#a3764f'),
  floor: ramp('#3b2617', '#4f3420', '#64432a', '#785236', '#8c6342'),
  tile: ramp('#6f7a80', '#8d989e', '#aab4b9', '#c6ced2', '#e2e8ea'), // bathroom/kitchen tiles
  frame: ramp('#8d8679', '#b4ad9f', '#d3cdc1', '#e7e2d8', '#f6f3ec'),
  glass: ramp('#3f6f96', '#5d8fb8', '#7fb1d6', '#a7cde8', '#d6ecf7'),
  curtain: ramp('#5a2d3e', '#7a3e52', '#9a5366', '#b46d7d', '#cc8b97'),
  metal: ramp('#141419', '#1f1f27', '#2c2c36', '#3c3c49', '#565667'),
  steel: ramp('#5b6168', '#7d848c', '#a0a7ae', '#c3c9ce', '#e6eaed'),
  cab: ramp('#3e2718', '#5a3922', '#77502f', '#95683f', '#b08250'),
  rug: ramp('#1f4346', '#2b5a5e', '#3a7479', '#4f8e92', '#e6dbc0'),
  sofa: ramp('#6b4210', '#8f5a17', '#b57422', '#d18f33', '#e9b25a'),
  leaf: ramp('#183f22', '#24592f', '#33763d', '#4b9550', '#77bd68'),
  weed: ramp('#1c3d12', '#2c5c1a', '#3f7d24', '#5ea333', '#8fd14f'),
  grass: ramp('#2a4a1e', '#3b6629', '#4f8435', '#68a343', '#8cc45a'),
  pot: ramp('#7d7468', '#a39a8c', '#c4bcae', '#dcd6ca', '#efebe3'),
  terracotta: ramp('#6e2f1c', '#94422a', '#b85a3a', '#d27a52', '#e8a07a'),
  lamp: ramp('#b49a5e', '#d4bd85', '#ebd9a6', '#f6ecc6', '#fffbe6'),
  screen: ramp('#1f2f73', '#2f45a3', '#4660c9', '#6a6fd6', '#8f72d9'),
  neonPink: ramp('#5a0f3a', '#9c1a63', '#e0308f', '#ff6fb9', '#ffc2e3'),
  neonCyan: ramp('#0b3f52', '#11708f', '#1fb3d6', '#62e3ff', '#c7f6ff'),
  neonPurple: ramp('#2a1252', '#47208a', '#6d34c9', '#9b6bff', '#d2bdff'),
  beer: ramp('#7a5a12', '#b08419', '#d9a92a', '#f2cd55', '#fff1b0'),
  book: [
    ramp('#5c1d1d', '#8c2c2a', '#b54038', '#d0614f', '#e88a72'),
    ramp('#1d3b5c', '#2b5a8c', '#3f7bb5', '#5f9bd0', '#8fbde6'),
    ramp('#2b4a1f', '#3f6e2c', '#5a9640', '#7bb35a', '#a3d07d'),
    ramp('#5c4a1d', '#8c702b', '#b5953f', '#d0b25f', '#e8d08a'),
    ramp('#3d2552', '#5c387a', '#7d50a3', '#9d72c2', '#c09ddc'),
  ],
};

// Skin tones for the avatar (5 tones each).
export const SKINS = {
  tone1: ramp('#a8735a', '#c99478', '#e8b896', '#f5d2b3', '#fde7d3'),
  tone2: ramp('#9a6448', '#c48b66', '#e3b48b', '#f2cfac', '#f9e3cb'),
  tone3: ramp('#7a4a33', '#9e6646', '#bf8560', '#d6a27c', '#e8c0a0'),
  tone4: ramp('#4f2e1f', '#6e422c', '#8c5a3c', '#a87656', '#c39474'),
  tone5: ramp('#2e1a12', '#43281b', '#5b3828', '#76503b', '#936b54'),
};

function hexToHsl(c) {
  const [r, g, b] = hex(c).map((v) => v / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  let h = 0, s = 0;
  const l = (max + min) / 2;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    h /= 6;
  }
  return [h * 360, s, l];
}
function hslToRgb(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  const f = (n) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return [f(0), f(8), f(4), 255];
}
/**
 * 5-tone ramp around a base color (index 2 = the base), Mystic-Woods-like hue shifting: shadows go
 * cooler/purpler and more saturated, highlights warmer and lighter. Use for user-picked colors.
 */
export function rampFrom(base) {
  const [h, s, l] = hexToHsl(base);
  return [
    hslToRgb(h - 18, Math.min(1, s * 1.05 + 0.05), Math.max(0.04, l * 0.42)),
    hslToRgb(h - 9, Math.min(1, s * 1.02 + 0.03), Math.max(0.06, l * 0.7)),
    hex(base),
    hslToRgb(h + 8, s * 0.95, Math.min(0.94, l + (1 - l) * 0.28)),
    hslToRgb(h + 14, s * 0.85, Math.min(0.97, l + (1 - l) * 0.55)),
  ];
}
