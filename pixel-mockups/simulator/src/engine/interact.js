// Interaction registry + hotspot detection (E/Space near a hotspot, or click within 120 px).

const DEFAULT_RADIUS = 28;
const CLICK_RANGE = 120;

export function createInteractions(game) {
  const handlers = new Map();
  const api = {
    on(action, fn) {
      if (handlers.has(action)) console.warn(`[interactions] handler for "${action}" replaced`);
      handlers.set(action, fn);
    },
    has: (action) => handlers.has(action),
  };

  const isMine = (room, it) => { const s = game.player?.seated; return !!s && s.roomId === room.id && s.seatId === it.seat; };

  /** All active hotspots with their world rect. Seat hotspots read "Sentar", or "Levantar" for the seat you are on. */
  function hotspots() {
    const out = [];
    for (const room of game.map.rooms) {
      for (const prop of room.build.props) {
        const it = prop.interact;
        if (!it || prop.hidden) continue;
        const sit = it.action === 'sit';
        const mine = sit && isMine(room, it);
        out.push({
          prop, room, action: it.action, label: mine ? 'Levantar' : it.label, radius: it.radius ?? DEFAULT_RADIUS, mine,
          clickRadius: it.clickRadius ?? CLICK_RANGE, // how far a mouse click may reach (some props need you right next to them)
          // the seat you sit on lifts its rect so the "E — Levantar" prompt floats above your head
          rect: { x: room.x + it.x, y: room.y + it.y - (mine ? 26 : 0), w: it.w, h: it.h },
          hl: it.hl ? { x: room.x + it.hl.x, y: room.y + it.hl.y, w: it.hl.w, h: it.hl.h } : { x: room.x + it.x, y: room.y + it.y, w: it.w, h: it.h },
        });
      }
    }
    return out;
  }

  // ---- mouse hover (only used to highlight/aim at seats) ----
  let mouse = null;
  const cv = game.canvas;
  if (cv?.addEventListener) {
    cv.addEventListener('mousemove', (e) => { const r = cv.getBoundingClientRect(); mouse = { u: (e.clientX - r.left) / r.width, v: (e.clientY - r.top) / r.height }; });
    cv.addEventListener('mouseleave', () => { mouse = null; });
  }
  const mouseWorld = () => (mouse ? { x: game.view.x + mouse.u * game.view.w, y: game.view.y + mouse.v * game.view.h } : null);
  const distTo = (r, x, y) => Math.hypot(Math.max(r.x - x, 0, x - (r.x + r.w)), Math.max(r.y - y, 0, y - (r.y + r.h)));

  /** Nearest hotspot whose radius reaches the player (measured from the player's body, a bit above the feet). */
  function nearest() {
    const p = game.player;
    let best = null;
    const hs = hotspots();
    for (const h of hs) {
      const d = h.mine ? -1 : distTo(h.rect, p.x, p.y - 6); // the seat you are on always wins
      if (d <= h.radius && (!best || d < best.dist)) best = { ...h, dist: d };
    }
    // pointing at a seat within reach aims the prompt/E at that seat
    const m = mouseWorld();
    if (m && !(best && best.mine)) {
      let aim = null;
      for (const h of hs) {
        if (h.action !== 'sit' || !(m.x >= h.rect.x - 2 && m.x < h.rect.x + h.rect.w + 2 && m.y >= h.rect.y - 2 && m.y < h.rect.y + h.rect.h + 2)) continue;
        const d = distTo(h.rect, p.x, p.y - 6);
        if (d <= CLICK_RANGE && (!aim || d < aim.dist)) aim = { ...h, dist: d };
      }
      if (aim) return aim;
    }
    return best;
  }

  function atPoint(wx, wy) {
    let best = null;
    for (const h of hotspots()) {
      if (wx >= h.rect.x - 4 && wx < h.rect.x + h.rect.w + 4 && wy >= h.rect.y - 4 && wy < h.rect.y + h.rect.h + 4) {
        const d = distTo(h.rect, game.player.x, game.player.y - 6);
        if (!best || d < best.dist) best = { ...h, dist: d };
      }
    }
    return best;
  }

  function trigger(h) {
    const p = game.player;
    if (h.action === 'sit') {
      const seat = h.prop.interact.seat;
      if (p.seated && p.seated.seatId === seat && p.seated.roomId === h.room.id) p.stand();
      else if (p.walkToSeat) p.walkToSeat(h.room.id, seat); // walks around the furniture, then sits
      else p.sit(h.room.id, seat);
      return;
    }
    const fn = handlers.get(h.action);
    if (!fn) { console.debug(`[interactions] no handler for "${h.action}"`); return; }
    try { fn(game, h.prop, h.room); } catch (e) { console.warn(`[interactions] "${h.action}" failed`, e); }
  }

  // ---- seat highlight: a soft glowing outline on the aimed seat (drawn through the particle layer) ----
  let stamp = 0;
  game.particles?.define?.('seat-hl', {
    life: 5,
    update(p) { if (p.stamp !== stamp) p.age = p.life; },
    draw(ctx, p) {
      const r = p.rect, t = game.time ?? 0;
      const pulse = 0.5 + 0.5 * Math.sin(t * 5);
      const a = p.mine ? 0.35 : 0.5 + 0.3 * pulse;
      const col = p.mine ? '140,255,170' : '255,232,150';
      const x = Math.round(r.x), y = Math.round(r.y), w = Math.round(r.w), h = Math.round(r.h);
      ctx.fillStyle = `rgba(${col},${p.mine ? 0.06 : 0.1 + 0.06 * pulse})`;
      ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
      ctx.fillStyle = `rgba(${col},${a * 0.35})`; // outer glow ring
      ctx.fillRect(x - 1, y + 1, 1, h - 2); ctx.fillRect(x + w, y + 1, 1, h - 2); ctx.fillRect(x + 1, y - 1, w - 2, 1); ctx.fillRect(x + 1, y + h, w - 2, 1);
      ctx.fillStyle = `rgba(${col},${a})`; // outline with cut corners
      ctx.fillRect(x + 1, y, w - 2, 1); ctx.fillRect(x + 1, y + h - 1, w - 2, 1); ctx.fillRect(x, y + 1, 1, h - 2); ctx.fillRect(x + w - 1, y + 1, 1, h - 2);
    },
  });
  game.events?.on?.('tick', () => {
    const p = game.player;
    if (!p || !game.particles) return;
    stamp++;
    let h = null;
    if (!p.locked && !game.ui?.isOpen?.() && !p.busy) { const n = nearest(); if (n && n.action === 'sit') h = n; }
    else if (p.seated) h = hotspots().find((x) => x.mine) ?? null;
    if (h) game.particles.emit('seat-hl', h.hl.x, h.hl.y, { rect: h.hl, mine: h.mine, stamp });
  });

  return Object.assign(api, { hotspots, nearest, atPoint, trigger, CLICK_RANGE });
}
