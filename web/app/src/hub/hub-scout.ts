// The Scout, a tab of Squad Hub (web/README.md, "The Scout"): the open save's players by age, position, potential, ability and
// attributes, the best first. A player found shows his form beside the list, which the page still draws (web/editor.js). A free
// player sees the first three; the stars (Scout to shortlist) and the eyes (Scout a player) are part of Membership too.
import { Component, computed, effect, inject } from '@angular/core';
import { Loading } from '../loading';
import { Badge, Locked } from '../early';
import { Account, PAGE } from '../page';
import { language, t, tn } from '../texts';
import { Form } from './fields';
import { Hub } from './hub';
import { Place } from './place';
import { ScoutFilters } from './scout-filters';
import { ScoutSearch, type Row } from './scout-search';
import { playerName } from '/hub.js';
import { attributeNames, moneyText } from '/playerwords.js';
import { saveLink } from '/saves.js';
import { freeCut, sheetFile } from '/scout.js';

const SHEET = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

@Component({
  selector: 'hub-scout',
  imports: [Badge, Loading, Locked, ScoutFilters],
  providers: [Form, Place, ScoutSearch],
  styles: ':host { display: contents; }',
  template: `<scout-filters />
    <div id="scout-results">
      @if (cut(); as c) {
        @if (c.rows.length) {
          @if (exportOpen()) { <div class="scout-export"><button id="scout-export" type="button" (click)="save()">{{ t('Export to a spreadsheet') }}</button><cm-badge feature="scout-export" /></div> }
          @else { <div class="scout-export" id="scout-export-locked" data-gate="scout-export"><span>{{ t('Export to a spreadsheet') }}</span><cm-locked feature="scout-export" /></div> }
        }
        @if (locked(); as feature) { <cm-locked [feature]="feature" /> }
        @for (x of c.rows; track x.row) {
          <div class="scout-item"><button type="button" class="ed-row" [class.on]="hub.player() === x.row" [attr.data-row]="x.row" (click)="hub.part.showPlayer(x.row, { beside: true })"><b data-raw>{{ name(x) }}</b>
            <span>{{ t('{age} years', { age: x.age }) }} · @if (x.club) { <bdi data-raw>{{ x.club }}</bdi> } @else { {{ t('No club') }} } · <bdi data-raw>{{ x.pos }}</bdi>@for (v of values(x); track v[0]) { · {{ v[0] }} {{ v[1] }} }@if (c.worth) { · {{ price(x) }} · <strong>{{ saves(x) }}</strong> }</span><i>{{ x.ca }}/{{ x.pa }}</i></button>
            @if (lists() && s.listOpen()) {
              <button type="button" class="sl-star" [attr.data-sl]="x.row" [attr.aria-pressed]="hub.listed(x.row)" [title]="starTitle(x.row)" [attr.aria-label]="starTitle(x.row)" (click)="star(x.row)">{{ hub.listed(x.row) ? '★' : '☆' }}</button>
            }
            @if (lists() && s.askOpen()) {
              @if (hub.canAsk(x.row)) {
                <button type="button" class="sr-eye" [attr.data-sr]="x.row" [attr.aria-pressed]="hub.asked(x.row)" [title]="eyeTitle(x.row)" [attr.aria-label]="eyeTitle(x.row)" (click)="ask(x.row)"><svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path
                  d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /><circle cx="12" cy="12" r="3" fill="currentColor" /></svg></button>
              } @else { <span class="sr-gap" aria-hidden="true"></span> }
            }
          </div>
        }
        @if (!c.total) { <p class="small">{{ t('No player matches these filters.') }}</p> }
        @else if (!member() && c.held) {
          @for (g of ghosts(c.held); track g) { <div class="scout-ghost" aria-hidden="true"></div> }
          <div class="scout-held"><p>{{ tn(c.held, { one: 'The Scout is part of Membership: {n} more player matches.', other: 'The Scout is part of Membership: {n} more players match.' }) }}</p>
            @if (invitation(); as words) { <button class="primary" id="scout-invite" type="button" (click)="part.invite()">{{ words }}</button> }</div>
        } @else if (c.held) { <p class="small">{{ tn(c.held, { one: 'And {n} more: narrow the filters to see them.', other: 'And {n} more: narrow the filters to see them.' }) }}</p> }
      } @else { <cm-loading>{{ t('Reading the players of this save…') }}</cm-loading> }
    </div>`,
})
export class HubScout {
  protected readonly t = t;
  protected readonly tn = tn;
  protected readonly name = playerName;
  private readonly account = inject(Account);
  protected readonly part = inject(PAGE).membership;
  protected readonly hub = inject(Hub);
  protected readonly s = inject(ScoutSearch);
  protected readonly member = computed(() => { this.account.me(); return this.part.member(); });
  protected readonly exportOpen = computed(() => this.account.access('scout-export').state !== 'locked');
  protected readonly lists = computed(() => this.s.managers().length > 0);
  // One locked line when a feature is early and the player is no Club Legend: the shortlist's, else the scouts'.
  protected readonly locked = computed(() => (!this.lists() ? null : ['shortlist', 'scout-request'].find((key) => { const a = this.account.access(key); return a.state === 'locked' && !a.hidden; }) ?? null));
  protected readonly cut = computed(() => {
    const f = this.s.found();
    if (!f) return null;
    const { rows, held } = freeCut(f, this.member() ? 'full' : 'free');
    return { rows: rows as Row[], held, total: f.total, worth: f.worth };
  });
  protected readonly invitation = computed(() => {
    this.account.me();
    switch (this.part.inviteKind()) {
      case 'signin': return t('Sign in');
      case 'member': return t('Become a member');
      case 'free': return t('Sign in with Google, free');
      case 'none': return null;                          // the account is not known: its window would be empty
    }
  });
  private readonly attributes = computed<Record<string, string>>(() => { language(); return attributeNames(); });

