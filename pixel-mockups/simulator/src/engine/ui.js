// DOM panel host (modal panels + toasts) and the ensureCss helper other UI modules use.

const loadedCss = new Map();

/** Injects <link rel=stylesheet href> once (href relative to the page root, e.g. 'src/ui/tv.css'). */
export function ensureCss(href) {
  const url = new URL(href, document.baseURI).href;
  if (loadedCss.has(url)) return loadedCss.get(url);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = url;
  document.head.appendChild(link);
  loadedCss.set(url, link);
  return link;
}

export function createUi(root) {
  let current = null; // { opts, modal }
  const toasts = document.createElement('div');
  toasts.id = 'toasts';
  root.appendChild(toasts);

  function close() {
    if (!current) return;
    const { opts, modal } = current;
    current = null;
    modal.remove();
    try { opts.onClose?.(); } catch (e) { console.warn('[ui] onClose failed', e); }
  }

  function open(opts) {
    if (current) close();
    const modal = document.createElement('div');
    modal.className = 'modal';
    const panel = document.createElement('div');
    panel.className = `panel ${opts.size ?? 'md'}`;
    if (opts.id) panel.dataset.panel = opts.id;
    const head = document.createElement('div');
    head.className = 'panel-head';
    const title = document.createElement('div');
    title.className = 'panel-title';
    title.textContent = opts.title ?? '';
    const x = document.createElement('button');
    x.className = 'btn x';
    x.textContent = 'X';
    x.title = 'Fechar (Esc)';
    x.addEventListener('click', close);
    head.append(title, x);
    const body = document.createElement('div');
    body.className = 'panel-body';
    panel.append(head, body);
    modal.appendChild(panel);
    modal.addEventListener('mousedown', (e) => { if (e.target === modal && opts.size !== 'full') close(); });
    root.appendChild(modal);
    current = { opts, modal };
    try { opts.render?.(body, close); } catch (e) { console.warn('[ui] render failed', e); body.textContent = 'Erro ao abrir o painel.'; }
    return close;
  }

  // Esc closes the open panel; capture + stopPropagation so the game never sees that keypress.
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && current) { e.preventDefault(); e.stopPropagation(); close(); }
  }, true);

  function toast(text) {
    while (toasts.children.length >= 4) toasts.firstChild.remove();
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = text;
    toasts.appendChild(t);
    setTimeout(() => t.classList.add('out'), 2600);
    setTimeout(() => t.remove(), 3000);
  }

  return { open, close, isOpen: () => !!current, toast, get current() { return current?.opts.id ?? null; } };
}
