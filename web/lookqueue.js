// One read of a save by the page's own looks at a time (docs/superpowers/specs/2026-12-22-career-diary-design.md, "When
// the page reads by itself"): the year ledger's (yearbook.js) and the Career diary's (diarybook.js) take turns, whatever
// their timers say, so that two never hold a save's parts in memory together.
export function createLookQueue() {
  let last = Promise.resolve();
  // Runs fn after the ones before it, whatever became of them; resolves or fails as fn does.
  return { run(fn) { const mine = last.then(fn); last = mine.catch(() => {}); return mine; }, get idle() { return last; } };
}
export const lookQueue = createLookQueue();
