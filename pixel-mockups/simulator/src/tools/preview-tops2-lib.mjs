// Mini compositor for previewing tops/jackets/dresses without depending on avatar.js internals.
import { createBuffer, outlineSilhouette, blit, flipX } from '../gfx/draw.js';
import { SKINS, rampFrom } from '../gfx/palette.js';
import { pose as rigPose, ORDER, FRAME } from '../character/rig.js';
import { drawBody } from '../character/layers/body.js';
import { ITEMS as BOTTOMS } from '../character/layers/bottoms.js';
import { ITEMS as SHOES } from '../character/layers/shoes.js';
let HAIR = []; try { HAIR = (await import('../character/layers/hair.js')).ITEMS; } catch { /* hair.js mid-edit */ }
const mods = {};
for (const n of ['tops', 'hoodies', 'jackets', 'dresses']) {
  try { mods[n] = (await import(`../character/layers/${n}.js`)).ITEMS; } catch (e) { if (!/Cannot find|ERR_MODULE/.test(String(e))) throw e; mods[n] = []; }
}
export const TOPS = [...mods.tops, ...mods.hoodies, ...mods.jackets, ...mods.dresses];
const rampsOf = (c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, rampFrom(v)]));
const defs = (it) => Object.fromEntries(it.colors.map((c) => [c.key, c.default]));
export function render(top, { skin = 'tone2', bottom = 'jeans', hair = 'short', dir, pose, frame, colors } = {}) {
  const P = rigPose(dir, pose, frame);
  const buf = createBuffer(FRAME.w, FRAME.h);
  const S = SKINS[skin];
  const base = { skin: S, config: {}, effects: {}, hairRamp: rampFrom('#4e301d') };
  const ents = [];
  const add = (item, c, extra = {}) => ents.push({ item, opts: { ...base, colors: c, ramps: rampsOf(c), custom: {}, ...extra } });
  const b = BOTTOMS.find((i) => i.id === bottom);
  if (!top.fullBody && b) add(b, defs(b));
  const sh = SHOES.find((i) => i.id === 'sneakers') ?? SHOES[0];
  add(sh, defs(sh));
  add(top, colors ?? defs(top));
  const h = HAIR[0];
  if (h) ents.push({ item: h, opts: { ...base, colors: { color: '#4e301d', highlight: '#8a5a30' }, ramps: rampsOf({ color: '#4e301d', highlight: '#8a5a30' }), custom: {} } });
  const bo = { ...base, ramps: {}, colors: {}, custom: {} };
  for (const layer of ORDER) {
    drawBody(buf, P, bo, layer);
    for (const { item, opts } of ents) if (item.layers?.includes(layer)) item.draw(buf, P, opts, layer);
  }
  outlineSilhouette(buf);
  return dir === 'left' ? flipX(buf) : buf;
}
