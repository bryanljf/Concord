// A tiny "paint" for the avatar's custom canvases (cap front, tee/hoodie front+back, bottoms, shoes).
// Mounts inside any host element (the editor swaps its content for it). Plain DOM + Canvas 2D.
//
//   const pp = openPixelPaint(host, {
//     title: 'Estampa da camiseta',
//     canvases: [{ key: 'front', label: 'Frente', w: 10, h: 8, grid: Grid|null }, { key: 'back', ... }],
//     makePreview(grids) -> [{ label, buf }]      // avatar frames drawn live while painting
//     onDone(grids), onCancel(),
//   });  pp.destroy()
//
// Grid = (string|null)[][] rows top→bottom, hex or null (transparent).

/** Curated 24-color palette shared with the editor. */
export const PALETTE = [
  '#120c14', '#3c3c49', '#7d848c', '#c3c9ce', '#ffffff', '#f1e6d0',
  '#c63a2f', '#e8434b', '#ff6fb9', '#9c1a63', '#7d50a3', '#47208a',
  '#1d3b5c', '#3f7bb5', '#5ec8e0', '#2ba5b6', '#3f7d24', '#8fd14f',
  '#f2c14e', '#e8863a', '#bf8560', '#6f4a2f', '#4e301d', '#e3b48b',
];

const clone = (g) => g.map((r) => r.slice());
const blank = (w, h) => Array.from({ length: h }, () => Array.from({ length: w }, () => null));
/** Fits a stored grid (any size or null) into w x h. */
function fit(grid, w, h) {
  const g = blank(w, h);
  if (Array.isArray(grid)) for (let y = 0; y < Math.min(h, grid.length); y++) for (let x = 0; x < Math.min(w, grid[y]?.length ?? 0); x++) g[y][x] = grid[y][x] ?? null;
  return g;
}
function bresenham(x0, y0, x1, y1, fn) {
  const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    fn(x0, y0);
    if (x0 === x1 && y0 === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) { err += dy; x0 += sx; }
    if (e2 <= dx) { err += dx; y0 += sy; }
  }
}
function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') el.className = v;
    else if (k === 'style') el.style.cssText = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  return el;
}
function drawBuf(canvas, buf, scale) {
  canvas.width = buf.width * scale; canvas.height = buf.height * scale;
  const tmp = document.createElement('canvas');
  tmp.width = buf.width; tmp.height = buf.height;
  tmp.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(buf.data), buf.width, buf.height), 0, 0);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(tmp, 0, 0, canvas.width, canvas.height);
}

const TOOLS = [
  ['pencil', 'Lápis', 'P'], ['eraser', 'Borracha', 'E'], ['bucket', 'Balde', 'B'],
  ['picker', 'Conta-gotas', 'I'], ['line', 'Linha', 'L'],
];

