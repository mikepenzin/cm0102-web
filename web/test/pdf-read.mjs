// Reads a PDF that storypdf.js wrote, for its tests: every object must be where the file's own table says, and every stream unpack.
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';

// The objects of a PDF: { dict, stream (unpacked) }, by the numbers its table names.
export function readPdf(bytes) {
  const text = Buffer.from(bytes).toString('latin1'), start = Number(/startxref\n(\d+)\n%%EOF\n$/.exec(text)[1]);
  assert.equal(text.slice(start, start + 5), 'xref\n');
  const [, count] = /^xref\n0 (\d+)\n/.exec(text.slice(start)), rows = text.slice(start).split('\n').slice(2, 2 + Number(count));
  return rows.slice(1).map((row, i) => {
    const o = Number(row.slice(0, 10)), head = `${i + 1} 0 obj\n`;
    assert.equal(text.slice(o, o + head.length), head);
    const end = text.indexOf('\nstream\n', o), stop = text.indexOf('\nendobj', o);
    if (end < 0 || end > stop) return { dict: text.slice(o, stop), stream: null };
    const dict = text.slice(o, end), length = Number(/\/Length (\d+)/.exec(dict)[1]), from = end + 8;
    assert.equal(text.slice(from + length, from + length + 10), '\nendstream');
    const raw = Buffer.from(bytes.buffer, bytes.byteOffset + from, length);
    return { dict, stream: dict.includes('/FlateDecode') ? inflateSync(raw) : raw };
  });
}
// The texts of each page, letters read back through the fonts' own tables, as a reader does for copying and searching.
export function textsOf(objects) {
  const maps = objects.filter((o) => o.stream?.includes('beginbfchar')).map((o) => new Map([...o.stream.toString('latin1').matchAll(/<([0-9a-f]{4})> <([0-9a-f]{4})>/g)].map(([, g, c]) => [g, String.fromCharCode(parseInt(c, 16))])));
  return objects.filter((o) => o.stream?.includes(' Tj ET')).map((o) => [...o.stream.toString('latin1').matchAll(/\/F(\d) [\d.]+ Tf.*?<([0-9a-f]*)> Tj/g)].map(([, f, hex]) => hex.match(/.{4}/g).map((g) => maps[Number(f)].get(g)).join('')));
}
