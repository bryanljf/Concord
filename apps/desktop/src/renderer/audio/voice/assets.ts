/**
 * Where the noise-suppression worklets and WASM binaries come from. Kept apart from the processor
 * so tests can mock it (Vitest resolves neither `?url` nor `?url&inline`).
 *
 * Worklets go through `?url` (copied as plain ES modules: bundling them as workers rewrites
 * `import.meta.url` to `self.location`, which AudioWorkletGlobalScope lacks): that works from the dev server, from the
 * packaged `file://` renderer and from the web build. The WASM binaries are inlined as base64
 * data URLs and decoded here, because `fetch()` of `file://` URLs is blocked and the CSP's
 * `connect-src` does not allow `data:`. Each lives in its own lazy chunk, loaded on first use.
 */
import rnnoiseWorkletUrl from '@sapphi-red/web-noise-suppressor/rnnoiseWorklet.js?url';
import gtcrnWorkletUrl from '@sapphi-red/web-noise-suppressor/gtcrnWorklet.js?url';

export type WasmNode = 'rnnoise' | 'gtcrn';

export const workletUrls: Readonly<Record<WasmNode, string>> = {
  rnnoise: rnnoiseWorkletUrl,
  gtcrn: gtcrnWorkletUrl,
};

/** Feature test from wasm-feature-detect (the SIMD build of RNNoise is faster). */
function hasWasmSimd(): boolean {
  return WebAssembly.validate(
    new Uint8Array([
      0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253,
      15, 253, 98, 11,
    ]),
  );
}

export function decodeDataUrl(dataUrl: string): ArrayBuffer {
  const binary = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

const cache = new Map<WasmNode, Promise<ArrayBuffer>>();

async function importWasm(node: WasmNode): Promise<string> {
  if (node === 'gtcrn') {
    return (await import('@sapphi-red/web-noise-suppressor/gtcrn.wasm?url&inline')).default;
  }
  return hasWasmSimd()
    ? (await import('@sapphi-red/web-noise-suppressor/rnnoise_simd.wasm?url&inline')).default
    : (await import('@sapphi-red/web-noise-suppressor/rnnoise.wasm?url&inline')).default;
}

/** The WASM binary of a node, decoded once. A failed load is not cached. */
export function loadWasmBinary(node: WasmNode): Promise<ArrayBuffer> {
  let pending = cache.get(node);
  if (!pending) {
    pending = importWasm(node).then(decodeDataUrl);
    pending.catch(() => cache.delete(node));
    cache.set(node, pending);
  }
  return pending;
}
