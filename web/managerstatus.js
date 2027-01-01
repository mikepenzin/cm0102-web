// A restored network game waits at the game's Manager Status until its managers are taken back (docs/research/2026-12-30-host-reload.md).
// There the side bar has only Restart Game and Exit Game, and Finish is grey, with no word why. The page reads from the engine's memory
// (as visitend.js gameFacts) whether the host's game waits there, and onlineui.js says what to do. Addresses: cm0102.exe 3.9.68.
//
// STARTED: 1 once Finish was clicked (0x81ba8d). The same screen then opens from Game Options (0x76409b), with no Finish (0x8205d9..0x8205e2).
// TOP: the host's top screen; its first word is the function that builds it, setup_build_manager_status_screen 0x81ff10 (0x81fea6..0x81feb5).
// HUMANS: the human managers' object: +0 the records, +4 how many, +8 how many are computer controlled ("Not Playing"). Finish is live when
// +8 is 0 (0x8206a5) and no manager on holiday has a password (0x82034a, 0x82039e..0x8203b8, 0x8206ae). A record's flag of a holiday is
// at 0x9a01 (0x5fd2d2), its password at 0x9a6a (0x5fdec1). The managers are the last 16 rows of the staff (0x8201da..0x8201f1), in use when
// the byte at 0x5f is 1 (0x8201f8); the record's number is the row's place among the 16 (0x5fde94..0x5fde9d).
const TOP = 0xb74c32, MANAGER_STATUS = 0x81ff10, HUMANS = 0xb63c98, RECORD = 0xa6ef, HOLIDAY = 0x9a01, PASSWORD = 0x9a6a;
const STARTED = 0xdd7118, STAFF = 0xae23bc, STAFF_COUNT = 0xae2364, STAFF_ROW = 0x6e, IN_USE = 0x5f, PLACES = 16;

// How many managers keep Finish grey while the game shows Manager Status; 0: none, another screen, no game, or an engine let go.
export function managersToTakeBack(module, memory = globalThis.wasmMemory) {
  try {
    if (!module?._rt_web_in_game?.()) return 0;
    const v = new DataView(memory.buffer), u32 = (a) => v.getUint32(a, true), top = u32(TOP), humans = u32(HUMANS);
    if (!top || !humans || u32(top) !== MANAGER_STATUS || u32(STARTED)) return 0;
    const records = u32(humans), staff = u32(STAFF), count = u32(STAFF_COUNT), off = u32(humans + 8);
    if (off > PLACES) return 0;                        // not the object it should be
    let away = 0;
    for (let i = 0; i < Math.min(PLACES, u32(humans + 4)) && records && count >= PLACES; i++) {
      if (v.getUint8(staff + (count - PLACES + i) * STAFF_ROW + IN_USE) !== 1) continue;
      const r = records + i * RECORD;
      if (u32(r + HOLIDAY) && v.getUint8(r + PASSWORD)) away++;
    }
    return off + away;
  } catch { return 0; }
}

// Whether the host has taken a manager of their own: the host's channel is the first, its manager 0 until then (0x823395, 0x8233a9).
export function hostHasManager(memory = globalThis.wasmMemory) {
  try { return new DataView(memory.buffer).getUint32(0xb74c26, true) !== 0; } catch { return false; }
}

// A friend who joined has no managers of its own to read: its engine shows the screen the host sends. Its own top screen stays the game
// list 0x81f8d0 (run_network_client runs inside it, 0x81fe16); the host's widgets are in its Display: how many at +0x12e9a0 (0x55f9d0),
// each 396 bytes (0x55f9e1), the command at +0xba966, the text at +0xba9de. On Manager Status widget 9 is the server's address (the tab's
// own, net_web.c ADAPTER; the words before it are the game's language) and a row that can be taken has the command 0x18 (0x8203cf,
// 0x820495). The password box: the field 0x22 and Cancel 0x23 (0x822f77, 0x823002). A command is only its screen's own, so the box counts
// only after Manager Status (was: the answer before). The field is not active on a friend's screen until it is clicked (played, 31
// December 2026; the host's is).
const DISPLAY = 0xb74c4c, GAME_LIST = 0x81f8d0, WIDGETS = 0x12e9a0, WIDGET = 396, COMMAND = 0xba966, TEXT = 0xba9de, ADDRESS = '10.66.66.1';

// 'managers': Manager Status with a manager to take; 'password': its password box; '' for all else.
export function friendScreen(memory = globalThis.wasmMemory, was = '') {
  try {
    const v = new DataView(memory.buffer), u32 = (a) => v.getUint32(a, true), top = u32(TOP), display = u32(DISPLAY);
    if (!top || !display || u32(top) !== GAME_LIST) return '';
    const n = v.getInt16(display + WIDGETS, true), command = (i) => u32(display + i * WIDGET + COMMAND);
    if (n < 11 || n > 1200) return '';
    if (was && n <= 13 && command(9) === 0x22 && command(10) === 0x23) return 'password';
    const text = String.fromCharCode(...new Uint8Array(memory.buffer, display + 9 * WIDGET + TEXT, 80)).split('\0')[0];
    if (!text.endsWith(ADDRESS)) return '';
    for (let i = 10; i < n; i++) if (command(i) === 0x18) return 'managers';
    return '';
  } catch { return ''; }
}
