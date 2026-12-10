// The avatar rig: where each body part sits, per direction, pose and frame. FROZEN geometry —
// body, clothes and accessories all draw against these anchors, so everything lines up.
//
// Frame: 24x36 px, feet on the bottom row; the engine draws a frame at (x - 12, y - 35) for an actor
// standing at (x, y). Directions: 'down' (facing the camera), 'up' (back), 'right'; 'left' is the
// compositor's horizontal mirror of 'right'. Poses: idle (2 frames, breathing), walk (4), sit (1),
// use (2: lifting the held item to the mouth).
//
// Coordinates are frame pixels. Rects are { x, y, w, h }. Arms are segments from shoulder to hand,
// `width` px thick extending to the right of the segment's x (cols x .. x+width-1); hand = the last
// 2x2 px at `hand`. `front: false` parts are behind the torso.

export const FRAME = { w: 24, h: 36, originX: 12, originY: 35 };
export const DIRS = ['down', 'up', 'right', 'left'];
export const POSES = { idle: 2, walk: 4, sit: 1, use: 2 };

const clone = (o) => JSON.parse(JSON.stringify(o));

// --- base (idle frame 0) per direction --------------------------------------------------------------
const BASE = {
  down: {
    head: { x: 4, y: 4, w: 16, h: 14 },
    eyes: [{ x: 7, y: 10, w: 3, h: 3 }, { x: 14, y: 10, w: 3, h: 3 }],
    mouth: { x: 10, y: 15, w: 4 },
    beard: { x: 6, y: 13, w: 12, h: 5 },
    hatTop: { x: 12, y: 4 }, // top-center of the skull
    brimY: 9,                // where a cap's brim sits (row)
    neck: { x: 12, y: 18 },
    torso: { x: 7, y: 18, w: 10, h: 8 },
    arms: [
      { id: 'L', shoulder: { x: 5, y: 18 }, hand: { x: 5, y: 25 }, width: 2, front: true },
      { id: 'R', shoulder: { x: 17, y: 18 }, hand: { x: 17, y: 25 }, width: 2, front: true },
    ],
    legs: [
      { id: 'L', x: 8, y: 26, w: 4, h: 7, front: true },
      { id: 'R', x: 12, y: 26, w: 4, h: 7, front: true },
    ],
    feet: [
      { id: 'L', x: 7, y: 33, w: 5, h: 3, toe: 'down' },
      { id: 'R', x: 12, y: 33, w: 5, h: 3, toe: 'down' },
    ],
    wrist: { x: 5, y: 24 },   // left wrist (watch, bracelet)
    chest: { x: 12, y: 19 },  // where a chain hangs from
    heldArm: 'R',
  },
  right: {
    head: { x: 5, y: 4, w: 15, h: 14 },
    eyes: [{ x: 15, y: 10, w: 2, h: 3 }],
    mouth: { x: 17, y: 15, w: 2 },
    beard: { x: 12, y: 13, w: 8, h: 5 },
    hatTop: { x: 12, y: 4 },
    brimY: 9,
    neck: { x: 12, y: 18 },
    torso: { x: 8, y: 18, w: 8, h: 8 },
    arms: [
      { id: 'B', shoulder: { x: 13, y: 18 }, hand: { x: 13, y: 25 }, width: 2, front: false },
      { id: 'F', shoulder: { x: 11, y: 18 }, hand: { x: 11, y: 25 }, width: 2, front: true },
    ],
    legs: [
      { id: 'B', x: 10, y: 26, w: 3, h: 7, front: false },
      { id: 'F', x: 12, y: 26, w: 3, h: 7, front: true },
    ],
    feet: [
      { id: 'B', x: 10, y: 33, w: 4, h: 3, toe: 'right' },
      { id: 'F', x: 12, y: 33, w: 5, h: 3, toe: 'right' },
    ],
    wrist: { x: 11, y: 24 },
    chest: { x: 14, y: 19 },
    heldArm: 'F',
  },
};
BASE.up = (() => {
  const b = clone(BASE.down);
  b.eyes = [];
  b.mouth = null;
  b.beard = null;
  b.feet.forEach((f) => (f.toe = 'up'));
  b.chest = null;
  return b;
})();

