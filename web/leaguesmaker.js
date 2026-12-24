// The module worker that puts a career and its added leagues together, and checks the finished save (leaguesadd.js): some seconds of
// work each, beside the page. One worker does both, so it keeps the files between them.
import { mergeLeagues } from './leaguesmerge.js';
import { faultsOf } from './leagueschecks.js';

let kept = null;
self.onmessage = ({ data: { merge, check } }) => {
  try {
    if (merge) {
      const { names, database, ...files } = merge, { bytes, ...made } = mergeLeagues(files, names, database);
      kept = { ...files, merged: bytes, ids: made.ids };
      const out = bytes.slice();
      self.postMessage({ answer: { bytes: out, made } }, [out.buffer]);
    } else self.postMessage({ answer: faultsOf({ ...kept, ...check }, kept.ids) });
  } catch (e) { self.postMessage({ error: String(e?.message ?? e), key: e?.key ?? null, vars: e?.vars ?? null }); }
};
