// Phone UI: corner icon (always visible) + slide-up Discord-like app. DOM over the canvas.
import { ensureCss } from '../engine/ui.js';

const h = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const pad = (n) => String(n).padStart(2, '0');

export function formatTime(ts, now = Date.now()) {
  const d = new Date(ts), n = new Date(now);
  const hm = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(n) - day(d)) / 86400000);
  if (diff <= 0) return `Hoje às ${hm}`;
  if (diff === 1) return `Ontem às ${hm}`;
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${hm}`;
}

// ---- tiny generated pixel pictures (canvas, shown scaled with pixelated rendering) ----
function lcg(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
export function pixelPicture(kind, seed = 1, w = 48, hh = 32) {
  const c = document.createElement('canvas'); c.width = w; c.height = hh;
  const x = c.getContext('2d'); const r = lcg(seed);
  const px = (col, a, b, cw, ch) => { x.fillStyle = col; x.fillRect(a | 0, b | 0, cw | 0, ch | 0); };
  if (kind === 'landscape') {
    const sky = ['#2b2a5c', '#5b3f8f', '#c0568a', '#f08a5d', '#f9c46b'];
    sky.forEach((col, i) => px(col, 0, i * (hh * 0.6 / 5), w, hh * 0.6 / 5 + 1));
    px('#fff1b0', w * (0.3 + r() * 0.4) - 4, hh * 0.35, 8, 8);
    for (let i = 0; i < 14; i++) px('#fff', r() * w, r() * hh * 0.25, 1, 1);
    for (let a = 0; a < w; a++) { const top = hh * 0.62 + Math.sin(a * 0.25 + seed) * 3 + Math.sin(a * 0.1) * 2; px('#1f3d3a', a, top, 1, hh - top); px('#2f6b4f', a, top, 1, 1); }
  } else if (kind === 'food') {
    px('#7a5646', 0, 0, w, hh); px('#54393a', 0, hh * 0.8, w, hh);
    const cx = w / 2, cy = hh / 2, R = 12;
    for (let yy = -R; yy <= R; yy++) for (let xx = -R; xx <= R; xx++) {
      const d = Math.hypot(xx, yy); if (d > R) continue;
      px(d > R - 2 ? '#d9a050' : d > R - 4 ? '#f2c14e' : '#e8434b', cx + xx, cy + yy, 1, 1);
    }
    for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = r() * (R - 5); px(i % 2 ? '#59d36b' : '#fff3c4', cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2, 2); }
  } else { // meme
    const bg = ['#3d3160', '#2f6b4f', '#8a3b3b', '#2b5d8a'][seed % 4];
    px(bg, 0, 0, w, hh);
    px('#e8c08a', w / 2 - 9, hh / 2 - 8, 18, 18);
    px('#120c14', w / 2 - 6, hh / 2 - 3, 3, 3); px('#120c14', w / 2 + 3, hh / 2 - 3, 3, 3);
    px('#120c14', w / 2 - 5, hh / 2 + 5, 10, 2);
    px('#f1e6d0', 2, 2, w - 4, 4); px('#f1e6d0', 2, hh - 6, w - 4, 4);
  }
  c.className = 'ph-pic';
  return c;
}

function avatarEl(userId, users, me, size = '') {
  const u = userId === 'me' ? { name: me, color: '#23a559' } : users[userId] ?? { name: '?', color: '#80848e' };
  const a = h('div', `ph-av ${size}`, u.name.trim()[0]?.toUpperCase() ?? '?');
  a.style.background = u.color;
  return a;
}

function phoneIconCanvas() {
  // 12x20 pixel smartphone, drawn once, scaled with CSS
  const c = document.createElement('canvas'); c.width = 12; c.height = 20; c.className = 'ph-icon-px';
  const x = c.getContext('2d');
  const f = (col, a, b, w, hh) => { x.fillStyle = col; x.fillRect(a, b, w, hh); };
  f('#120c14', 1, 0, 10, 20); f('#120c14', 0, 1, 12, 18);
  f('#7a5646', 1, 1, 10, 18); f('#54393a', 1, 17, 10, 2); f('#a97c5f', 1, 1, 10, 1);
  f('#1e1f22', 2, 3, 8, 12);
  f('#5865f2', 3, 5, 6, 2); f('#dbdee1', 3, 8, 4, 1); f('#949ba4', 3, 10, 5, 1); f('#23a559', 3, 12, 3, 1);
  f('#120c14', 5, 2, 2, 1); f('#f1e6d0', 5, 16, 2, 1);
  return c;
}

function discordGlyph() {
  const s = h('span', 'ph-dglyph'); s.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path fill="currentColor" d="M20.3 4.4A19 19 0 0 0 15.6 3l-.2.4a17 17 0 0 1 4 1.6A15 15 0 0 0 12 3.5a15 15 0 0 0-7.4 1.5 17 17 0 0 1 4-1.6L8.4 3a19 19 0 0 0-4.7 1.4C.8 8.8 0 13 .4 17.2a19 19 0 0 0 5.8 2.9l1.2-2a12 12 0 0 1-1.9-.9l.5-.4a13.600 13.600 0 0 0 11.600 0l.5.4c-.6.4-1.200.7-1.900.9l1.200 2a19 19 0 0 0 5.800-2.900c.5-4.900-.8-9.100-3.400-12.800ZM8.300 14.600c-1.100 0-2-1-2-2.200s.9-2.200 2-2.200 2 1 2 2.200-.9 2.200-2 2.200Zm7.400 0c-1.100 0-2-1-2-2.200s.9-2.200 2-2.200 2 1 2 2.200-.9 2.200-2 2.200Z"/></svg>'; return s;
}

export function mountPhone(game, phone) {
  ensureCss('src/ui/phone.css');
  const root = h('div', 'ph-root');
  document.body.appendChild(root);

  // ---- corner icon ----
  const iconBtn = h('button', 'ph-icon'); iconBtn.type = 'button'; iconBtn.title = 'Celular (T)';
  iconBtn.append(phoneIconCanvas());
  const badge = h('span', 'ph-badge hidden', '0'); iconBtn.appendChild(badge);
  root.appendChild(iconBtn);

  // ---- frame ----
  const frame = h('div', 'ph-frame'); frame.setAttribute('aria-hidden', 'true');
  const screen = h('div', 'ph-screen');
  frame.append(h('div', 'ph-notch'), screen);
  root.appendChild(frame);

  let view = 'list'; // 'list' | 'chat'
  let chatId = null;
  let msgBox = null, input = null;
  let prevLocked = false;

  function updateBadge() {
    const n = phone.unread;
    badge.textContent = n > 99 ? '99+' : String(n);
    badge.classList.toggle('hidden', n === 0);
    badge.dataset.count = String(n);
  }

  function topBar(titleNode, { back, close = true } = {}) {
    const bar = h('div', 'ph-bar');
    if (back) { const b = h('button', 'ph-btn', '‹'); b.title = 'Voltar'; b.dataset.act = 'back'; b.addEventListener('click', showList); bar.appendChild(b); }
    bar.appendChild(titleNode);
    if (close) { const x = h('button', 'ph-btn ph-x', '✕'); x.title = 'Fechar (Esc)'; x.dataset.act = 'close'; x.addEventListener('click', () => phone.close()); bar.appendChild(x); }
    return bar;
  }

  function showList() {
    view = 'list'; chatId = null; phone.activeChannel = null; msgBox = null; input = null;
    screen.replaceChildren();
    const title = h('div', 'ph-srv');
    const icon = h('div', 'ph-srv-icon', 'D');
    const tx = h('div', 'ph-srv-tx'); tx.append(h('div', 'ph-srv-name', phone.server.name), h('div', 'ph-srv-sub', `${Object.keys(phone.users).length + 1} membros`));
    title.append(icon, tx);
    screen.appendChild(topBar(title));
    const list = h('div', 'ph-list');
    list.appendChild(h('div', 'ph-cat', 'CANAIS DE TEXTO'));
    for (const ch of phone.channels) {
      const row = h('button', `ph-ch${ch.unread ? ' unread' : ''}`); row.type = 'button'; row.dataset.channel = ch.id;
      const last = ch.msgs[ch.msgs.length - 1];
      const meta = h('div', 'ph-ch-meta');
      meta.append(h('div', 'ph-ch-name', `# ${ch.name}`), h('div', 'ph-ch-last', last ? `${last.user === 'me' ? phone.playerName() : phone.users[last.user]?.name}: ${last.text}` : ch.topic));
      row.appendChild(meta);
      if (ch.unread) row.appendChild(h('span', 'ph-ch-badge', String(ch.unread)));
      row.addEventListener('click', () => showChat(ch.id));
      list.appendChild(row);
    }
    list.appendChild(h('div', 'ph-cat', 'CANAIS DE VOZ'));
    for (const v of phone.voice) {
      const row = h('div', 'ph-voice');
      row.appendChild(h('div', 'ph-voice-name', `🔊 ${v.name}`));
      const who = h('div', 'ph-voice-who');
      for (const id of v.who) { const p = h('div', 'ph-voice-user'); p.append(avatarEl(id, phone.users, '', 'xs'), h('span', null, phone.users[id].name)); who.appendChild(p); }
      row.appendChild(who);
      list.appendChild(row);
    }
    screen.appendChild(list);
    screen.appendChild(mirrorLabel());
    updateBadge();
  }

  function mirrorLabel() { const l = h('div', 'ph-mirror'); l.append(discordGlyph(), document.createTextNode(' Espelhado do Discord')); return l; }

  function messageEl(m, prev) {
    const me = phone.playerName();
    const compact = prev && prev.user === m.user && m.ts - prev.ts < 5 * 60 * 1000 && !m.reply;
    const el = h('div', `ph-msg${compact ? ' compact' : ''}${m.user === 'me' ? ' mine' : ''}`); el.dataset.id = m.id;
    if (!compact) el.appendChild(avatarEl(m.user, phone.users, me));
    else el.appendChild(h('div', 'ph-av-gap'));
    const body = h('div', 'ph-msg-body');
    if (!compact) {
      const head = h('div', 'ph-msg-head');
      const nm = h('span', 'ph-nick', m.user === 'me' ? me : phone.users[m.user]?.name ?? '?');
      nm.style.color = m.user === 'me' ? '#57f287' : phone.users[m.user]?.color;
      head.append(nm, h('span', 'ph-time', formatTime(m.ts)));
      body.appendChild(head);
    }
    if (m.reply) {
      const r = h('div', 'ph-reply'); const ru = phone.users[m.reply[0]];
      const n = h('b', null, `@${ru?.name ?? '?'}`); n.style.color = ru?.color;
      r.append(n, document.createTextNode(` ${m.reply[1]}`)); body.appendChild(r);
    }
    body.appendChild(h('div', 'ph-text', m.text));
    if (m.img) { const f = h('figure', 'ph-img'); f.append(pixelPicture(m.img.kind, m.img.seed), h('figcaption', null, m.img.caption)); body.appendChild(f); }
    if (m.embed) {
      const e = h('div', 'ph-embed'); e.style.borderLeftColor = m.embed.color;
      e.append(h('div', 'ph-embed-site', m.embed.site), h('div', 'ph-embed-title', m.embed.title), h('div', 'ph-embed-desc', m.embed.desc)); body.appendChild(e);
    }
    if (m.react?.length) {
      const rr = h('div', 'ph-reacts');
      for (const rc of m.react) {
        const chip = h('button', 'ph-react'); chip.type = 'button';
        const set = () => { chip.textContent = `${rc[0]} ${rc[1] + (rc.mine ? 1 : 0)}`; chip.classList.toggle('mine', !!rc.mine); };
        set(); chip.addEventListener('click', () => { rc.mine = !rc.mine; set(); });
        rr.appendChild(chip);
      }
      body.appendChild(rr);
    }
    el.appendChild(body);
    return el;
  }

  function showChat(id) {
    const ch = phone.channel(id); if (!ch) return;
    view = 'chat'; chatId = id; phone.activeChannel = id;
    phone.markRead(id);
    screen.replaceChildren();
    const title = h('div', 'ph-ch-title'); title.append(h('div', 'ph-ch-title-name', `# ${ch.name}`), h('div', 'ph-ch-title-sub', ch.topic));
    screen.appendChild(topBar(title, { back: true }));
    msgBox = h('div', 'ph-msgs');
    let prev = null;
    for (const m of ch.msgs) { msgBox.appendChild(messageEl(m, prev)); prev = m; }
    screen.appendChild(msgBox);
    screen.appendChild(mirrorLabel());
    const form = h('form', 'ph-form');
    input = h('input', 'ph-input'); input.type = 'text'; input.maxLength = 500; input.placeholder = `Conversar em #${ch.name}`; input.autocomplete = 'off'; input.spellcheck = false;
    const send = h('button', 'ph-send', '➤'); send.type = 'submit'; send.title = 'Enviar';
    form.append(input, send);
    form.addEventListener('submit', (e) => { e.preventDefault(); const t = input.value; if (phone.send(id, t)) input.value = ''; });
    screen.appendChild(form);
    msgBox.scrollTop = msgBox.scrollHeight;
    setTimeout(() => input?.focus(), 0);
  }

  phone.onChange((ev) => {
    updateBadge();
    if (ev.type === 'message' && !ev.mine) {
      if (!phone.isOpen) { iconBtn.classList.remove('buzz'); void iconBtn.offsetWidth; iconBtn.classList.add('buzz'); }
    }
    if (!phone.isOpen) return;
    if (view === 'chat' && ev.channelId === chatId && ev.type === 'message' && msgBox) {
      const ch = phone.channel(chatId); const stick = msgBox.scrollTop + msgBox.clientHeight >= msgBox.scrollHeight - 40 || ev.mine;
      msgBox.appendChild(messageEl(ev.msg, ch.msgs[ch.msgs.length - 2]));
      if (stick) msgBox.scrollTop = msgBox.scrollHeight;
    } else if (view === 'list') showList();
  });

  // ---- open / close ----
  function open() {
    if (phone.isOpen || game.ui?.isOpen?.()) return;
    phone._setOpen(true);
    prevLocked = !!game.player?.locked;
    if (game.player) game.player.locked = true;
    game.input?.clear?.();
    showList();
    root.classList.add('open'); frame.setAttribute('aria-hidden', 'false');
    document.activeElement?.blur?.();
  }
  function close() {
    if (!phone.isOpen) return;
    phone._setOpen(false);
    phone.activeChannel = null;
    if (game.player) game.player.locked = prevLocked;
    game.input?.clear?.();
    root.classList.remove('open'); frame.setAttribute('aria-hidden', 'true');
    document.activeElement?.blur?.();
    updateBadge();
  }
  iconBtn.addEventListener('click', () => phone.toggle());

  const typing = (t) => t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable);
  // capture phase: while open, the game never sees keys (Esc closes; T/Tab toggle when not typing)
  window.addEventListener('keydown', (e) => {
    const startVisible = document.getElementById('start') && !document.getElementById('start').classList.contains('hidden');
    if (phone.isOpen) {
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); return; }
      if ((e.code === 'Tab' || e.code === 'KeyT') && !typing(e.target)) { e.preventDefault(); e.stopPropagation(); close(); return; }
      if (e.code === 'Tab') e.preventDefault();
      e.stopPropagation(); // typing in the input still works (default action not prevented)
      return;
    }
    if (startVisible || e.ctrlKey || e.metaKey || e.altKey || e.repeat || typing(e.target)) return;
    if (e.code === 'KeyT' || e.code === 'Tab') { e.preventDefault(); e.stopPropagation(); open(); }
  }, true);
  window.addEventListener('keyup', (e) => { if (phone.isOpen) e.stopPropagation(); }, true);

  // hide the corner icon while another modal panel is open (it would overlap the dim layer)
  game.events.on('tick', () => { root.classList.toggle('behind', !!game.ui?.isOpen?.() && !phone.isOpen); });

  updateBadge();
  return { open, close };
}
