// TV UI: the little remote panel (pick which lives to watch) and the full-screen "real Concord" view
// (sidebar + stage grid with the live canvases at full resolution + bottom bar), adapted from the
// desktop app's dark Discord-like look. Browser only; nothing here touches the DOM at import time.

const CSS_PATH = 'src/ui/tv.css';
let cssReady = null;

/** Loads tv.css through the engine helper when present, otherwise with a plain <link>. */
function ensureStyles() {
  if (cssReady) return cssReady;
  cssReady = (async () => {
    try {
      const m = await import('../engine/ui.js');
      if (typeof m.ensureCss === 'function') { await m.ensureCss(CSS_PATH); return; }
    } catch { /* engine ui not available yet: fall back below */ }
    if (document.querySelector('link[data-tv-css]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = new URL('./tv.css', import.meta.url).href;
    link.dataset.tvCss = '1';
    document.head.appendChild(link);
  })();
  return cssReady;
}

function h(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}
const svg = (path, size = 20) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="currentColor" aria-hidden="true"><path d="${path}"/></svg>`;
const ICON = {
  mic: 'M12 14a3 3 0 0 0 3-3V6a3 3 0 0 0-6 0v5a3 3 0 0 0 3 3Zm5-3a5 5 0 0 1-10 0H5a7 7 0 0 0 6 6.9V21h2v-3.1A7 7 0 0 0 19 11h-2Z',
  head: 'M12 3a9 9 0 0 0-9 9v6a3 3 0 0 0 3 3h2v-8H5v-1a7 7 0 0 1 14 0v1h-3v8h2a3 3 0 0 0 3-3v-6a9 9 0 0 0-9-9Z',
  vol: 'M3 9v6h4l5 5V4L7 9H3Zm13.5 3A4.5 4.5 0 0 0 14 8v8a4.5 4.5 0 0 0 2.5-4Z',
  mute: 'M16.5 12A4.5 4.5 0 0 0 14 8v2.2l2.5 2.5V12ZM19 12a7 7 0 0 1-.6 2.8l1.5 1.5A9 9 0 0 0 21 12a9 9 0 0 0-7-8.8v2.1A7 7 0 0 1 19 12ZM4.3 3 3 4.3 7.7 9H3v6h4l5 5v-6.7l4.2 4.2c-.7.5-1.4.9-2.2 1.1v2.1a9 9 0 0 0 3.6-1.8l2.1 2.1 1.3-1.3L4.3 3ZM12 4 9.9 6.1 12 8.2V4Z',
  tv: 'M21 4H3a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h7v2H8v2h8v-2h-2v-2h7a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2Z',
  speaker: 'M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z',
  home: 'M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8h5Z',
  leave: 'M10 9V5l-7 7 7 7v-4.1c5 0 8.5 1.6 11 5.1-1-5-4-10-11-11Z',
  grid: 'M3 3h8v8H3V3Zm10 0h8v8h-8V3ZM3 13h8v8H3v-8Zm10 0h8v8h-8v-8Z',
  expand: 'M7 14H5v5h5v-2H7v-3Zm-2-4h2V7h3V5H5v5Zm12 7h-3v2h5v-5h-2v3ZM14 5v2h3v3h2V5h-5Z',
};

// ------------------------------------------------------------------------------------------------
// Remote control panel
export async function openRemote(game) {
  await ensureStyles();
  const streams = game.streams;
  game.ui.open({
    id: 'tv-remote',
    title: 'Controle remoto',
    size: 'sm',
    render(el, close) {
      const root = h('div', 'tvr');
      const hint = h('p', 'tvr__hint', 'Escolha quais lives aparecem na TV (até 4).');
      const list = h('div', 'tvr__list');
      root.append(hint, list);
      el.appendChild(root);
      const thumbs = new Map();
      const rows = new Map();
      for (const s of streams.list) {
        const row = h('div', 'tvr__row');
        const thumb = h('canvas', 'tvr__thumb');
        thumb.width = 96; thumb.height = 54;
        const meta = h('div', 'tvr__meta');
        meta.append(h('div', 'tvr__title', s.title), h('div', 'tvr__user', s.user));
        const btn = h('button', 'tvr__btn');
        btn.type = 'button';
        btn.addEventListener('click', () => { streams.toggleWatch(s.id); sync(); });
        row.append(thumb, meta, btn);
        list.appendChild(row);
        thumbs.set(s.id, thumb.getContext('2d'));
        rows.set(s.id, { row, btn });
      }
      const sync = () => {
        for (const s of streams.list) {
          const { row, btn } = rows.get(s.id);
          row.classList.toggle('is-watched', s.watched);
          btn.textContent = s.watched ? 'Parar' : 'Assistir';
          btn.classList.toggle('is-stop', s.watched);
        }
      };
      sync();
      const foot = h('div', 'tvr__foot');
      const full = h('button', 'tvr__full', 'Abrir em tela cheia');
      full.type = 'button';
      full.addEventListener('click', () => { close(); openTvFullscreen(game); });
      foot.appendChild(full);
      root.appendChild(foot);
      let raf = 0;
      const tick = () => {
        if (!root.isConnected) return;
        for (const s of streams.list) { const c = thumbs.get(s.id); c.drawImage(s.canvas, 0, 0, 96, 54); }
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
      return () => cancelAnimationFrame(raf);
    },
  });
}

// ------------------------------------------------------------------------------------------------
// Full-screen Concord-style view
const ROOMS = [
  { name: 'Sala de Música', users: ['Neto', 'Bia'] },
  { name: 'Sala de TV', users: null, active: true },
  { name: 'Cozinha', users: [] },
  { name: 'Estufa', users: ['Gabs'] },
];
const COLORS = ['#5865f2', '#eb459e', '#23a559', '#f0b232', '#f57c1f', '#00a8fc', '#9b59b6'];
const initials = (n) => n.replace(/[^A-Za-zÀ-ÿ]/g, '').slice(0, 2).toUpperCase() || '?';

function avatar(name, i, size = 24) {
  const a = h('span', 'tvfs__avatar', initials(name));
  a.style.background = COLORS[i % COLORS.length];
  a.style.width = a.style.height = `${size}px`;
  a.style.fontSize = `${Math.round(size * 0.42)}px`;
  return a;
}

export async function openTvFullscreen(game) {
  await ensureStyles();
  const streams = game.streams;
  let cleanup = null;
  game.ui.open({
    id: 'tv-fullscreen',
    title: 'Concord',
    size: 'full',
    onClose() { cleanup?.(); },
    render(el, close) {
      let focusId = null;
      const volumes = new Map(); // id -> { v, muted }
      const volOf = (id) => { if (!volumes.has(id)) volumes.set(id, { v: 70, muted: false }); return volumes.get(id); };
      const shell = h('div', 'tvfs');
      el.appendChild(shell);

      // --- left sidebar ---
      const side = h('aside', 'tvfs__sidebar');
      const brand = h('div', 'tvfs__brand', 'CONCORD');
      side.appendChild(brand);
      const scroll = h('div', 'tvfs__rooms');
      scroll.appendChild(h('div', 'tvfs__section', 'Salas de voz'));
      const me = game.avatarConfig ? 'Você' : 'Você';
      ROOMS.forEach((r, ri) => {
        const item = h('div', `tvfs__room${r.active ? ' is-active' : ''}`);
        item.innerHTML = `${svg(ICON.speaker, 18)}<span>${r.name}</span>`;
        scroll.appendChild(item);
        const users = r.active ? [me, ...streams.list.slice(0, 4).map((s) => s.user)] : r.users;
        for (const u of users) {
          const live = r.active && streams.list.find((s) => s.user === u && s.watched);
          const line = h('div', 'tvfs__user');
          line.append(avatar(u, u.length + ri), h('span', 'tvfs__username', u));
          if (r.active && streams.list.some((s) => s.user === u)) line.append(h('span', 'tvfs__badge', 'AO VIVO'));
          if (live) line.classList.add('is-watching');
          scroll.appendChild(line);
        }
      });
      side.appendChild(scroll);
      const panel = h('div', 'tvfs__userpanel');
      panel.append(avatar('Você', 0, 32), h('div', 'tvfs__me', 'Você'));
      const online = h('div', 'tvfs__sub', 'Conectado');
      panel.lastChild.appendChild(online);
      side.appendChild(panel);

      // --- main column ---
      const main = h('main', 'tvfs__main');
      const header = h('header', 'tvfs__header');
      const title = h('div', 'tvfs__title');
      title.innerHTML = `${svg(ICON.tv, 20)}<span>Sala de TV</span>`;
      const back = h('button', 'tvfs__exit');
      back.type = 'button';
      back.innerHTML = `${svg(ICON.leave, 16)}<span>Voltar ao modo pixel</span>`;
      back.addEventListener('click', close);
      const gridBtn = h('button', 'tvfs__ghost', 'Voltar à grade');
      gridBtn.type = 'button';
      gridBtn.addEventListener('click', () => { focusId = null; layout(); });
      header.append(title, gridBtn, back);

      const stage = h('div', 'tvfs__stage');
      const bar = h('footer', 'tvfs__bar');
      main.append(header, stage, bar);
      shell.append(side, main);


      const tiles = new Map(); // id -> { tile, vol input, mute btn }
      const tileFor = (s) => {
        let t = tiles.get(s.id);
        if (t) return t;
        const tile = h('div', 'tvfs__tile');
        tile.dataset.id = s.id;
        s.canvas.classList.add('tvfs__video');
        const live = h('span', 'tvfs__live', 'AO VIVO');
        const name = h('div', 'tvfs__name');
        name.append(h('strong', null, s.user), h('span', null, s.title));
        const ctl = h('div', 'tvfs__ctl');
        const mute = h('button', 'tvfs__mute');
        mute.type = 'button';
        const range = h('input', 'tvfs__range');
        range.type = 'range'; range.min = '0'; range.max = '100';
        const val = h('span', 'tvfs__val');
        const paint = () => {
          const st = volOf(s.id);
          range.value = String(st.muted ? 0 : st.v);
          val.textContent = `${st.muted ? 0 : st.v}%`;
          mute.innerHTML = svg(st.muted || st.v === 0 ? ICON.mute : ICON.vol, 18);
          mute.classList.toggle('is-muted', st.muted);
        };
        mute.addEventListener('click', (e) => { e.stopPropagation(); const st = volOf(s.id); st.muted = !st.muted; paint(); });
        range.addEventListener('input', () => { const st = volOf(s.id); st.v = Number(range.value); st.muted = st.v === 0; paint(); });
        for (const x of [ctl, range]) x.addEventListener('click', (e) => e.stopPropagation());
        const stop = h('button', 'tvfs__stop');
        stop.type = 'button';
        stop.title = 'Parar de assistir';
        stop.textContent = '×';
        stop.addEventListener('click', (e) => { e.stopPropagation(); streams.toggleWatch(s.id); });
        ctl.append(mute, range, val);
        tile.append(s.canvas, live, stop, name, ctl);
        tile.addEventListener('click', () => { focusId = focusId === s.id ? null : s.id; layout(); });
        tile.addEventListener('dblclick', () => { if (tile.requestFullscreen) tile.requestFullscreen().catch(() => {}); });
        paint();
        t = { tile, paint };
        tiles.set(s.id, t);
        return t;
      };

      const layout = () => {
        const watched = streams.watched();
        if (focusId && !watched.some((s) => s.id === focusId)) focusId = null;
        stage.replaceChildren();
        stage.className = 'tvfs__stage';
        gridBtn.hidden = !focusId;
        if (!watched.length) {
          const empty = h('div', 'tvfs__empty');
          empty.innerHTML = `${svg(ICON.tv, 64)}<h2>Nenhuma live aberta</h2><p>Escolha uma live abaixo para assistir.</p>`;
          stage.appendChild(empty);
        } else if (focusId) {
          stage.classList.add('is-focus');
          const main2 = watched.find((s) => s.id === focusId);
          const rest = watched.filter((s) => s.id !== focusId);
          const big = h('div', 'tvfs__focus');
          big.appendChild(tileFor(main2).tile);
          stage.appendChild(big);
          if (rest.length) {
            const strip = h('div', 'tvfs__strip');
            for (const s of rest) strip.appendChild(tileFor(s).tile);
            stage.appendChild(strip);
          }
        } else {
          const n = watched.length;
          stage.classList.add('is-grid', `n${n}`);
          for (const s of watched) stage.appendChild(tileFor(s).tile);
        }
        for (const [id, t] of tiles) { t.tile.classList.toggle('is-focused', id === focusId); if (!watched.some((s) => s.id === id)) t.tile.remove(); }
        renderBar();
      };

      const renderBar = () => {
        bar.replaceChildren();
        const left = h('div', 'tvfs__chips');
        left.appendChild(h('span', 'tvfs__chiplabel', 'Lives na sala'));
        for (const s of streams.list) {
          const chip = h('button', `tvfs__chip${s.watched ? ' is-on' : ''}`);
          chip.type = 'button';
          chip.innerHTML = `<i></i>${s.user}`;
          chip.title = s.title;
          chip.addEventListener('click', () => streams.toggleWatch(s.id));
          left.appendChild(chip);
        }
        const right = h('div', 'tvfs__btns');
        for (const [ic, label] of [[ICON.mic, 'Microfone'], [ICON.head, 'Fone'], [ICON.grid, 'Layout']]) {
          const b = h('button', 'tvfs__round');
          b.type = 'button'; b.title = label; b.innerHTML = svg(ic, 20);
          right.appendChild(b);
        }
        const leave = h('button', 'tvfs__round tvfs__round--danger');
        leave.type = 'button'; leave.title = 'Voltar ao modo pixel'; leave.innerHTML = svg(ICON.home, 20);
        leave.addEventListener('click', close);
        right.appendChild(leave);
        bar.append(left, right);
      };

      const onChange = () => layout();
      game.events?.on?.('streams:changed', onChange);
      layout();

      // cleanup: detach the shared canvases so the TV can keep using them, drop listeners
      cleanup = () => {
        game.events?.off?.('streams:changed', onChange);
        for (const s of streams.list) { s.canvas.classList.remove('tvfs__video'); s.canvas.remove(); }
        onChange.dead = true;
        cleanup = null;
      };
      const guard = (...a) => { if (!onChange.dead) onChange(...a); };
      void guard;
      return () => cleanup?.();
    },
  });
}
