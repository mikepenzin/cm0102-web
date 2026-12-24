// The engine's runs for adding leagues (leaguesrun.js), with a stand-in for the Worker.
import test from 'node:test';
import assert from 'node:assert/strict';
import { careerRun } from '../leaguesrun.js';

const TABLE = 'recomp: rules table: 9000 rows';
const GREETING = 'recomp: message box from 0x5a3c10: CD Not Required';
const REFUSED = 'recomp: message box from 0x5a3c10: This saved game cannot be loaded. Its season data is damaged, or it comes from a newer version of the Bosman Edition.';
const FILES = { 'samesave.sav': new Uint8Array(1), 'samesave.sav.map': new Uint8Array(1), 'raised.sav': new Uint8Array(1) };

function run(messages) {
  const seen = { ended: 0 };
  globalThis.location = { href: 'https://example.test/' };
  globalThis.Worker = class {
    postMessage() { for (const data of messages) queueMicrotask(() => { if (!seen.ended) this.onmessage({ data }); }); }
    terminate() { seen.ended += 1; }
  };
  const answer = careerRun({ files: [] }, {}, new Uint8Array(3));
  const waited = new Promise((_, bad) => { setTimeout(() => bad(new Error('still waiting')), 200); });
  return { seen, answer: Promise.race([answer, waited]) };
}

test('a save that the engine refuses is answered at once, not at the end of the run', async () => {       // C454: 908 seconds
  const { seen, answer } = run([{ log: TABLE }, { log: GREETING }, { log: REFUSED }]);
  await assert.rejects(answer, (e) => e.message === REFUSED && e.log.includes(TABLE));
  assert.equal(seen.ended, 1);
});

test('a good career goes through, past the greeting', async () => {
  const { seen, answer } = run([{ log: TABLE }, { log: GREETING }, { files: { ...FILES }, code: 0 }]);
  assert.equal((await answer).plain.length, 1);
  assert.equal(seen.ended, 1);
});
