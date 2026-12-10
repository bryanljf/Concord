import { mkdirSync } from 'node:fs';
import { blit, cloneBuffer } from '../gfx/draw.js';
import { writePng } from './png.mjs';
import room from '../world/rooms/bathroom.js';

const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim';
mkdirSync(OUT, { recursive: true });
const rb = room.build();
const buf = cloneBuffer(rb.background);
[...rb.props].sort((a, b) => (a.sortY ?? a.y + a.sprite.height) - (b.sortY ?? b.y + b.sprite.height)).forEach((p) => blit(buf, p.sprite, p.x, p.y));
writePng(`${OUT}/bathroom.png`, buf, 3);
console.log('ok', rb.props.length, 'props');
