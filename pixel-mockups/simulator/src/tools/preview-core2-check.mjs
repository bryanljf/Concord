import { normalizeConfig, createAvatar, CATALOG, DEFAULT_CONFIG } from '../character/avatar.js';
const old = { skin: 'tone3', eyes: { id: 'finos', color: '#123456' }, hair: { id: 'curto', color: '#222222' }, top: { id: 'hawaiian' }, bottom: { id: 'shorts' }, shoes: { id: 'sneakers' }, accessories: [] };
const n = normalizeConfig(old);
console.log(JSON.stringify({ brows: n.brows, face: n.face, eyes: n.eyes }));
console.log(JSON.stringify(normalizeConfig({ ...old, eyes: { id: 'heterocromia', color: '#111111' }, brows: null, face: [{ id: 'batom' }, { id: 'nope' }, { id: 'batom' }] })));
const fb = CATALOG.top.find((t) => t.fullBody);
console.log('fullBody top:', fb?.id ?? 'none yet');
const a = createAvatar(DEFAULT_CONFIG); console.log(a.frame('down', 'sit', 0).width);
