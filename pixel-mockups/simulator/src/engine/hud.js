// HUD drawn in screen space (640x360) on the game canvas: room name, status chips, hotbar, prompt.
const FONT = (px) => `${px}px PixelUI, "Courier New", monospace`;
const INK = '#120c14', WOOD1 = '#2a1d25', WOOD3 = '#54393a', WOOD4 = '#7a5646', TEXT = '#f1e6d0', ACCENT = '#f2c14e';

export function box(ctx, x, y, w, h, { fill = WOOD1, edge = WOOD3, hi = false } = {}) {
  ctx.fillStyle = INK; ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill; ctx.fillRect(x + 1, y + 1, w - 2, h - 2);
  ctx.fillStyle = hi ? ACCENT : edge; ctx.fillRect(x + 1, y + 1, w - 2, 1); ctx.fillRect(x + 1, y + 1, 1, h - 2);
}
export function text(ctx, str, x, y, { px = 10, color = TEXT, align = 'left' } = {}) {
  ctx.font = FONT(px); ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = INK; ctx.fillText(str, x + 1, y + 1);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

export function createHud(game) {
  const status = new Map();
  const hud = {
    setStatus(key, str) { if (str == null || str === '') status.delete(key); else status.set(key, String(str)); },
    statuses: status,
    draw(ctx, { roomName, prompt, debug }) {
      ctx.imageSmoothingEnabled = false;
      // room name
      ctx.font = FONT(10);
      const nw = Math.ceil(ctx.measureText(roomName ?? '').width) + 12;
      if (roomName) { box(ctx, 4, 4, nw, 16); text(ctx, roomName, 10, 16, { color: ACCENT }); }
      // status chips
      let cy = 24;
      for (const str of status.values()) {
        ctx.font = FONT(10);
        const w = Math.ceil(ctx.measureText(str).width) + 10;
        box(ctx, 4, cy, w, 14, { fill: '#3d3160', edge: '#5b4b8a' });
        text(ctx, str, 9, cy + 11);
        cy += 17;
      }
      // hotbar
      const inv = game.inventory;
      const S = 24, GAP = 3, N = 5, total = N * S + (N - 1) * GAP;
      const hx = Math.round((640 - total) / 2), hy = 360 - S - 6;
      for (let i = 0; i < N; i++) {
        const x = hx + i * (S + GAP);
        const item = inv?.items?.[i];
        const sel = inv && inv.selected === i;
        box(ctx, x, hy, S, S, { fill: sel ? '#4a3a52' : WOOD1, edge: sel ? ACCENT : WOOD3, hi: sel });
        if (sel) { ctx.strokeStyle = ACCENT; ctx.lineWidth = 1; ctx.strokeRect(x + 0.5, hy + 0.5, S - 1, S - 1); }
        if (item?.icon) {
          const c = game.sprites.canvas(item.icon);
          if (c) ctx.drawImage(c, x + Math.round((S - c.width) / 2), hy + Math.round((S - c.height) / 2));
        }
        text(ctx, String(i + 1), x + 3, hy + 9, { px: 8, color: sel ? ACCENT : '#b6a58f' });
        if (item && typeof item.uses === 'number' && item.uses > 1) text(ctx, String(item.uses), x + S - 3, hy + S - 3, { px: 8, align: 'right' });
      }
      const cur = inv?.items?.[inv.selected];
      if (cur) text(ctx, `${cur.name}  (F usar)`, 320, hy - 4, { px: 10, align: 'center' });
      // prompt
      if (prompt) {
        const str = `E — ${prompt.label ?? 'Interagir'}`;
        ctx.font = FONT(10);
        const w = Math.ceil(ctx.measureText(str).width) + 12;
        const x = Math.max(4, Math.min(640 - w - 4, Math.round(prompt.sx - w / 2)));
        const y = Math.max(4, Math.min(360 - 40, Math.round(prompt.sy - 22)));
        box(ctx, x, y, w, 16, { fill: '#3b2a30', edge: ACCENT, hi: true });
        text(ctx, str, x + 6, y + 12);
      }
      if (debug) text(ctx, debug, 636, 12, { px: 8, align: 'right', color: '#8cf08c' });
    },
  };
  return hud;
}