export function openPixelPaint(host, opts) {
  const defs = opts.canvases;
  const grids = {};
  const hist = {};
  for (const d of defs) { grids[d.key] = fit(d.grid, d.w, d.h); hist[d.key] = { undo: [], redo: [] }; }
  let curKey = defs[0].key;
  let tool = 'pencil';
  let color = PALETTE[6];
  let mirror = false;
  let hover = null;
  let drag = null; // { tool, erase, last, start, path }
  let linePath = null;
  let alive = true;

  const def = () => defs.find((d) => d.key === curKey);
  const grid = () => grids[curKey];
  const cellSize = () => { const d = def(); return Math.max(14, Math.min(48, Math.floor(460 / d.w), Math.floor(360 / d.h))); };

  // ---- DOM ----------------------------------------------------------------------------------
  const board = h('canvas', { class: 'pp-board' });
  const bctx = board.getContext('2d');
  const previews = h('div', { class: 'pp-previews' });
  const toolBtns = {};
  const toolRow = h('div', { class: 'pp-tools' }, TOOLS.map(([id, label, key]) => (toolBtns[id] = h('button', { class: 'btn', title: `${label} (${key})`, onClick: () => setTool(id) }, label))));
  const mirrorBtn = h('button', { class: 'btn', title: 'Espelhar o desenho na horizontal (M)', onClick: () => { mirror = !mirror; sync(); } }, 'Espelhar');
  const undoBtn = h('button', { class: 'btn', title: 'Desfazer (Ctrl+Z)', onClick: undo }, 'Desfazer');
  const redoBtn = h('button', { class: 'btn', title: 'Refazer (Ctrl+Y)', onClick: redo }, 'Refazer');
  const clearBtn = h('button', { class: 'btn', onClick: () => { snapshot(); grids[curKey] = blank(def().w, def().h); changed(); } }, 'Limpar');
  const tabs = h('div', { class: 'tabs pp-tabs' });
  const chip = h('span', { class: 'pp-chip' });
  const colorInput = h('input', { type: 'color', value: color, title: 'Cor personalizada', onInput: (e) => { color = e.target.value; if (tool === 'eraser') tool = 'pencil'; sync(); } });
  const swatches = PALETTE.map((c) => h('button', { class: 'swatch', style: `background:${c}`, title: c, onClick: () => { color = c; if (tool === 'eraser') tool = 'pencil'; colorInput.value = c; sync(); } }));
  const status = h('div', { class: 'pp-status' }, opts.hint ?? 'Botão direito apaga. Ctrl+Z desfaz, Ctrl+Y refaz. Esc volta ao editor.');
  const ok = h('button', { class: 'btn big', onClick: () => { destroy(); opts.onDone?.(exportGrids()); } }, 'OK');
  const cancel = h('button', { class: 'btn big', onClick: () => { destroy(); opts.onCancel?.(); } }, 'Cancelar');

  const root = h('div', { class: 'pp' },
    h('div', { class: 'pp-head' }, h('h3', {}, opts.title ?? 'Personalizar'), h('div', { class: 'pp-sub' }, 'Pinte pixel a pixel; o personagem atualiza ao lado.')),
    h('div', { class: 'pp-cols' },
      h('div', { class: 'pp-left' },
        tabs, toolRow,
        h('div', { class: 'pp-boardwrap' }, board),
        h('div', { class: 'pp-tools' }, mirrorBtn, undoBtn, redoBtn, clearBtn),
      ),
      h('div', { class: 'pp-right' },
        h('div', { class: 'pp-label' }, 'Cor ', chip, colorInput),
        h('div', { class: 'pp-palette' }, swatches),
        h('div', { class: 'pp-label' }, 'Prévia'),
        previews,
        status,
      ),
    ),
    h('div', { class: 'pp-foot' }, cancel, ok),
  );
  host.replaceChildren(root);

  // ---- state ops ---------------------------------------------------------------------------
  function exportGrids() { const o = {}; for (const d of defs) o[d.key] = clone(grids[d.key]); return o; }
  function snapshot() {
    const hs = hist[curKey];
    hs.undo.push(clone(grid()));
    if (hs.undo.length > 100) hs.undo.shift();
    hs.redo.length = 0;
  }
  function undo() { const hs = hist[curKey]; const p = hs.undo.pop(); if (!p) return; hs.redo.push(clone(grid())); grids[curKey] = p; changed(); }
  function redo() { const hs = hist[curKey]; const p = hs.redo.pop(); if (!p) return; hs.undo.push(clone(grid())); grids[curKey] = p; changed(); }
  function setTool(t) { tool = t; sync(); }
  function plot(x, y, c) {
    const d = def();
    const put = (px) => { if (px >= 0 && px < d.w && y >= 0 && y < d.h) grid()[y][px] = c; };
    put(x);
    if (mirror) put(d.w - 1 - x);
  }
  function flood(x, y, c) {
    const g = grid(), d = def();
    const target = g[y][x];
    if (target === c) return;
    const stack = [[x, y]];
    while (stack.length) {
      const [cx, cy] = stack.pop();
      if (cx < 0 || cy < 0 || cx >= d.w || cy >= d.h || g[cy][cx] !== target) continue;
      g[cy][cx] = c;
      stack.push([cx + 1, cy], [cx - 1, cy], [cx, cy + 1], [cx, cy - 1]);
    }
  }
  const cellAt = (e) => {
    const r = board.getBoundingClientRect(), d = def();
    const x = Math.floor(((e.clientX - r.left) / r.width) * d.w), y = Math.floor(((e.clientY - r.top) / r.height) * d.h);
    return x >= 0 && y >= 0 && x < d.w && y < d.h ? [x, y] : null;
  };

  let rafPending = false;
  function changed() { if (rafPending) return; rafPending = true; requestAnimationFrame(() => { rafPending = false; if (alive) { render(); renderPreviews(); sync(); } }); }

  // ---- rendering ---------------------------------------------------------------------------
  function render() {
    const d = def(), s = cellSize(), g = grid();
    if (board.width !== d.w * s || board.height !== d.h * s) { board.width = d.w * s; board.height = d.h * s; }
    const ctx = bctx;
    for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
      ctx.fillStyle = (x + y) % 2 ? '#2a2433' : '#332c3d';
      ctx.fillRect(x * s, y * s, s, s);
      const c = g[y][x];
      if (c) { ctx.fillStyle = c; ctx.fillRect(x * s, y * s, s, s); }
    }
    if (linePath) {
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = color;
      for (const [x, y] of linePath) { ctx.fillRect(x * s, y * s, s, s); if (mirror) ctx.fillRect((d.w - 1 - x) * s, y * s, s, s); }
      ctx.globalAlpha = 1;
    }
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= d.w; x++) { ctx.moveTo(x * s + 0.5, 0); ctx.lineTo(x * s + 0.5, d.h * s); }
    for (let y = 0; y <= d.h; y++) { ctx.moveTo(0, y * s + 0.5); ctx.lineTo(d.w * s, y * s + 0.5); }
    ctx.stroke();
    if (mirror) { ctx.strokeStyle = '#f2c14e'; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo((d.w * s) / 2, 0); ctx.lineTo((d.w * s) / 2, d.h * s); ctx.stroke(); ctx.setLineDash([]); }
    if (hover) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.strokeRect(hover[0] * s + 1, hover[1] * s + 1, s - 2, s - 2); }
  }
  function renderPreviews() {
    let frames = [];
    try { frames = opts.makePreview?.(exportGrids()) ?? []; } catch (e) { console.warn('[pixelPaint] preview failed', e); }
    if (previews.children.length !== frames.length) {
      previews.replaceChildren(...frames.map((f) => h('figure', { class: 'pp-fig' }, h('canvas', {}), h('figcaption', {}, f.label ?? ''))));
    }
    frames.forEach((f, i) => drawBuf(previews.children[i].firstChild, f.buf, 5));
  }
  function sync() {
    for (const [id, b] of Object.entries(toolBtns)) b.classList.toggle('on', id === tool);
    mirrorBtn.classList.toggle('on', mirror);
    undoBtn.disabled = !hist[curKey].undo.length;
    redoBtn.disabled = !hist[curKey].redo.length;
    chip.style.background = tool === 'eraser' ? 'transparent' : color;
    chip.textContent = tool === 'eraser' ? 'x' : '';
    colorInput.value = /^#[0-9a-f]{6}$/i.test(color) ? color : '#000000';
    swatches.forEach((s, i) => s.classList.toggle('active', PALETTE[i].toLowerCase() === color.toLowerCase() && tool !== 'eraser'));
    tabs.replaceChildren(...(defs.length > 1 ? defs.map((d) => h('button', { class: d.key === curKey ? 'active' : '', onClick: () => { curKey = d.key; linePath = null; render(); sync(); } }, d.label)) : []));
    tabs.style.display = defs.length > 1 ? '' : 'none';
  }

  // ---- pointer input -----------------------------------------------------------------------
  board.addEventListener('contextmenu', (e) => e.preventDefault());
  board.addEventListener('pointerdown', (e) => {
    const cell = cellAt(e);
    if (!cell) return;
    e.preventDefault();
    board.setPointerCapture(e.pointerId);
    const erase = e.button === 2 || tool === 'eraser';
    const t = e.button === 2 && tool !== 'bucket' && tool !== 'line' ? 'eraser' : tool;
    const c = erase ? null : color;
    if (t === 'picker') {
      const picked = grid()[cell[1]][cell[0]];
      if (picked) { color = picked; tool = 'pencil'; sync(); render(); }
      return;
    }
    snapshot();
    if (t === 'bucket') { flood(cell[0], cell[1], e.button === 2 ? null : color); drag = null; changed(); return; }
    if (t === 'line') { drag = { tool: 'line', start: cell, c }; linePath = [cell]; render(); return; }
    drag = { tool: 'draw', last: cell, c };
    plot(cell[0], cell[1], c);
    changed();
  });
  board.addEventListener('pointermove', (e) => {
    const cell = cellAt(e);
    hover = cell;
    if (drag && cell) {
      if (drag.tool === 'draw') {
        bresenham(drag.last[0], drag.last[1], cell[0], cell[1], (x, y) => plot(x, y, drag.c));
        drag.last = cell; changed();
      } else if (drag.tool === 'line') {
        linePath = []; bresenham(drag.start[0], drag.start[1], cell[0], cell[1], (x, y) => linePath.push([x, y]));
      }
    }
    render();
  });
  board.addEventListener('pointerleave', () => { hover = null; render(); });
  const endDrag = () => {
    if (drag?.tool === 'line' && linePath) { for (const [x, y] of linePath) plot(x, y, drag.c); linePath = null; changed(); }
    drag = null;
  };
  board.addEventListener('pointerup', endDrag);
  board.addEventListener('pointercancel', endDrag);

  // ---- keyboard ----------------------------------------------------------------------------
  function onKey(e) {
    if (!root.isConnected) { window.removeEventListener('keydown', onKey, true); return; }
    const inInput = e.target?.tagName === 'INPUT' && e.target.type !== 'color';
    if (inInput) return;
    const k = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.stopPropagation(); e.shiftKey ? redo() : undo(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); e.stopPropagation(); redo(); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const map = { p: 'pencil', e: 'eraser', b: 'bucket', i: 'picker', l: 'line' };
    if (map[k]) { setTool(map[k]); e.stopPropagation(); } else if (k === 'm') { mirror = !mirror; sync(); render(); e.stopPropagation(); }
  }
  window.addEventListener('keydown', onKey, true);

  function destroy() { alive = false; window.removeEventListener('keydown', onKey, true); }

  sync(); render(); renderPreviews();
  return { destroy, get grids() { return exportGrids(); } };
}
