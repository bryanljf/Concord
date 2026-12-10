# Round 2 addendum (FROZEN) — read CONTRACT.md first; everything there still holds

Goal: many more clothes, shoes and physical traits (including feminine clothes), many more hair
styles, more sofas in the TV room and a better sitting interaction. Same style, same rig, same
ownership rules. Look at the current avatar first: `node src/tools/preview-char.mjs` (CHAR-CORE's
preview) and the round-1 layer files — keep quality and shading consistent with them.

## New item metadata (all layer modules)
- `tags: ['fem'] | ['masc'] | ['uni']` on every item (default 'uni' if omitted). The editor filters by it.
- `group: 'pt-BR group name'` (optional) — the editor groups cards by it (e.g. 'Vestidos', 'Saias',
  'Jaquetas', 'Cacheados', 'Presos').
- Top items may set `fullBody: true` (dresses, jumpsuits, overalls): the compositor then SKIPS the
  bottom item (the dress draws its own lower part in the 'bottoms' layer). Shoes still draw.
- Hair items may have two colors: `colors: [{ key: 'color' … }, { key: 'highlight', label: 'Mechas' … }]`.

## New config slots (CHAR-CORE implements in avatar.js / normalizeConfig; EDITOR adds the tabs)
```js
brows: { id, color } | null,      // slot 'brows' (moved out of eyes.js), layer 'eyes' (drawn after eyes)
face: [{ id, colors }],           // slot 'face', multi-select, layer 'face' (freckles, makeup, marks…)
```
`skin` gets more tones (SKINS stays the frozen base; CHAR-CORE may add extra tones in avatar.js /
body.js as `EXTRA_SKINS` merged into `CATALOG.skin`). `CATALOG` keys now also include `brows`, `face`.

## Catalog targets (pt-BR names; each item for down/up/right in all poses incl. sit and use)
- **Hair (HAIR agent, hair.js):** keep the 7, add ≥ 20: franja, chanel (bob), pixie, rabo de cavalo,
  maria-chiquinha, coque alto, coque samurai, trança única, tranças boxeadoras, cacheado curto,
  cacheado longo, ondulado longo, liso longo com franja, afro puff, dreads, undercut, topete, mullet,
  emo/franja lateral, wolf cut, black power com faixa?, corte militar, entradas (calvície parcial).
  Two colors (mechas) where it makes sense. Under hats: only what shows.
- **Face/body (CHAR-CORE: body.js, eyes.js, beards.js + new layers/face.js, layers/brows.js):**
  ≥ 10 skin tones total; eyes add ≥ 4 shapes (amendoados, grandes/anime, semicerrados, com cílios
  (fem), heterocromia via 2 colors); brows ≥ 6 (grossas, finas, arqueadas, retas, monocelha, falhada);
  face traits ≥ 10 (sardas, pintas, blush, batom (color), delineado gatinho, sombra (color), cicatriz,
  olheiras, bochechas rosadas, maquiagem glitter, pinta de beleza, rugas leves); beards add ≥ 3
  (barba lenhador, bigode fino, barba de bode).
- **Tops (TOPS agent: tops.js, hoodies.js + new layers/dresses.js, layers/jackets.js):** add ≥ 14 tops
  incl. feminine: cropped, blusa ombro a ombro, regata feminina, blusa de alcinha, top esportivo,
  camiseta oversized, camisa social, camisa xadrez de flanela, suéter, colete, cardigã, baby look,
  camiseta de banda, body; jackets (slot 'top'): jaqueta jeans, jaqueta de couro, blazer, corta-vento,
  jaqueta bomber, puffer; ≥ 2 more hoodies; dresses/fullBody ≥ 6: vestido curto, vestido longo,
  vestido floral, tubinho, vestido de festa, macacão, jardineira (overall), vestido de verão.
