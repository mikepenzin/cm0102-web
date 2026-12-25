// A PDF of pages of simple drawings (storydraw.js), written here: no library, for what these pages need is a few hundred lines less
// than the smallest one weighs. The letters are real text (it can be selected, searched and read aloud) in a font of our own files
// that is put whole into the PDF (fonts/Inter-*.ttf, 24 kB each when packed); the trophies are the same paths as on the screen.
// ISO 32000-1; sections in the comments. No page in it: test/storypdf.test.js reads the result in Node.js.

// ---- A font (TrueType, cmap format 4) ----

// { bytes, name, unit, glyph(code point): its number or 0, width(glyph), box, ascent, descent, cap }.
export function readFont(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), at = {}, tag = (o) => String.fromCharCode(...bytes.subarray(o, o + 4));
  for (let i = 0; i < v.getUint16(4); i++) at[tag(12 + i * 16)] = v.getUint32(12 + i * 16 + 8);
  const { head, hhea, hmtx, cmap, name, 'OS/2': os2 } = at, unit = v.getUint16(head + 18), long = v.getUint16(hhea + 34);
  const map = new Map();
  for (let i = 0; i < v.getUint16(cmap + 2); i++) {
    const o = cmap + v.getUint32(cmap + 4 + i * 8 + 4);
    if (v.getUint16(o) !== 4 || map.size) continue;
    const n = v.getUint16(o + 6), end = o + 14, start = end + n + 2, delta = start + n, range = delta + n;
    for (let s = 0; s < n; s += 2) {
      const from = v.getUint16(start + s), shift = v.getUint16(range + s);
      for (let c = from; c <= v.getUint16(end + s) && c < 0xffff; c++) {
        const raw = shift ? v.getUint16(range + s + shift + (c - from) * 2) : c, g = raw || !shift ? (raw + v.getUint16(delta + s)) & 0xffff : 0;
        if (g) map.set(c, g);
      }
    }
  }
  let postName = 'Font';
  for (let i = 0; i < v.getUint16(name + 2); i++) {
    const o = name + 6 + i * 12;
    if (v.getUint16(o + 6) !== 6 || v.getUint16(o) !== 3) continue;
    const from = name + v.getUint16(name + 4) + v.getUint16(o + 10);
    postName = Array.from({ length: v.getUint16(o + 8) / 2 }, (_, k) => String.fromCharCode(v.getUint16(from + k * 2))).join('');
  }
  return { bytes, name: postName, unit, glyph: (c) => map.get(c) ?? 0, width: (g) => v.getUint16(hmtx + Math.min(g, long - 1) * 4),
    box: [36, 38, 40, 42].map((o) => v.getInt16(head + o)), ascent: v.getInt16(hhea + 4), descent: v.getInt16(hhea + 6), cap: v.getInt16(os2 + 88) };
}
// What the layout asks of two fonts (storydraw.js kit): a text's width, and the text in letters that both have: a letter without a shape
// as its plain one (ế as e), and one without that as a question mark.
export function lettersOf(regular, bold) {
  const has = (ch) => regular.glyph(ch.codePointAt(0)) && bold.glyph(ch.codePointAt(0));
  const one = (ch) => (has(ch) ? ch : [...ch.normalize('NFD')].filter((x) => !/\p{M}/u.test(x)).map((x) => (has(x) ? x : '?')).join(''));
  const written = new Map();
  return {
    letters(text) {
      if (!written.has(text)) written.set(text, [...String(text).normalize('NFC').replace(/[\u2060\u200b-\u200f]/g, '').replace(/[\s\u202f]/g, ' ')].map(one).join(''));
      return written.get(text);
    },
    measure(text, size, heavy) { const f = heavy ? bold : regular; let w = 0; for (const ch of text) w += f.width(f.glyph(ch.codePointAt(0))); return (w * size) / f.unit; },
  };
}

// ---- Drawing (8.4, 8.5, 9.4) ----

