// The player: movement with axis-separated collision, animation state, seats (walk-to-seat with a tiny
// path finder, sit-down transition, stand up in front of the furniture), actions, click-to-walk.
import { WORLD } from '../world/map.js';

const SPEED = 80;       // px/s
const BOX = { hw: 5, h: 5 }; // feet box: 10 wide, 5 tall, anchored at the feet (x, y)
const WALK_FPS = 8;
const IDLE_FPS = 2.5;
const SIT_SETTLE = 0.16;     // seconds of the "drop onto the cushion" after sliding into the seat
const SIT_DROP = 3;          // px the avatar starts above the seat when settling
const OPP = { up: 'down', down: 'up', left: 'right', right: 'left' };
const VEC = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] };

const hits = (r, x, y) => x - BOX.hw < r.x + r.w && x + BOX.hw > r.x && y - BOX.h < r.y + r.h && y > r.y;
const dirOf = (dx, dy) => (Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));

/** World-space solids near (x, y): room solids + prop.solid (both room-local in the room's build). */
export function nearbySolids(game, x, y, pad = 48) {
  const out = [];
  for (const room of game.map.rooms) {
    if (x < room.x - pad || x > room.x + room.w + pad || y < room.y - pad || y > room.y + room.h + pad) continue;
    for (const s of room.build.solids) out.push({ x: s.x + room.x, y: s.y + room.y, w: s.w, h: s.h });
    for (const p of room.build.props) if (p.solid && !p.hidden) out.push({ x: p.solid.x + room.x, y: p.solid.y + room.y, w: p.solid.w, h: p.solid.h });
  }
  return out;
}

