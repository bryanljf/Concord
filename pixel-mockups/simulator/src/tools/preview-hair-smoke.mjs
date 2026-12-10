import { createAvatar, DEFAULT_CONFIG, CATALOG, CATALOG_ERRORS } from '../character/avatar.js';
console.log(CATALOG.hair.length, CATALOG_ERRORS, CATALOG.hat.filter(h=>h.keepsHair).map(h=>h.id));
let n=0;
for (const it of CATALOG.hair) { const a=createAvatar({...DEFAULT_CONFIG,hair:{id:it.id,color:'#553322'}}); for (const d of ['down','up','right','left']) for (const [p,c] of [['idle',2],['walk',4],['sit',1],['use',2]]) for(let f=0;f<c;f++){a.frame(d,p,f);n++;} }
console.log('frames',n);
