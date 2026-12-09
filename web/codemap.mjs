// Writes the code map (docs/CODEMAP-web.md, docs/CODEMAP-engine.md): per file its first comment line and its
// declarations with line numbers, so an agent finds the right file and line in one read.
//   node web/codemap.mjs           writes the two maps
//   node web/codemap.mjs --check   exits 1 when a committed map is stale (CI style; no timestamps, sorted)
// No dependencies. A line-based scan, not a parser: docs/CODEMAP-web.md's header says what it misses.
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const clip = (s, n = 110) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

// The comment block that ends on line i-1 (// lines), as its first sentence-ish line; '' when none.
function commentAbove(lines, i, mark) {
  let j = i - 1;
  if (j < 0 || !lines[j].trim().startsWith(mark)) return '';
  while (j > 0 && lines[j - 1].trim().startsWith(mark)) j--;
  return clip(lines[j].trim().slice(mark.length).trim());
}

// The first comment line of a file (after a shebang, "use strict" or blank lines).
function firstComment(lines, kind) {
  for (let i = 0; i < Math.min(lines.length, 12); i++) {
    const t = lines[i].trim();
    if (!t || t.startsWith('#!') || /^['"]use strict['"];?$/.test(t)) continue;
    if (kind === 'js' && t.startsWith('//')) return clip(t.slice(2).trim(), 160);
    if (kind === 'c' && t.startsWith('//')) return clip(t.slice(2).trim(), 160);
    if (t.startsWith('/*')) {
      let s = t.replace(/^\/\*+\s*/, '').replace(/\*\/.*$/, '').trim();
      for (let k = i + 1; !s && k < Math.min(lines.length, i + 4); k++) s = lines[k].replace(/^\s*\*+\s?/, '').replace(/\*\/.*$/, '').trim();
      return clip(s, 160);
    }
    break;
  }
  return '';
}

const JS_DECLS = [
  [/^(export\s+(?:default\s+)?)?(async\s+)?function\s*\*?\s*([\w$]+)/, (m) => [m[3], (m[2] ? 'async function' : 'function'), !!m[1]]],
  [/^(export\s+(?:default\s+)?)?class\s+([\w$]+)/, (m) => [m[2], 'class', !!m[1]]],
  [/^(export\s+)?(?:const|let|var)\s+([\w$]+)\s*=\s*(async\s+)?(?:function\b|\([^)]*\)\s*=>|[\w$]+\s*=>)/,
    (m) => [m[2], m[3] ? 'async fn' : 'fn', !!m[1]]],
];
const JS_EXPORT_PLAIN = /^export\s+(?:const|let|var)\s+([\w$]+)/;

// The declarations of one JS file: { desc, items: [{ name, line, kind, nested, exp, note }] }.
export function scanJs(text) {
  const lines = text.split('\n');
  const items = [];
  let classAt = -1;
  for (let i = 0; i < lines.length; i++) {
    const raw = lines[i];
    const indent = raw.length - raw.trimStart().length;
    const t = raw.trimStart();
    if (!t || t.startsWith('//') || t.startsWith('*') || t.startsWith('/*')) continue;
    if (indent === 0 && /^[}\])]/.test(t)) classAt = -1;
    if (indent > 4) continue;
    const nested = indent > 0;
    let hit = null;
    for (const [re, fn] of JS_DECLS) {
      const m = re.exec(t);
      if (m) { hit = fn(m); break; }
    }
    if (!hit && !nested) {
      const m = JS_EXPORT_PLAIN.exec(t);
      if (m) hit = [m[1], 'const', true];
      else if (/^export\s*\{/.test(t)) hit = [clip(t.replace(/\s+/g, ' '), 80), 'export list', true];
      else if (/^export\s+default\b/.test(t)) hit = ['default', 'export', true];
      else if (/^(module\.)?exports(\.[\w$]+)?\s*=/.test(t)) hit = [t.match(/^[\w.$]+/)[0], 'exports', true];
    }
    if (hit) {
      if (nested && hit[1] === 'class') continue;
      if (!nested && hit[1] === 'class') classAt = 0;
      items.push({ name: hit[0], line: i + 1, kind: hit[1], nested, exp: hit[2], note: commentAbove(lines, i, '//') });
      continue;
    }
    // a method of a top-level class (indent 2)
    if (classAt === 0 && indent === 2) {
      const m = /^(?:static\s+)?(?:async\s+)?(?:get\s+|set\s+)?([\w$#]+)\s*\([^)]*\)\s*\{/.exec(t);
      if (m && !/^(if|for|while|switch|catch|function)$/.test(m[1])) {
        items.push({ name: m[1], line: i + 1, kind: 'method', nested: true, exp: false, note: commentAbove(lines, i, '//') });
      }
    }
  }
  return { desc: firstComment(lines, 'js'), items };
}

const C_SKIP = new Set(['if', 'while', 'for', 'switch', 'return', 'sizeof', 'else', 'do', 'typedef', 'define', 'case']);

// The function definitions of one C file: a column-0 line with "name(" that is not a statement, whose body "{"
// comes before any ";" in the next lines. Also "type\nname(args)" with the name at the start of the next line.
export function scanC(text) {
  const lines = text.split('\n');
  const items = [];
  const opens = (i) => {
    for (let k = i; k < Math.min(lines.length, i + 14); k++) {
      const l = lines[k];
      if (/\{/.test(l)) return true;
      if (/;\s*(\/\/.*|\/\*.*)?$/.test(l)) return false;
    }
    return false;
  };
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (!l || /^[\s#}\/*]/.test(l)) continue;
    if (/^(typedef|extern|struct\s+\w+\s*\{|enum|union)\b/.test(l) && !/\)\s*\{?\s*$/.test(l)) continue;
    let m = /^(?:[A-Za-z_][\w]*[\s*]+)+\**\s*([A-Za-z_]\w*)\s*\(/.exec(l);
    let name = m && m[1];
    if (!m && /^[A-Za-z_]\w*\s*\(/.test(l) && i > 0 && /^[A-Za-z_][\w\s*]*$/.test(lines[i - 1]) && lines[i - 1].trim()) {
      name = /^([A-Za-z_]\w*)/.exec(l)[1];
    }
    if (!name || C_SKIP.has(name)) continue;
    if (/;\s*$/.test(l) && !/\{/.test(l)) continue;
    if (!opens(i)) continue;
    items.push({ name, line: i + 1, kind: 'fn', nested: false, exp: false, note: commentAbove(lines, i, '//') });
  }
  return { desc: firstComment(lines, 'c'), items };
}

// ---- The files ----------------------------------------------------------------------------------------------

function walk(dir, ok) {
  const out = [];
  if (!existsSync(join(ROOT, dir))) return out;
  for (const e of readdirSync(join(ROOT, dir), { withFileTypes: true })) {
    const rel = dir + '/' + e.name;
    if (e.isDirectory()) { if (e.name !== 'node_modules' && !e.name.startsWith('.')) out.push(...walk(rel, ok)); }
    else if (ok(rel)) out.push(rel);
  }
  return out.sort(cmp);
}
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');

function entry(it) {
  const tags = [];
  if (it.exp) tags.push('export');
  if (it.kind.startsWith('async')) tags.push('async');
  else if (!['function', 'fn'].includes(it.kind)) tags.push(it.kind);
  if (it.nested && it.kind !== 'method') tags.push('nested');
  return `${it.name}:${it.line}${tags.length ? ' [' + tags.join(' ') + ']' : ''}${it.note ? ' ' + clip(it.note, 90) : ''}`;
}

function webMap() {
  const files = [
    ...readdirSync(join(ROOT, 'web')).filter((f) => /\.(js|mjs|cjs)$/.test(f)).map((f) => 'web/' + f),
  ].sort(cmp);
  const tests = walk('web/test', (r) => /\.(js|mjs|cjs)$/.test(r));
  const body = [];
  const toc = [];
  for (const rel of files) {
    const name = rel.slice(4);
    const text = read(rel);
    const lines = text.split('\n').length;
    if (/^i18n-[a-z]{2}\.js$/.test(name)) {
      body.push(`## ${rel}\n${lines} lines. A translation table of the page's text (English keys, one language). Generated text, not listed; edit with the skill web-languages.\n`);
      toc.push(rel);
      continue;
    }
    const { desc, items } = scanJs(text);
    toc.push(rel);
    body.push(`## ${rel}\n${desc || '(no leading comment)'} [${lines}L]\n${items.map(entry).join('\n')}${items.length ? '\n' : ''}`);
  }
  const t = tests.map((rel) => {
    const text = read(rel);
    return `- ${rel.slice(4)}: ${clip(firstComment(text.split('\n'), 'js'), 100) || '-'}`;
  });
  const head = `# Code map: the browser page and server (web/)

Generated by \`node web/codemap.mjs\` from the source; do not edit. \`node web/codemap.mjs --check\` fails when it is stale.
Read this first for web/ ("which file, which line"); the engine's C code is in docs/CODEMAP-engine.md.

Each entry is \`name:line (kind)\` and, when the line above it is a // comment, the first line of that comment. Kinds:
function, async function, class, fn (a const or let holding an arrow or function), method (of a top-level class),
exports. \`export\` in front: exported. \`nested\`: not at the top level of the file (indent 2 to 4), e.g. a const
inside a factory or closure such as \`hasCloud\` in web/cloud.mjs. Files are in alphabetical order; one grep finds a name.

What it misses (a line scan, not a parser): declarations deeper than 4 spaces; \`const {a, b} = ...\` and
\`const x = cond ? () => ... : ...\`; arrow consts whose parameter list spans lines or has parentheses in defaults;
object members (\`name() {}\` in a literal, handlers) and calls such as \`x.method()\` (it says where things are
declared, not who calls them); anything inside a template literal that looks like a declaration (rare false hits);
the scripts inside .html files; web/deploy/. Conventions and the original game are not in it: CLAUDE.md, web/README.md.
Line numbers are those of the file at the commit that made the map; a later edit moves them, so grep the name.

## Contents
${toc.map((r) => `- ${r}`).join('\n')}
- Tests (one line per file, end of this map)

`;
  return head + body.join('\n') + `\n## web/test/ (one line per file)\n${t.join('\n')}\n`;
}

function engineMap() {
  const files = walk('src', (r) => /\.(c|h)$/.test(r)).concat(walk('include', (r) => /\.h$/.test(r))).concat(walk('host', (r) => /\.(c|h)$/.test(r)));
  const body = [];
  for (const rel of files) {
    const text = read(rel);
    const { desc, items } = scanC(text);
    // one line per file; a source's functions follow on one line (headers: the comment only)
    const head = `${rel}: ${clip(desc, 80) || '-'}`;
    const fns = rel.endsWith('.h') ? '' : items.map((it) => `${it.name}:${it.line}`).join(' ');
    body.push(head + (fns ? '\n  ' + fns : ''));
  }
  const head = `# Code map: the engine (src/, include/)

Generated by \`node web/codemap.mjs\`; do not edit. \`node web/codemap.mjs --check\` fails when it is stale.
Per file: its first comment line, then the functions it defines as \`name:line\` (one grep finds a name). Headers have
the comment only. A file is a line \`path: comment\`, its functions the indented line below. The web page and server are in docs/CODEMAP-web.md.

The function names of the ORIGINAL game (docs/research/function-map/) are not here, on purpose: they are hints, and
CLAUDE.md says to read the code before relying on them. This map is of this repository's own C.

What it misses (a regex on column-0 lines): functions defined by a macro; a definition whose return type and name are
not on the first column-0 line, or whose "{" is more than 14 lines below; K&R definitions; functions inside #if blocks
that start indented; prototypes and static data (tables); the generated season tables list no functions.

`;
  return head + body.join('\n') + '\n';
}

export const OUTPUTS = () => ({ 'docs/CODEMAP-web.md': webMap(), 'docs/CODEMAP-engine.md': engineMap() });

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const outs = OUTPUTS();
  if (process.argv.includes('--check')) {
    const stale = Object.keys(outs).filter((p) => !existsSync(join(ROOT, p)) || readFileSync(join(ROOT, p), 'utf8') !== outs[p]);
    if (stale.length) {
      console.error(`codemap: stale: ${stale.join(', ')}. Run: node web/codemap.mjs`);
      process.exit(1);
    }
    console.log('codemap check: all ok');
  } else {
    for (const [p, s] of Object.entries(outs)) {
      writeFileSync(join(ROOT, p), s);
      console.log(`${p}: ${(s.length / 1024).toFixed(0)} KB`);
    }
  }
}
