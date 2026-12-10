# Concord Pixel — simulator round contract (FROZEN)

A playable browser prototype of Concord's optional "pixel mode": a modern house in a
**Mystic-Woods-like** style (detailed, 5-tone ramps, black outlines, soft shadows, cozy). Plain ES
modules + Canvas 2D, **no dependencies, no build**. Root: `E:\Concord\pixel-mockups\simulator`.
Run: `node serve.mjs` → http://localhost:5180. UI text in **pt-BR**; code/comments in English.

Style references (look at them!): `E:\Concord\pixel-mockups\v3-mystic-detalhado\` (room.png,
sheet.png, room.mjs — the approved look), `E:\Concord\mystic_woods_free_2.2\sprites\` (style only —
its license forbids redistribution, never copy its pixels), `E:\Concord\pixel-refs\`.
Characters must feel like Mystic Woods: detailed but SMALL (24x36 frame, big head).

## Frozen files (do not edit; tell the lead if something is wrong)
- `src/gfx/draw.js` — buffer helpers: `createBuffer, dot, fill, hline, vline, rectOutline, ellipse,
  line, block, foliage, blit, flipX, light, outlineSilhouette, paintGrid, dither, tone, createRand,
  toCanvas, INK, SHADOW, hex`. All art is drawn into RGBA buffers `{width,height,data}` so it runs
  in Node (previews) and in the browser.
- `src/gfx/palette.js` — `RAMPS` (5-tone ramps), `SKINS`, `rampFrom(hex)` (5-tone ramp from any color).
- `src/character/rig.js` — avatar geometry: `FRAME` (24x36, origin 12,35), `DIRS`, `POSES`
  (idle 2, walk 4, sit 1, use 2), `pose(dir, pose, frame)` → anchors, `ORDER` (layer order).
- `src/world/roomkit.js` — `TILE=32, WALL_H=96, CAP=8, backWall, doorway, floor, caps,
  shellSolids, speakerSprite, speakerProp, groundShadow`.
- `src/tools/png.mjs` (Node PNG/APNG writer for previews), `src/tools/rig-preview.mjs`.

Preview your art in Node: write a small script under `src/tools/preview-<you>.mjs` that renders to
PNG with `writePng(path, buf, scale)` and LOOK at it (Read the PNG) — iterate until it looks good.
Put preview PNGs in the scratchpad `C:\Users\Bryan\AppData\Local\Temp\claude\e--Concord\e2dc4616-a71b-4550-ba09-44a7c55c94c7\scratchpad\sim\`.

## World layout (px, tile 32) — `src/world/map.js` (engine agent) implements exactly this
| room id | name | x | y | w | h | doorway (room-local) |
|---|---|---|---|---|---|---|
| music | Sala de Música | 0 | 0 | 448 | 320 | bottom cap gap x 192..256 |
| tv | Sala de TV | 448 | 0 | 448 | 320 | bottom cap gap x 192..256 |
| kitchen | Cozinha | 896 | 0 | 384 | 320 | bottom cap gap x 160..224 |
| hall | Corredor | 0 | 320 | 1280 | 128 | (open to all; side caps only, no back wall, no bottom cap) |
| grow | Estufa | 0 | 448 | 288 | 224 | back-wall doorway x 112..176 |
| bathroom | Banheiro | 288 | 448 | 288 | 224 | back-wall doorway x 112..176 |
| garden | Quintal | 576 | 448 | 704 | 224 | back-wall (exterior brick) doorway x 320..384 |

Shell convention (use roomkit): back wall = top 96 px (`backWall`), side caps 8 px, bottom cap 8 px
(`caps`), floor in between (`floor`). Top rooms leave the bottom-cap gap open; bottom rooms cut the
doorway in the back wall (`backWall({door})`); grow/bathroom/garden have a bottom cap without gap.
`shellSolids(w,h,{bottomDoor|topDoor})` gives the matching solids. **Every room except hall and
garden has one wall speaker** (`speakerProp`, on the back wall, y ≈ 36).

## Room module — `src/world/rooms/<id>.js` (default export)
```js
export default {
  id: 'tv', name: 'Sala de TV',
  build(),                      // PURE (Node-safe): returns RoomBuild
  install(game, room) {},       // browser: register interaction handlers, systems, UI
  update(game, room, dt) {},    // optional, per frame (dt seconds)
  drawDynamic(game, room, layer, ctx) {}, // optional, per frame; ctx = CanvasRenderingContext2D
                                // translated to the room's top-left, 1 unit = 1 world px.
                                // layer 'floor' = after background, before actors; 'over' = after actors
}
RoomBuild = {
  size: { w, h },               // must match the table
  background: Buffer,           // static art under everything
  props: Prop[],                // y-sorted with actors (mutable at runtime: change sprite/hidden)
  solids: Rect[],               // room-local blocked rects
  seats?: Seat[],               // { id, x, y, dir, hideLegs? } room-local feet position when seated
}
Prop = { id, x, y, sprite: Buffer, frames?: Buffer[], fps?: number, sortY?: number,
         solid?: Rect, hidden?: boolean, speaker?: true,
         interact?: { label, action, x, y, w, h, radius? } }   // hotspot rect (room-local)