- **Bottoms + shoes (BOTTOMS agent):** add ≥ 10 bottoms incl. feminine: minissaia, saia longa, saia
  plissada, saia jeans, legging, short jeans, pantalona, calça skinny, calça de alfaiataria, bermuda
  ciclista, calça rasgada, short saia; patterns where they fit. Shoes add ≥ 10: salto alto,
  sapatilha, sandália, rasteirinha, bota cano alto, coturno, crocs, pantufa, tênis plataforma,
  all-star cano baixo, mocassim, descalço (no shoes).
- **Hats + accessories (HATS agent):** add ≥ 8 head items incl. feminine: tiara, laço, presilha,
  flor no cabelo, boina, chapéu de sol (aba larga), touca de cetim, coroa de flores, faixa de cabelo;
  ≥ 10 accessories: colar de pérolas, gargantilha, óculos de grau, óculos redondos, piercing no
  nariz, piercing na sobrancelha, bolsa transversal, cachecol, anel, smartwatch, máscara, brincos
  de argola grandes, pochete.

## Sitting (TV agent owns `src/world/rooms/tv.js` AND, this round, `src/engine/player.js`, `src/engine/interact.js`)
TV room: more seating (≥ 9 seats): the existing sofa row, a second row (e.g. an L-shaped/corner sofa
or a sofa on a raised step behind), side sofas/armchairs along the side walls facing the room
(seats dir 'left'/'right' — sitting sideways shows legs: sit pose for side view), bean bags/puffs
on the rug (dir 'up', low). Better sitting interaction: hovering/approaching shows which seat (a
soft highlight outline on the seat + "E — Sentar" prompt per seat), clicking a seat walks there and
sits, a short sit-down transition (a 2–3 frame crouch/settle using rig poses + small y tween), the
avatar faces the seat's dir, occupied-by-you feedback, stand up with movement keys/Esc/E stepping
in front of the seat, seated idle keeps breathing, and a seated-view detail: when seated facing the
TV, the TV's screen glow tints you. Keep the engine API (`player.sit/stand`, seats, `hideLegs`)
backward compatible for the other rooms.

## Editor (EDITOR agent: `src/ui/editor.js`, `src/ui/pixelPaint.js`, `src/ui/editor.css`)
New tabs: Sobrancelhas, Rosto (multi). With many items: a filter bar (Todas / Femininas /
Masculinas / Unissex by `tags`), group headers (`group`), a search box, cards in a responsive grid,
lazy/cached mini previews (render previews progressively so the panel opens instantly), hair
"Mechas" color, "Vestido substitui a parte de baixo" hint for `fullBody` tops, and keep everything
from round 1 working.

## Ownership this round
- HAIR: `src/character/layers/hair.js`
- CHAR-CORE: `src/character/avatar.js`, `layers/body.js`, `layers/eyes.js`, `layers/beards.js`, new `layers/face.js`, `layers/brows.js`
- TOPS: `layers/tops.js`, `layers/hoodies.js`, new `layers/dresses.js`, `layers/jackets.js`
- BOTTOMS: `layers/bottoms.js`, `layers/shoes.js`
- HATS: `layers/hats.js`, `layers/accessories.js`
- EDITOR: `src/ui/editor.js`, `src/ui/pixelPaint.js`, `src/ui/editor.css`
- TV+SIT: `src/world/rooms/tv.js`, `src/engine/player.js`, `src/engine/interact.js`
- Anyone: `src/tools/preview-<agent>-*.mjs`. CHAR-CORE must load the new modules (dresses.js,
  jackets.js, face.js, brows.js) in avatar.js with `Promise.allSettled` like the others.

Gates: `node --check`, previews you LOOK at (Read the PNGs) and iterate; the simulator is running at
http://127.0.0.1:5180 (don't kill it; if it's down start `node serve.mjs` from the simulator folder in
the background) for Electron smoke tests with a hard timeout (see the round-1 harness pattern:
Start-Process + WaitForExit + Stop-Process of YOUR pid only). No deps, no commits, no edits outside
your paths. Final report ≤ 20 lines.
