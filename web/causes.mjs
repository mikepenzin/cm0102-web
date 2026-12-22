// The cause of an error report (web/README.md, "Causes of error reports"): reports of one fault get one id, however their
// text varies. Pure: no store, no clock. What it goes by, the first that fits:
//
//   box      the original's own error box: its file and line
//   memory   the game's heap, the browser's memory or the build's own heap was full
//   badcall  the game address a bad call came from
//   crash    a trap of the engine: its kind and the first game function of the stack (f_<address>, the name the build gives
//            it in both engines, so a crash in JSPI and one in Asyncify have one id); with none, our own functions of the engine
//   stop     a sudden stop: no cause is known
//   device   this browser cannot run the game, by the reason
//   page     any other error of the page: its text without what varies, and the page's file and function
//   note     a report sent from Help: each on its own
//
// known: false is a class, not a cause: two different faults may be in it (a crash with no place in its log, a page error in
// the browser's own words with none, a start that stopped), so it takes no state and no fix as a whole.
import { createHash } from 'node:crypto';
import { withoutNames } from './redact.js';

export const CAUSE_RULES = 1;                  // of the rules here: a list entry made with another number is made again
export const CAUSE_KINDS = ['box', 'crash', 'badcall', 'memory', 'page', 'device', 'stop', 'note'];
const NO_BOX = 'No error box: sent from Help';
const STACK_NEAR = 12;                         // log lines that may come between the stack of the stop and the report

const BOX = /v\d+\.\d+\.\d+\s+([\w -]{1,60}?)\.{1,2}(c|cpp|h)\s+(\d{1,6})\b/i;
const MEMORY = [
  ['build', /browser build's own heap is full/, 'The build\'s own heap is full'],
  ['browser', /browser gave no more memory|Array buffer allocation failed|out of memory|Cannot allocate|could not allocate/i, 'The browser gave no more memory'],
  ['heap', /\bheap full\b/, 'The game\'s heap is full'],
];
// Chrome, Firefox and Safari name one trap differently.
const TRAPS = [
  ['a bad indirect call', /table index (?:is )?out of bounds|null function|function signature mismatch|indirect call|call_indirect/i],
  ['memory access out of bounds', /memory access out of bounds|index out of bounds|out of bounds memory access/i],
  ['unreachable', /unreachable/i],
  ['stack overflow', /maximum call stack|too much recursion|stack overflow/i],
  ['division by zero', /divi(?:de|sion) by zero/i],
  ['integer overflow', /integer overflow|unrepresentable|float.*truncat/i],
];
// The runtime's helpers, on top of a stack whatever failed: the place is the function under them.
const HELPER = /^(?:rt_|rd\d|wr\d|mem(?:cpy|set|move|chr|cmp)|str(?:len|cpy|cmp)|abort|exit|_|emscripten|invoke|dynCall|asyncify|byn\$|legalstub|wasm-function|\d+$)/i;

// A browser's own words for a mistake in a script: with no place, many faults have them.
const NATIVE = /\b(?:Type|Reference|Range|Syntax|Internal|URI)Error\b|\bis not (?:a function|an object|defined|iterable|a constructor)\b|\bis (?:null|undefined)\b|\bCannot (?:read|set) propert|\bcan't access\b/i;

const hash = (...parts) => createHash('sha256').update(parts.join('\n')).digest('hex').slice(0, 16);
const one = (s) => String(s).replace(/\s+/g, ' ').trim();

