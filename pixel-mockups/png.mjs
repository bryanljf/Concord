// Minimal PNG I/O for 8-bit RGBA / RGB / palette, non-interlaced (enough for asset packs).
import { readFileSync, writeFileSync } from 'node:fs';
import { deflateSync, inflateSync } from 'node:zlib';

export function readPng(path) {
  const b = readFileSync(path);
  let pos = 8;
  let width = 0, height = 0, depth = 0, type = 0, palette = null, trns = null;
  const idat = [];
  while (pos < b.length) {
    const len = b.readUInt32BE(pos);
    const t = b.toString('ascii', pos + 4, pos + 8);
    const data = b.subarray(pos + 8, pos + 8 + len);
    if (t === 'IHDR') { width = data.readUInt32BE(0); height = data.readUInt32BE(4); depth = data[8]; type = data[9]; }
    else if (t === 'PLTE') palette = data;
    else if (t === 'tRNS') trns = data;
    else if (t === 'IDAT') idat.push(data);
    pos += 12 + len;
  }
  if (depth !== 8) throw new Error(`unsupported depth ${depth}`);
  const ch = type === 6 ? 4 : type === 2 ? 3 : type === 3 ? 1 : type === 4 ? 2 : 1;
  const raw = inflateSync(Buffer.concat(idat));
  const stride = width * ch;
  const out = new Uint8Array(width * height * 4);
  const prev = new Uint8Array(stride), cur = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x];
      const a = x >= ch ? cur[x - ch] : 0, up = prev[x], c = x >= ch ? prev[x - ch] : 0;
      let r;
      if (f === 0) r = v;
      else if (f === 1) r = v + a;
      else if (f === 2) r = v + up;
      else if (f === 3) r = v + ((a + up) >> 1);
      else { const p = a + up - c, pa = Math.abs(p - a), pb = Math.abs(p - up), pc = Math.abs(p - c); r = v + (pa <= pb && pa <= pc ? a : pb <= pc ? up : c); }
      cur[x] = r & 255;
    }
    for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4;
      if (type === 6) { out.set(cur.subarray(x * 4, x * 4 + 4), o); }
      else if (type === 2) { out[o] = cur[x * 3]; out[o + 1] = cur[x * 3 + 1]; out[o + 2] = cur[x * 3 + 2]; out[o + 3] = 255; }
      else if (type === 3) { const i = cur[x]; out[o] = palette[i * 3]; out[o + 1] = palette[i * 3 + 1]; out[o + 2] = palette[i * 3 + 2]; out[o + 3] = trns && i < trns.length ? trns[i] : 255; }
      else if (type === 4) { out[o] = out[o + 1] = out[o + 2] = cur[x * 2]; out[o + 3] = cur[x * 2 + 1]; }
      else { out[o] = out[o + 1] = out[o + 2] = cur[x]; out[o + 3] = 255; }
    }
    prev.set(cur);
  }
  return { width, height, data: out };
}

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => { let c = 0xffffffff; for (const v of buf) c = crcTable[(c ^ v) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};

/** Writes RGBA pixels scaled by an integer factor; transparent pixels over a checker (bg) if given. */
export function writePng(path, { width, height, data }, scale = 1, bg = null) {
  const OW = width * scale, OH = height * scale;
  const raw = Buffer.alloc((OW * 4 + 1) * OH);
  for (let y = 0; y < OH; y++) {
    for (let x = 0; x < OW; x++) {
      const si = (Math.floor(y / scale) * width + Math.floor(x / scale)) * 4;
      const di = y * (OW * 4 + 1) + 1 + x * 4;
      let [r, g, b, a] = data.subarray(si, si + 4);
      if (bg) {
        const chk = ((Math.floor(x / scale) + Math.floor(y / scale)) & 1) ? bg[0] : bg[1];
        const al = a / 255;
        r = r * al + chk * (1 - al); g = g * al + chk * (1 - al); b = b * al + chk * (1 - al); a = 255;
      }
      raw[di] = r; raw[di + 1] = g; raw[di + 2] = b; raw[di + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(OW, 0); ihdr.writeUInt32BE(OH, 4); ihdr[8] = 8; ihdr[9] = 6;
  writeFileSync(path, Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0)),
  ]));
}

export function crop(img, x, y, w, h) {
  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) data.set(img.data.subarray(((y + j) * img.width + x) * 4, ((y + j) * img.width + x + w) * 4), j * w * 4);
  return { width: w, height: h, data };
}

// CLI: node png.mjs <in> <out> <scale> [x y w h]
if (process.argv[1]?.endsWith('png.mjs') && process.argv.length >= 5) {
  const [, , input, output, scale, x, y, w, h] = process.argv;
  let img = readPng(input);
  if (w) img = crop(img, +x, +y, +w, +h);
  writePng(output, img, +scale, [200, 230]);
  console.log(`wrote ${output}`);
}

/** Animated PNG (APNG): frames are { width, height, data } of the same size; delays in ms. */
export function writeApng(path, frames, delays, scale = 1) {
  const { width, height } = frames[0];
  const OW = width * scale, OH = height * scale;
  const encode = (img) => {
    const raw = Buffer.alloc((OW * 4 + 1) * OH);
    for (let y = 0; y < OH; y++)
      for (let x = 0; x < OW; x++) {
        const si = (Math.floor(y / scale) * width + Math.floor(x / scale)) * 4;
        raw.set(img.data.subarray(si, si + 4), y * (OW * 4 + 1) + 1 + x * 4);
      }
    return deflateSync(raw);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(OW, 0); ihdr.writeUInt32BE(OH, 4); ihdr[8] = 8; ihdr[9] = 6;
  const actl = Buffer.alloc(8);
  actl.writeUInt32BE(frames.length, 0); actl.writeUInt32BE(0, 4);
  const parts = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('acTL', actl)];
  let seq = 0;
  frames.forEach((img, k) => {
    const fctl = Buffer.alloc(26);
    fctl.writeUInt32BE(seq++, 0); fctl.writeUInt32BE(OW, 4); fctl.writeUInt32BE(OH, 8);
    fctl.writeUInt16BE(Math.round(delays[k]), 20); fctl.writeUInt16BE(1000, 22);
    parts.push(chunk('fcTL', fctl));
    const z = encode(img);
    if (k === 0) parts.push(chunk('IDAT', z));
    else {
      const s = Buffer.alloc(4); s.writeUInt32BE(seq++);
      parts.push(chunk('fdAT', Buffer.concat([s, z])));
    }
  });
  parts.push(chunk('IEND', Buffer.alloc(0)));
  writeFileSync(path, Buffer.concat(parts));
}
