// What is open in Squad Hub, as signals: a template that calls these is drawn again when it changes. Everything else is
// page.hub itself (types.ts). A tab lives within one open file, so file() stays the same as long as it is there.
import { Injectable, inject, signal } from '@angular/core';
import { PAGE } from '../page';
import type { PlayerForm } from './player-types';
import type { HubManager, HubPart, OpenFile, SaveGame, Told } from './types';

@Injectable({ providedIn: 'root' })
export class Hub {
  readonly part: HubPart = inject(PAGE).hub;
  private readonly told = { file: signal(0), changes: signal(0), managers: signal(0), players: signal(0), player: signal(0), clubs: signal(0), said: signal(0) };

  constructor() {
    this.part.on((what: Told) => this.told[what].update((n) => n + 1));
  }

  file(): OpenFile | null { this.told.file(); return this.part.file(); }

  // The open file, for a tab, which is never without one.
  open(): OpenFile {
    const f = this.file();
    if (!f) throw new Error('nothing is open in Squad Hub');
    return f;
  }

  // The open save; an error where none is, which a tab of a save never meets.
  save(): { name: string; model: SaveGame } {
    const f = this.file();
    if (f?.kind !== 'save') throw new Error('no saved game is open in Squad Hub');
    return f;
  }

  changes(): number { this.told.changes(); return this.part.changes(); }
  isChanged(key: string | number): boolean { this.told.changes(); return this.part.isChanged(key); }
  manager(): number | null { this.told.managers(); return this.part.manager(); }
  managers(): Promise<HubManager[]> { return this.part.managers(); }
  listed(row: number): boolean { this.told.managers(); return this.part.listed(row); }
  asked(row: number): boolean { this.told.managers(); return this.part.asked(row); }
  canAsk(row: number): boolean { this.told.managers(); return this.part.canAsk(row); }
  player(): number | null { this.told.player(); return this.part.player(); }
  form(): PlayerForm | null { this.told.player(); return this.part.form(); }
  playersWritten(): number { return this.told.players(); }                 // another number: a player was written
}
