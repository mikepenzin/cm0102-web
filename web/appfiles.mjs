// Which of the built Angular screens' files (server.mjs appIn) belong to which screen, read from the scripts themselves:
// browser-stats.json names some files as they were before the build's last step. The server names the files of the moved
// windows in files.json; the size check (test/app-size.mjs) counts with it.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// The screens (web/app/src/screens.ts) of windows the page had before as plain ones. A player had them without a connection
// from the first start, so the page keeps their files with data saving on too (loader.js keepAppFiles). A window that moves
// gets its screens' names here; a new screen does not.
export const MOVED = ['review', 'hub-home', 'hub-clubs', 'hub-player', 'hub-players', 'hub-scout', 'hub-staff', 'hub-ownclub', 'hub-ownplayer'];

// code: the build's scripts, { name: text }, main: the entry. names: the screens there must
// be (screens.ts); one that is not found throws, or its limits would go unchecked. start: the entry with what it imports;
// per screen: its own file with what that imports (a Set each).
export function openingsOf(code, main, names = []) {
  const named = (file, form) => [...code[file].matchAll(form)].map((m) => m[1]).filter((f) => f in code);
  // A file with all it imports at once; what it loads later (import()) is not part of its opening.
  const withImports = (file, seen = new Set()) => {
    if (seen.has(file)) return seen;
    seen.add(file);
    for (const f of named(file, /\b(?:from|import)\s*["']\.\/([\w.-]+)["']/g)) withImports(f, seen);
    return seen;
  };
  const start = withImports(main);
  // The build chooses which file holds the table of screens: main, or one that main imports.
  const opened = new Set([...start].flatMap((f) => named(f, /\bimport\(\s*["'`]\.\/([\w.-]+)["'`]/g)));
  const screens = [...opened].map((f) => ({ name: f.replace(/-[\w-]{8}\.js$/, ''), files: withImports(f) }));
  const lost = names.filter((n) => !screens.some((s) => s.name === n));
  if (lost.length) throw new Error(`not found in the build: ${lost.join(', ')}`);
  return { start, screens };
}

// The files of the screens in moved, with the entry. One answer is kept: the names hold a hash of the contents. A name the
// build does not have gives none of the files (test/app.test.js holds MOVED against screens.ts).
let last = { key: '', files: [] };
export function movedFiles({ dir, main, files }, moved = MOVED) {
  if (!main || !moved.length) return [];
  const key = [dir, main, ...files, ...moved].join('|');
  if (last.key !== key) {
    let own = [];
    try {
      const { start, screens } = openingsOf(Object.fromEntries(files.map((f) => [f, readFileSync(join(dir, f), 'utf8')])), main, moved);
      own = [...new Set([...start, ...screens.filter((s) => moved.includes(s.name)).flatMap((s) => [...s.files])])].sort();
    } catch { /* none */ }
    last = { key, files: own };
  }
  return last.files;
}