// --- modifiers ----------------------------------------------------------------------------------
/** Moves the upper body (head, face, arms, torso top) by dy; the torso's bottom stays put. */
function bob(p, dy) {
  if (!dy) return p;
  for (const r of [p.head, ...p.eyes, p.beard].filter(Boolean)) r.y += dy;
  if (p.mouth) p.mouth.y += dy;
  p.hatTop.y += dy;
  p.brimY += dy;
  p.neck.y += dy;
  p.torso.y += dy;
  p.torso.h -= dy;
  for (const a of p.arms) { a.shoulder.y += dy; a.hand.y += dy; }
  if (p.wrist) p.wrist.y += dy;
  if (p.chest) p.chest.y += dy;
  return p;
}
const leg = (p, id) => p.legs.find((l) => l.id === id);
const foot = (p, id) => p.feet.find((f) => f.id === id);
const arm = (p, id) => p.arms.find((a) => a.id === id);
function liftLeg(p, id, by = 1) {
  leg(p, id).h -= by;
  foot(p, id).y -= by;
}
function shiftLeg(p, id, dx) {
  leg(p, id).x += dx;
  foot(p, id).x += dx;
}

function build(dir, pose, frame) {
  const baseDir = dir === 'left' ? 'right' : dir;
  const p = clone(BASE[baseDir]);
  p.dir = dir;
  p.pose = pose;
  p.frame = frame;
  p.mirrored = dir === 'left';
  const side = baseDir === 'right';

  if (pose === 'idle') {
    bob(p, frame % 2);
  } else if (pose === 'walk') {
    const f = frame % 4;
    if (!side) {
      if (f === 0) { liftLeg(p, 'R'); arm(p, 'L').hand.y += 1; arm(p, 'R').hand.y -= 1; }
      if (f === 2) { liftLeg(p, 'L'); arm(p, 'R').hand.y += 1; arm(p, 'L').hand.y -= 1; }
      if (f === 1 || f === 3) bob(p, -1);
    } else {
      if (f === 0) { shiftLeg(p, 'F', 2); shiftLeg(p, 'B', -2); arm(p, 'F').hand.x -= 2; arm(p, 'B').hand.x += 2; }
      if (f === 2) { shiftLeg(p, 'F', -2); shiftLeg(p, 'B', 2); arm(p, 'F').hand.x += 2; arm(p, 'B').hand.x -= 2; }
      if (f === 1 || f === 3) { bob(p, -1); liftLeg(p, f === 1 ? 'B' : 'F'); }
    }
  } else if (pose === 'sit') {
    bob(p, 4);
    if (!side) {
      // thighs come toward the camera: short legs, feet just below; hands on the lap
      p.legs.forEach((l) => { l.y = 28; l.h = 3; });
      p.feet.forEach((f) => { f.y = 31; });
      arm(p, 'L').hand = { x: 6, y: 27 };
      arm(p, 'R').hand = { x: 16, y: 27 };
      if (dir === 'up') { p.legs = []; p.feet = []; } // the backrest hides them anyway
    } else {
      p.legs = [
        { id: 'B', x: 10, y: 28, w: 8, h: 3, front: false },
        { id: 'F', x: 11, y: 28, w: 8, h: 3, front: true },
        { id: 'S', x: 16, y: 30, w: 3, h: 3, front: true }, // shin down from the knee
      ];
      p.feet = [{ id: 'F', x: 16, y: 33, w: 5, h: 3, toe: 'right' }];
      arm(p, 'F').hand = { x: 13, y: 27 };
    }
  } else if (pose === 'use') {
    const held = arm(p, p.heldArm);
    if (!side) held.hand = frame % 2 ? { x: 14, y: 16 } : { x: 16, y: 20 };
    else held.hand = frame % 2 ? { x: 17, y: 15 } : { x: 14, y: 20 };
    if (dir === 'up') held.hand = frame % 2 ? { x: 16, y: 15 } : { x: 17, y: 19 };
  }

  const h = arm(p, p.heldArm).hand;
  p.held = { x: h.x, y: h.y }; // where a held item is drawn (item sprite's bottom-left at the hand)
  return p;
}

/**
 * Anchors for one frame. For 'left' the numbers are those of 'right' (the compositor mirrors the
 * finished frame); `mirrored` tells layers that text/logos should not be drawn mirrored if they care.
 */
export function pose(dir, poseName, frame = 0) {
  if (!DIRS.includes(dir)) throw new Error(`unknown dir ${dir}`);
  if (!(poseName in POSES)) throw new Error(`unknown pose ${poseName}`);
  return build(dir, poseName, frame % POSES[poseName]);
}

/** Layer draw order, back to front. Clothes/accessories declare which slot they draw in. */
export const ORDER = [
  'backArm', 'backLeg', 'backFoot', // parts behind the torso (side view)
  'legs', 'bottoms', 'feet', 'shoes',
  'torso', 'top', 'hoodie',
  'frontArm', 'sleeves', 'hands',
  'head', 'hairBack', 'face', 'eyes', 'beard', 'hair', 'hat',
  'accessories', 'held',
];
