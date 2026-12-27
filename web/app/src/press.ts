// A press goes on until the finger or the button is up. What moves the page meanwhile takes the button from under it, and the browser then
// sees no press at all. Whoever puts something late into a screen that can be used already waits for released() first.
let over: Promise<void> | null = null;

addEventListener('pointerdown', () => {
  over ??= new Promise<void>((done) => {
    const stop = new AbortController(), how = { capture: true, signal: stop.signal };
    const end = (): void => { if (stop.signal.aborted) return; stop.abort(); over = null; done(); };
    addEventListener('click', () => { setTimeout(end); }, how);                // once the button has it
    addEventListener('pointerup', () => { setTimeout(end, 100); }, how);       // let go beside the button: no click comes
    addEventListener('pointercancel', end, how);                               // it became a scroll
    setTimeout(end, 3000);                                                     // its end was never told (let go outside the window)
  });
}, { capture: true, passive: true });

export const released = (): Promise<void> => over ?? Promise.resolve();