export function createPlayer(game, avatarIn, start) {
  let walkT = 0, idleT = 0, breathT = 0, action = null, target = null, tween = null, ret = null, av = null;

  // ---- optional light tint on the avatar (e.g. the TV glow): player.tint = [r,g,b,alpha 0..1] | null ----
  const tintCache = new WeakMap();
  function tinted(buf) {
    const t = player.tint;
    if (!t || !(t[3] > 0.01) || !buf?.data) return buf;
    const q = (v) => Math.round(v / 16);
    const key = `${q(t[0])},${q(t[1])},${q(t[2])},${Math.round(t[3] * 40)}`;
    let m = tintCache.get(buf);
    if (!m) { m = new Map(); tintCache.set(buf, m); }
    let out = m.get(key);
    if (out) return out;
    if (m.size > 24) m.clear();
    out = { width: buf.width, height: buf.height, data: new Uint8Array(buf.data) };
    const a = t[3], d = out.data;
    for (let i = 0; i < d.length; i += 4) {
      if (!d[i + 3]) continue;
      d[i] = Math.min(255, d[i] + (t[0] - d[i]) * a * 0.7);
      d[i + 1] = Math.min(255, d[i + 1] + (t[1] - d[i + 1]) * a * 0.7);
      d[i + 2] = Math.min(255, d[i + 2] + (t[2] - d[i + 2]) * a * 0.7);
    }
    m.set(key, out);
    return out;
  }
  const wrapAvatar = (a) => {
    if (!a || a.__tintWrapped) return a;
    return new Proxy(a, {
      get(t, k) {
        if (k === '__tintWrapped') return true;
        if (k === 'frame') return (d, p, i) => tinted(t.frame(d, p, i));
        const v = t[k];
        return typeof v === 'function' ? v.bind(t) : v;
      },
      set(t, k, v) { t[k] = v; return true; },
    });
  };
  av = wrapAvatar(avatarIn);

  const player = {
    x: start.x, y: start.y, dir: 'down', pose: 'idle', frame: 0,
    seated: null, locked: false, moving: false, tint: null,
    get avatar() { return av; },
    set avatar(v) { av = wrapAvatar(v); },
    get busy() { return !!tween; },
    playAction(pose, ms = 1200) { action = { pose, t: 0, ms }; },
    /** Slides into the seat now (turn, slide, drop onto the cushion). */
    sit(roomId, seatId) {
      const room = game.map.room(roomId);
      const seat = room?.build.seats?.find((s) => s.id === seatId);
      if (!seat) { console.warn(`[player] seat ${roomId}/${seatId} not found`); return false; }
      if (!player.seated) ret = { x: player.x, y: player.y };
      target = null; action = null;
      const tx = room.x + seat.x, ty = room.y + seat.y;
      const dist = Math.hypot(tx - player.x, ty - player.y);
      tween = { kind: 'sit', fx: player.x, fy: player.y, tx, ty, t: 0, move: Math.min(0.5, Math.max(0.2, dist / 160)), settle: SIT_SETTLE, dir: seat.dir ?? player.dir };
      player.seated = { roomId, seatId, seat, hideLegs: !!seat.hideLegs, x: tx, y: ty };
      player.dir = seat.dir ?? player.dir;
      return true;
    },
    /** Walks to the front of the seat (path finding around furniture), then sits. */
    walkToSeat(roomId, seatId) {
      const room = game.map.room(roomId);
      const seat = room?.build.seats?.find((s) => s.id === seatId);
      if (!seat) return false;
      if (player.seated) { if (player.seated.seatId === seatId && player.seated.roomId === roomId) return true; player.stand(); }
      const sx = room.x + seat.x, sy = room.y + seat.y;
      if (Math.hypot(sx - player.x, sy - player.y) <= 24) return player.sit(roomId, seatId);
      const ap = exitPoint(room, seat, null) ?? { x: sx, y: sy };
      startPath(ap.x, ap.y, () => { if (!player.seated) player.sit(roomId, seatId); }, { x: sx, y: sy });
      return true;
    },
    /** Stands up in front of the seat (or where it is free), facing away from the furniture. */
    stand() {
      if (!player.seated) return;
      const { seat, roomId } = player.seated;
      const room = game.map.room(roomId);
      const sx = room.x + seat.x, sy = room.y + seat.y;
      const p = exitPoint(room, seat, ret) ?? ret ?? { x: sx, y: sy + 12 };
      player.x = p.x; player.y = p.y;
      if (p.x !== sx || p.y !== sy) player.dir = dirOf(p.x - sx, p.y - sy);
      player.seated = null; tween = null; ret = null; target = null; breathT = 0;
    },
    walkTo(x, y, then) { if (!player.seated) target = { path: [{ x, y }], then: then ?? null }; },
    cancelWalk() { target = null; },
    get target() { return target?.path?.[0] ? { x: target.path[target.path.length - 1].x, y: target.path[target.path.length - 1].y } : null; },
  };

  const free = (solids, x, y) => {
    if (x - BOX.hw < 0 || x + BOX.hw > WORLD.w || y - BOX.h < 0 || y > WORLD.h) return false;
    for (const s of solids) if (hits(s, x, y)) return false;
    return true;
  };

  /** A free standing spot next to a seat: seat.exit (room-local), `prefer` if close, then the front / back / sides. */
  function exitPoint(room, seat, prefer) {
    const sx = room.x + seat.x, sy = room.y + seat.y;
    const solids = nearbySolids(game, sx, sy, 80);
    const ok = (p) => p && p.x > room.x + 6 && p.x < room.x + room.w - 6 && p.y > room.y + 6 && p.y < room.y + room.h - 2 && free(solids, p.x, p.y);
    if (seat.exit && ok({ x: room.x + seat.exit.x, y: room.y + seat.exit.y })) return { x: room.x + seat.exit.x, y: room.y + seat.exit.y };
    if (prefer && Math.hypot(prefer.x - sx, prefer.y - sy) < 44 && ok(prefer)) return prefer;
    const d0 = seat.dir ?? 'down';
    // a sofa seen from behind (dir 'up' + hideLegs): you step out the back; everything else: out the front
    const order = seat.hideLegs && d0 === 'up' ? ['down', 'left', 'right', 'up'] : [d0, OPP[d0], ...(d0 === 'up' || d0 === 'down' ? ['left', 'right'] : ['down', 'up'])];
    for (const d of order) { // furthest-first priority is the direction, then the nearest free spot along it
      for (const dist of [14, 20, 28, 38, 50, 64]) {
        const p = { x: sx + VEC[d][0] * dist, y: sy + VEC[d][1] * dist };
        if (ok(p)) return p;
      }
    }
    return null;
  }

  // ---- tiny grid path finder (bounded box around start/goal; 4 px cells, 8-neighbours) ----
  function findPath(gx, gy) {
    const sx = player.x, sy = player.y, CELL = 4, PAD = 90;
    const x0 = Math.max(0, Math.min(sx, gx) - PAD), y0 = Math.max(0, Math.min(sy, gy) - PAD);
    const x1 = Math.min(WORLD.w, Math.max(sx, gx) + PAD), y1 = Math.min(WORLD.h, Math.max(sy, gy) + PAD);
    const cols = Math.ceil((x1 - x0) / CELL), rows = Math.ceil((y1 - y0) / CELL);
    if (cols * rows > 40000) return null;
    const solids = nearbySolids(game, (sx + gx) / 2, (sy + gy) / 2, Math.max(x1 - x0, y1 - y0));
    const px = (c) => x0 + c * CELL + CELL / 2, py = (r) => y0 + r * CELL + CELL / 2;
    const cell = (x, y) => ({ c: Math.max(0, Math.min(cols - 1, Math.floor((x - x0) / CELL))), r: Math.max(0, Math.min(rows - 1, Math.floor((y - y0) / CELL))) });
    const idx = (c, r) => r * cols + c;
    const blocked = new Int8Array(cols * rows); // 0 unknown, 1 free, 2 blocked
    const isFree = (c, r) => { const i = idx(c, r); if (!blocked[i]) blocked[i] = free(solids, px(c), py(r)) ? 1 : 2; return blocked[i] === 1; };
    const a = cell(sx, sy), b = cell(gx, gy);
    const prev = new Int32Array(cols * rows).fill(-1), cost = new Float32Array(cols * rows).fill(Infinity);
    const open = [[0, idx(a.c, a.r)]];
    cost[idx(a.c, a.r)] = 0;
    const goal = idx(b.c, b.r);
    let found = false;
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
      const [, cur] = open.splice(bi, 1)[0];
      if (cur === goal) { found = true; break; }
      const cc = cur % cols, cr = (cur - cc) / cols;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        if (!dc && !dr) continue;
        const nc = cc + dc, nr = cr + dr;
        if (nc < 0 || nr < 0 || nc >= cols || nr >= rows) continue;
        if (!isFree(nc, nr) && idx(nc, nr) !== goal) continue;
        if (dc && dr && (!isFree(cc + dc, cr) || !isFree(cc, cr + dr))) continue; // no corner cutting
        const ni = idx(nc, nr), nc2 = cost[cur] + (dc && dr ? 1.414 : 1);
        if (nc2 < cost[ni]) { cost[ni] = nc2; prev[ni] = cur; open.push([nc2 + Math.hypot(nc - b.c, nr - b.r), ni]); }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let i = goal; i !== -1; i = prev[i]) cells.push(i);
    cells.reverse();
    let pts = cells.map((i) => ({ x: px(i % cols), y: py(Math.floor(i / cols)) }));
    pts[pts.length - 1] = { x: gx, y: gy };
    // string-pulling: keep a waypoint only where the straight line to the next one is blocked
    const clear = (p, q) => {
      const n = Math.ceil(Math.hypot(q.x - p.x, q.y - p.y) / 2);
      for (let i = 1; i <= n; i++) if (!free(solids, p.x + ((q.x - p.x) * i) / n, p.y + ((q.y - p.y) * i) / n)) return false;
      return true;
    };
    const out = [];
    let cur = { x: sx, y: sy }, i = 0;
    while (i < pts.length) {
      let j = pts.length - 1;
      while (j > i && !clear(cur, pts[j])) j--;
      out.push(pts[j]);
      cur = pts[j]; i = j + 1;
    }
    return out;
  }

  function startPath(gx, gy, then, near) {
    const path = findPath(gx, gy);
    target = { path: path && path.length ? path : [{ x: gx, y: gy }], then, near };
  }

  /** Moves by (dx, dy) sliding along each axis; returns true if it moved at all. */
  function move(dx, dy) {
    const solids = nearbySolids(game, player.x, player.y);
    let moved = false;
    if (dx && free(solids, player.x + dx, player.y)) { player.x += dx; moved = true; }
    if (dy && free(solids, player.x, player.y + dy)) { player.y += dy; moved = true; }
    return moved;
  }

  const finishTarget = (ok) => {
    const t = target;
    target = null;
    if (t?.then && (ok || (t.near && Math.hypot(t.near.x - player.x, t.near.y - player.y) <= 40))) t.then();
  };

  player.update = function update(dt) {
    const input = game.input;
    const locked = player.locked || game.ui.isOpen();
    let moving = false;
    let yOff = 0, slide = false;

    if (tween) {
      tween.t += dt;
      const k = Math.min(1, tween.t / tween.move);
      const e = k * k * (3 - 2 * k);
      player.x = tween.fx + (tween.tx - tween.fx) * e;
      player.y = tween.fy + (tween.ty - tween.fy) * e;
      slide = k < 1;
      if (!slide) { // settle: drop the last px onto the cushion
        const s = Math.min(1, (tween.t - tween.move) / tween.settle);
        yOff = -SIT_DROP * (1 - s * s);
        if (s >= 1) { tween = null; yOff = 0; breathT = 0; }
      }
    } else if (!locked) {
      let dx = (input.down('right') ? 1 : 0) - (input.down('left') ? 1 : 0);
      let dy = (input.down('down') ? 1 : 0) - (input.down('up') ? 1 : 0);
      if (player.seated && (dx || dy || input.pressed('cancel'))) player.stand();
      if (!player.seated) {
        if (dx || dy) target = null;
        else if (target) {
          let wp = target.path[0];
          let tx = wp.x - player.x, ty = wp.y - player.y, d = Math.hypot(tx, ty);
          if (d < 2) {
            target.path.shift();
            if (!target.path.length) { finishTarget(true); wp = null; } else { wp = target.path[0]; tx = wp.x - player.x; ty = wp.y - player.y; d = Math.hypot(tx, ty); }
          }
          if (wp && target && d >= 2) { dx = tx / d; dy = ty / d; }
        }
        if (dx || dy) {
          const len = Math.hypot(dx, dy);
          // drunk (×0.8) / Red Bull (×1.2) come from the items system
          const mul = game.status?.speedMultiplier?.() ?? 1;
          const step = SPEED * mul * dt / len;
          const ox = player.x, oy = player.y;
          if (!move(dx * step, dy * step)) { if (target) finishTarget(false); } else moving = true;
          // facing: along the dominant axis; on a perfect diagonal keep the current axis if it still applies
          if (Math.abs(dx) > Math.abs(dy) + 1e-6) player.dir = dx > 0 ? 'right' : 'left';
          else if (Math.abs(dy) > Math.abs(dx) + 1e-6) player.dir = dy > 0 ? 'down' : 'up';
          else if (!((dx > 0 && player.dir === 'right') || (dx < 0 && player.dir === 'left') || (dy > 0 && player.dir === 'down') || (dy < 0 && player.dir === 'up'))) player.dir = dx > 0 ? 'right' : 'left';
          if (target && Math.hypot(player.x - ox, player.y - oy) < 1e-6) finishTarget(false);
        }
      }
    }
    player.moving = moving;
    if (moving) action = null;

    // seated idle: a slow 1 px "breath" (the sofa crops the legs, so it reads as the chest rising)
    if (player.seated && !tween) {
      breathT += dt;
      player.x = player.seated.x;
      yOff = Math.sin(breathT * 2.1) > 0.55 ? -1 : 0;
      player.y = player.seated.y + yOff;
    } else {
      player.x = Math.round(player.x * 100) / 100;
      if (tween) player.y += yOff;
    }

    if (action) { action.t += dt * 1000; if (action.t >= action.ms) action = null; }

    // animation state
    if (player.seated && !(tween && slide)) { player.pose = 'sit'; player.frame = 0; }
    else if (tween && slide) {
      // sliding toward the seat: walk if facing where we go, otherwise a standing slide
      const mv = dirOf(tween.tx - tween.fx, tween.ty - tween.fy);
      if (mv === player.dir) { walkT += dt * WALK_FPS; player.pose = 'walk'; player.frame = Math.floor(walkT) % 4; }
      else { player.pose = 'idle'; player.frame = 0; }
    }
    else if (action) { player.pose = action.pose; player.frame = action.pose === 'use' ? (action.t < action.ms * 0.3 ? 0 : 1) : Math.floor(action.t / 250) % 2; }
    else if (moving) { walkT += dt * WALK_FPS; player.pose = 'walk'; player.frame = Math.floor(walkT) % 4; }
    else { idleT += dt * IDLE_FPS; player.pose = 'idle'; player.frame = Math.floor(idleT) % 2; if (walkT) walkT = 0; }
  };

  return player;
}