const num = (n) => String(Math.round(n * 100) / 100 || 0);
const nums = (...n) => n.map(num).join(' ');
// '#rrggbb' or 'rgba(r, g, b, a)': [r, g, b, alpha], each 0 to 1.
export function colourOf(text) {
  if (text[0] === '#') return [1, 3, 5].map((i) => Math.round((parseInt(text.slice(i, i + 2), 16) / 255) * 1000) / 1000).concat(1);
  const [r, g, b, a = 1] = text.match(/[\d.]+/g).map(Number);
  return [r / 255, g / 255, b / 255, a];
}
const ARC = 0.5523;
const circle = (x, y, r) => { const k = r * ARC; return `${nums(x - r, y)} m ${nums(x - r, y - k, x - k, y - r, x, y - r)} c ${nums(x + k, y - r, x + r, y - k, x + r, y)} c ${nums(x + r, y + k, x + k, y + r, x, y + r)} c ${nums(x - k, y + r, x - r, y + k, x - r, y)} c h`; };
function roundRect(x, y, w, h, r) {
  if (!r) return `${nums(x, y, w, h)} re`;
  const k = r * (1 - ARC), a = x + w, b = y + h;
  return `${nums(x + r, y)} m ${nums(a - r, y)} l ${nums(a - k, y, a, y + k, a, y + r)} c ${nums(a, b - r)} l ${nums(a, b - k, a - k, b, a - r, b)} c ${nums(x + r, b)} l ${nums(x + k, b, x, b - k, x, b - r)} c ${nums(x, y + r)} l ${nums(x, y + k, x + k, y, x + r, y)} c h`;
}
// A path of trophyart.js (M L H V C Z, and half circles: a r r 0 _ sweep dx 0).
export function pathOf(d) {
  const out = [];
  let x = 0, y = 0, sx = 0, sy = 0;
  for (const [, c, rest] of d.matchAll(/([MLHVCZa])([^MLHVCZa]*)/g)) {
    const n = (rest.match(/-?\d*\.?\d+/g) ?? []).map(Number);
    if (c === 'Z') { out.push('h'); x = sx; y = sy; continue; }
    if (c === 'H') for (const v of n) { x = v; out.push(`${nums(x, y)} l`); }
    else if (c === 'V') for (const v of n) { y = v; out.push(`${nums(x, y)} l`); }
    else if (c === 'C') for (let i = 0; i < n.length; i += 6) { out.push(`${nums(...n.slice(i, i + 6))} c`); [x, y] = n.slice(i + 4, i + 6); }
    else if (c === 'a') for (let i = 0; i < n.length; i += 7) {
      const w = n[i + 5], r = w / 2, up = (n[i + 4] ? -1 : 1) * r, k = ARC;            // sweep 1 to the right goes over the top
      out.push(`${nums(x, y + up * k, x + r - r * k, y + up, x + r, y + up)} c ${nums(x + r + r * k, y + up, x + w, y + up * k, x + w, y)} c`);
      x += w;
    }
    else for (let i = 0; i < n.length; i += 2) { [x, y] = [n[i], n[i + 1]]; out.push(`${nums(x, y)} ${c === 'M' && !i ? 'm' : 'l'}`); if (c === 'M' && !i) [sx, sy] = [x, y]; }
  }
  return out.join(' ');
}

const latin = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 255);
const hex4 = (n) => n.toString(16).padStart(4, '0');
// A text of the file itself (its title): UTF-16 (7.9.2.2).
const textString = (s) => `<feff${[...Array(s.length).keys()].map((i) => hex4(s.charCodeAt(i))).join('')}>`;

// Flate (7.4.4) where the browser has it (Safari from 16.4, Firefox from 113), else as it is: larger, and the same.
async function packed(bytes) {
  if (typeof CompressionStream !== 'function') return null;
  return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
}

