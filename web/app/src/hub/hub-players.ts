// Players, the first tab of Squad Hub: the players of the open save or data set by name or club, by nationality (features.js
// 'nationality'), and by league and club ('league-club'). A player chosen shows his form beside the list, which the page still
// draws (web/editor.js); so does Add a player, in a data set.
import { Component, DestroyRef, WritableSignal, computed, effect, inject, linkedSignal, signal } from '@angular/core';
import { Badge, Locked } from '../early';
import { Account } from '../page';
import { t } from '../texts';
import { Hub } from './hub';
import { Place } from './place';
import type { OpenFile } from './types';
import { playerName } from '/hub.js';

const PAUSE = 120;                                       // ms after the last letter
const BEST = 80, ALL = 5000;                             // the rows: the best of a search, or everyone of a league or club
const PART = 200, ROW = 40;                             // rows drawn in one go, so that the page never stands still; a row's least height

interface Asked { text: string; nation: string; league: string; club: string }
// What was asked of the open file, for the way back from another tab; it goes with the file.
const kept = new WeakMap<OpenFile, WritableSignal<Asked>>();

@Component({
  selector: 'hub-players',
  imports: [Badge, Locked],
  providers: [Place],
  styles: ':host { display: contents; }',
  template: `
    <div class="ed-search"><input id="editor-search" type="search" [placeholder]="t('Search a player or a club')" [attr.aria-label]="t('Search a player or a club')" autocomplete="off" spellcheck="false" [value]="first" (input)="type($event)">
      @if (set) { <button id="editor-add" [attr.data-gate]="madeNew ? 'own-club' : null" type="button" (click)="hub.part.showPlayer(null, { beside: true })">{{ t('Add a player') }}</button> }</div>
    @if (nationOpen() || leagueOpen()) {
      <div class="ed-filters">
        @if (nationOpen()) {
          <select id="editor-nation" [attr.aria-label]="t('Nationality')" (change)="ask({ nation: value($event) })"><option value="">{{ t('Any nationality') }}</option>
            @for (n of nations(); track n) { <option [value]="n" [selected]="n === asked().nation" data-raw>{{ n }}</option> }</select>
        }
        @if (leagueOpen()) {
          <select id="editor-league" [attr.aria-label]="t('League')" (change)="league(value($event))"><option value="">{{ t('Any league') }}</option>
            @for (n of leagues(); track n) { <option [value]="n" [selected]="n === asked().league" data-raw>{{ n }}</option> }</select>
          <select id="editor-club" [attr.aria-label]="t('Club')" (change)="ask({ club: value($event) })"><option value="">{{ t('Any club') }}</option>
            @for (c of clubs(); track c.id) { <option [value]="c.id" [selected]="'' + c.id === asked().club" data-raw>{{ c.name }}</option> }</select>
        }<span id="editor-league-badge">@if (leagueOpen()) {<cm-badge feature="league-club" />}</span></div>
    }
    @if (!leagueOpen()) { <div id="editor-league-locked" data-gate="league-club" class="small"><cm-locked feature="league-club" /></div> }
    <div id="editor-results">
      @for (x of drawn(); track x.row) {
        <button type="button" class="ed-row" [class.edited]="hub.isChanged(x.row)" [class.on]="hub.player() === x.row" [attr.data-row]="x.row" (click)="hub.part.showPlayer(x.row, { beside: true })"><b data-raw>{{ name(x) }}</b><span>@if (x.club) {<bdi data-raw>{{ x.club }}</bdi>} @else {{{ t('No club') }}} · <bdi data-raw>{{ x.pos }}</bdi> · {{ x.born || '' }}</span><i>{{ x.ca }}/{{ x.pa }}</i></button>
      } @empty { <p class="small">{{ t('No player of that name.') }}</p> }
    </div>`,
})
export class HubPlayers {
  protected readonly t = t;
  protected readonly name = playerName;
  protected readonly hub = inject(Hub);
  private readonly account = inject(Account);
  private readonly file = this.hub.open();                 // the tab lives within one open file
  protected readonly set = this.file.kind === 'set';
  // A new player in a data set of format 2 (the Update Team's) comes with Create club (hub-player.ts no()).
  protected readonly madeNew = this.set && (this.file.model as { format?: number }).format === 2;
  protected readonly asked = kept.get(this.file) ?? signal<Asked>({ text: '', nation: '', league: '', club: '' });
  protected readonly first = this.asked().text;
  protected readonly nationOpen = computed(() => this.account.access('nationality').state !== 'locked');
  protected readonly leagueOpen = computed(() => this.account.access('league-club').state !== 'locked');
  // As they were when the tab opened: a player written anew does not take his nation out of the list.
  protected readonly nations = computed(() => this.file.model.nationNames());
  protected readonly leagues = computed(() => this.file.model.leagueNames());
  protected readonly clubs = computed(() => this.file.model.clubsOf(this.asked().league));
  protected readonly found = computed(() => {
    this.hub.changes();
    const { text, nation, league, club } = this.asked();
    const more = this.leagueOpen() ? { league, club } : {};
    return this.file.model.search(text, more.league || more.club ? ALL : BEST, this.nationOpen() ? nation : '', more);
  });
  // The first rows at once, the rest part by part; back from another tab, as many at once as the way to where the player was.
  private readonly place = inject(Place);
  private back = Math.ceil(this.place.furthest() / ROW);
  private readonly count = linkedSignal({ source: this.asked, computation: () => { const n = this.back + PART; this.back = 0; return n; } });
  protected readonly drawn = computed(() => { const all = this.found(), n = this.count(); return n < all.length ? all.slice(0, n) : all; });
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    kept.set(this.file, this.asked);
    this.place.rows();
    let next: ReturnType<typeof setTimeout> | undefined;
    effect(() => {
      clearTimeout(next);
      if (this.count() < this.found().length) next = setTimeout(() => this.count.update((n) => n + PART));
    });
    inject(DestroyRef).onDestroy(() => { clearTimeout(this.timer); clearTimeout(next); });
  }

  protected value(e: Event): string { return (e.target as HTMLSelectElement).value; }
  protected type(e: Event): void {
    const text = (e.target as HTMLInputElement).value;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.ask({ text }), PAUSE);
  }
  protected ask(change: Partial<Asked>): void { this.asked.update((a) => ({ ...a, ...change })); }
  // The club chosen stays if it plays in the league.
  protected league(league: string): void {
    const { club } = this.asked();
    this.ask({ league, club: this.file.model.clubsOf(league).some((c) => String(c.id) === club) ? club : '' });
  }
}
