// Ends a tab as the browser or the system does: its renderer dies, with no pagehide. For the browser checks that look at the next start.
let ended = 0;
// Playwright forgets its open calls to a tab that died. An answer to one that was already on its way then fails an assertion of its
// own ("Assertion error", "Invalid InterceptionId"), thrown outside any promise, which ends the whole check: 2 of some 60 runs, four at
// once. Nobody waits for that answer. Only that error, and only once a tab was ended here; any other ends the check as before.
process.on('uncaughtException', (e) => {
  if (ended && /CRSession\._onMessage/.test(e?.stack ?? '')) { console.log(`note: an answer for an ended tab was left out (${e.message})`); return; }
  console.error(e);
  process.exit(1);
});
export async function crashTab(ctx, page) {
  const cdp = await ctx.newCDPSession(page), gone = new Promise((done) => page.once('crash', done));
  ended++;
  cdp.send('Page.crash').catch(() => {});
  await gone;
  await page.close();
}
