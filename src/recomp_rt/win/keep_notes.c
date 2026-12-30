/* Keep notes when a player joins (option keep_notes, off by default; docs/research/2026-12-30-manager-notes.md).
 *
 * TRANSFER_MANAGER::move_player_to_club 0x8c9720, for a completed transfer, calls Notes::remove_note 0x795660 (at
 * 0x8c97a4) with the new club's manager and the player: his note on the player goes. With the option on that one call
 * leaves the note. Every other call removes as before: Delete on the note's screen (0x796f2c) and an edited note, which is
 * removed and added again (0x7956df, 0x79571f).
 *
 * A loan does not come here: 0x8c2180 tests the offer's loan byte (+0x1f, 0x8c23e6) and signs it with 0x4d01e0 (0x8c2684), so
 * the note stays whole, option on or off.
 *
 * The reason Transfer Prospect (2) is not one for a player of your own club: the note's screen does not offer it there
 * (notes_is_reason_valid_for_staff 0x796100, its case 2 at 0x79612f). So a kept note with it gets the reason None, and its reminder,
 * if it has one, still comes and names no reason. A note with no text and no reason but that one said only "buy him": it goes,
 * as in the original.
 *
 * The runtime reads the return address, so no code of the game changes; with the option off nothing is read or written. */
#include "win.h"
#include "options.h"

#include <stdio.h>

#define AFTER_JOINED 0x8c97a9u   /* the return address of the call in move_player_to_club */
#define FIND_NOTE 0x795750u      /* Notes::find_note, thiscall (manager, player): the note or 0 */
#define NOTE_TEXT 4u             /* the note record (0x114 bytes): its text (copied at 0x79545f) */
#define NOTE_REASON 0x113u       /* and its reason (0x795485) */
#define REASON_TRANSFER_PROSPECT 2u

void o_00795660(void);

/* 1 when the note stays. */
static int note_stays(uint32_t notes, uint32_t manager, uint32_t player)
{
    Cpu saved = cpu;
    uint32_t args[2] = {manager, player};
    cpu.ecx = notes;
    uint32_t note = rt_callback(FIND_NOTE, 2, args);
    if (rt_unwinding) return 0;
    cpu = saved;
    if (!note) return 0;
    if (g_mem[note + NOTE_REASON] == REASON_TRANSFER_PROSPECT) {
        if (!g_mem[note + NOTE_TEXT]) return 0;
        g_mem[note + NOTE_REASON] = 0;
    }
    fprintf(stderr, "recomp: note on staff %u kept, the player joined\n", rd32(g_mem, player));
    return 1;
}

RT_WRAP(00795660, keep_notes_remove)
{
    if (rd32(g_mem, cpu.esp) == AFTER_JOINED && options_bool(OPT_KEEP_NOTES) &&
        note_stays(cpu.ecx, rd32(g_mem, cpu.esp + 4), rd32(g_mem, cpu.esp + 8))) {
        rt_ret_stdcall(0, 2);
        return;
    }
    o_00795660();
}
