// "Mesa de DJ": now playing (progress + mini equalizer), queue, track library, skip, volume.
const CSS_HREF = 'src/ui/music.css';

async function ensureStyles() {
  try {
    const ui = await import('../engine/ui.js');
    if (typeof ui.ensureCss === 'function') { ui.ensureCss(CSS_HREF); return; }
  } catch { /* fall through */ }
  if (typeof document === 'undefined') return;
  const href = new URL('./music.css', import.meta.url).href;
  if (![...document.querySelectorAll('link')].some((l) => l.href === href)) {
    const link = document.createElement('link');
    link.rel = 'stylesheet'; link.href = href;
    document.head.appendChild(link);
  }
}

const el = (tag, cls, text) => {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
};
const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

export async function openDjPanel(game) {
  const music = game.music;
  if (!music) { game.ui.toast('A mesa de DJ está sem energia (sistema de música ausente).'); return; }
  await ensureStyles();
  let raf = 0, closed = false, lastSig = '';

  game.ui.open({
    id: 'dj',
    title: 'Mesa de DJ',
    size: 'md',
    onClose() { closed = true; cancelAnimationFrame(raf); },
    render(body, close) {
      const root = el('div', 'dj');
      body.appendChild(root);

      // now playing
      const now = el('div', 'dj__now');
      const title = el('div', 'dj__title');
      const sub = el('div', 'dj__sub');
      const left = el('div'); left.append(title, sub);
      const eq = el('canvas', 'dj__eq'); eq.width = 56; eq.height = 20;
      const bar = el('div', 'dj__bar');
      const t0 = el('span', null, '0:00'), t1 = el('span', null, '0:00');
      const track = el('div', 'dj__track'), fillEl = el('div', 'dj__fill');
      track.appendChild(fillEl);
      bar.append(t0, track, t1);
      now.append(left, eq, bar);

      // controls
      const ctl = el('div', 'dj__ctl');
      const skip = el('button', 'btn', 'Pular');
      skip.addEventListener('click', () => { music.skip(); refresh(true); });
      const vol = el('input'); vol.type = 'range'; vol.min = '0'; vol.max = '100'; vol.value = String(Math.round(music.volume * 100));
      vol.addEventListener('input', () => { music.volume = vol.value / 100; });
      const vlab = el('label', null, 'Volume '); vlab.appendChild(vol);
      const auto = el('input'); auto.type = 'checkbox'; auto.checked = music.autoDj;
      auto.addEventListener('change', () => { music.autoDj = auto.checked; refresh(true); });
      const alab = el('label', null, ''); alab.append(auto, document.createTextNode(' DJ automático'));
      const clr = el('button', 'btn', 'Limpar fila');
      clr.addEventListener('click', () => { music.clear(); refresh(true); });
      ctl.append(skip, clr, vlab, alab);

      const qh = el('div', 'dj__h', 'Fila'), ql = el('div', 'dj__list');
      const lh = el('div', 'dj__h', 'Biblioteca'), ll = el('div', 'dj__list');
      ll.style.maxHeight = '210px';
      root.append(now, ctl, qh, ql, lh, ll);

      function refresh(force) {
        const np = music.nowPlaying;
        const sig = [np?.id, music.queue.map((t) => t.id).join(','), music.autoDj].join('|');
        if (!force && sig === lastSig) return;
        lastSig = sig;
        ql.replaceChildren();
        if (!music.queue.length) ql.appendChild(el('div', 'dj__empty', music.autoDj ? 'Fila vazia: o DJ automático escolhe a próxima.' : 'Fila vazia. Adicione algo da biblioteca.'));
        music.queue.forEach((t, i) => {
          const row = el('div', 'dj__row');
          row.append(el('span', 'dj__n', `${i + 1}. ${t.name}`), el('span', 'dj__bpm', `${t.bpm} bpm`));
          const rm = el('button', 'btn x', 'X'); rm.title = 'Tirar da fila';
          rm.addEventListener('click', () => { music.remove(i); refresh(true); });
          row.appendChild(rm);
          ql.appendChild(row);
        });
        ll.replaceChildren();
        for (const t of music.tracks) {
          const row = el('div', 'dj__row' + (np?.id === t.id ? ' is-playing' : ''));
          row.append(el('span', 'dj__n', t.name), el('span', 'dj__chip', t.mood), el('span', 'dj__bpm', `${t.bpm} bpm`));
          const add = el('button', 'btn', 'Adicionar à fila');
          add.addEventListener('click', () => { music.add(t.id); game.ui.toast(`Na fila: ${t.name}`); refresh(true); });
          row.appendChild(add);
          ll.appendChild(row);
        }
      }

      const ectx = eq.getContext('2d');
      function frame() {
        if (closed || !root.isConnected) return;
        refresh(false);
        const np = music.nowPlaying;
        title.textContent = np ? np.name : 'Nada tocando';
        title.classList.toggle('is-idle', !np);
        sub.textContent = np ? `${np.mood} · ${np.bpm} bpm` : 'Escolha uma música na biblioteca';
        const d = music.duration(), e = music.elapsed();
        fillEl.style.width = d ? `${Math.min(100, (e / d) * 100).toFixed(1)}%` : '0%';
        t0.textContent = fmt(e); t1.textContent = fmt(d);
        const bands = music.spectrum(14);
        ectx.clearRect(0, 0, eq.width, eq.height);
        bands.forEach((v, i) => {
          const h = Math.max(1, Math.round(v * 19));
          for (let y = 0; y < h; y++) {
            ectx.fillStyle = y > 13 ? '#ff6fb9' : y > 8 ? '#b48cff' : '#62e3ff';
            ectx.fillRect(i * 4, 19 - y, 3, 1);
          }
        });
        raf = requestAnimationFrame(frame);
      }
      refresh(true);
      frame();
    },
  });
}
export default openDjPanel;