```
`room` (runtime) = `{ id, name, x, y, w, h, module, build }` (world offset x,y). Interactions: the
player presses **E/Space** near a hotspot (within `radius`, default 28 px, of the rect) or **clicks**
it (within 120 px) → engine calls the handler registered for `action`. Seats: the engine owns the
generic `'sit'` action — any prop with `interact.action === 'sit'` and `interact.seat = '<seatId>'`
makes the player walk/snap to that seat (pose 'sit', seat.dir); moving or Esc stands up.

## The game object (engine agent implements; everyone else uses)
```js
game = {
  time, dt,                                  // seconds
  view: { x, y, w: 640, h: 360 },            // camera (world px); canvas scaled by an integer
  map: { rooms: Room[], room(id), roomAt(x, y) },
  player: { x, y, dir, pose, frame, avatar, seated, locked,
            playAction(pose, ms) /* e.g. 'use' for 1200 ms */, sit(roomId, seatId), stand() },
  currentRoom,                               // id of the room the player stands in
  input: { down(key), pressed(key) },        // keys: up down left right interact use cancel 1..5
  interactions: { on(action, (game, prop, room) => void) },
  events: { on(name, cb), emit(name, data) },// 'room:enter' {id, prev}, 'tick' {dt}, 'avatar:changed'
  particles: { define(kind, { life, update?(p, dt), draw(ctx, p, age) }), emit(kind, x, y, opts) },
  ui: { open({ id, title, size: 'sm'|'md'|'lg'|'full', render(el, close), onClose }), close(), isOpen(), toast(text) },
  hud: { setStatus(key, text | null) },      // small chips top-left (e.g. 'Chapado 4:59')
  sprites: { canvas(buffer) },               // cached buffer → canvas
  avatarConfig: { get(), set(cfg) },         // persists in localStorage 'concord.pixel.avatar'
  // installed by systems (see below):
  inventory, status, music, streams,
};
```
While a UI panel is open the player is locked. Particles live in world px; `draw` gets ctx in world
coords. HUD (engine agent) shows: room name, hotkey bar from `game.inventory.items` (selected
highlighted, keys 1–5, F = use), status chips, the interaction prompt ("E — <label>").

## Systems (each exports `install(game)`; engine calls them at boot, in this order)
1. `src/systems/items.js` (kitchen/grow agent): `game.inventory = { items: [{ id, name, icon: Buffer,
   uses }], selected, add(id), select(i), useSelected(), remove(id) }`, `game.status = { stonedUntil,
   puffs, puffsNeeded }`. Item ids: `beer`, `water`, `redbull`, `soda`, `joint`. Using an item calls
   `game.player.playAction('use', 1200)` and `game.player.avatar.setHeld(sprites)`. Smoking: each
   use = one puff (smoke particles from the mouth); after `puffsNeeded` (random 3, 4 or 5 per joint)
   puffs → `stonedUntil = now + 5 min`, `avatar.setEffect('stoned', true)` and a HUD chip with the
   countdown; it wears off after 5 min (effect off). Item sprites in `src/systems/itemSprites.js`.
2. `src/systems/music.js` (music agent): procedural chiptune via WebAudio (no files); `game.music =
   { tracks, queue, nowPlaying, add(trackId), skip(), playing, isRoomAudible(roomId), toggleRoom(roomId) }`.
   Speakers: handles action `'speaker:toggle'` for every room (each room's speaker starts MUTED;
   toggling unmutes that room; in the music room it's always audible). Audio plays only if the
   player's current room is audible (smooth fade). Emits `'note'` particles from every `speaker: true`
   prop and the music-room speakers while something plays (dimmer where muted).
3. `src/systems/streams.js` (TV agent): fake lives (animated canvases), `game.streams = { list:
   [{ id, title, user, canvas, watched }], toggleWatch(id), watched() }`.

## Avatar — `src/character/avatar.js` (character-core agent)
```js
export const DEFAULT_CONFIG; export const CATALOG; export function normalizeConfig(cfg);
export function createAvatar(config) → {
  config, setConfig(cfg), setEffect(name, on) /* 'stoned' */, setHeld(spriteSet | null),
  frame(dir, pose, frameIndex) → Buffer 24x36   // cached; 'left' = mirrored 'right'; final 1 px
}                                                // INK outline around the whole silhouette
```
`spriteSet` = `{ down, up, right }` small buffers (≤ 8x12); drawn with its bottom-center at
`(P.held.x + 1, P.held.y + 1)`; behind the head when dir is 'up'.

Config (all hex colors):
```js
{ skin: 'tone2',
  eyes: { id, color }, hair: { id, color }, beard: { id, color } | null,
  hat: { id, colors: { primary, secondary }, custom: { front: Grid|null } } | null,
  top: { id, colors, custom: { front, back } },        // t-shirts, shirts AND hoodies (slot 'top')
  bottom: { id, colors, custom: { front, back } }, shoes: { id, colors, custom: { front } },
  accessories: [{ id, colors }] }
