// The page's English, and its translation tables (web/i18n-<code>.js), for the check in i18n.test.js and the page
// check's sweep. What a player reads goes through t('…'), tn(n, { one: '…', other: '…' }) or index.html's data-t,
// data-t-html and data-t-attr; errors of the modules the server imports carry their English as key: '…'.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const norm = (s) => s.trim().replace(/\s+/g, ' ');
// A string literal in '…', "…" or `…` (no ${…}: a message is one template with {placeholders}).
const LIT = String.raw`'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)"|\`((?:[^\`\\$]|\\.)*)\``;
const unescape = (s) => s.replace(/\\(.)/g, '$1');
const litOf = (m, i) => unescape(m[i] ?? m[i + 1] ?? m[i + 2]);

// The English of t('…') and of tn's one-form, and of key: '…' (keys: false leaves these out), in a script's text.
export function stringsOf(js, { keys = true } = {}) {
  const out = new Set();
  for (const m of js.matchAll(new RegExp(String.raw`\bt\(\s*(?:${LIT})`, 'g'))) out.add(litOf(m, 1));
  for (const m of js.matchAll(new RegExp(String.raw`\btn\([^,]+,\s*\{\s*one:\s*(?:${LIT})`, 'g'))) out.add(litOf(m, 1));
  if (keys) for (const m of js.matchAll(new RegExp(String.raw`\bkey:\s*(?:${LIT})`, 'g'))) out.add(litOf(m, 1));
  return out;
}

// The plural texts of a script: Map of tn's one-form -> its other-form (a table keys a plural by its one-form).
export function pluralsOf(js) {
  const out = new Map();
  for (const m of js.matchAll(new RegExp(String.raw`\btn\([^,]+,\s*\{\s*one:\s*(?:${LIT})\s*,\s*other:\s*(?:${LIT})`, 'g'))) out.set(litOf(m, 1), litOf(m, 4));
  return out;
}

// The sources of the Angular screens, [{ name: 'app/src/…', text }]: scripts and templates, without the component tests
// and the sample screen of the checks, and without the lines that are comments (they hold examples).
export function appSources(web = WEB) {
  const src = join(web, 'app/src');
  if (!existsSync(src)) return [];
  return readdirSync(src, { recursive: true }).map((f) => f.replaceAll('\\', '/')).sort()
    .filter((f) => /\.(ts|html)$/.test(f) && !f.endsWith('.spec.ts') && !f.startsWith('sample/'))
    .map((f) => ({ name: `app/src/${f}`, text: readFileSync(join(src, f), 'utf8').replace(/^\s*\/\/.*$/gm, '') }));
}

// The end of the expression that starts at i: the first comma or closing bracket outside its own brackets and strings.
function endOf(code, i) {
  const open = new RegExp(String.raw`(?:'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|\`(?:[^\`\\]|\\.)*\`)|[([{]|[)\]},;]`, 'g');
  open.lastIndex = i;
  for (let depth = 0, m; (m = open.exec(code));) {
    if (/^[([{]/.test(m[0])) depth++;
    else if (/^[)\]}]/.test(m[0])) { if (!depth--) return m.index; }
    else if (/^[,;]/.test(m[0]) && !depth) return m.index;
  }
  return code.length;
}

