// The Scout's search (web/scout.js does the finding): the filters as the player set them, and what they find in the open save.
import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Account } from '../page';
import { Form } from './fields';
import { Hub } from './hub';
import type { HubManager, ScoutIndex } from './types';
import { presetFilters, scout, scoutPrices } from '/scout.js';

export interface Filters {
  ageMin: string; ageMax: string; position: string; nation: string; paMin: string; caMin: string;
  order: '' | 'worth'; valueMax: string;                 // valueMax: plain digits
  attrs: { name: string; min: string }[];
}
export type TextFilter = Exclude<keyof Filters, 'attrs' | 'order'>;
export const NONE: Filters = { ageMin: '', ageMax: '', position: '', nation: '', paMin: '', caMin: '', order: '', valueMax: '', attrs: [0, 1, 2].map(() => ({ name: '', min: '' })) };

// Kept for the visit: from one save to the next, and after another tab.
export const kept = signal(NONE);
const PAUSE = 250;                                       // ms after the last change, so a number typed is one search

// value, wage and saves: with the order Value for money; wage null: no contract, so it is not known.
export interface Row { row: number; name: string; club: string; pos: string; age: number; ca: number; pa: number; values: Record<string, number>; value: number; wage: number | null; saves: number }
export interface Found { rows: Row[]; total: number; worth: boolean }

@Injectable()
export class ScoutSearch {
  private readonly account = inject(Account);
  private readonly hub = inject(Hub);
  private readonly form = inject(Form);
  readonly model = this.hub.save().model;                // the tab lives within one open file
  readonly filters = kept.asReadonly();
  private readonly asked = signal(kept());               // the filters of the search, a pause behind
  readonly managers = signal<HubManager[]>([]);          // the save's human managers with a Short List; none: no stars and no scouts
  readonly found = signal<Found | null>(null);           // null: the players are still being read
  readonly nationOpen = computed(() => this.open('nationality'));
  readonly listOpen = computed(() => this.open('shortlist'));
  readonly askOpen = computed(() => this.open('scout-request'));
  readonly worthOpen = computed(() => this.open('value-for-money'));
  readonly worth = computed(() => this.worthOpen() && this.filters().order === 'worth');
  private timer: ReturnType<typeof setTimeout> | undefined;
  private turn = 0;                                      // a search that waited counts only while it is the last one

  constructor() {
    inject(DestroyRef).onDestroy(() => { this.turn = -1; clearTimeout(this.timer); });
    effect(() => {
      const f = this.asked(), worth = this.worthOpen() && f.order === 'worth';
      const filters = { ...f, order: worth ? 'worth' : '', valueMax: worth ? f.valueMax : '', nation: this.nationOpen() ? f.nation : '', attrs: f.attrs.filter((a) => a.name) };
      this.account.me();
      this.hub.playersWritten();
      untracked(() => { void this.search(filters, worth); });
    });
  }

  private open(key: string): boolean { return this.account.access(key).state !== 'locked'; }

  // A change of the player's: the search follows after a pause.
  set(change: Partial<Filters>): void {
    kept.update((f) => ({ ...f, ...change }));
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.asked.set(kept()), PAUSE);
  }
  setAttribute(at: number, change: Partial<Filters['attrs'][number]>): void {
    this.set({ attrs: kept().attrs.map((a, i) => (i === at ? { ...a, ...change } : a)) });
  }
  // A preset's filters in place of the ones set, and the search at once.
  preset(name: string): void {
    const f = presetFilters(name);
    if (!f) return;
    this.set({ valueMax: '', ...f });
    clearTimeout(this.timer);
    this.asked.set(kept());
    this.form.drawn();
  }

  private async search(filters: object, worth: boolean): Promise<void> {
    if (this.turn < 0) return;
    const mine = ++this.turn, index: ScoutIndex | null = await this.hub.part.players();
    if (!index || mine !== this.turn) return;
    const managers = await this.hub.managers();
    if (mine !== this.turn) return;
    if (worth) {                                         // the values and wages are read when this order is first chosen
      await this.hub.part.more();
      if (mine !== this.turn) return;
      scoutPrices(index, this.model);
    }
    this.managers.set(managers);
    this.found.set({ ...(scout(index, filters) as { rows: Row[]; total: number }), worth });
    dispatchEvent(new Event('cm-scout'));                // a winner's use of the Scout (web/drawui.js counts it)
  }
}
