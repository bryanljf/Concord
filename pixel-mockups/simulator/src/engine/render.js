// Frame rendering: backgrounds, floor layer, y-sorted props + actors, over layer, particles, HUD, debug.
import { createPlaceholderAvatar } from './placeholder.js';

export const VIEW = { w: 640, h: 360 };

const visible = (game, r) => r.x < game.view.x + VIEW.w && r.x + r.w > game.view.x && r.y < game.view.y + VIEW.h && r.y + r.h > game.view.y;

function dynamic(game, room, layer, ctx) {
  const fn = room.module.drawDynamic;
  if (!fn) return;
  ctx.save();
  ctx.translate(room.x, room.y);
  try { fn.call(room.module, game, room, layer, ctx); } catch (e) { if (!room._dynWarned) { room._dynWarned = true; console.warn(`[render] drawDynamic(${room.id}) failed`, e); } }
  ctx.restore();
}

function propSprite(game, prop) {
  if (prop.frames?.length) return game.sprites.canvas(prop.frames[Math.floor(game.time * (prop.fps ?? 4)) % prop.frames.length]);
  return game.sprites.canvas(prop.sprite);
}

function drawPlayer(game, ctx) {
  const p = game.player;
  let buf;
  try { buf = p.avatar.frame(p.dir, p.pose, p.frame); } catch (e) {
    console.warn('[render] avatar.frame failed, falling back to placeholder', e);
    p.avatar = createPlaceholderAvatar();
    buf = p.avatar.frame(p.dir, p.pose, p.frame);
  }
  // `player.offset` = a purely visual nudge (vomit shaking, hops); collisions use p.x/p.y
  const px = Math.round(p.x + (p.offset?.x ?? 0)), py = Math.round(p.y + (p.offset?.y ?? 0));
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath(); ctx.ellipse(px, py - 1, p.pose === 'sit' ? 6 : 7, 2.5, 0, 0, Math.PI * 2); ctx.fill();
  const c = game.sprites.canvas(buf);
  if (!c) return;
  if (p.seated?.hideLegs) ctx.drawImage(c, 0, 0, c.width, 28, px - 12, py - 35, c.width, 28);
  else ctx.drawImage(c, px - 12, py - 35);
}

export function render(game, ctx, hudState) {
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0d0a12';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.save();
  ctx.translate(-game.view.x, -game.view.y);

  const rooms = game.map.rooms.filter((r) => visible(game, r));
  for (const r of rooms) ctx.drawImage(r.bgCanvas, r.x, r.y);
  for (const r of rooms) dynamic(game, r, 'floor', ctx);

  const items = [];
  for (const r of rooms) {
    for (const prop of r.build.props) {
      if (prop.hidden) continue;
      const spr = propSprite(game, prop);
      if (!spr) continue;
      items.push({ y: r.y + (prop.sortY ?? prop.y + spr.height), draw: () => ctx.drawImage(spr, r.x + Math.round(prop.x), r.y + Math.round(prop.y)) });
    }
  }
  items.push({ y: game.player.y, draw: () => drawPlayer(game, ctx) });
  items.sort((a, b) => a.y - b.y); // stable: equal keys keep insertion order (props before the player)
  for (const it of items) it.draw();

  for (const r of rooms) dynamic(game, r, 'over', ctx);
  game.particles.draw(ctx);

  if (game.debug.on) {
    ctx.lineWidth = 1;
    for (const r of rooms) {
      ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.strokeRect(r.x + 0.5, r.y + 0.5, r.w - 1, r.h - 1);
      ctx.fillStyle = 'rgba(255,0,0,.35)'; ctx.strokeStyle = 'rgba(255,60,60,.9)';
      for (const s of r.build.solids) { ctx.fillRect(r.x + s.x, r.y + s.y, s.w, s.h); ctx.strokeRect(r.x + s.x + 0.5, r.y + s.y + 0.5, s.w - 1, s.h - 1); }
      for (const p of r.build.props) if (p.solid && !p.hidden) { ctx.fillRect(r.x + p.solid.x, r.y + p.solid.y, p.solid.w, p.solid.h); }
    }
    ctx.fillStyle = 'rgba(80,255,120,.3)'; ctx.strokeStyle = 'rgba(80,255,120,.9)';
    for (const h of game.interactions.hotspots()) { ctx.fillRect(h.rect.x, h.rect.y, h.rect.w, h.rect.h); ctx.strokeRect(h.rect.x + 0.5, h.rect.y + 0.5, h.rect.w - 1, h.rect.h - 1); }
    const p = game.player;
    ctx.strokeStyle = '#ffd400'; ctx.strokeRect(Math.round(p.x) - 5 + 0.5, Math.round(p.y) - 5 + 0.5, 9, 4);
  }
  ctx.restore();

  game.hud.draw(ctx, hudState);

  if (game.debug.minimap) {
    const s = 0.1, mw = Math.round(1280 * s), mh = Math.round(672 * s), ox = VIEW.w - mw - 6, oy = VIEW.h - mh - 6;
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(ox - 2, oy - 2, mw + 4, mh + 4);
    for (const r of game.map.rooms) ctx.drawImage(r.bgCanvas, ox + r.x * s, oy + r.y * s, r.w * s, r.h * s);
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.strokeRect(ox + game.view.x * s + 0.5, oy + game.view.y * s + 0.5, VIEW.w * s, VIEW.h * s);
    ctx.fillStyle = '#ffd400'; ctx.fillRect(ox + game.player.x * s - 1, oy + game.player.y * s - 1, 3, 3);
  }
}
