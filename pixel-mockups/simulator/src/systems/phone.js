// In-game phone: a Discord-like mobile app mirroring the friends' server (mock data for now; no backend).
// game.phone = { open(), close(), toggle(), isOpen, unread, simulateIncoming(channelId?), channels, send(channelId, text) }
import { mountPhone } from '../ui/phone.js';

const MIN = 60 * 1000;

export const USERS = {
  paco: { name: 'Paçoquinha', color: '#e9724c' },
  capi: { name: 'Capivara_Sniper', color: '#3ba55d' },
  tio: { name: 'TioBlocão', color: '#5865f2' },
  jabu: { name: 'Dona_Jabuticaba', color: '#b05cc8' },
  gato: { name: 'Gato Makonha', color: '#f0b232' },
};

// msg: [userId, minutesAgo, text, extras?]
// extras: { reply:[user, snippet], react:[[emoji,n],...], img:{kind,seed,caption}, embed:{site,title,desc,color} }
const D = 60 * 24;
const SEED = {
  geral: {
    name: 'geral', topic: 'Bate-papo livre, sem compromisso',
    msgs: [
      ['capi', D * 2 + 190, 'bom dia, gente. quem tá vivo?'],
      ['jabu', D * 2 + 185, 'vivo e com café'],
      ['paco', D + 400, 'alguém topa call hoje à noite?', { react: [['👍', 4], ['🔥', 1]] }],
      ['tio', D + 390, 'eu topo, só depois do jantar', { reply: ['paco', 'alguém topa call hoje à noite?'] }],
      ['gato', D + 380, 'bora, levo as bebidas virtuais'],
      ['capi', 150, 'galera, o Concord novo tá lindo demais'],
      ['jabu', 142, 'a casinha pixel ficou muito fofa', { react: [['❤️', 3]] }],
      ['paco', 90, 'quem foi que deixou a TV ligada de novo?'],
      ['tio', 84, 'não fui eu 👀', { react: [['😂', 2]] }],
      ['gato', 31, 'fui eu, foi mal'],
      ['capi', 12, 'já já eu entro, 5 min'],
    ],
  },
  memes: {
    name: 'memes', topic: 'Só o suprassumo da qualidade duvidosa',
    msgs: [
      ['gato', D * 3, 'novo meme desbloqueado', { img: { kind: 'meme', seed: 7, caption: 'meme_do_dia.png' }, react: [['😂', 5], ['💀', 2]] }],
      ['paco', D + 120, 'isso aqui sou eu toda segunda', { img: { kind: 'meme', seed: 21, caption: 'segunda.png' }, react: [['😭', 3]] }],
      ['jabu', 200, 'kkkkkkkk parei', { reply: ['paco', 'isso aqui sou eu toda segunda'] }],
      ['tio', 75, 'quem fez essa edição merece um prêmio', { react: [['👏', 2]] }],
      ['capi', 22, 'o capivara voltou com mais um clássico', { img: { kind: 'meme', seed: 33, caption: 'capivara_zen.png' }, react: [['🦫', 4]] }],
    ],
  },
  fotos: {
    name: 'fotos', topic: 'Registros do rolê',
    msgs: [
      ['jabu', D * 5, 'pôr do sol de ontem, olhem isso', { img: { kind: 'landscape', seed: 3, caption: 'por_do_sol.jpg' }, react: [['😍', 4]] }],
      ['paco', D * 2 + 30, 'a pizza do domingo', { img: { kind: 'food', seed: 5, caption: 'pizza.jpg' }, react: [['🍕', 3]] }],
      ['tio', D + 15, 'olha o churrasco que eu fiz', { img: { kind: 'food', seed: 12, caption: 'churrasco.jpg' }, react: [['🔥', 5], ['🤤', 2]] }],
      ['gato', 260, 'vista da minha janela hoje', { img: { kind: 'landscape', seed: 9, caption: 'janela.jpg' } }],
    ],
  },
  jogos: {
    name: 'jogos', topic: 'Partidas, builds e desculpas pra derrota',
    msgs: [
      ['capi', D * 2, 'sexta tem partida valendo?'],
      ['tio', D * 2 - 5, 'só se o Paçoquinha parar de fazer rush sozinho'],
      ['paco', D * 2 - 8, 'o rush funcionava!!', { react: [['😂', 4]] }],
      ['gato', 300, 'achei um jogo cooperativo bom', { embed: { site: 'Steam', title: 'Floresta Encantada Co-op', desc: 'Explore, construa e fuja de monstros com até 4 amigos.', color: '#66c0f4' } }],
      ['jabu', 280, 'baixando aqui, me esperem', { reply: ['gato', 'achei um jogo cooperativo bom'] }],
      ['capi', 55, 'amanhã a gente joga umas rodadas?', { react: [['✅', 3]] }],
    ],
  },
  musica: {
    name: 'musica', topic: 'Playlist da casa',
    msgs: [
      ['jabu', D * 4, 'essa música é a minha cara', { embed: { site: 'YouTube', title: 'Lofi para estudar e relaxar', desc: 'Uma hora de beats tranquilos.', color: '#ff0033' } }],
      ['tio', D + 40, 'coloquem essa na fila da sala de música', { embed: { site: 'YouTube', title: 'Clássicos do chiptune', desc: 'Oito bits de pura nostalgia.', color: '#ff0033' }, react: [['🎵', 3]] }],
      ['paco', 110, 'quero uma de forró agora'],
      ['gato', 100, 'forró de madrugada é outro nível', { react: [['💃', 2]] }],
    ],
  },
};

