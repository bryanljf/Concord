// Small engine services: event bus, sprite canvas cache, particles, keyboard/mouse input.
import { toCanvas } from '../gfx/draw.js';

export function createEvents() {
  const map = new Map();
  return {
    on(name, cb) {
      if (!map.has(name)) map.set(name, new Set());
      map.get(name).add(cb);
      return () => map.get(name)?.delete(cb);
    },
    off(name, cb) { map.get(name)?.delete(cb); },
    emit(name, data) {
      for (const cb of [...(map.get(name) ?? [])]) {
        try { cb(data); } catch (e) { console.warn(`[events] handler for "${name}" failed`, e); }
      }
    },
  };
}

/** buffer -> canvas, cached per buffer object (WeakMap: freed with the buffer). */
export function createSprites() {
  const cache = new WeakMap();
  return {
    canvas(buffer) {
      if (!buffer) return null;
      if (buffer instanceof HTMLCanvasElement) return buffer;
      let c = cache.get(buffer);
      if (!c) { c = toCanvas(buffer); cache.set(buffer, c); }
      return c;
    },
  };
}

/** World-space particles. life/age are seconds. Capped so a runaway emitter cannot grow memory. */
export function createParticles(max = 800) {
  const kinds = new Map();
  const list = [];
  const warned = new Set();
  return {
    define(kind, def) { kinds.set(kind, def); },
    emit(kind, x, y, opts = {}) {
      const def = kinds.get(kind);
      if (!def) {
        if (!warned.has(kind)) { warned.add(kind); console.warn(`[particles] unknown kind "${kind}"`); }
        return null;
      }
      if (list.length >= max) list.shift();
      const p = { kind, x, y, age: 0, life: def.life ?? 1, ...opts };
      list.push(p);
      return p;
    },
    update(dt) {
      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        const def = kinds.get(p.kind);
        if (def?.update) { try { def.update(p, dt); } catch (e) { p.age = p.life; } }
        if (p.age >= p.life) list.splice(i, 1);
      }
    },
    draw(ctx) {
      for (const p of list) {
        const def = kinds.get(p.kind);
        if (!def?.draw) continue;
        ctx.save();
        try { def.draw(ctx, p, p.age); } catch (e) { p.age = p.life; }
        ctx.restore();
      }
    },
    get count() { return list.length; },
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  KeyE: 'interact', Space: 'interact', KeyF: 'use', Escape: 'cancel', KeyQ: 'cancel',
  Digit1: '1', Digit2: '2', Digit3: '3', Digit4: '4', Digit5: '5',
  Numpad1: '1', Numpad2: '2', Numpad3: '3', Numpad4: '4', Numpad5: '5',
};

/** Keyboard + canvas click. down(key) = held; pressed(key) = went down since the last frame. */
export function createInput(canvas, toWorld) {
  const held = new Set();
  const edge = new Set();
  const raw = new Set(); // raw key codes pressed this frame (F3, KeyM, ...)
  let click = null;
  const typing = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  window.addEventListener('keydown', (e) => {
    if (e.code === 'F3') e.preventDefault();
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (!e.repeat) raw.add(e.code);
    const k = KEYMAP[e.code];
    if (!k) return;
    e.preventDefault();
    if (!held.has(k)) edge.add(k);
    held.add(k);
  });
  window.addEventListener('keyup', (e) => { const k = KEYMAP[e.code]; if (k) held.delete(k); });
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousedown', (e) => {
    if (e.button !== 0) return;
    click = toWorld(e.clientX, e.clientY);
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return {
    down: (k) => held.has(k),
    pressed: (k) => edge.has(k),
    rawPressed: (code) => raw.has(code),
    takeClick() { const c = click; click = null; return c; },
    endFrame() { edge.clear(); raw.clear(); },
    clear() { held.clear(); edge.clear(); click = null; },
  };
}
