import { createBuffer, blit, fill } from '../gfx/draw.js';
import { createAvatar, DEFAULT_CONFIG } from '../character/avatar.js';
import { writePng } from './png.mjs';
const a = createAvatar(DEFAULT_CONFIG);
const s = createBuffer(24 * 5, 36); fill(s, 0, 0, s.width, 36, '#b8c8d8');
['down', 'up', 'right'].forEach((d, i) => blit(s, a.frame(d, 'idle', 0), i * 24, 0));
blit(s, a.frame('down', 'sit', 0), 72, 0); blit(s, a.frame('right', 'sit', 0), 96, 0);
writePng('C:/Users/Bryan/AppData/Local/Temp/claude/e--Concord/e2dc4616-a71b-4550-ba09-44a7c55c94c7/scratchpad/sim2/comrade.png', s, 8);
