// the large game files leave the cache once the start screen is there
(() => { const at = setInterval(async () => { if (!/reached screen:0x823950/.test(document.getElementById('log')?.textContent ?? '')) return; clearInterval(at);
  const c = await caches.open('cm0102-game-files'); let n = 0; for (const q of await c.keys()) if (/language\.ldb|staff\.dat/.test(q.url)) { await c.delete(q); n++; }
  document.getElementById('log').append(`\npage: TEST dropped ${n}\n`); console.log('PROBE dropped', n); }, 200); })();
