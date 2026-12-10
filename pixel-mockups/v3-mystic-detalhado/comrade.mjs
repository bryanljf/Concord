// The comrade, detailed version (24x50): Mystic-Woods-like (black outline, big head, soft ramps).
// Views: front, back, right (left = mirror) and the 1 px "breathing" variant of each.

export const PAL = {
  O: '#120c14',
  q: '#5c1212', r: '#9a211e', R: '#c63a2f', h: '#e25a49', H: '#f2876c', // cap ramp
  Y: '#ffd640', y: '#d39a1c', // emblem
  d: '#9a6448', s: '#c48b66', S: '#e3b48b', l: '#f2cfac', c: '#ef9d86', // skin ramp + blush
  E: '#120c14', w: '#ffffff', // eyes
  B: '#2e1a10', b: '#4e301d', m: '#75502f', // hair / moustache ramp
  u: '#155766', t: '#1f7f8f', T: '#2ba5b6', U: '#62cad5', // shirt ramp
  F: '#f7f0e3', P: '#ff7b99', p: '#cf5570', f: '#ffc23c', G: '#3f9e4c', g: '#2b7136', // print
  K: '#1c1c25', k: '#2f2f3b', j: '#474757', W: '#ffffff', // shorts
  N: '#f3f3f6', n: '#b8bbc7', L: '#7b7e8e', // sneakers
};

const mirror = (left) =>
  left.map((half) => {
    if (half.length !== 12) throw new Error(`bad half row (${half.length}): "${half}"`);
    return [...half, ...[...half].reverse()];
  });
const full = (rows) =>
  rows.map((row) => {
    if (row.length > 24) throw new Error(`row too long (${row.length}): "${row}"`);
    return [...row.padEnd(24, '.')];
  });

const BODY_FRONT = [
  '....OOTTTTtS', // 30 collar, open V
  '..OOTTTTTTTt',
  '.OUTTTTTTTTT',
  '.OUTOTTTTTTT', // sleeve / torso seam
  '.OTtOTTTTTTT',
  '.OtuOTTTTTTT',
  '.OSsOTTTTTTT', // forearms
  '.OSsOTTTTTTT',
  '.OSSOttttttT',
  '..OOOuuuuuuu', // hem
  '....OKKKKKKK', // 40 shorts
  '....OKjKKKKK',
  '....OKjKKKKK',
  '....OkKKKKO.',
  '.....OSSSsO.', // legs
  '.....OSSSsO.',
  '....ONNNNnO.', // sneakers
  '....ONNNnnO.',
  '....OLLLLLO.',
  '.....OOOOO..',
];

// --- front ---------------------------------------------------------------------------------------
const FRONT = mirror([
  '......OOOOOO', // 0 cap
  '....OOhhhRRR',
  '...OhhRRRRRR',
  '..OhRRRRRRRR',
  '..OhRRRRRRRR',
  '.OhRRRRRRRRR',
  '.OhRRRRRRRRR',
  '.ORRRRRRRRRR',
  '.OrRRRRRRRRR',
  '.OrrRRRRRRRR',
  'OOrrrrrrrrrr', // 10 dome bottom
  'OHhhhhhhhhhh', //    brim, lit top
  'OhRRRRRRRRRR', //    brim front edge
  '.OOOOOOOOOOO',
  '.ObSssssssss', //    forehead in the brim's shadow
  'OObSSSSSSSSS',
  'OsbSSSSSSSSS', //    ear
  'OsSSSBBBBSSS', //    brows
  'OsSSSSEwSSSS', //    eyes
  '.OSSSSEESSSS',
  '.OSSSSEESSSS', // 20
  '.OScSSSSSSSs', //    blush, nose
  '.OSSSBBBBBBB', //    moustache
  '.OSSBBmmBBBB',
  '.OSSBBBSSdSS',
  '.OSSBBSSSSSS',
  '..OSBSSSSSSS',
  '..OsSSSSSSSS',
  '...OssSSSSSS',
  '....OOssssss', //    chin
  ...BODY_FRONT,
]);
FRONT[18][16] = 'E'; // highlight on the same side for both eyes
FRONT[18][17] = 'w';
FRONT[18][6] = 'E';
FRONT[18][7] = 'w';

