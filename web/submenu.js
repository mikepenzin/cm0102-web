// A tap on an item of the game's menus that has a submenu (the small arrow). The game opens a submenu when the pointer has
// rested on its item for 300 ms, and any press of the left button while a menu is open closes the menu, on such an item too
// (Display 0x560c30: the rest 0x560f56..0x560fab, the press 0x560fe2..0x56102d). A finger rests nowhere, so a tap closed the
// menu. touch.js asks here, at the lift of a tap: over such an item it sends no press, and the game opens the submenu itself.
// The page reads the engine's memory (as managerstatus.js); nothing is written. Addresses: cm0102.exe 3.9.68.
//
// DISPLAY: the Display that the input poll 0x55f620 gets, the one of player slot 0: the host's loop polls for slot 0 only
// (0x7fcbf2..0x7fcc14), and a guest's loop sets the slot to 0 (0x7fdc8f). Its fields: docs/research/2026-10-13-input-inventory.md, 3 and 4.
const DISPLAY = 0xb74c4c, MENU_MODE = 1, AREA = 0xbf1, WIDGET = 0x18c, WIDGETS = 0xba95e, ORDER = 0x12e9a2, ORDERED = 0x12f4f6, MOST_AREAS = 250;

// The game's pointer for a place of the page, as SDL works it out: whole CSS pixels from the whole pixel of the canvas's box, then a
// whole pixel of SDL's window (the canvas as laid out, without touch.js's zoom), then scaled to the picture. On a phone one such
// pixel is two of the picture's, so a finer place could be the next item's.
export function pointerAt(canvas, picture, clientX, clientY) {
  const r = canvas.getBoundingClientRect(), w = canvas.clientWidth, h = canvas.clientHeight;
  if (!(r.width > 0 && r.height > 0 && w > 0 && h > 0)) return null;
  const scaled = (at, start, size, shown, whole) => Math.floor(Math.trunc((Math.trunc(at) - Math.trunc(start)) * size / shown) / size * whole);
  return { x: scaled(clientX, r.left, w, r.width, picture.w), y: scaled(clientY, r.top, h, r.height, picture.h) };
}

// Whether a menu is open and the item at this place of the picture only opens a submenu. The walk is the game's (0x560c67..0x560ea1):
// the rows in view of each open menu, in the areas' order; the last one under the pointer counts. An item with an action of its own
// (+0x08; none is known) stays a click.
export function submenuAt(at, memory = globalThis.wasmMemory) {
  try {
    const v = new DataView(memory.buffer), u32 = (a) => v.getUint32(a, true), s16 = (a) => v.getInt16(a, true), d = u32(DISPLAY);
    if (!at || !d || u32(d) !== MENU_MODE) return false;
    let found = false;
    for (let k = 0; k < Math.min(MOST_AREAS, s16(d + ORDERED)); k++) {
      const a = d + s16(d + ORDER + 2 * k) * AREA;
      if (!u32(a + 0xbed) || s16(a + 0x212) === -1) continue;             // closed, or no menu
      const first = s16(a + 0xb7a), line = (w) => v.getInt32(w + 0x24, true), widget = (i) => d + WIDGETS + s16(a + 0x216 + 2 * i) * WIDGET;
      for (let i = first; i < s16(a + 0xb78) && s16(a + 0x216 + 2 * i) !== -1; i++) {
        const w = widget(i);
        if (line(w) - line(widget(first)) > v.getUint8(a + 0xbb0) - 1) break;       // below the rows in view
        if (!(u32(w + 0x0c) & 2) || at.x < v.getInt32(w + 0x10, true) || at.x > v.getInt32(w + 0x18, true) || at.y < v.getInt32(w + 0x14, true) || at.y > v.getInt32(w + 0x1c, true)) continue;
        found = s16(w + 0x7c) !== -1 && u32(w + 0x08) === 0;
      }
    }
    return found;
  } catch { return false; }                                              // no engine yet, or let go: a click as ever
}
