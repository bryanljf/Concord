// Tiny static server for the simulator: node serve.mjs -> http://127.0.0.1:5180
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('.', import.meta.url)));
const PORT = Number(process.env.PORT) || 5180;
const HOST = '127.0.0.1';
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.woff2': 'font/woff2',
  '.md': 'text/plain; charset=utf-8',
};

const server = createServer(async (req, res) => {
  const headers = { 'Cache-Control': 'no-store' };
  try {
    let path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (path.includes('\0')) throw Object.assign(new Error('bad'), { code: 400 });
    if (path.endsWith('/')) path += 'index.html';
    const file = normalize(join(ROOT, path));
    if (file !== ROOT && !file.startsWith(ROOT + sep)) throw Object.assign(new Error('forbidden'), { code: 403 });
    const st = await stat(file);
    if (!st.isFile()) throw Object.assign(new Error('nf'), { code: 404 });
    const body = await readFile(file);
    res.writeHead(200, { ...headers, 'Content-Type': MIME[extname(file).toLowerCase()] ?? 'application/octet-stream', 'Content-Length': body.length });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch (e) {
    const code = e.code === 400 || e.code === 403 ? e.code : 404;
    res.writeHead(code, { ...headers, 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(code === 404 ? 'not found' : 'forbidden');
  }
});
server.listen(PORT, HOST, () => console.log(`Concord Pixel simulator: http://${HOST}:${PORT}`));