// The file: pages (storydraw.js layPages), the fonts of readFont, drawingOf (trophyart.js), its title and language. A Uint8Array.
export async function writePdf(pages, { regular, bold, drawingOf, title, lang }) {
  const objects = [], add = () => objects.push(null), used = [new Map(), new Map()];          // font -> glyph -> its letter
  const set = (id, dict, stream = null) => { objects[id - 1] = { dict, stream }; };
  const catalog = add(), tree = add(), info = add(), resources = add(), fonts = [regular, bold], fontIds = [add(), add()];
  const alphas = new Map(), shades = [], trophies = new Map();
  const paint = (text, stroke = false) => {
    const [r, g, b, a] = colourOf(text), key = num(a);
    if (!alphas.has(key)) alphas.set(key, `A${alphas.size}`);
    return `/${alphas.get(key)} gs ${nums(...[r, g, b].map((x) => Math.round(x * 100) / 100))} ${stroke ? 'RG' : 'rg'}`;
  };
  const trophyOps = (items) => items.map((it) => {
    if (it.clip) return `q ${pathOf(it.clip)} W n ${trophyOps(it.in)} Q`;
    const [colour, d, width] = it;
    return width ? `${paint(colour, true)} ${num(width)} w ${pathOf(d)} S` : `${paint(colour)} ${pathOf(d)} f`;
  }).join('\n');
  const draw = (ops, height) => ops.map((op) => {
    const [what, x, y] = op;
    switch (what) {
      case 'rect': return `${paint(op[6])} ${roundRect(x, y, op[3], op[4], op[5])} f`;
      case 'line': return `${paint(op[6], true)} ${num(op[5])} w [${op[7] ? nums(...op[7]) : ''}] 0 d ${nums(x, y)} m ${nums(op[3], op[4])} l S`;
      case 'ring': return `${paint(op[5], true)} [] 0 d ${num(op[4])} w ${circle(x, y, op[3])} S`;
      case 'dot': return `${paint(op[4])} ${circle(x, y, op[3])} f`;
      case 'clip': return `q ${nums(x, y, op[3], op[4])} re W n\n${draw(op[5], height)}\nQ`;
      case 'ground': shades.push(op); return `q /A0 gs ${nums(x, y, op[3], op[4])} re W n /S${shades.length - 1} sh Q`;
      case 'text': {
        const heavy = op[5] ? 1 : 0, font = fonts[heavy], glyphs = [...op[3]].map((ch) => { const g = font.glyph(ch.codePointAt(0)); used[heavy].set(g, ch); return hex4(g); });
        return `BT /F${heavy} ${num(op[4])} Tf ${paint(op[6])} ${num(op[7] ?? 0)} Tc 1 0 0 -1 ${nums(x, y)} Tm <${glyphs.join('')}> Tj ET`;
      }
      case 'trophy': {
        const { key, mark } = x, at = `${key}|${mark}`, [, , left, top, size] = op;
        if (!trophies.has(at)) trophies.set(at, { name: `T${trophies.size}`, id: add(), trophy: x });
        const s = String(Math.round((size / 48) * 10000) / 10000);
        return `q ${s} 0 0 ${s} ${nums(left, top)} cm /${trophies.get(at).name} Do Q`;
      }
      default: return '';                                                            // a link stands beside the drawing
    }
  }).filter(Boolean).join('\n');
  paint('#000000');                                                                 // A0: nothing see-through

  const pageIds = [];
  for (const { width, height, ops } of pages) {
    const page = add(), content = add();
    pageIds.push(page);
    // y goes down here as on the screen, in the page's points: turned once for the whole page.
    set(content, '', latin(`1 0 0 -1 0 ${num(height)} cm 1 J 1 j\n${draw(ops, height)}`));
    const links = ops.filter(([what]) => what === 'link').map(([, x, y, w, h, url]) => `<< /Type /Annot /Subtype /Link /Rect [${nums(x, height - y - h, x + w, height - y)}] /Border [0 0 0] /A << /S /URI /URI (${url}) >> >>`);
    set(page, `/Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${nums(width, height)}] /Resources ${resources} 0 R /Contents ${content} 0 R${links.length ? ` /Annots [${links.join(' ')}]` : ''}`);
  }
  for (const { id, trophy } of trophies.values()) set(id, `/Type /XObject /Subtype /Form /BBox [0 0 48 48] /Resources ${resources} 0 R`, latin(`1 J 1 j\n${trophyOps(drawingOf(trophy))}`));

  // The fonts (9.7): the glyphs by their own numbers, and what letter each is, for selecting and searching.
  fonts.forEach((f, i) => {
    const down = add(), about = add(), file = add(), unicode = add(), k = 1000 / f.unit, glyphs = [...used[i]].sort(([a], [b]) => a - b), to1000 = (n) => Math.round(n * k);
    set(fontIds[i], `/Type /Font /Subtype /Type0 /BaseFont /${f.name} /Encoding /Identity-H /DescendantFonts [${down} 0 R] /ToUnicode ${unicode} 0 R`);
    set(down, `/Type /Font /Subtype /CIDFontType2 /BaseFont /${f.name} /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor ${about} 0 R /CIDToGIDMap /Identity /DW 600 /W [${glyphs.map(([g]) => `${g} [${to1000(f.width(g))}]`).join(' ')}]`);
    set(about, `/Type /FontDescriptor /FontName /${f.name} /Flags 32 /FontBBox [${f.box.map(to1000).join(' ')}] /ItalicAngle 0 /Ascent ${to1000(f.ascent)} /Descent ${to1000(f.descent)} /CapHeight ${to1000(f.cap)} /StemV ${i ? 140 : 80} /FontFile2 ${file} 0 R`);
    set(file, `/Length1 ${f.bytes.length}`, f.bytes);
    const rows = [];
    for (let n = 0; n < glyphs.length; n += 100) { const some = glyphs.slice(n, n + 100); rows.push(`${some.length} beginbfchar\n${some.map(([g, ch]) => `<${hex4(g)}> <${[...Array(ch.length).keys()].map((q) => hex4(ch.charCodeAt(q))).join('')}>`).join('\n')}\nendbfchar`); }
    set(unicode, '', latin(`/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /Adobe-Identity-UCS def /CMapType 2 def\n1 begincodespacerange <0000> <ffff> endcodespacerange\n${rows.join('\n')}\nendcmap CMapName currentdict /CMap defineresource pop end end`));
  });
  const rgb = (c) => `[${nums(...colourOf(c).slice(0, 3))}]`;
  set(resources, `/Font << /F0 ${fontIds[0]} 0 R /F1 ${fontIds[1]} 0 R >> /ExtGState << ${[...alphas].map(([a, name]) => `/${name} << /ca ${a} /CA ${a} >>`).join(' ')} >>`
    + ` /XObject << ${[...trophies.values()].map((x) => `/${x.name} ${x.id} 0 R`).join(' ')} >>`
    + ` /Shading << ${shades.map(([, x, y, w, h, from, to], i) => `/S${i} << /ShadingType 3 /ColorSpace /DeviceRGB /Coords [${nums(x, y, 0, x, y, Math.max(w, h))}] /Function << /FunctionType 2 /Domain [0 1] /C0 ${rgb(from)} /C1 ${rgb(to)} /N 1 >> /Extend [true true] >>`).join(' ')} >>`);
  set(tree, `/Type /Pages /Count ${pageIds.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}]`);
  set(catalog, `/Type /Catalog /Pages ${tree} 0 R /Lang (${lang}) /ViewerPreferences << /DisplayDocTitle true >>`);
  set(info, `/Title ${textString(title)} /Creator (cm0102.app)`);

  // The file (7.5): header, the objects, where each begins, the end.
  const parts = [], starts = [];
  let size = 0;
  const put = (x) => { const b = typeof x === 'string' ? latin(x) : x; parts.push(b); size += b.length; };
  put('%PDF-1.7\n%\u00e2\u00e3\u00cf\u00d3\n');
  for (const [i, { dict, stream }] of objects.entries()) {
    starts.push(size);
    const small = stream && await packed(stream), body = small ?? stream;
    put(`${i + 1} 0 obj\n<< ${dict}${body ? ` /Length ${body.length}${small ? ' /Filter /FlateDecode' : ''}` : ''} >>`);
    if (body) { put('\nstream\n'); put(body); put('\nendstream'); }
    put('\nendobj\n');
  }
  const table = size;
  put(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${starts.map((n) => `${String(n).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root ${catalog} 0 R /Info ${info} 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  const file = new Uint8Array(size);
  let at = 0;
  for (const b of parts) { file.set(b, at); at += b.length; }
  return file;
}
