// The "comrade" character, 32x64 frame, front-facing (LimeZu-like chibi proportions).
// Exports the RGBA sprite; run directly to write a zoomed preview.
import { writePng } from '../png.mjs';

const PAL = {
  O: '#2a2438', // outline
  R: '#d8352f', r: '#a8221f', h: '#f0614f', // cap
  Y: '#ffd43b', y: '#e0a91f', // emblem
  S: '#f7c39b', s: '#e09f7c', p: '#f2a39a', // skin, shadow, blush
  E: '#2a2438', w: '#ffffff', // eyes
  B: '#4a2e1f', b: '#6e4630', // hair / brows / moustache
  T: '#27b3c2', t: '#1b8796', F: '#fff6e8', f: '#ffb02e', G: '#3f9d4a', P: '#ff6f91', // hawaiian shirt
  K: '#24242c', k: '#3b3b48', W: '#ffffff', // shorts + swoosh
  N: '#f4f4f6', n: '#c9c9d3', L: '#8a8a99', // sneakers
};

// Left half (16 columns); the right half is its mirror. Asymmetric details are overrides below.
const LEFT = [
  '..........OOOOOO', // 0  cap
  '........OOhhRRRR',
  '.......OhhRRRRRR',
  '......OhRRRRRRRR',
  '.....OhRRRRRRRRR',
  '.....ORRRRRRRRRR',
  '....OhRRRRRRRRRR',
  '....ORRRRRRRRRRR',
  '....ORRRRRRRRRRR',
  '...OrRRRRRRRRRRR',
  '..OOrrrrrrrrrrrr', // 10 underside of the dome
  '..ORRRRRRRRRRRRR', //    brim
  '..Ohhhhhhhhhhhhh',
  '...OOOOOOOOOOOOO',
  '...OBsssssssssss', //    brim shadow on the forehead
  '..OOBSSSSSSSSSSS',
  '..OSBSSSSSSSSSSS',
  '..OSSSSBBBBSSSSS', //    brows
  '..OSSSSSSEwSSSSS', //    eyes
  '...OSSSSSEESSSSS',
  '...OSSSSSEESSSSS', // 20
  '...OSppSSSSSSSSs', //    blush + nose
  '...OSSSSSBBBBBBB', //    moustache
  '...OSSSSBBbbBBBB',
  '...OSSSSBBSSSsss',
  '....OSSSBSSSSSSS',
  '....OsSSSSSSSSSS',
  '.....OssSSSSSSSS',
  '......OOOsssssss', //    chin shadow / neck
  '.....OTTTTTTtSSS', //    open collar
  '...OOTTTTTTTTtSS', // 30
  '..OTtTTTTTTTTTtS',
  '..OTtTTTTTTTTTTt',
  '..OTtTTTTTTTTTTt',
  '..OTtOTTTTTTTTTt', //    sleeve / torso seam
  '..OtOTTTTTTTTTTt',
  '..OSOTTTTTTTTTTt', //    forearms
  '..OSOTTTTTTTTTTt',
  '..OSSOttttttttTt', //    hands, shirt hem
  '...OOKKKKKKKKKKK', //    shorts
  '....OKKKKKKKKKKK', // 40
  '....OKKKKKKKKKKK',
  '....OkKKKKKKKKO.',
  '.......OSSSSO...', //    legs
  '.......OsSSsO...',
  '......ONNNNNO...', //    sneakers
  '......ONNnnnO...',
  '......OLLLLLO...',
  '.......OOOOO....',
];

const ROWS = LEFT.map((half) => {
  if (half.length !== 16) throw new Error(`bad row: ${half}`);
  return [...half, ...[...half].reverse()];
});

function put(x, y, ch) {
  ROWS[y][x] = ch;
}

// Eyes: highlight on the same side for both (light from the upper left).
put(21, 18, 'w');
put(22, 18, 'E');

// Hammer and sickle on the cap front (cols 12-19, rows 2-8).
const EMBLEM = [
  '.....YYY..',
  '.......YY.',
  '.YY.....Y.',
  'YYYY....YY',
  '.YYYY...Yy',
  '...YYY.YY.',
  '..YY.YYy..',
  '.YY...YYY.',
  'Yy......Yy',
];
EMBLEM.forEach((line, j) => [...line].forEach((ch, i) => ch !== '.' && put(11 + i, 1 + j, ch)));

// Hawaiian shirt: hibiscus flowers and leaves, only over shirt pixels.
const isShirt = (x, y) => ROWS[y]?.[x] === 'T' || ROWS[y]?.[x] === 't';
function flower(cx, cy, petal = 'F') {
  for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) if (isShirt(cx + dx, cy + dy)) put(cx + dx, cy + dy, petal);
  if (isShirt(cx, cy)) put(cx, cy, 'f');
}
function leaf(x, y) {
  if (isShirt(x, y)) put(x, y, 'G');
}
flower(8, 31); leaf(10, 32); leaf(6, 33);
flower(21, 30, 'P'); leaf(23, 31); leaf(19, 32);
flower(12, 35, 'P'); leaf(14, 36);
flower(25, 35); leaf(23, 34); leaf(26, 37);
flower(4, 32, 'P');
flower(18, 37); leaf(20, 36);
flower(28, 31);

// Nike swoosh on the left thigh (viewer's right).
put(22, 40, 'W');
put(18, 41, 'W'); put(21, 41, 'W');
put(19, 42, 'W'); put(20, 42, 'W');

// Shorts highlight on the other leg.
put(9, 40, 'k'); put(9, 41, 'k');

export const WIDTH = 32;
export const HEIGHT = 64;
const TOP = HEIGHT - ROWS.length;

const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
export const sprite = (() => {
  const data = new Uint8Array(WIDTH * HEIGHT * 4);
  ROWS.forEach((row, j) =>
    row.forEach((ch, i) => {
      if (ch === '.') return;
      const o = ((TOP + j) * WIDTH + i) * 4;
      data.set([...hex(PAL[ch]), 255], o);
    }),
  );
  return { width: WIDTH, height: HEIGHT, data };
})();

if (process.argv[1]?.endsWith('comrade.mjs')) {
  writePng(process.argv[2] ?? 'comrade.png', sprite, Number(process.argv[3] ?? 10), [200, 230]);
  console.log('wrote comrade preview');
}
