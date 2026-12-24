// Once the browser has shown what is on the page now, so that a long piece of work after it does not hold the picture up.
// A page in the background shows nothing: there it is at once.
export const painted = (): Promise<void> => new Promise((done) => {
  if (document.hidden) setTimeout(done);
  else requestAnimationFrame(() => { setTimeout(done); });
});

// A pause for work done in pieces: it lets the browser show something once the work since the last pause took a while (ms).
export function pauses(ms = 30): () => Promise<void> {
  let from = performance.now();
  return async () => { if (performance.now() - from >= ms) { await painted(); from = performance.now(); } };
}
