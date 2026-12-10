// Preview of the music room (background + props, y-sorted) and sequencer unit checks.
import assert from 'node:assert/strict';
import { writePng } from './png.mjs';
import { blit, createBuffer } from '../gfx/draw.js';
import room, { createNpcs } from '../world/rooms/music.js';
import { TRACKS, eventsForStep, stepDuration, trackDuration } from '../systems/music.js';

const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim/';

// ---- sequencer checks
assert(TRACKS.length >= 6);
for (const t of TRACKS) {
  for (const k of Object.values(t.drums)) assert.equal(k.length, 16, `${t.id} drum len`);
  for (const k of [t.chordPat, t.bassPat, ...t.lead]) assert.equal(k.length, 16, `${t.id} pattern len`);
  assert.equal(t.lead.length, t.bars); assert(t.chords.length >= t.bars);
  let n = 0, mn = 999, mx = 0;
  for (let l = 0; l < t.arr.length; l++) for (let s = 0; s < t.bars * 16; s++) for (const e of eventsForStep(t, l, s)) {
    n++;
    for (const m of [e.midi, ...(e.notes ?? [])]) if (m) { mn = Math.min(mn, m); mx = Math.max(mx, m); }
    assert(e.dur > 0 && Number.isFinite(e.vel));
  }
  assert(n > 100 && mn >= 24 && mx <= 100, `${t.id} range ${mn}-${mx}`);
  console.log(t.id.padEnd(10), t.bpm, 'bpm', trackDuration(t).toFixed(0) + 's', n, 'events', `midi ${mn}-${mx}`, 'step', stepDuration(t).toFixed(3));
}
const kicks = eventsForStep(TRACKS[3], 2, 0).filter((e) => e.inst === 'kick').length;
assert.equal(kicks, 1);
assert.equal(eventsForStep(TRACKS[0], 0, 0).some((e) => e.inst === 'kick'), false, 'intro has no drums');

// ---- room preview
let avatarMod = null;
try { avatarMod = await import('../character/avatar.js'); } catch (e) { console.log('avatar missing:', e.message); }
const bld = room.build();
assert.equal(bld.size.w, 448); assert.equal(bld.size.h, 320);
createNpcs(bld, avatarMod);
const img = createBuffer(448, 320);
blit(img, bld.background, 0, 0);
const sorted = [...bld.props].filter((p) => !p.hidden).sort((a, b) => (a.sortY ?? a.y + a.sprite.height) - (b.sortY ?? b.y + b.sprite.height));
for (const p of sorted) blit(img, p.sprite, Math.round(p.x), Math.round(p.y));
writePng(OUT + 'music-room.png', img, 2);
console.log('props', bld.props.length, 'seats', bld.seats.length, 'png ok');
