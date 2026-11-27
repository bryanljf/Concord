/**
 * Periodic callback that keeps its pace while the window is hidden or minimized: the main thread's
 * timers are throttled to ~1 Hz there, which would freeze the voice gate. A dedicated worker's
 * timer is not throttled. Falls back to `setInterval` where workers from blobs are unavailable.
 */
export function startTicker(callback: () => void, intervalMs: number): () => void {
  try {
    const source = `setInterval(() => postMessage(0), ${String(intervalMs)});`;
    const url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
    const worker = new Worker(url);
    URL.revokeObjectURL(url);
    worker.onmessage = callback;
    return () => worker.terminate();
  } catch {
    const handle = setInterval(callback, intervalMs);
    return () => clearInterval(handle);
  }
}