// A text without what varies from one report to the next, or could name a player's file.
function plain(message) {
  return one(withoutNames([message])[0]
    .replace(/\b(?:https?|blob|file):[^\s)"']+/gi, '(address)')
    .replace(/[^\s@"'(]{1,64}@[^\s@"')]{1,80}/g, '(email)')
    .replace(/(?:Failed to fetch|Load failed|NetworkError when attempting to fetch resource\.?|The network connection was lost\.?|The Internet connection appears to be offline\.?)/gi, 'no connection')
    .replace(/(?:[\w.()[\]-]{1,80}[/\\])+[\w.()-]{1,80}/g, '(file)')
    .replace(/\b0x[0-9a-f]+\b/gi, '(address)')
    .replace(/\b(HTTP|errno) (\d{1,3})\b/g, (_, w, n) => `${w} ${[...n].map((d) => 'abcdefghij'[d]).join('')}~`)      // kept: 404 is not 503
    .replace(/\b(?=[0-9a-f-]*\d)[0-9a-f][0-9a-f-]{7,}\b/gi, '#')
    .replace(/\d+(?:[.,]\d+)*/g, '#')
    .replace(/\b(HTTP|errno) ([a-j]{1,3})~/g, (_, w, s) => `${w} ${[...s].map((c) => 'abcdefghij'.indexOf(c)).join('')}`));
}

// The stack of the stop: the last lines "page: at …" in a row, when little came after them.
function stackOf(log) {
  let end = log.length - 1;
  const oldest = Math.max(0, log.length - STACK_NEAR);
  while (end >= oldest && !/^page: at /.test(log[end])) end--;
  if (end < oldest) {
    // The start's catch (loader.js) logs its stack as one text, the message first; its line breaks may be blanks by now.
    const start = log.slice(oldest).findLast((l) => /^page: the start stopped: /.test(l));
    return start ? start.split(/\s+at\s+|\s+(?=\S*@(?:https?|blob):)/).slice(1).map((l) => l.trim()) : [];
  }
  let start = end;
  while (start > 0 && /^page: at /.test(log[start - 1])) start--;
  return log.slice(start, end + 1).map((l) => l.slice('page: at '.length));
}
// The name of a stack line in the engine, else null. Chrome: "module.wasm.name (…wasm-function[1]:0x2)"; Firefox:
// "name@…wasm-function[1]:0x2"; Safari: "module.wasm.name@[wasm code]".
function engineFrame(line) {
  if (!/wasm/.test(line)) return null;
  const name = /^(?:async )?([^\s@(]+)/.exec(line)?.[1] ?? '';
  return name.replace(/^.*\.wasm\./, '').replace(/^<\?>\./, '') || null;
}
// Where the engine stopped: { address, own }: the first game function, with our own function above it; else { own } alone, our
// functions from the top down to the first that is no helper of the runtime (two faults may end in one helper); else null.
function enginePlace(stack) {
  let own = null;
  const chain = [];
  for (const line of stack) {
    const name = engineFrame(line) ?? (/^f_[0-9a-f]{8}\b/.exec(line)?.[0] || null);
    if (!name) continue;
    const game = /^f_0*([0-9a-f]+)$/i.exec(name)?.[1];
    if (game) return { address: `0x${game.toLowerCase()}`, own };
    if (own || !/^\w{2,80}$/.test(name)) continue;
    if (!HELPER.test(name)) own = name;
    if (own || /^(?:rt_|rd\d|wr\d)/.test(name)) chain.push(name);
  }
  return chain.length ? { own: chain.slice(-4).join(' < ') } : null;
}
// The page's own place, above the engine: what is under an engine's function, its glue or onAbort only started the engine.
function pagePlace(stack) {
  for (const line of stack) {
    if (/wasm|cm0102_recomp[\w.-]*\.js|\bonAbort\b/.test(line)) return '';
    const file = /([\w-]{1,60}\.m?js)(?:\?[^:)\s]*)?:\d+/.exec(line)?.[1];
    if (!file) continue;
    const fn = /^(?:async )?([\w$.]{1,80})(?=@| \()/.exec(line)?.[1]?.split('.').pop();
    return fn ? `${file} ${fn}` : file;
  }
  return '';
}

// A cause in words that hold nothing a sender wrote, for a notice that leaves the site: the game's own faults by their
// label, any other by its kind.
export function publicLabel({ kind, label } = {}) {
  if (kind === 'box' || kind === 'memory' || kind === 'badcall') return label;
  // Not our own function's name: a report could have made one up.
  const crash = kind === 'crash' && /^Crash, (.+), in (?:\w+ from )?(0x[0-9a-f]{1,8})$/.exec(label);
  if (crash && TRAPS.some(([name]) => name === crash[1])) return `Crash, ${crash[1]}, in ${crash[2]}`;
  return kind === 'device' ? 'a browser that cannot run the game' : kind === 'crash' ? 'a crash of the game' : 'an error of the page';
}

// { v, id, kind, label, known }, and needsLog: true when the log was not given (an old entry of the list) and could say more.
export function causeOf({ message, where = '', log = null, sent = false, key = '' } = {}) {
  const text = String(message ?? '').slice(0, 500), lines = Array.isArray(log) ? log.map(String) : [];
  const made = (kind, known, label, ...parts) => ({ v: CAUSE_RULES, id: hash(kind, ...parts), kind, label: one(label).slice(0, 200), known });
  const wants = (c) => (log === null ? { ...c, needsLog: true } : c);

  if (sent && (!text || text === NO_BOX)) return made('note', false, 'Sent from Help', key);
  if (where === 'sudden stop' || /^sudden stop:/.test(text)) return made('stop', false, 'Sudden stop');
  if (where === 'requirements' || /^(?:blocked:|This browser cannot run the game:)/.test(text)) {
    const why = plain(text.replace(/^(?:blocked:|This browser cannot run the game:)\s*/, ''));
    return made('device', true, `This browser cannot run the game: ${why}`, why);
  }

  const box = BOX.exec(text);
  if (box) {
    const place = `${box[1].toLowerCase()}.${box[2].toLowerCase()} ${box[3]}`;
    return made('box', true, `The game's error box: ${place}`, place);
  }
  // An end with a code: its reason is the last line of the engine that says one.
  const ended = /^The game ended with code \d+/.test(text);
  const said = ended ? lines.filter((l) => /^recomp: /.test(l)).slice(-STACK_NEAR) : [];
  const memory = MEMORY.find(([, re]) => re.test(text) || said.some((l) => re.test(l)));
  if (memory) return made('memory', true, memory[2], memory[0]);
  const from = [text, ...said].map((l) => /bad call to \S+ from (0x[0-9a-f]+)/i.exec(l)?.[1]).filter(Boolean).pop();
  if (from) return made('badcall', true, `A bad call from ${from.toLowerCase()}`, from.toLowerCase());
  if (ended) return wants(made('crash', false, 'The game ended, the reason is not in the report', 'ended'));

  const stack = stackOf(lines);
  const stopped = /^The game stopped:/.test(text);
  const trap = stopped || /RuntimeError/.test(text)
    ? TRAPS.find(([, re]) => /RuntimeError|RangeError|InternalError/.test(text) && re.test(text))?.[0] ?? (stopped ? plain(text.slice('The game stopped:'.length)) || 'no message' : null) : null;
  if (trap) {
    const at = enginePlace(stack);
    if (at?.address) return made('crash', true, `Crash, ${trap.slice(0, 120)}, in ${at.own ? `${at.own} from ` : ''}${at.address}`, trap, at.own ?? '', at.address);
    if (at && !pagePlace(stack)) return made('crash', true, `Crash, ${trap.slice(0, 120)}, in ${at.own}`, trap, at.own);
    if (!pagePlace(stack)) return wants(made('crash', false, `Crash, ${trap.slice(0, 120)}, the place is not in the report`, trap));
  }
  const words = plain(text) || 'No message', place = pagePlace(stack);
  // With no place: a start that stopped, no message, or only the browser's words is a class. No connection is a cause.
  const known = Boolean(place) || !(words === 'No message' || /^The page did not start\b/.test(text) || (NATIVE.test(words) && !/no connection/.test(words)));
  return wants(made('page', known, place ? `${words.slice(0, 200 - place.length - 3)} (${place})` : words, words, place));
}
