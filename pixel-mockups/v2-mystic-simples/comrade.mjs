// The comrade in a Mystic-Woods-like style: tiny chibi (16x23), pure black outline, earthy palette.
// Views: front, right (left = mirror), back; plus the 1 px idle "breathing" variant of each.

export const PAL = {
  O: '#000000',
  R: '#c4302b', r: '#8e1f1d', h: '#e2554a', // cap
  Y: '#ffd23f', // emblem
  S: '#dcae86', s: '#b47f5c', // skin
  E: '#000000', // eyes
  B: '#3d2416', b: '#5a3a24', // moustache / hair
  T: '#2a9db0', t: '#1c6d7c', F: '#f3eee3', P: '#ee6f8f', // hawaiian shirt
  K: '#1d1d25', k: '#383845', W: '#ffffff', // shorts + swoosh
  N: '#ececf0', n: '#a4a8b5', // sneakers
};

const mirror = (left) =>
  left.map((half) => {
    if (half.length !== 8) throw new Error(`bad half row: "${half}"`);
    return [...half, ...[...half].reverse()];
  });

function grid(rows) {
  return rows.map((row) => (typeof row === 'string' ? [...row] : row));
}

// --- front -------------------------------------------------------------------------------
const FRONT = mirror([
  '....OOOO', // 0 cap
  '...ORRRR',
  '..ORRRRR',
  '..ORRRRR',
  '.OhRRRRR',
  '.OrRRRRR',
  'Ohhhhhhh', // 6 brim
  'OOOOOOOO',
  '.ObSSSSS', // 8 face
  '.OSSSSSS',
  '.OSSSSOS', // eyes
  '.OSSSSOS',
  '.OSBBBBB', // moustache
  '.OSBSSsS',
  '..OSSSSS',
  '..OTTTTS', // 15 shirt, open collar
  '.OTOTTTT',
  '.OSOTTTT', // hands
  '..OKKKKK', // 18 shorts
  '..OKKKO.',
  '...OSSO.', // legs
  '..ONNNO.',
  '..OOOOO.',
]);
// Hammer and sickle (5x5) on the cap front.
[
  '...Y.',
  'YY..Y',
  '.YY.Y',
  '..YY.',
  '.Y.YY',
].forEach((line, j) => [...line].forEach((ch, i) => ch === 'Y' && (FRONT[1 + j][6 + i] = 'Y')));
// Shirt print and the swoosh.
FRONT[15][4] = 'F';
FRONT[16][10] = 'P';
FRONT[16][5] = 'P';
FRONT[17][11] = 'F';
FRONT[17][6] = 'F';
FRONT[18][10] = 'W';
FRONT[18][12] = 'W';
FRONT[19][11] = 'W'; // a tiny check on the left leg
FRONT[18][4] = 'k';

// --- right side (facing right) ---------------------------------------------------------------
const RIGHT = grid([
  '.....OOOOO......', // 0
  '....ORRRRRO.....',
  '...ORRRRRRRO....',
  '...ORRRRRYRO....',
  '..OhRRRRYYRO....',
  '..OrRRRRRRRROOO.',
  '..OrrrrrrrrhhhhO', // 6 brim to the right
  '..ObbbSSSSOOOOO.',
  '..ObbSSSSSSSO...',
  '..ObSSSSSSOSO...', // eye
  '..ObSSSSSSOSSO..',
  '...ObSSSSSBBBO..', // moustache
  '...OSSSSSSSsBO..',
  '....OSSSSSSO....',
  '....OTTTTTO.....', // 14 shirt
  '....OTPTTTO.....',
  '....OTOTTFO.....',
  '....OTSOTTO.....', // hand
  '....OKKKKWO.....', // shorts + swoosh
  '.....OKKKO......',
  '.....OSSO.......', // legs
  '.....ONNNO......',
  '.....OOOOO......',
]);

// --- back --------------------------------------------------------------------------------
const BACK = mirror([
  '....OOOO', // 0 cap
  '...ORRRR',
  '..ORRRRR',
  '..ORRRRR',
  '.OrRRRRR',
  '.OrRRRRR',
  '.OrrrrOO', // 6 snapback opening
  '.Obbbbbb', // hair
  '.Obbbbbb',
  '.OBbbbbb',
  '.OSbbbbb',
  '.OSBbbbb',
  '..OBBbbb',
  '..OBBBBB',
  '...OSSSS', // nape
  '..OTTTTT', // 15 shirt back
  '.OTOTTTT',
  '.OSOTTTT',
  '..OKKKKK',
  '..OKKKO.',
  '...OSSO.',
  '..ONNNO.',
  '..OOOOO.',
]);
BACK[6][7] = 'r';
BACK[6][8] = 'r'; // strap across the opening
BACK[16][6] = 'P';
BACK[15][10] = 'F';
BACK[17][9] = 'F';

const LEFT = RIGHT.map((row) => [...row].reverse());

/** Breathing: everything down to the hands sinks 1 px (the shorts' top row is covered). */
function breathe(rows) {
  const out = rows.map((row) => [...row]);
  for (let y = 17; y >= 0; y--) out[y + 1] = [...rows[y]];
  out[0] = new Array(rows[0].length).fill('.');
  return out;
}

const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
function toImage(rows) {
  const width = rows[0].length, height = rows.length;
  const data = new Uint8Array(width * height * 4);
  rows.forEach((row, j) =>
    row.forEach((ch, i) => {
      if (ch === '.') return;
      if (!PAL[ch]) throw new Error(`unknown color ${ch}`);
      data.set([...hex(PAL[ch]), 255], (j * width + i) * 4);
    }),
  );
  return { width, height, data };
}

export const SPRITES = {
  front: toImage(FRONT),
  frontBreath: toImage(breathe(FRONT)),
  right: toImage(RIGHT),
  rightBreath: toImage(breathe(RIGHT)),
  left: toImage(LEFT),
  leftBreath: toImage(breathe(LEFT)),
  back: toImage(BACK),
  backBreath: toImage(breathe(BACK)),
};
