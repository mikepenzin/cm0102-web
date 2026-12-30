// Create club, a tab of Squad Hub on an open data set (docs/features/ideas/create-your-own-club/README.md; features.js 'own-club',
// Club Legends first): a league, the club whose place the new one takes, a style, the details, and a squad of made players, each of
// which can be made again or changed in his form. In the list: the clubs, or the made squad. Beside it: the four steps (the owner's
// order, 7 December 2026), or a player's form, which the page draws (web/editor.js).
import { Component, ElementRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { Loading } from '../loading';
import { Badge, Locked } from '../early';
import { Account, PAGE } from '../page';
import { language, t, tn } from '../texts';
import { HubPanel } from './beside';
import { Hub } from './hub';
import { OwnClub, type Step, type Style } from './own-club';
import { OwnDetails } from './own-details';
import { OwnSteps } from './own-steps';
import { OwnStyle, styleName } from './own-style';
import { Place } from './place';
import type { ListedPlayer, OpenFile } from './types';
import type { SetModel } from './player-types';
import { reason } from '/hub.js';
import { ageAt, leagueClubs, mixedBasis, whyNot } from '/ownclub.js';

interface LeagueClub { id: number; name: string; nation: number; division: number; league: string; reputation: number }

@Component({
  selector: 'hub-ownclub',
  imports: [Badge, HubPanel, Loading, Locked, OwnDetails, OwnSteps, OwnStyle],
  providers: [Place],
  styles: ':host { display: contents; }',
  template: `
    @if (locked()) { <cm-locked feature="own-club" /> }
    @else {
      @if (own.made(); as made) {
        <!-- A phone shows this list, not the panel, once the squad is made: its steps are here too (index.html shows them on a phone only). -->
        <own-steps [own]="own" at="squad" list />
        <div class="row oc-tools"><button type="button" id="oc-again-all" (click)="own.allAgain(); part.closePlayer(); top()">{{ t('Make the whole squad again') }}</button></div>
        <p class="small"><span data-raw>{{ club()?.name }}</span> · {{ styleName(own.style()) }} · {{ t('{n} players', { n: made.rows.length + others().length }) }}. {{ t('Pick a player to change him, or ↻ to make him again.') }}</p>
        @if (others().length) {
          <!-- Whoever else is at the club: made with Create player or Add a player, or moved there. No ↻: the page did not make them. -->
          <h4 class="small">{{ t('The players you put there') }}</h4>
          <div class="oc-list" id="oc-others">
            @for (x of others(); track x.p.row) {
              <button type="button" class="ed-row" [attr.data-row]="x.p.row" (click)="open(x.p.row)"><b data-raw>{{ x.p.name }}</b>
                <span><span data-raw>{{ x.p.pos }}</span> · {{ x.age }} · <span data-raw>{{ x.p.nation }}</span></span><i>{{ x.p.ca }}/{{ x.p.pa }}</i></button>
            }
          </div>
          <h4 class="small">{{ t('The players the page made') }}</h4>
        }
        <div class="oc-list">
          @for (x of squad(); track x.p.row) {
            <div class="oc-squad-row"><button type="button" class="ed-row" [attr.data-row]="x.p.row" (click)="open(x.p.row)"><b data-raw>{{ x.p.name }}</b>
              <span><span data-raw>{{ x.p.pos }}</span> · {{ x.age }} · <span data-raw>{{ x.p.nation }}</span></span><i>{{ x.p.ca }}/{{ x.p.pa }}</i></button>
              <button type="button" class="oc-again" [attr.data-oc-again]="x.k" [title]="t('Make him again')" [attr.aria-label]="t('Make him again')" (click)="again(x.k)"><span data-raw>↻</span></button></div>
          }
        </div>
      }
      @else if (layout()) { <p class="small" id="oc-layout">{{ layout() }}</p> }
      @else if (keys() === null) { <p class="small bad">{{ t("Create club cannot read the game's program (cm0102.exe), which names the clubs it must not replace.") }}</p> }
      @else if (keys() === undefined) { <cm-loading>{{ t('Reading the clubs…') }}</cm-loading> }
      @else if (!nations().length) { <p class="small">{{ t('This data set has no club in a league.') }}</p> }
      @else {
        <div class="oc-pick"><select id="oc-nation" [attr.aria-label]="t('Nation')" (change)="own.nation.set(number($event))">
            @for (n of nations(); track n.id) { <option [value]="n.id" [selected]="n.id === nation()" data-raw>{{ n.name }}</option> }</select>
          <select id="oc-league" [attr.aria-label]="t('League')" (change)="own.division.set(number($event))">
            @for (l of leagues(); track l[0]) { <option [value]="l[0]" [selected]="l[0] === division()" data-raw>{{ l[1] }}</option> }</select></div>
        <p class="small">{{ t('Pick the club whose place your club takes.') }}</p>
        <div class="oc-list">
          @for (c of clubs(); track c.id) { <button type="button" class="ed-row" [class.on]="c.id === own.club()" [attr.data-oc-club]="c.id" [disabled]="c.off" (click)="own.pick(c.id)"><b data-raw>{{ c.name }}</b><span>{{ c.line }}</span></button> }
        </div>
      }
      @if (!hub.form()) {
        <hub-panel [covers]="own.covers()">
          <div class="ed-title">
            @if (!layout()) { @switch (step()) {
              @case ('club') { <button class="link ed-back" type="button" data-oc-back="list" (click)="own.covers.set(false)">{{ t('← Clubs') }}</button> }
              @case ('style') { <button class="link ed-back" type="button" data-oc-back="club" (click)="own.to('club')">{{ t('← Club') }}</button> }
              @case ('details') { <button class="link ed-back" type="button" data-oc-back="style" (click)="own.to('style')">{{ t('← Style') }}</button> }
              @case ('squad') { <button class="link ed-back" type="button" data-oc-back="details" (click)="own.to('details')">{{ t('← Details') }}</button> }
            } }
            <div class="ed-name oc-head"><div class="oc-head-text"><h3>{{ title() }}</h3><cm-badge feature="own-club" /></div>
              @if (action(); as a) { <button class="primary" type="button" [id]="a.id" (click)="a.go()">{{ a.text }}</button> }</div>
          </div>
          @if (!layout()) {
            <own-steps [own]="own" [at]="step()" />
            @switch (step()) {
              @case ('club') {
                <section><p>{{ t('Your club takes the place of a club of the league you choose: its place in the league, its nation and its fixtures. You choose a style, make the club (name, ground, kits), and the page makes a squad of new players for it. Save, then start a new game on this data set.') }}</p>
                @if (club(); as c) {
                  <h4 data-raw>{{ c.name }}</h4>
                  <p class="small"><span data-raw>{{ c.league }}</span> · {{ t('Reputation {reputation} · {n} players', { reputation: big(c.reputation), n: c.squad.length }) }}@if (c.stadium) { · <span data-raw>{{ c.stadium.name }}</span> ({{ big(c.stadium.capacity) }}) }</p>
                  <p class="small">@if (own.made(); as made) {{{ t('{club} takes the place of {old} in this data set, with {n} new players.', { club: c.name, old: made.replaced, n: made.rows.length }) }}}
                    @else {{{ t("Its {n} players become free agents: other clubs can sign them. The game's own data stays as it is; only this data set changes.", { n: c.squad.length - staying() }) }} @if (staying(); as n) { <b id="oc-stay">{{ tn(n, { one: 'The {n} player you created stays in your club.', other: 'The {n} players you created stay in your club.' }) }}</b> }}</p>
                  @if (mixed()) { <p class="small bad">{{ mixed() }}</p> }
                } @else { <p class="small">{{ t('Pick a club in the list.') }}</p> }
                <p class="small">{{ t('Some clubs cannot be replaced: the game looks for them by name.') }}</p></section>
              }
              @case ('style') { <own-style [own]="own" [model]="model" /> }
              @case ('details') { <own-details [own]="own" [model]="model" /> }
              @case ('squad') {
                <section><p>{{ t('{club} takes the place of {old} in this data set, with {n} new players.', { club: club()?.name, old: own.made()?.replaced, n: own.made()?.rows?.length }) }}</p>
                <p class="small">{{ t('Pick a player to change him, or ↻ to make him again. Save the data set to keep the club, then Saved games, Databases, Use, and start a new game.') }}</p>
                <p class="small">{{ t('In the game, its Squad screen shows the first team: whoever is not there is in the Reserves.') }}</p></section>
              }
            }
          }
        </hub-panel>
      }
    }
  `,
})
export class HubOwnClub {
  protected readonly t = t;
  protected readonly tn = tn;
  protected readonly styleName = (k: Style): string => styleName(k);
  protected readonly hub = inject(Hub);
  protected readonly part = this.hub.part;
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly account = inject(Account);
  private readonly file: OpenFile = this.hub.open();       // the tab lives within one open file
  protected readonly model = this.file.model as SetModel;
  protected readonly own = OwnClub.of(this.file, this.part, inject(PAGE).log);
  protected readonly locked = computed(() => this.account.access('own-club').state === 'locked');
  // A layout the page does not know (dataset.js): one line in place of the clubs, and nothing is written.
  private readonly problem = this.model.layoutProblem();
  protected readonly layout = computed(() => { language(); return this.problem ? String(reason(this.problem)) : ''; });

  // ---- The clubs ----

  // The names of the clubs the game looks for; undefined: not read yet, null: they cannot be.
  protected readonly keys = signal<ReadonlySet<string> | null | undefined>(undefined);
  private readonly all = computed(() => leagueClubs(this.model) as LeagueClub[]);
  protected readonly nations = computed(() => [...new Set(this.all().map((c) => c.nation))].map((id) => ({ id, name: this.model.nationName(id) })).filter((n) => n.name).sort((a, b) => a.name.localeCompare(b.name)));
  protected readonly nation = computed(() => (this.nations().find((n) => n.id === this.own.nation()) ?? this.nations().find((n) => n.name === 'England') ?? this.nations()[0])?.id);
  protected readonly leagues = computed(() => [...new Map(this.all().filter((c) => c.nation === this.nation()).map((c) => [c.division, c.league]))].sort((a, b) => a[1].localeCompare(b[1])));
  protected readonly division = computed(() => (this.leagues().find(([d]) => d === this.own.division()) ?? this.leagues()[0])?.[0]);
  protected readonly clubs = computed(() => {
    language(); this.hub.changes();
    const keys = this.keys();
    return this.all().filter((c) => c.nation === this.nation() && c.division === this.division()).map((c) => {
      const why = whyNot(this.model, c.id, keys);
      return { id: c.id, name: c.name, off: why !== null, line: why === 'key' ? t('The game itself looks for this club: it cannot be replaced') : why ? String(reason(why))
        : t('Reputation {reputation} · {n} players', { reputation: this.big(c.reputation), n: this.model.club(c.id)!.squad.length }) };
    });
  });

  // ---- The steps ----

  protected readonly step = computed<Step>(() => (this.own.reachable(this.own.step()) ? this.own.step() : 'club'));
  // The club picked, as the data set has it now.
  protected readonly club = computed(() => { this.hub.changes(); const id = this.own.club(); return id === null ? null : { ...this.model.club(id)! }; });
  protected readonly title = computed(() => {
    const step = this.layout() ? 'club' : this.step();
    return step === 'style' ? t('Club style') : step === 'details' ? t('Your club') : step === 'squad' ? t('Your squad') : t('Create your own club');
  });
  protected readonly action = computed(() => {
    const step = this.step();
    if (this.layout() || step === 'squad' || !this.club()) return null;
    if (step === 'details') return { id: 'oc-make', text: this.own.made() ? t('Apply the details') : t('Make the squad'), go: () => this.make() };
    return step === 'club' ? { id: 'oc-next', text: t('Next: the style'), go: () => this.own.to('style') } : { id: 'oc-next', text: t('Next: the details'), go: () => this.own.to('details') };
  });
  // A division of clubs of many nations: no league fixtures there, and what the squad is fitted to (web/ownclub.js).
  protected readonly mixed = computed(() => {
    const c = this.club(), basis = c && mixedBasis(this.model, c.id);
    if (!basis) return '';
    const vars = { league: c.league, nation: this.model.nationName(c.nation) };
    const fit = basis === 'nation-in-division' ? t('Its squad is made to fit the clubs of {nation} in it.', vars)
      : basis === 'nation' ? t('{league} has no other club of {nation} with players: its squad is made to fit the clubs of {nation} in the game.', vars)
        : t('{nation} has no other club with players in the game: its squad is made to fit the whole of {league}.', vars);
    return `${t("{league} gathers clubs of many nations and is not one of the game's leagues: a club made here plays in no league fixtures.", vars)} ${fit}`;
  });

  // ---- The squad ----

  protected readonly squad = computed(() => {
    this.hub.changes();
    const by = new Map(this.model.players().map((p) => [p.row, p]));
    return (this.own.made()?.rows ?? []).map((row, k) => ({ k, p: by.get(row) })).filter((x): x is { k: number; p: ListedPlayer } => Boolean(x.p)).map((x) => ({ ...x, age: ageAt(this.model, x.p.row) ?? '' }));
  });

  // The others at the made club: those the player put there, whom the list would otherwise not have (a player's report, 19 December 2026).
  protected readonly others = computed(() => {
    const club = this.club(), rows = this.own.made()?.rows;
    if (!club || !rows) return [];
    const own = new Set(rows), by = new Map(this.model.players().map((p) => [p.row, p]));
    return club.squad.filter((r) => !own.has(r)).map((r) => by.get(r)).filter((p): p is ListedPlayer => Boolean(p)).map((p) => ({ p, age: ageAt(this.model, p.row) ?? '' }));
  });
  // How many of the picked club's players stay when it is made new: those the person created.
  protected readonly staying = computed(() => { this.hub.changes(); const id = this.own.club(); return id === null ? 0 : this.model.createdAt(id).length; });

  constructor() {
    this.own.shown();
    inject(Place).rows();
    effect(() => {
      if (this.locked() || this.problem || untracked(this.keys)) return;
      void this.part.keyClubs().then((keys) => this.keys.set(keys));
    });
  }

  protected number(e: Event): number { return Number((e.target as HTMLSelectElement).value); }
  protected big(n: number): string { return n.toLocaleString(language()); }

  private make(): void { const keys = this.keys(); if (keys && this.own.make(keys)) this.top(); }

  // A player's form: its link leads back to the squad, and one the page made can be made again there too.
  protected open(row: number): void {
    const k = this.own.made()!.rows.indexOf(row);
    this.part.showPlayer(row, { beside: true, back: { text: () => t('← Squad'), go: () => { this.own.to('squad'); this.part.closePlayer(); } }, again: k < 0 ? null : () => this.again(k) });
  }
  // Made again, he is another one: his form, when it shows, opens anew.
  protected again(k: number): void {
    const row = this.own.made()!.rows[k]!;
    this.own.again(k);
    if (this.part.player() === row) this.open(row);
  }

  // The squad from its top, not where the clubs' list was (a computer scrolls the list, a phone the column).
  protected top(): void {
    const box = this.el.parentElement;
    if (box) box.scrollTop = 0;
    this.el.firstElementChild?.scrollIntoView({ block: 'nearest' });
  }
}
