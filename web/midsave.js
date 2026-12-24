// The save the game is writing, for a browser without the vault (web/README.md, "Without the vault: the save being
// written"). There the page writes the whole user folder to IndexedDB every 15 seconds, when the settings change and when
// the page is hidden. With the game's Save Safely off the game first deletes the old save and then writes the new one
// under its name: a write of the folder in the middle of that took the old save out of the storage, or put a cut one in
// its place, and a tab that ended then had no save left (the real engine, 24 December 2026).
// So while the game saves, the folder's write leaves out the saves the game has opened to write, and the stored ones that
// no file has: the storage keeps them as they were. Every other file goes as always, and nothing waits for the save to end:
// an engine that stops in the middle of one, whose flag then stays up, holds back only what it had in hand. Saves that
// the page writes or removes (an upload, a cloud download, Delete) are not the game's: they go at once.

// Whether an open of a file (its flags, as Emscripten's FS.open gets them) can write it.
export const opensToWrite = (flags) => (typeof flags === 'string' ? /[wa+]/.test(flags) : (flags & 3) !== 0);
// Whether the game is in the middle of a save (host/web.c rt_web_saving: from the start of save_game_data to its end). It
// stays so when the engine stops in one. An engine that cannot answer any more: yes, so nothing stored goes by itself.
export function engineSaves() { try { return Boolean(globalThis.Module?._rt_web_saving?.()); } catch { return true; } }

const isSave = (path) => typeof path === 'string' && /\.sav$/i.test(path);

// saving(): engineSaves (a test can give another).
export function createMidSave({ saving = () => false } = {}) {
  const writing = new Set(), removed = new Set();
  return {
    // A file opened, by the game or by the page (which then says pageWrote).
    opened(path, flags) { if (isSave(path) && opensToWrite(flags) && saving()) { writing.add(path); removed.delete(path); } },
    pageWrote(path) { writing.delete(path); },
    pageRemoved(path) { if (saving()) { writing.delete(path); removed.add(path); } },
    // Whether the storage keeps what it has of path. here: the folder has a file of that name.
    holds(path, here) {
      if (!saving()) { writing.clear(); removed.clear(); return false; }
      return isSave(path) && !removed.has(path) && (writing.has(path) || !here);
    },
  };
}

// The page's one (loader.js sets it, for saves.js and account.js to tell of their own writes).
let current = null;
export const useMidSave = (m) => { current = m; };
export const pageWrote = (path) => current?.pageWrote(path);
export const pageRemoved = (path) => current?.pageRemoved(path);
