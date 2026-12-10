import { createBuffer, blit, fill } from '../gfx/draw.js';
import { writePng } from './png.mjs';
import k from '../world/rooms/kitchen.js';
const OUT = 'C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim3/';
const b = k.build();
const p = b.props.find((x) => x.id === 'popcorn');
const o = createBuffer(p.sprite.width * 4 + 10, p.sprite.height + 4); fill(o, 0, 0, o.width, o.height, [150, 130, 100, 255]);
p.frames.forEach((f, i) => blit(o, f, 2 + i * (p.sprite.width + 2), 2));
writePng(OUT + 'machine.png', o, 8);
