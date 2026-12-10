// "Geladeira" panel: the open fridge drawn in pixel art, with the four drinks as clickable cards.
// Clicking a card adds the drink to the inventory (max 5 slots).
import { INK, block, createBuffer, createRand, dither, dot, ellipse, fill, hline, rectOutline, tone, toCanvas, vline } from '../gfx/draw.js';
import { RAMPS, rampFrom } from '../gfx/palette.js';
import { itemIcon } from '../systems/itemSprites.js';

export const DRINKS = [
  { id: 'beer', name: 'Cerveja' },
  { id: 'water', name: 'Água' },
  { id: 'redbull', name: 'Red Bull' },
  { id: 'soda', name: 'Refrigerante' },
];

export const INTERIOR = { w: 120, h: 152, scale: 3 };
// card slots (buffer coordinates of each card's box): two per shelf
export const CARD_SLOTS = [
  { x: 10, y: 6, w: 48, h: 40 }, { x: 62, y: 6, w: 48, h: 40 },
  { x: 10, y: 50, w: 48, h: 40 }, { x: 62, y: 50, w: 48, h: 40 },
];

const C = {
  inner: rampFrom('#cfe3ee'),
  steel: RAMPS.steel,
  glass: RAMPS.glass,
  milk: rampFrom('#eef2f4'),
  red: rampFrom('#c8433a'),
  green: rampFrom('#4b9550'),
  orange: rampFrom('#f08a24'),
  yellow: rampFrom('#f2cf4a'),
  purple: rampFrom('#8d5ac0'),
};

/** The open fridge interior (120x152): back wall with a light, 2 glass shelves for the drinks, a food shelf, crisper drawers and the door racks. */
export function fridgeInterior() {
  const { w, h } = INTERIOR;
  const b = createBuffer(w, h);
  // cabinet shell
  fill(b, 0, 0, w, h, INK);
  fill(b, 1, 1, w - 2, h - 2, tone(RAMPS.steel, 2));
  // cold back wall with a vertical gradient and subtle panel lines
  for (let y = 4; y < h - 4; y++)
    for (let x = 12; x < w - 12; x++) {
      const k = y / h;
      dot(b, x, y, dither(x, y, 0.15 + k * 0.35, tone(C.inner, 3), tone(C.inner, 2)));
    }
  for (let x = 12; x < w - 12; x++) { hline(b, x, 4, 1, tone(C.inner, 4)); }
  vline(b, 12, 4, h - 8, tone(C.inner, 1)); vline(b, w - 13, 4, h - 8, tone(C.inner, 1));
  // light bar on top, glowing down the back wall
  fill(b, 20, 2, w - 40, 3, tone(RAMPS.lamp, 4)); rectOutline(b, 19, 1, w - 38, 5);
  for (let y = 6; y < 34; y++) hline(b, 14, y, w - 28, [255, 250, 220, Math.max(0, 40 - (y - 6) * 1.4)]);
  // door racks left and right (clear plastic with bottles)
  for (const rx of [2, w - 12]) {
    fill(b, rx, 6, 10, h - 14, tone(RAMPS.steel, 1));
    for (let y = 18; y < h - 20; y += 34) {
      fill(b, rx, y + 20, 10, 3, tone(C.glass, 3)); hline(b, rx, y + 20, 10, tone(C.glass, 4)); hline(b, rx, y + 23, 10, tone(C.glass, 1));
      block(b, rx + 2, y + 4, 3, 16, rampFrom(y % 2 ? '#c8a23a' : '#5aa05a'));
      block(b, rx + 6, y + 8, 3, 12, rampFrom(y % 2 ? '#c8433a' : '#e0e8ee'));
    }
    vline(b, rx + 9, 6, h - 14, INK);
  }
  // glass shelves (two for the drinks, one below for the food)
  for (const sy of [46, 90, 122]) {
    fill(b, 12, sy, w - 24, 4, tone(C.glass, 3));
    hline(b, 12, sy, w - 24, tone(C.glass, 4)); hline(b, 12, sy + 3, w - 24, tone(C.glass, 1));
    for (let x = 14; x < w - 14; x += 9) dot(b, x, sy + 1, [255, 255, 255, 160]);
    hline(b, 12, sy + 4, w - 24, [0, 0, 0, 50]); hline(b, 12, sy + 5, w - 24, [0, 0, 0, 22]);
    rectOutline(b, 11, sy - 1, w - 22, 6, [18, 12, 20, 150]);
  }
  // food on the third shelf (y ~ 90..122): milk, eggs, cheese, ketchup, a container
  const rand = createRand(5);
  block(b, 16, 100, 10, 20, C.milk); fill(b, 17, 108, 8, 5, tone(RAMPS.glass, 2)); fill(b, 18, 96, 6, 4, tone(C.red, 2)); rectOutline(b, 17, 95, 8, 5);
  block(b, 30, 108, 18, 12, rampFrom('#e2c590'));
  for (let i = 0; i < 6; i++) { ellipse(b, 34 + (i % 3) * 5, 111 + Math.floor(i / 3) * 4, 2, 2, tone(rampFrom('#f2e8d4'), 3)); }
  block(b, 52, 110, 14, 10, C.yellow); fill(b, 56, 114, 2, 2, tone(C.yellow, 0)); fill(b, 61, 112, 2, 2, tone(C.yellow, 0)); // cheese
  block(b, 70, 104, 8, 16, C.red); fill(b, 71, 106, 6, 4, tone(C.green, 3)); dot(b, 74, 100, tone(C.red, 0)); fill(b, 72, 100, 4, 4, tone(C.milk, 3)); rectOutline(b, 71, 99, 6, 5);
  block(b, 82, 108, 18, 12, C.glass); fill(b, 83, 111, 16, 8, tone(C.orange, 2)); fill(b, 83, 109, 16, 2, tone(C.glass, 4)); // leftovers container
  hline(b, 83, 111, 16, tone(C.orange, 4));
  // crisper drawers
  for (const dx of [14, 62]) {
    block(b, dx, 130, 44, 18, C.glass);
    fill(b, dx + 2, 134, 40, 12, tone(C.glass, 1));
    hline(b, dx + 2, 134, 40, tone(C.glass, 4));
    for (let i = 0; i < 6; i++) {
      const cx = dx + 6 + i * 6 + (rand() * 2 | 0);
      const cc = dx === 14 ? [C.green, C.orange, C.red][i % 3] : [C.purple, C.green, C.yellow][i % 3];
      ellipse(b, cx, 140 + (i % 2), 3, 3, tone(cc, 1)); ellipse(b, cx, 139 + (i % 2), 2, 2, tone(cc, 3)); dot(b, cx - 1, 138 + (i % 2), tone(cc, 4));
    }
    fill(b, dx + 14, 144, 16, 2, tone(RAMPS.metal, 2));
  }
  // frost rim
  for (let x = 1; x < w - 1; x += 2) dot(b, x, 1, tone(RAMPS.steel, 4));
  rectOutline(b, 0, 0, w, h);
  return b;
}

