# Round 3 addendum (FROZEN) — CONTRACT.md and CONTRACT-ROUND2.md still hold

## Status API additions (ITEMS agent implements in src/systems/items.js)
```js
game.status = {
  …existing (stonedUntil, puffs, puffsNeeded — times are Date.now() ms),
  drunkUntil, beers /* beers since sober */, beersNeeded /* random 3..6 */,
  wiredUntil, redbulls, redbullsNeeded /* random 2..3 */,
  speedMultiplier(): number,     // 0.8 while drunk, 1.2 while wired (both → 0.96); 1 otherwise
  makeStoned(): void,            // instant 5-min stoned (used by the bong), same chip/effect as smoking
  makeDrunk(): void,
};
```
Engine (lead patches src/engine/player.js): walking speed × `game.status?.speedMultiplier?.() ?? 1`.

## Avatar effects (CHAR agent: src/character/layers/eyes.js, face.js, avatar.js)
`avatar.setEffect(name, on)` already exists; add effects `drunk` (eyes half-closed/heavy-lidded,
NOT red, slightly unfocused, flushed cheeks) and `wired` (eyes wide open, tiny pupils) and `sick`
(greenish face tint, used during the vomit animation). Effects combine (stoned + drunk = both lids
low, red sclera only from stoned). Frame cache keys must include all effects.

## Rules
- Drunk: after `beersNeeded` (random 3..6) beers finished (count when a can is emptied, or count
  every 5 sips = 1 beer — pick "a can emptied") → drunk for **2 minutes**: effect 'drunk', speed × 0.8,
  HUD chip "Bêbado m:ss". While drunk, finishing **2 more beers** → vomit: player locked ~2.5 s,
  effect 'sick' on, hunched/shaking (bob the actor via `game.player.playAction('use', …)` or your own
  lock + small x jitter you apply through a new `game.player.offset = {x,y}` the lead adds), green
  vomit particles arcing from the mouth to the floor and a puddle that fades in ~20 s, toast. After
  vomiting, the drunk timer keeps running; beers counter resets for the next vomit.
- Red Bull: after `redbullsNeeded` (random 2..3) cans → wired for 2 minutes: effect 'wired', speed ×
  1.2, chip "Elétrico m:ss", little spark particles while walking.
- Popcorn (kitchen): a popcorn machine (animated kernels popping) → item `popcorn` (bowl icon, held
  sprite) with 6 handfuls; using = eating animation (hand to mouth via playAction('use') + crumbs).
- Bong (grow room): prop with interaction; one user at a time (`bong.inUse` flag; "Bong em uso"
  prompt while busy); using it walks the player to it, plays a ~3 s smoking animation (bubbles in
  the chamber, glow, a big exhale cloud) then `game.status.makeStoned()` instantly; short cooldown.

## Ownership this round
- TV: `src/world/rooms/tv.js` (+ its own small CSS inside `src/ui/tv.css`)
- ITEMS: `src/systems/items.js`, `src/systems/itemSprites.js`, `src/world/rooms/kitchen.js`, `src/ui/fridgePanel.js`, `src/ui/items.css`
- GROW: `src/world/rooms/grow.js`
- CHAR: `src/character/layers/eyes.js`, `src/character/layers/face.js`, `src/character/avatar.js`
- LEAD: `src/engine/player.js` (speed multiplier, `player.offset`)
Same gates as before (node --check, previews you look at, Electron smoke against
http://127.0.0.1:5180 with hard timeouts, kill only your own pid, no commits, no deps).
