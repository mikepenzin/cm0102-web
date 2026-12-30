// Clubs, a tab of Squad Hub (web/README.md, "Clubs"): any club of the open save, found by name, and what the game keeps of it
// beside the list (club.ts). Part of Membership, as the Scout's potential; features.js 'club-finances'.
import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { Badge, Locked } from '../early';
import { Account, PAGE } from '../page';
import { t } from '../texts';
import { HubClub } from './club';
import { Hub } from './hub';
import { fold } from '/hub.js';

const MEMBERS = ['finance.dat', 'stadium.dat', 'city.dat', 'colour.dat', 'nonplayer.dat'];

@Component({
  selector: 'hub-clubs',
  imports: [Badge, HubClub, Locked],
  styles: ':host { display: flex; flex-direction: column; gap: 8px; }',
  template: `
    @if (locked()) { <cm-locked feature="club-finances" /> }
    @else if (!member()) {
      <p class="small">{{ t("A member sees any club's finances here: its balance, its wage bill, and this year's and last year's money in and out, which the game shows for your own club only.") }}</p>
      <p><button type="button" id="clubs-invite" class="primary" (click)="part.invite()">{{ t('Become a member') }}</button></p>
    } @else if (state() === 'none') { <p class="small">{{ t('This save holds no club finances.') }}</p> }
    @else if (state() === 'there') {
      <p class="small">{{ t('Any club of this save: what the game keeps of it, and its finances, which the game shows for your own club only. Each value can be changed.') }}<cm-badge feature="club-finances" /></p>
      <input id="clubs-search" type="search" [placeholder]="t('Search a club')" [attr.aria-label]="t('Search a club')" autocomplete="off" spellcheck="false" (input)="typed.set($any($event.target).value)">
      <div id="clubs-results">
        @for (c of found(); track c[0]) { <button type="button" class="ed-row" [class.on]="c[0] === shown()" [attr.data-club]="c[0]" (click)="show(c[0])"><b data-raw>{{ c[1] }}</b></button> }
        @empty { @if (words().length) { <p class="small">{{ t('No club of that name.') }}</p> } }
      </div>
      <!-- A form of its own for each: what is typed for one club is never the next one's. -->
      @if (beside()) { @for (id of [shown()]; track id) { @if (id !== null) { <hub-club [id]="id" (left)="beside.set(false)" /> } } }
    }
  `,
})
export class HubClubs {
  protected readonly t = t;
  private readonly account = inject(Account);
  protected readonly part = inject(PAGE).membership;
  private readonly model = inject(Hub).save().model;       // the tab lives within one open file
  protected readonly locked = computed(() => this.account.access('club-finances').state === 'locked');
  protected readonly member = computed(() => { this.account.me(); return this.part.member(); });
  protected readonly state = signal<'reading' | 'none' | 'there'>('reading');

  protected readonly typed = signal('');
  protected readonly words = computed(() => fold(this.typed()).split(/\s+/).filter(Boolean));
  protected readonly found = computed<[number, string][]>(() => {
    const words = this.words();
    return words.length ? [...this.model.clubs].filter(([, n]) => words.every((w: string) => fold(n).includes(w))).sort((a, b) => a[1].localeCompare(b[1])).slice(0, 20) : [];
  });
  protected readonly shown = signal<number | null>(null);
  protected readonly beside = signal(false);

  constructor() {
    let asked = false, gone = false;
    inject(DestroyRef).onDestroy(() => { gone = true; });
    // Nothing more of the save is read for a player who does not have the tab.
    effect(() => {
      if (asked || this.locked() || !this.member()) return;
      asked = true;
      untracked(async () => {
        try { await this.model.file.load(MEMBERS); } catch { /* none: no figures */ }
        if (!gone) this.state.set(this.model.file.has('finance.dat') ? 'there' : 'none');
      });
    });
  }

  protected show(id: number): void { this.shown.set(id); this.beside.set(true); }
}