  constructor() {
    const place = inject(Place);
    effect(() => { if (this.cut()) place.rows(); });
  }

  protected ghosts(held: number): number[] { return Array.from({ length: Math.min(held, 5) }, (_, i) => i); }
  protected values(x: Row): [string, number][] { return Object.entries(x.values).map(([k, v]) => [this.attributes()[k] ?? k, v]); }
  protected price(x: Row): string {
    const value = pounds(x.value);
    return x.wage === null ? t('value {value}, wage not known', { value }) : t('value {value}, {wage} a week', { value, wage: pounds(x.wage) });
  }
  protected saves(x: Row): string {
    return x.saves >= 0 ? t('{amount} below the usual', { amount: pounds(x.saves) }) : t('{amount} above the usual', { amount: pounds(-x.saves) });
  }
  protected starTitle(row: number): string { return this.hub.listed(row) ? t('On the shortlist: take him off') : t('Add to the shortlist'); }
  protected eyeTitle(row: number): string { return this.hub.asked(row) ? t('Scouting him: take the request back') : t('Ask the scouts to watch him'); }
  protected star(row: number): void { if (this.part.member()) this.hub.part.toggleListed(row); else this.part.invite(); }
  protected ask(row: number): void { if (this.part.member()) this.hub.part.toggleAsked(row); else this.part.invite(); }

  // The rows on the screen, with what each shows.
  protected async save(): Promise<void> {
    const c = this.cut();
    if (!c?.rows.length) return;
    const attrs = Object.keys(c.rows[0].values), names = this.attributes(), file = this.hub.save().name;
    const heads = [t('Name'), t('Age'), t('Club'), t('Position'), ...attrs.map((k) => names[k] ?? k),
      ...(c.worth ? [t('Value (£)'), t('Wage a week (£)'), t('Below the usual (£)')] : []), t('Ability'), t('Potential')];
    const sheet = await sheetFile([heads, ...c.rows.map((x) => [playerName(x), x.age, x.club, x.pos, ...attrs.map((k) => x.values[k]),
      ...(c.worth ? [x.value, x.wage, Math.round(x.saves)] : []), x.ca, x.pa])]);
    saveLink(new Blob([sheet], { type: SHEET }), `${file.replace(/\.sav$/i, '')} Scout.xlsx`);
  }
}

const pounds = (n: number): string => { language(); return moneyText(n); };
