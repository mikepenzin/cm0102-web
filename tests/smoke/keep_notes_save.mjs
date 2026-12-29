// The notes on staff in a save, as JSON, over the page's own reader of saves (web/savedit.js): keep_notes_run.py and
// note_typing_check.mjs. notes.dat (Notes::save_notes 0x794f00): 16 managers, two lists each; a count, then its records (0x114 bytes
// for a note on a person: the staff id at 0, the text at 4, the reason at 0x113; 0x10c for the second list).
//   node keep_notes_save.mjs <save>
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { SaveFile } from '../../web/savedit.js';

export function readNotes(bytes) {
  const b = new SaveFile(bytes).read('notes.dat'), dv = new DataView(b.buffer, b.byteOffset, b.byteLength), out = [];
  for (let list = 0, o = 0; list < 32; list++) {
    const n = dv.getInt32(o, true);
    o += 4;
    for (let i = 0; i < n; i++, o += list % 2 ? 0x10c : 0x114) {
      if (list % 2 === 0) out.push({ manager: list / 2, staff: dv.getInt32(o, true),
        text: Buffer.from(b.subarray(o + 4, b.indexOf(0, o + 4))).toString('latin1'), reason: b[o + 0x113] });
    }
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) console.log(JSON.stringify(readNotes(new Uint8Array(readFileSync(process.argv[2])))));
