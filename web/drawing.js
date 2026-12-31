// Where the game's picture is drawn when the canvas gives no 2D context. SDL asks the canvas for WebGL first and, when its
// WebGL renderer fails, draws in 2D; but a canvas gives only the kind of context it gave first, so the 2D one was null and
// the game stopped at the start ("SDL2.ctx.createImageData", an iPhone, 30 December 2026). The 2D picture then goes on a
// second canvas over the first, which keeps the keys and the touches. Every other browser gets its own contexts as before.
export function twoCanvases(canvas, { log = () => {}, make = () => document.createElement('canvas') } = {}) {
  const real = canvas.getContext;
  let ctx = null;
  canvas.getContext = function (type, ...rest) {
    const own = real.call(canvas, type, ...rest);
    if (own || type !== '2d') return own;
    if (ctx) return ctx;
    const over = make(), c = over.getContext('2d', ...rest);
    if (!c) throw Object.assign(new Error('the browser gives no canvas to draw the game on'), { noPicture: true });
    over.id = 'canvas-2d';
    over.setAttribute('aria-hidden', 'true');
    const size = (w, h) => { if (over.width !== w || over.height !== h) { over.width = w; over.height = h; } };
    size(canvas.width, canvas.height);
    // SDL makes a new image at each new size of its window: the second canvas follows it.
    const image = c.createImageData;
    c.createImageData = (w, h) => { size(w, h); return image.call(c, w, h); };
    // The pinch to zoom is written on the first canvas (touch.js): the second one takes it over.
    const follow = () => { over.style.cssText = canvas.style.cssText; over.className = canvas.className; };
    follow();
    if (typeof MutationObserver === 'function') new MutationObserver(follow).observe(canvas, { attributes: true, attributeFilter: ['style', 'class'] });
    canvas.after(over);
    log('page: the canvas gave no 2D context (its WebGL failed): the game is drawn on a second canvas');
    return (ctx = c);
  };
}
