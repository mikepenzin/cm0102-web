// Loaded before each browser check by run-all.mjs. A check says itself how it ended (process.exit). Where what it waits for can
// never come (its server died, say), node has nothing left to do and ends with code 0, which looks like a pass: here it is a failure.
if (require('node:worker_threads').isMainThread) process.on('beforeExit', () => {
  console.log('FAIL the check stopped in the middle: it waits for something that can no longer come');
  process.exit(1);
});
