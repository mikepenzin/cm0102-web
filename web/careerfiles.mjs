// The careers of the Career diary in the cloud (docs/superpowers/specs/2026-12-22-career-diary-design.md, "Where it is
// kept"): careers/<google id>/<career id>.json, one object a career, its body the career's record itself. This file only
// lists, counts and gives them back; what an account's end does with them is cloud.mjs dropCloudFiles (deletion, the
// backup, the restore), cloudend.mjs, christmas.mjs and draw.mjs (the emails). The live site has it before the preview
// writes the first career, as both share one store. The records are read as they are, never cut to known fields.
export const careersPrefix = (sub) => `careers/${sub}/`;

const AT_ONCE = 8;
// Every career object of the account: [{ key, id, modified, removed, ...pick(text, record) }]. removed: taken out of the
// diary (gone > life; what is left of it is no file of the player's). A record that is no JSON is not removed: it counts
// as a career (record: null). A list or a read that fails throws: nobody is told, and nothing deleted, on half an answer.
export async function careerFiles(s3, sub, pick = () => ({})) {
  const objects = await s3.list(careersPrefix(sub)), out = [];
  for (let i = 0; i < objects.length; i += AT_ONCE) {
    out.push(...await Promise.all(objects.slice(i, i + AT_ONCE).map(async ({ key, modified }) => {
      const body = await s3.getBuffer(key);
      if (!body) return null;                                    // gone since the list
      const text = body.toString();
      let record = null;
      try { record = JSON.parse(text); } catch { /* damaged */ }
      return { key, id: key.slice(careersPrefix(sub).length).replace(/\.json$/, ''), modified,
        removed: Number(record?.gone) > (Number(record?.life) || 0), ...pick(text, record) };
    })));
  }
  return out.filter(Boolean);
}
export const careersCount = async (s3, sub) => (await careerFiles(s3, sub)).filter((c) => !c.removed).length;

// The player's own download from Account: { careers: [record] }, without the removed ones; one that is damaged comes as
// its text ({ damaged: [{ id, text }] }), so the others still download.
export async function careersExport(s3, sub) {
  const files = (await careerFiles(s3, sub, (text, record) => (record ? { record } : { text }))).filter((c) => !c.removed);
  const damaged = files.filter((c) => !c.record).map(({ id, text }) => ({ id, text }));
  return { careers: files.filter((c) => c.record).map((c) => c.record), ...(damaged.length ? { damaged } : {}) };
}