/** Opens the panel; returns the close function. */
export function openFridge(game) {
  import('../engine/ui.js').then((m) => m.ensureCss?.('src/ui/items.css')).catch(() => {});
  const { w, h, scale } = INTERIOR;
  return game.ui.open({
    id: 'fridge',
    title: 'Geladeira',
    size: 'md',
    render(el, close) {
      el.classList.add('fp-root');
      const head = document.createElement('div');
      head.className = 'fp-head';
      const hint = document.createElement('span');
      hint.textContent = 'Clique para pegar uma bebida';
      const bag = document.createElement('span');
      bag.className = 'fp-bag';
      head.append(hint, bag);
      const frame = document.createElement('div');
      frame.className = 'fp-frame';
      frame.style.width = `${w * scale}px`;
      frame.style.height = `${h * scale}px`;
      const bg = toCanvas(fridgeInterior());
      bg.className = 'fp-bg';
      frame.appendChild(bg);

      const refreshBag = () => {
        const inv = game.inventory;
        bag.textContent = `Mochila ${inv.items.length}/${inv.max ?? 5}`;
        bag.classList.toggle('full', inv.items.length >= (inv.max ?? 5));
      };

      DRINKS.forEach((d, i) => {
        const s = CARD_SLOTS[i];
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'fp-card';
        card.style.left = `${s.x * scale}px`;
        card.style.top = `${s.y * scale}px`;
        card.style.width = `${s.w * scale}px`;
        card.style.height = `${s.h * scale}px`;
        const icon = toCanvas(itemIcon(d.id));
        icon.className = 'fp-icon';
        const name = document.createElement('span');
        name.className = 'fp-name';
        name.textContent = d.name;
        card.append(icon, name);
        card.addEventListener('click', () => {
          const ok = game.inventory.add(d.id);
          game.ui.toast(ok ? `Você pegou: ${d.name}` : 'Mochila cheia (5/5)');
          card.classList.remove('fp-pop', 'fp-deny');
          void card.offsetWidth;
          card.classList.add(ok ? 'fp-pop' : 'fp-deny');
          refreshBag();
        });
        frame.appendChild(card);
      });

      const foot = document.createElement('div');
      foot.className = 'fp-foot';
      const done = document.createElement('button');
      done.type = 'button';
      done.className = 'btn';
      done.textContent = 'Fechar a geladeira';
      done.addEventListener('click', () => close());
      foot.appendChild(done);
      refreshBag();
      el.append(head, frame, foot);
    },
  });
}
