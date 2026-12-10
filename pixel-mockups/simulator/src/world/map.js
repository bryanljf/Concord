// The world: room table (frozen in CONTRACT.md), dynamic room-module loading with placeholder fallback.
import { createBuffer } from '../gfx/draw.js';
import { CAP, WALL_H, backWall, caps, floor, shellSolids } from './roomkit.js';

export const WORLD = { w: 1280, h: 672 };

export const ROOM_TABLE = [
  { id: 'music', name: 'Sala de Música', x: 0, y: 0, w: 448, h: 320, kind: 'top', door: { x: 192, w: 64 }, floor: 'planks' },
  { id: 'tv', name: 'Sala de TV', x: 448, y: 0, w: 448, h: 320, kind: 'top', door: { x: 192, w: 64 }, floor: 'carpet' },
  { id: 'kitchen', name: 'Cozinha', x: 896, y: 0, w: 384, h: 320, kind: 'top', door: { x: 160, w: 64 }, floor: 'tiles' },
  { id: 'hall', name: 'Corredor', x: 0, y: 320, w: 1280, h: 128, kind: 'hall', floor: 'planks' },
  { id: 'grow', name: 'Estufa', x: 0, y: 448, w: 288, h: 224, kind: 'bottom', door: { x: 112, w: 64 }, floor: 'concrete' },
  { id: 'bathroom', name: 'Banheiro', x: 288, y: 448, w: 288, h: 224, kind: 'bottom', door: { x: 112, w: 64 }, floor: 'tiles', wall: 'tile' },
  { id: 'garden', name: 'Quintal', x: 576, y: 448, w: 704, h: 224, kind: 'bottom', door: { x: 320, w: 64 }, floor: 'grass', wall: 'brick' },
];

/** A stand-in room (roomkit shell + label) for a missing/broken room module. */
function placeholderModule(spec) {
  return {
    id: spec.id,
    name: spec.name,
    placeholder: true,
    build() {
      const { w, h } = spec;
      const bg = createBuffer(w, h);
      if (spec.kind === 'hall') {
        floor(bg, 0, 0, w, h, { style: spec.floor });
        caps(bg, { bottom: false });
        return { size: { w, h }, background: bg, props: [], solids: shellSolids(w, h, { backWall: false, bottom: false }) };
      }
      floor(bg, 0, WALL_H, w, h - WALL_H, { style: spec.floor });
      if (spec.kind === 'top') {
        backWall(bg, { style: spec.wall ?? 'paint' });
        caps(bg, { bottomDoor: spec.door });
        return { size: { w, h }, background: bg, props: [], solids: shellSolids(w, h, { bottomDoor: spec.door }) };
      }
      backWall(bg, { style: spec.wall ?? 'paint', door: spec.door });
      caps(bg);
      return { size: { w, h }, background: bg, props: [], solids: shellSolids(w, h, { topDoor: spec.door }) };
    },
    drawDynamic(game, room, layer, ctx) {
      if (layer !== 'over') return;
      ctx.font = '10px PixelUI, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.fillText(`${spec.name} (placeholder)`, room.w / 2 + 1, room.h / 2 + 1);
      ctx.fillStyle = '#f2c14e';
      ctx.fillText(`${spec.name} (placeholder)`, room.w / 2, room.h / 2);
    },
  };
}

/** Imports every room module (failures -> placeholder), builds each room once, caches background canvases. */
export async function loadMap(sprites) {
  const rooms = [];
  for (const spec of ROOM_TABLE) {
    let mod = null;
    let build = null;
    try {
      const m = await import(`./rooms/${spec.id}.js`);
      mod = m.default;
      if (!mod || typeof mod.build !== 'function') throw new Error('no default export with build()');
      build = mod.build();
      if (!build?.background) throw new Error('build() returned no background');
      if (build.size && (build.size.w !== spec.w || build.size.h !== spec.h)) console.warn(`[map] room "${spec.id}" size ${build.size.w}x${build.size.h} != table ${spec.w}x${spec.h}`);
    } catch (e) {
      console.warn(`[map] room "${spec.id}" unavailable, using placeholder:`, e?.message ?? e);
      mod = placeholderModule(spec);
      build = mod.build();
    }
    build.props ??= [];
    build.solids ??= [];
    const room = { id: spec.id, name: spec.name, x: spec.x, y: spec.y, w: spec.w, h: spec.h, module: mod, build, placeholder: !!mod.placeholder, bgCanvas: null };
    room.bgCanvas = sprites.canvas(build.background);
    rooms.push(room);
  }
  return {
    rooms,
    room: (id) => rooms.find((r) => r.id === id) ?? null,
    roomAt(x, y) {
      // the doorway gaps belong visually to the room above/below; plain containment is enough
      return rooms.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) ?? null;
    },
  };
}

export { CAP, WALL_H };