const VOICE = [
  { name: 'Sala 1', who: ['paco', 'tio'] },
  { name: 'Sala 2 (resenha)', who: ['capi'] },
  { name: 'AFK', who: [] },
];

const INCOMING = {
  geral: [['capi', 'oi gente, voltei'], ['jabu', 'alguém viu o novo update?'], ['paco', 'tô com fome, sugestões?'], ['tio', 'bora uma call rapidinha']],
  memes: [['gato', 'esse aqui ficou bom demais'], ['paco', 'kkkkkkk acabei com a minha tarde']],
  fotos: [['jabu', 'olha o que eu achei hoje'], ['tio', 'foto nova no ar']],
  jogos: [['capi', 'quem joga agora?'], ['gato', 'tô no lobby esperando']],
  musica: [['paco', 'põe uma música animada aí'], ['jabu', 'essa playlist tá perfeita']],
};

function rand(a, b) { return a + Math.random() * (b - a); }

export function install(game) {
  const t0 = Date.now();
  let idc = 0;
  const channels = Object.entries(SEED).map(([id, c]) => ({
    id, name: c.name, topic: c.topic, unread: 0,
    msgs: c.msgs.map(([user, ago, text, ex]) => ({ id: ++idc, user, ts: t0 - ago * MIN, text, ...(ex ?? {}) })),
  }));
  const byId = (id) => channels.find((c) => c.id === id);
  const listeners = new Set();
  const state = { openFlag: false };
  let ui = null;

  const phone = {
    channels, voice: VOICE, users: USERS, server: { name: 'Domingueiros' },
    get isOpen() { return state.openFlag; },
    get unread() { return channels.reduce((n, c) => n + c.unread, 0); },
    activeChannel: null, // set by the UI while a chat is showing
    onChange(cb) { listeners.add(cb); return () => listeners.delete(cb); },
    emitChange(what) { for (const cb of listeners) { try { cb(what); } catch (e) { console.warn('[phone]', e); } } },
    channel: byId,
    playerName() { try { return game.avatarConfig?.get?.()?.name || 'Você'; } catch { return 'Você'; } },
    send(channelId, text) {
      const ch = byId(channelId); text = String(text ?? '').trim().slice(0, 500);
      if (!ch || !text) return null;
      const m = { id: ++idc, user: 'me', ts: Date.now(), text };
      ch.msgs.push(m);
      trim(ch);
      phone.emitChange({ type: 'message', channelId, msg: m, mine: true });
      return m;
    },
    simulateIncoming(channelId) {
      const id = channelId && byId(channelId) ? channelId : channels[Math.floor(Math.random() * channels.length)].id;
      const ch = byId(id);
      const pool = INCOMING[id];
      const [user, text] = pool[Math.floor(Math.random() * pool.length)];
      const m = { id: ++idc, user, ts: Date.now(), text };
      ch.msgs.push(m);
      trim(ch);
      if (!(state.openFlag && phone.activeChannel === id)) ch.unread++;
      phone.emitChange({ type: 'message', channelId: id, msg: m, mine: false });
      return m;
    },
    markRead(channelId) { const ch = byId(channelId); if (ch && ch.unread) { ch.unread = 0; phone.emitChange({ type: 'read', channelId }); } },
    open() { ui?.open(); },
    close() { ui?.close(); },
    toggle() { state.openFlag ? phone.close() : phone.open(); },
    _setOpen(v) { state.openFlag = v; },
  };
  function trim(ch) { if (ch.msgs.length > 200) ch.msgs.splice(0, ch.msgs.length - 200); } // bounded history
  game.phone = phone;
  ui = mountPhone(game, phone);

  // random incoming messages every 1-3 minutes
  let next = game.time + rand(60, 180);
  game.events.on('tick', () => {
    if (game.time >= next) { next = game.time + rand(60, 180); phone.simulateIncoming(); }
  });
}