// --- back --------------------------------------------------------------------------------------
const BACK = mirror([
  '......OOOOOO',
  '....OOhhhRRR',
  '...OhhRRRRRR',
  '..OhRRRRRRRR',
  '..OhRRRRRRRR',
  '.OhRRRRRRRRR',
  '.OhRRRRRRRRR',
  '.ORRRRRRRRRR',
  '.OrRRRRRRRRR',
  '.OrrRRRRRRRR',
  'OOrrrrrrrrrr', // 10
  'OrrrrrrrrOOO', //    snapback opening
  'OrrrrrrrrObb',
  'OrrrrrrrrOqq', //    strap
  '.Obbbbbbbbbb', //    hair
  'OObbbbbbbbbb',
  'ObbBbbbbbbbb',
  'OsbbbbbbbbBb',
  'Osbbbbmbbbbb',
  '.ObbbbbbbbbB',
  '.ObbBbbbbmbb', // 20
  '.OSbbbbbbbbb',
  '.OSbbbbbBbbb',
  '.OSSbbbbbbbb',
  '.OSSbbbbbbbb',
  '..OSSbbbbbbb',
  '..OSSSbbbbbb',
  '..OsSSSbbbbb',
  '...OsSSSSSSS', //    nape
  '....OOssssss',
  '....OTTTTTTT', // 30 shirt back
  ...BODY_FRONT.slice(1),
]);

// Hair strands instead of dots: flatten the sprinkles, then two soft highlight streaks.
for (let y = 14; y <= 27; y++) for (let x = 0; x < 24; x++) if ('Bm'.includes(BACK[y][x])) BACK[y][x] = 'b';
for (let y = 15; y <= 19; y++) { BACK[y][7] = 'm'; BACK[y][16] = 'm'; }
for (let y = 22; y <= 26; y++) { BACK[y][11] = 'B'; BACK[y][12] = 'B'; }

// --- right ------------------------------------------------------------------------------------
const RIGHT = full([
  '.........OOOOOO', // 0
  '.......OOhhhRRROO',
  '......OhhRRRRRRRRO',
  '.....OhRRRRRRRRRRRO',
  '.....OhRRRRRRRRRRRO',
  '....OhRRRRRRRRRRRRRO',
  '....OhRRRRRRRRRRRRRO',
  '....ORRRRRRRRRRRRRRO',
  '....OrRRRRRRRRRRRRRO',
  '....OrrRRRRRRRRRRRRROOO',
  '....OrrrrrrrrrrrrrrHHhhO', // 10 brim to the right
  '....ObbrrrrrrrrrrrrRRRRO',
  '....ObbbOOOOOOOOOOOOOOO',
  '....ObbbbSssssssssO',
  '...ObbbbbSSSSSSSSSO',
  '...ObbbbSSSSSSSSSSSO',
  '...ObsSbSSSSSSBBBSSO', //    ear, brow
  '...ObsssbSSSSSSSESSO', //    eye
  '...ObsSbSSSSSSSSESSSO',
  '...ObbSSSSSSSSSSESSSSO', //  nose
  '...ObbSSSSSSSScSSSSsO', // 20
  '....ObSSSSSSSSSSSBBBBO', //  moustache
  '....ObSSSSSSSSSSBBmBBO',
  '....OSSSSSSSSSSSSdSBO',
  '.....OSSSSSSSSSSSSBO',
  '.....OsSSSSSSSSSSSO',
  '......OsSSSSSSSSSO',
  '.......OssSSSSSSO',
  '........OOsssssO',
  '.........OsssO',
  '.......OOTTTTTTOO', // 30
  '......OTTTTTTTTTTO',
  '......OTTUTTTTTTTO',
  '......OTTOUUTTTTTO', //    arm in front
  '......OTTOTUTTTTTO',
  '......OTTOtuOTTTTO',
  '......OTTOSsOTTTTO',
  '......OTTOSsOTTTTO',
  '......OttOSSOtttTO',
  '.......OuuOOOuuuO',
  '.......OKKKKKKKKO', // 40
  '.......OKjKKKKKWO',
  '.......OKjKKKKWKO',
  '.......OkKKKKKKKO',
  '........OSSSsSSO',
  '........OSSSsSSO',
  '........ONNNNNNNO',
  '........ONNNNnnnNO',
  '........OLLLLLLLLO',
  '.........OOOOOOOOO',
]);

