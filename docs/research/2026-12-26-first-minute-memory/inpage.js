// In the page: says each stored save with its print; ?seed step from SEED: puts the server's save into the user folder.
(() => {
  const say = (t) => window.__fm('log', { js: 0, line: `INPAGE ${t}` });
  addEventListener('error', (e) => say(`error ${e.message}`)); addEventListener('unhandledrejection', (e) => say(`rejection ${e.reason?.message ?? e.reason}`));
  const print = async () => { const { savesInStorage } = await import('/vault.js'); const o = [];
    for (const x of await savesInStorage()) { try { const b = await (await x.blob()).arrayBuffer(); const h = new Uint8Array(await crypto.subtle.digest('SHA-256', b)); o.push(`${x.name} ${b.byteLength} ${[...h.slice(0, 8)].map((n) => n.toString(16).padStart(2, '0')).join('')}`); } catch (e) { o.push(`${x.name} UNREADABLE ${e.name} ${e.message} ${Object.keys(x)}`); } }
    say(`stored: ${o.join(' | ') || 'none'}`); };
  window.__print = print;
  const seed = /*SEED*/false;
  addEventListener('load', async () => {
    for (let i = 0; i < 1200 && !document.querySelector('#canvas[data-engine="1"]'); i++) await new Promise((r) => setTimeout(r, 500));
    if (!seed) { await new Promise((r) => setTimeout(r, 15000)); try { await print(); } catch (e) { say(`print failed ${e.message}`); } return; }
    await new Promise((r) => setTimeout(r, 20000));
    const b = new Uint8Array(await (await fetch('/__save')).arrayBuffer()), FS = window.Module.FS; FS.writeFile('/user/settings.txt', 'display = widescreen\nchanging_rules = on\nfaster_days = on\n');
    const h = FS.open('/user/z.sav', 'w+'); for (let k = 0; k < b.length; k += 8388608) FS.write(h, b, k, Math.min(8388608, b.length - k), k); FS.close(h);
    await new Promise((r) => setTimeout(r, 30000)); await print(); say('SEEDED');
  });
})();