Grid = (string|null)[][]  // rows of hex or null (transparent), size from the item's `custom`
```
Layer modules (`src/character/layers/*.js`) each `export const ITEMS = [...]`:
```js
{ id, name /* pt-BR */, slot: 'eyes'|'hair'|'beard'|'hat'|'top'|'bottom'|'shoes'|'accessory',
  layers: ['hat'],                    // rig ORDER names this item draws in
  colors: [{ key: 'primary', label: 'Cor principal', default: '#c63a2f' }],
  custom?: { front: { w, h }, back?: { w, h }, label },   // pixel-paint canvases
  draw(buf, P, opts, layer) }         // P = rig.pose(...); opts = { colors, ramps (rampFrom of each
                                      // color), custom, skin (ramp), config, effects: { stoned } }
```
Frozen custom canvas sizes (so the default config and the editor agree): **cap front 10x5**
(placed on the crown above the brim, centered on `P.hatTop.x`), **t-shirt / hoodie front 10x8 and
back 10x8** (exactly `P.torso` in down/up idle frame 0; shift with the torso), **bottoms front 8x7
and back 8x7** (both legs' rects, left leg = cols 0–3, right leg = cols 4–7), **shoes front 5x3**
(painted on each foot rect). Grids are rows top→bottom.

Skin, head, ears, hands, legs (skin parts) are drawn by `layers/body.js` (core agent). Clothes cover
rig rects with their own shading (light from the upper left: top/left lit, bottom/right darker).
Custom canvases map 1:1 onto the item's front panel in 'down' (and 'back' grid in 'up'; side view
uses the front grid's middle columns). Required catalog (pt-BR names):
- eyes: redondos, finos, sonolentos, brilhantes, óculos-escuros-style is an accessory; + the stoned
  variant (half-closed, red sclera) applied automatically by the effect.
- hair: curto, raspado, black power, moicano, longo, coque, careca. beard: bigode, cavanhaque,
  barba cheia, barba por fazer, costeletas.
- hats: boné (CUSTOM front panel), boné aba reta, gorro, chapéu de pescador (bucket), chapéu de
  cowboy, viseira, bandana.
- tops: camiseta lisa, camiseta listrada, camiseta (CUSTOM front+back), camisa havaiana, regata,
  polo, camisa de time; hoodies: moletom liso, moletom com capuz e cordão, moletom de zíper,
  moletom (CUSTOM front+back).
- bottoms: bermuda lisa, bermuda (CUSTOM), calça jeans, calça de moletom, calça cargo, calça (CUSTOM),
  saia, short de academia; patterns: liso, listras, xadrez, camuflado.
- shoes: chinelo, tênis, tênis cano alto, bota, sapato social, (CUSTOM: tênis shape, color grid).
- accessories: relógio, corrente, pulseira, óculos escuros, brinco, mochila, fone no pescoço.
The default config is the "comrade": red cap with a yellow hammer & sickle (custom grid), bigode,
camisa havaiana, bermuda preta with a white tick, tênis branco.

## Ownership (edit ONLY your paths; new files inside them are fine)
- **ENGINE**: `index.html`, `style.css`, `serve.mjs`, `src/main.js`, `src/engine/**`, `src/world/map.js`
- **WORLD**: `src/world/rooms/hall.js`, `src/world/rooms/garden.js`
- **CHAR-CORE**: `src/character/avatar.js`, `src/character/layers/body.js`, `src/character/layers/hair.js`, `src/character/layers/eyes.js`, `src/character/layers/beards.js`
- **HATS+ACC**: `src/character/layers/hats.js`, `src/character/layers/accessories.js`
- **TOPS**: `src/character/layers/tops.js`, `src/character/layers/hoodies.js`
- **BOTTOMS+SHOES**: `src/character/layers/bottoms.js`, `src/character/layers/shoes.js`
- **BATHROOM+EDITOR**: `src/world/rooms/bathroom.js`, `src/ui/editor.js`, `src/ui/pixelPaint.js`, `src/ui/editor.css`
- **TV**: `src/world/rooms/tv.js`, `src/systems/streams.js`, `src/ui/tvFullscreen.js`, `src/ui/tv.css`
- **MUSIC**: `src/world/rooms/music.js`, `src/systems/music.js`, `src/ui/djPanel.js`, `src/ui/music.css`
- **KITCHEN+GROW**: `src/world/rooms/kitchen.js`, `src/world/rooms/grow.js`, `src/systems/items.js`, `src/systems/itemSprites.js`, `src/ui/fridgePanel.js`, `src/ui/items.css`
- **REFS**: `assets/**` (fonts: save the chosen UI font as `assets/fonts/ui.ttf` and a heading font as `assets/fonts/title.ttf`, plus `assets/CREDITS.md`), `E:\Concord\pixel-refs\**`
- Anyone: `src/tools/preview-<agent>.mjs`.

CSS: engine's `style.css` defines tokens and base panel styles (`.panel`, `.btn`, `.tabs`, `.grid`,
`.swatch`, font `PixelUI` from assets/fonts/ui.ttf with fallbacks). Each UI agent links its own CSS
file by injecting a `<link>` from its module (`ensureCss('src/ui/tv.css')` helper exported by
`src/engine/ui.js`).

## Gates
No `npm install`, no new dependencies, no edits outside your paths, no git commits. Node 24 is
available for previews. `node --check` your files; for browser code keep imports relative with `.js`
extensions. Final report ≤ 25 lines: files, what works, how to test it in the simulator, open issues.