// The calls of t and tn in an Angular source whose English stringsOf and pluralsOf do not read, so that no table would
// have it: a choice, a joined text or a variable in t(), a count with a comma or the forms the other way round in tn();
// and t or tn under another name, which nothing here would find. ['line: the call'].
export function missedCalls(text) {
  const out = [], line = (i) => text.slice(0, i).split('\n').length;
  const read = { t: new RegExp(String.raw`t\(\s*(?:${LIT})\s*[,)]`, 'y'), tn: new RegExp(String.raw`tn\([^,]+,\s*\{\s*one:\s*(?:${LIT})\s*,\s*other:\s*(?:${LIT})\s*,?\s*\}`, 'y') };
  for (const m of text.matchAll(/(?<![\w$])(tn?)\(/g)) {
    read[m[1]].lastIndex = m.index;
    if (read[m[1]].test(text)) continue;
    let end = m.index + m[0].length;
    while (text[end = endOf(text, end)] === ',') end++;
    out.push(`${line(m.index)}: ${norm(text.slice(m.index, end + 1))}`);
  }
  for (const m of text.matchAll(/(?<![\w$.])(?:tn?\s+as\s+\w+|(?!(?:t|tn)\b)\w+\s*=\s*tn?(?=\s*[;,\n]))/g)) out.push(`${line(m.index)}: ${norm(m[0])}`);
  return out;
}

// The English a player would read in an Angular source that goes through neither t nor tn: words between tags, in the
// attributes that are read (READ, and Material's label), and string literals in {{ }} or in a binding of such an
// attribute; in a script also a toast's text and a question's words (web/app/src/ask.ts). It looks at the writing only:
// a text made elsewhere in code and shown by a variable is not found.
const READ = String.raw`(?:aria-label|title|placeholder|alt|label)`;
export function bareEnglish(text, name) {
  const out = [], word = (s) => /\p{L}/u.test(s);
  // A text with ${…} counts for the words around them.
  const words = (s) => word(s.replace(/\$\{[^}]*\}/g, ''));
  const ANY = LIT.replace('\\\\$', '\\\\');
  const literals = (code) => {
    const rest = code.replace(new RegExp(String.raw`\btn?\((?:${LIT}|[^()'"\`]|\((?:${LIT}|[^()'"\`])*\))*\)`, 'g'), '');
    // A literal handed to a function or compared with something is no text; the rest is what is shown.
    for (const m of rest.matchAll(new RegExp(String.raw`(?:^|[?:|&+]\s*|\(\s*(?=[^)]*\?))\s*(?:${ANY})`, 'g'))) if (words(litOf(m, 1))) out.push(litOf(m, 1));
  };
  const template = (html) => {
    const left = html.replace(/<!--[\s\S]*?-->/g, '').replace(/\{\{([\s\S]*?)\}\}/g, (_, code) => { literals(code.trim()); return ''; });
    // The blocks (@if (…) {, @for (…) {, } @else {, @let …;): their brackets can hold a < or a >, so before the tags.
    const plain = left.replace(/@let\s[^;]*;/g, '').replace(/@\w+(?:\s+if)?\s*(\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))?\s*\{/g, '');
    for (const m of plain.matchAll(/<(?:"[^"]*"|'[^']*'|[^'">])*>|[^<]+/g)) {
      if (!m[0].startsWith('<')) { const words = m[0].replace(/[{}]/g, ' ').replace(/&#?\w+;/g, ' ').trim(); if (word(words)) out.push(norm(words)); continue; }
      for (const a of m[0].matchAll(new RegExp(String.raw`\s(\[(?:attr\.)?${READ}\]|${READ})=(?:"([^"]*)"|'([^']*)')`, 'g'))) {
        const v = a[2] ?? a[3];
        if (a[1].startsWith('[')) literals(v.trim()); else if (word(v)) out.push(v);
      }
    }
  };
  if (name.endsWith('.html')) { template(text); return out; }
  for (const m of text.matchAll(new RegExp(String.raw`\btemplate:\s*(?:${LIT})`, 'g'))) template(litOf(m, 1));
  const code = text.replace(new RegExp(String.raw`\btemplate:\s*(?:${LIT})`, 'g'), '');
  for (const m of code.matchAll(/\btoast\(|\b(?:title|text|yes|no):/g)) literals(code.slice(m.index + m[0].length, endOf(code, m.index + m[0].length)).trim());
  return out;
}

// Every plural text of the page: Map one-form -> other-form.
export function pagePlurals(web = WEB) {
  const out = new Map();
  for (const f of readdirSync(web).filter((n) => n.endsWith('.js') && !n.startsWith('i18n-') && !NOT_PAGE.has(n))) {
    const js = readFileSync(join(web, f), 'utf8');
    if (!SHARED.has(f)) { for (const [one, other] of pluralsOf(js)) out.set(one, other); continue; }
    // The shared modules' counts: { key: '…', other: '…', n } (saves.js, textOf).
    for (const m of js.matchAll(new RegExp(String.raw`\bkey:\s*(?:${LIT})\s*,\s*other:\s*(?:${LIT})`, 'g'))) out.set(litOf(m, 1), litOf(m, 4));
  }
  for (const { text } of appSources(web)) for (const [one, other] of pluralsOf(text)) out.set(one, other);
  return out;
}

// The English of index.html's marked text: data-t on a leaf element (its text), data-t-html (its inner HTML),
// data-t-attr (the named attributes' values). Whitespace as apply() makes it.
export function htmlStrings(html) {
  const out = new Set();
  for (const m of html.matchAll(/<(\w+)\b([^>]*)>([^<]*)<\/\1>/g)) if (/\sdata-t(?=[\s>=]|$)/.test(` ${m[2]}`) && norm(m[3])) out.add(norm(m[3]));
  for (const m of html.matchAll(/<(\w+)\b([^>]*\sdata-t-html\b[^>]*)>([\s\S]*?)<\/\1>/g)) out.add(norm(m[3]));
  for (const m of html.matchAll(/<\w+\b([^>]*\sdata-t-attr="([^"]+)"[^>]*)>/g)) {
    for (const name of m[2].split(',').map((s) => s.trim())) {
      const v = new RegExp(String.raw`\s${name}="([^"]*)"`).exec(m[1]);
      if (v && norm(v[1])) out.add(norm(v[1]));
    }
  }
  return out;
}

// The modules the server imports too: their thrown errors' key: '…' only.
const SHARED = new Set(['zip.js', 'savedit.js', 'dataset.js', 'saves.js', 'upload.js', 'pcsave.js']);
const NOT_PAGE = new Set(['sw.js']);
// The data files of What's new (whatsnew.js) and of the polls (poll.js): their texts are the values of these fields, which the page translates
// with t(); a feature's key and name (the admin page's) are not texts of the page.
const DATA = { 'features.js': ['title', 'line'], 'news.js': ['title', 'game', 'fixed', 'note', 'notePaying'], 'polls.js': ['title', 'card', 'intro', 'text'] };
export function dataStrings(js, fields) {
  const out = new Set();
  for (const f of fields) {
    for (const m of js.matchAll(new RegExp(String.raw`\b${f}:\s*(?:${LIT})`, 'g'))) out.add(litOf(m, 1));
    for (const m of js.matchAll(new RegExp(String.raw`\b${f}:\s*\[([^\]]*)\]`, 'g'))) for (const l of m[1].matchAll(new RegExp(LIT, 'g'))) out.add(litOf(l, 1));
  }
  return out;
}

// Every English text of the page: Map english -> Set of files.
export function pageStrings(web = WEB) {
  const all = new Map();
  const add = (s, f) => { if (!all.has(s)) all.set(s, new Set()); all.get(s).add(f); };
  for (const f of readdirSync(web).filter((n) => n.endsWith('.js') && !n.startsWith('i18n-') && !NOT_PAGE.has(n))) {
    const text = readFileSync(join(web, f), 'utf8');
    const found = DATA[f] ? dataStrings(text, DATA[f])
      : SHARED.has(f) ? new Set([...text.matchAll(new RegExp(String.raw`\bkey:\s*(?:${LIT})`, 'g'))].map((m) => litOf(m, 1))) : stringsOf(text);
    for (const s of found) add(s, f);
  }
  for (const { name, text } of appSources(web)) for (const s of stringsOf(text, { keys: false })) add(s, name);
  const html = join(web, 'index.html');
  if (existsSync(html)) for (const s of htmlStrings(readFileSync(html, 'utf8'))) add(s, 'index.html');
  return all;
}

// The translation tables: Map code -> table.
export async function tables(web = WEB) {
  const out = new Map();
  for (const f of readdirSync(web).filter((n) => /^i18n-[a-z]{2}\.js$/.test(n)).sort()) {
    out.set(f.slice(5, 7), (await import(pathToFileURL(join(web, f)).href)).default ?? {});
  }
  return out;
}

const marks = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

// Per language: missing (English with no entry), stale (entries whose English is not on the page), placeholders (an
// entry whose {placeholders} differ from its English's; a plural entry, each of its forms), forms (a plural, one of
// plurals: one-form -> other-form, that is not { category: text } with every category of the language's rules).
export function checkTables(strings, tablesByCode, plurals = new Map()) {
  const report = new Map();
  for (const [code, table] of tablesByCode) {
    const missing = [...strings.keys()].filter((s) => !(s in table));
    const stale = Object.keys(table).filter((s) => !strings.has(s));
    const placeholders = [];
    for (const [en, tr] of Object.entries(table)) {
      if (typeof tr === 'string') { if (marks(tr) !== marks(en)) placeholders.push(`${en} → ${tr}`); continue; }
      for (const [cat, form] of Object.entries(tr ?? {})) if (marks(form) !== marks(en)) placeholders.push(`${en} (${cat}) → ${form}`);
    }
    const forms = [];
    const cats = new Intl.PluralRules(code).resolvedOptions().pluralCategories;
    for (const en of plurals.keys()) {
      if (!(en in table)) continue;
      const tr = table[en];
      if (typeof tr !== 'object' || !tr) { forms.push(`${en}: not a plural`); continue; }
      const gone = cats.filter((c) => !tr[c]);
      if (gone.length) forms.push(`${en}: no ${gone.join(', ')}`);
    }
    report.set(code, { missing, stale, placeholders, forms });
  }
  return report;
}