// Hammer and sickle on the cap front (front view) and a smaller one on the side.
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
EMBLEM.forEach((line, j) => [...line].forEach((ch, i) => ch !== '.' && (FRONT[1 + j][7 + i] = ch)));
[
  '..YY',
  'Y..Y',
  '.YY.',
  'Y.YY',
].forEach((line, j) => [...line].forEach((ch, i) => ch !== '.' && (RIGHT[4 + j][14 + i] = ch)));

// Hawaiian print: hibiscus flowers (5 px) and leaves, only over shirt pixels.
function print(rows, flowers, leaves) {
  const shirt = (x, y) => 'TtUu'.includes(rows[y]?.[x] ?? '');
  for (const [cx, cy, petal] of flowers) {
    for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) if (shirt(cx + dx, cy + dy)) rows[cy + dy][cx + dx] = petal;
    if (shirt(cx + 1, cy + 1)) rows[cy + 1][cx + 1] = petal === 'P' ? 'p' : 'n';
    if (shirt(cx, cy)) rows[cy][cx] = 'f';
  }
  for (const [x, y, ch] of leaves) if (shirt(x, y)) rows[y][x] = ch;
}
print(FRONT,
  [[6, 33, 'P'], [16, 32, 'F'], [9, 37, 'F'], [19, 36, 'P'], [13, 35, 'P'], [3, 34, 'F'], [21, 33, 'F']],
  [[8, 32, 'G'], [8, 34, 'g'], [14, 33, 'G'], [18, 34, 'g'], [11, 38, 'G'], [17, 37, 'G'], [4, 36, 'g']]);
print(BACK,
  [[7, 32, 'F'], [16, 33, 'P'], [11, 36, 'P'], [19, 37, 'F'], [4, 35, 'P']],
  [[9, 33, 'G'], [14, 35, 'g'], [13, 37, 'G'], [6, 37, 'g'], [18, 31, 'G']]);
print(RIGHT,
  [[8, 32, 'P'], [14, 34, 'F'], [8, 37, 'F'], [15, 38, 'P']],
  [[10, 31, 'G'], [13, 36, 'g'], [16, 32, 'G']]);

// Nike swoosh on the left thigh (viewer's right) in the front view.
FRONT[40][16] = 'W';
FRONT[41][12 + 1] = 'W'; FRONT[41][15] = 'W';
FRONT[42][14] = 'W'; FRONT[42][13] = 'W';

const LEFT = RIGHT.map((row) => [...row].reverse());

/** Breathing: everything down to the hands sinks 1 px (covering the hem). */
function breathe(rows) {
  const out = rows.map((row) => [...row]);
  for (let y = 38; y >= 0; y--) out[y + 1] = [...rows[y]];
  out[0] = new Array(rows[0].length).fill('.');
  return out;
}

const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
function toImage(rows) {
  const width = rows[0].length, height = rows.length;
  const data = new Uint8Array(width * height * 4);
  rows.forEach((row, j) => row.forEach((ch, i) => {
    if (ch === '.') return;
    if (!PAL[ch]) throw new Error(`unknown color "${ch}" at ${i},${j}`);
    data.set([...hex(PAL[ch]), 255], (j * width + i) * 4);
  }));
  return { width, height, data };
}

export const SPRITES = Object.fromEntries(
  Object.entries({ front: FRONT, back: BACK, right: RIGHT, left: LEFT }).flatMap(([name, rows]) => [
    [name, toImage(rows)],
    [`${name}Breath`, toImage(breathe(rows))],
  ]),
);
