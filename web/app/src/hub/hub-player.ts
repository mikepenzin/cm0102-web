// A player's form in Squad Hub, in the panel beside the list: of a saved game in tabs, as the GK Save Game Editor's (Details,
// Attributes, Personality, Contract, Unhappiness, Loan), without them for a player who does not have 'player-details' or
// Membership; of a data set one form, a new player's too. The page opens it (web/editor.js) and says whose it is (Hub.form).
//
// A change is written into the open file when its box is left, and counts as a change of it. Undo changes is the player as he was
// when the form opened.
import { Component, DestroyRef, ElementRef, computed, inject, input, signal } from '@angular/core';
import { Badge, Locked } from '../early';
import { Account, PAGE } from '../page';
import { language, t, tn } from '../texts';
import { HubColours } from './colours';
import { Form, HubChoice, HubDate, HubNumber, HubText, Shows, type Choices } from './fields';
import { FormTabs, type FormTab } from './form-tabs';
import { Hub } from './hub';
import { MoreCondition, MoreContract, MoreDetails, MoreLoan, MorePersonality, MorePreferences, MoreReputation, MoreUnhappiness } from './more';
import type { Edit, More } from './more-types';
import type { PlayerForm, PlayerModel, PlayerValues, SetClub, SetModel } from './player-types';
import type { HubManager } from './types';
import { ATTRIBUTES as SET_ATTRIBUTES } from '/dataset.js';
import { afterPress, playerName, reason } from '/hub.js';
import { GROUPS, attributeNames, groupNames, positionNames } from '/playerwords.js';
import { ATTRIBUTES, POSITIONS } from '/savedit.js';

const SHORT = ['GK', 'SW', 'D', 'DM', 'M', 'AM', 'F', 'WB', 'R', 'L', 'C', 'FR'];
const chosen = signal('details');                           // the tab chosen last: the next player opens on it

// An 18-year-old with three years of contract, in the season of the data.
const newPlayer = (shift: number, nation: number): PlayerValues => ({
  first: '', second: '', common: '', born: { year: 1983 + shift, month: 1, day: 1 }, nation, nation2: -2, club: -1, contractEnd: { year: 2004 + shift, month: 6, day: 30 },
  ca: 100, pa: 140, positions: [1, 1, 1, 1, 20, 1, 1, 1, 1, 1, 20, 1], attrs: Object.fromEntries(SET_ATTRIBUTES.map((a) => [a.name, 0])),
});

@Component({
  selector: 'player-form',
  imports: [Badge, FormTabs, HubChoice, HubColours, HubDate, HubNumber, HubText, Locked, MoreCondition, MoreContract, MoreDetails, MoreLoan, MorePersonality, MorePreferences, MoreReputation, MoreUnhappiness, Shows],
  providers: [Form],
  styles: ':host { display: contents; }',
  template: `
    <div class="ed-title"><button class="link ed-back" [class.to-tab]="f().toTab" type="button" (click)="f().back.go()">{{ back() }}</button>
      <div class="ed-name">
        @if (row() !== null) {
          <h3 id="editor-player" data-raw>{{ name() }}</h3><span class="spacer"></span>
          @if (canList()) { <button id="editor-shortlist" type="button" [attr.aria-pressed]="hub.listed(row()!)" [title]="t('The shortlist of {manager}', { manager: manager() })" (click)="list()">{{ hub.listed(row()!) ? t('On shortlist ✓') : t('+ Shortlist') }}</button> }
          @if (canAsk()) { <button id="editor-scoutreq" type="button" [attr.aria-pressed]="hub.asked(row()!)" [title]="t('The scouts of {manager}', { manager: manager() })" (click)="ask()">{{ hub.asked(row()!) ? t('Scouting ✓') : t('+ Scout') }}</button> }
          @if (changed()) { <button id="editor-reset" type="button" (click)="undo()">{{ t('Undo changes') }}</button> }
        } @else {
          <h3>{{ f().creating ? t('Create player') : t('A new player') }}</h3>@if (f().creating) { <cm-badge feature="own-club" /> }
          @if (!no()) {
            <span class="spacer"></span><button class="primary" id="editor-apply" type="button" (click)="add()">{{ f().creating ? t('Create the player') : t('Add this player') }}</button>
            <button id="editor-reset" type="button" (click)="begin()">{{ t('Clear') }}</button>
          }
        }
      </div>
      @if (row() !== null) {
        <p class="small" id="editor-player-from" data-raw>{{ his()?.club || t('No club') }} · {{ his()?.nation }}</p>
        @if (canList() || canAsk()) {
          <p class="small ed-for" id="editor-for">
            @if (managers().length > 1) {
              <label>{{ t('For') }} <select id="editor-for-manager" (change)="hub.part.setManager(number($event))">@for (m of managers(); track m.id) { <option [value]="m.id" [selected]="m.id === hub.manager()" data-raw>{{ m.name }}</option> }</select></label>
            } @else { {{ t('For {manager}', { manager: manager() }) }} }
          </p>
        }
      } @else if (!no()) {
        @if (f().creating) { <p class="small">{{ t('Current ability (CA) and potential (PA) up to 200. Club: your made club or any club; empty for a free agent.') }}</p> }
        <p class="small">{{ t('Attributes left at 0 are random: the game sets them when a new game starts.') }}</p>
      }
    </div>
    @if (f().again; as again) { <p class="small oc-made">{{ t('A made player of your club.') }} <button type="button" class="link" id="editor-again" (click)="again()">{{ t('Make him again') }}</button></p> }

    @if (no() === 'layout') { <p class="small" id="editor-layout">{{ problem() }}</p> }
    @else if (no() === 'early') { <cm-locked feature="own-club" /> }
    @else {
      <!-- A form of its own for each time it begins: what is typed is never another's, nor what was before Undo. -->
      @for (time of [times()]; track time) {
        @if (set) {
          <section><h4>{{ t('Name and club') }}</h4><div class="ed-grid">
            <hub-text field="first" [label]="t('First name')" [max]="50" full [value]="v().first!" (given)="give({ first: $event })" />
            <hub-text field="second" [label]="t('Surname')" [max]="50" full [value]="v().second!" (given)="give({ second: $event })" />
            <hub-text field="common" [label]="t('Known as (optional)')" [max]="50" full [value]="v().common!" (given)="give({ common: $event })" />
            <hub-choice field="nation" [label]="t('Nationality')" [choices]="nations" [value]="v().nation!" (given)="give({ nation: $event })" />
            <hub-choice field="nation2" [label]="t('Second nationality')" [choices]="orNone()" [value]="v().nation2! >= 0 ? v().nation2! : -2" (given)="give({ nation2: $event })" />
            <label class="wide"><span>{{ t('Club') }}</span><input type="text" list="editor-club-names" data-cf="club" [placeholder]="t('No club')" autocomplete="off" spellcheck="false" [shows]="club()" (change)="join($event)"></label>
            <hub-date field="contractEnd" [label]="t('Contract ends')" min="1940-01-01" max="2015-12-31" [value]="v().contractEnd ?? null" (given)="give({ contractEnd: $event })" (none)="give({ contractEnd: null })" />
          </div></section>
        }
        <form-tabs [tabs]="tabs()" [shown]="tab()" (chosen)="choose($event)" />
        <div [class.ed-tab]="tabs().length" [attr.role]="tabs().length ? 'tabpanel' : null">
          @if (shows('details')) {
            <section><h4>{{ t('Ability and age') }}</h4><div class="ed-grid">
                <hub-number field="ca" [label]="t('Current ability')" [min]="set ? 0 : 1" [max]="200" [value]="v().ca" (given)="give({ ca: $event })" />
                <hub-number field="pa" [label]="t('Potential ability')" [min]="set ? -2 : 1" [max]="200" [value]="v().pa" (given)="give({ pa: $event })" />
                <hub-date field="born" [label]="t('Born')" min="1940-01-01" max="2015-12-31" [value]="v().born" (given)="give({ born: $event })" (none)="born()" />
              </div>
              @if (set) {
                <p class="small">{{ t('Ability is 1 to 200; 0, and for potential -1 and -2, are values the data has for players the game sets up itself.') }}</p>
                <p class="small">{{ t('When a new game starts, the game sets the level of his attributes from his current ability (CA): the attributes here give his shape, his strong and weak points.') }}</p>
              } @else { <p class="small">{{ t('Ability is 1 to 200. Attributes keep the numbers you see when you change it.') }}</p> }
            </section>
          }
          @if (more(); as m) {
            @switch (tab()) {
              @case ('details') { <more-details [m]="m" (given)="edit($event)" /><more-condition [m]="m" (given)="edit($event)" /> }
              @case ('attributes') { <more-reputation [m]="m" (given)="edit($event)" /> }
              @case ('personality') {
                <more-personality [m]="m" (given)="edit($event)" />
                <more-preferences [m]="m" (given)="edit($event)" (unknown)="refused(unknown)" />
              }
              @case ('contract') { <more-contract [m]="m" (given)="edit($event)" /> }
              @case ('unhappiness') { <more-unhappiness [m]="m" (given)="edit($event)" /> }
              @case ('loan') { <more-loan [m]="m" (given)="edit($event)" /> }
            }
          }
          @if (shows('attributes')) {
            <hub-colours />
            <section><h4>{{ t('Positions') }} <span class="small">{{ t('0 to 20; 20 is natural') }}</span></h4><div class="ed-grid pos">
              @for (p of v().positions; track $index) { <hub-number [field]="'pos' + $index" [label]="short[$index]!" [hint]="positions()[$index]!" [max]="20" [value]="p" (given)="place($index, $event)" /> }
            </div></section>
            <div class="ed-attrs">
              @for (g of groups(); track g.key) {
                <section><h4>{{ g.name }}@if (g.key === 'Hidden') { &ngsp;<span class="small">{{ t('the game does not show these') }}</span> } @if (set && g.key === 'Technical') { &ngsp;<span class="small">{{ t('0 is random') }}</span> }</h4><div class="ed-grid">
                  @for (a of g.attributes; track a[0]) { <hub-number [field]="a[0]" [label]="a[1]" [min]="set ? 0 : 1" [max]="20" [value]="v().attrs[a[0]]!" (given)="rate(a[0], $event)" /> }
                </div></section>
              }
            </div>
          }
        </div>
      }
    }
  `,
})
export class PlayerFormBeside {
  readonly f = input.required<PlayerForm>();
  protected readonly t = t;
  protected readonly short = SHORT;
  protected readonly hub = inject(Hub);
  private readonly account = inject(Account);
  private readonly membership = inject(PAGE).membership;
  private readonly form = inject(Form);
  private readonly file = this.hub.open();                 // the form lives within one open file
  protected readonly set = this.file.kind === 'set';
  private readonly model = this.file.model as unknown as PlayerModel;
  private readonly data = this.file.model as unknown as SetModel;     // of a data set alone
  protected readonly times = signal(0);                     // it began: opened, Undo changes, Clear, the save's tables read

  protected readonly row = computed(() => this.f().row);
  protected readonly back = computed(() => { language(); return this.f().back.text(); });
  protected readonly his = computed(() => { this.form.again(); this.times(); return this.model.players().find((p) => p.row === this.row()); });
  protected readonly name = computed(() => { language(); const x = this.his(); return x ? playerName(x) : ''; });

  // ---- His values ----

  // What was given and is not in the file: a new player's all, and what a data set refused (a first name taken out before the
  // other name is typed). It is tried again with the next change.
  private readonly waiting = signal<Partial<PlayerValues>>({});
  private readonly fresh = computed(() => newPlayer(this.data.shift, this.hub.part.nations?.[0]?.id ?? 0));
  protected readonly v = computed<PlayerValues>(() => {
    this.form.again(); this.times();
    const row = this.row();
    return { ...(row === null ? this.fresh() : this.model.read(row)), ...this.waiting() };
  });
  private was: PlayerValues | null = null;
  private undone: () => boolean = () => false;
  protected readonly changed = signal(false);              // since the form began: also when the file was saved since

  protected readonly more = computed<More | null>(() => (!this.set && this.membership.member() && this.account.access('player-details').state !== 'locked' ? this.v().more ?? null : null));
  protected readonly tabs = computed<FormTab[]>(() => {
    this.account.me();
    const m = this.more();
    return m ? [['details', t('Details')], ['attributes', t('Attributes')], ['personality', t('Personality')],
      ...(m.contract ? [['contract', t('Contract')], ['unhappiness', t('Unhappiness')]] as const : []), ...(m.loan ? [['loan', t('Loan')]] as const : [])] : [];
  });
  protected readonly tab = computed(() => (this.tabs().some(([k]) => k === chosen()) ? chosen() : 'details'));

  protected readonly positions = computed(() => { language(); const names: Record<string, string> = positionNames(); return POSITIONS.map((p: string) => names[p] ?? p); });
  protected readonly groups = computed(() => {
    language();
    const group: Record<string, string> = groupNames(), names: Record<string, string> = attributeNames();
    const all = (this.set ? SET_ATTRIBUTES : ATTRIBUTES) as { name: string; group: string }[];
    return GROUPS.map((key: string) => ({ key, name: group[key]!, attributes: all.filter((a) => a.group === key).map((a) => [a.name, names[a.name] ?? a.name] as const) }));
  });

  // ---- A data set's ----

  protected readonly nations: Choices = (this.hub.part.nations ?? []).map((n) => [n.id, n.name] as const);
  protected readonly orNone = computed<Choices>(() => [[-2, t('None')], ...this.nations]);
  private typed: string | null = null;                      // a new player's club that is none of the data's
  private readonly label = (c: SetClub): string => { const n = c.nation >= 0 ? this.data.nationName(c.nation) : ''; return n ? `${c.name} (${n})` : c.name; };
  protected readonly club = computed(() => { const id = this.v().club, c = this.hub.part.clubs?.find((x) => x.id === id); return c ? this.label(c) : ''; });

  // Why there is no form for a new player: the data set's layout, or it is still early for this account. Format 2 (the Update
  // Team's data sets) shares Create club's writer and its early access (docs/research/2026-12-09-update-team-create.md).
  protected readonly no = computed<'layout' | 'early' | null>(() => {
    if (!this.set || this.row() !== null) return null;
    if (this.data.layoutProblem()) return 'layout';
    return this.data.format === 2 && !this.f().creating && this.account.access('own-club').state === 'locked' ? 'early' : null;
  });
  protected readonly problem = computed(() => { language(); const p = this.data.layoutProblem(); return p ? reason(p) : ''; });

  // ---- A save's managers ----

  protected readonly managers = signal<HubManager[]>([]);
  protected readonly manager = computed(() => { const id = this.hub.manager(); return this.managers().find((m) => m.id === id)?.name ?? ''; });
  protected readonly canList = computed(() => this.managers().length > 0 && this.account.access('shortlist').state !== 'locked');
  protected readonly canAsk = computed(() => this.managers().length > 0 && this.account.access('scout-request').state !== 'locked' && this.hub.canAsk(this.row()!));

  constructor() {
    this.form.marks = true;
    let gone = false;
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    inject(DestroyRef).onDestroy(() => { gone = true; });
    queueMicrotask(() => {                                 // its input is there
      if (gone) return;
      this.take();
      if (this.set) return;
      void this.hub.managers().then((all) => { if (!gone) this.managers.set(all); });
      // What is typed when they come is taken first: the form is drawn anew then, in its tabs.
      if (!this.hub.part.hasMore) void this.hub.part.more().then(() => { if (gone) return; const box = document.activeElement; if (box instanceof HTMLElement && el.contains(box)) box.blur(); this.begin(); });
    });
  }

  // From here on Undo changes leads back to what he is now.
  private take(): void {
    const row = this.row();
    if (row === null) return;
    this.was = this.model.read(row);
    this.undone = this.hub.part.undoOf(row);
  }
  protected begin(): void {
    this.waiting.set({});
    this.changed.set(false);
    this.typed = null;
    this.take();
    this.times.update((n) => n + 1);
  }

  protected shows(tab: string): boolean { return this.tabs().length === 0 || this.tab() === tab; }
  protected choose(tab: string): void { chosen.set(tab); }
  protected number(e: Event): number { return Number((e.target as HTMLSelectElement).value); }
  protected list(): void { if (this.membership.member()) this.hub.part.toggleListed(this.row()!); else this.membership.invite(); }
  protected ask(): void { if (this.membership.member()) this.hub.part.toggleAsked(this.row()!); else this.membership.invite(); }

  // ---- A change ----

  protected readonly unknown = { key: 'pick a name from the list', message: 'pick a name from the list' };
  protected refused(err: unknown): void {
    this.hub.part.say(() => { const why = reason(err as Error); return why[0]!.toUpperCase() + why.slice(1); }, true);
  }

  protected place(at: number, value: number): void { this.give({ positions: this.v().positions.map((x, i) => (i === at ? value : x)) }); }
  protected edit(change: Edit): void { this.give({ more: change(this.v().more!) }); }
  protected rate(name: string, value: number): void { this.give({ attrs: { ...this.v().attrs, [name]: value } }); }
  // No date of birth: a save can have none, a data set keeps the one it has.
  protected born(): void { if (this.set) this.form.drawn(); else this.give({ born: null }); }

  protected give(patch: Partial<PlayerValues>): void {
    const row = this.row();
    if (row === null) { this.waiting.update((w) => ({ ...w, ...patch })); return; }
    const now = { ...this.v(), ...patch };
    let missed: [string, number][];
    try {
      missed = Object.entries(this.model.write(row, this.more() || this.set ? now : { ...now, more: undefined }) ?? {});
    } catch (err) {
      if (this.set) this.waiting.update((w) => ({ ...w, ...patch }));
      this.refused(err);
      this.form.drawn();
      return;
    }
    this.waiting.set({});
    this.form.drawn();
    if (!this.set) this.hub.part.playerWritten(row);
    this.hub.part.change(row);
    const time = this.times();                             // Undo changes comes, and the form moves down; not when it was that press
    afterPress(() => { if (time === this.times()) this.changed.set(true); });
    if (this.set) { this.hub.part.say(() => t('Applied. Save the data set to keep the changes.')); return; }
    this.hub.part.say(missed.length ? () => {
      const names: Record<string, string> = attributeNames();
      const list = missed.map(([k, value]) => t('{name} shows {value}', { name: names[k] ?? k, value })).join(', ');
      return t('Applied. {list}: with this ability the game cannot show it as asked. Save the game file to keep the changes.', { list });
    } : () => t('Applied. Save the game file to keep the changes.'), missed.length > 0);
  }

  protected undo(): void {
    const row = this.row()!;
    try { this.model.write(row, this.was!); } catch { /* as it was read: it writes */ }
    const left = this.undone();                            // the file was saved since: it still has the change
    if (!this.set) this.hub.part.playerWritten(row);
    this.begin();
    const name = this.name();
    this.hub.part.say(() => (left ? t('{name} is as he was. Save the game file to keep the changes.', { name }) : t('{name} is as he was.', { name })));
  }

  // The club of that name: one of the data's, null for no club, undefined when there is none so called.
  private clubOf(typed: string): SetClub | null | undefined {
    const s = typed.trim(), clubs = this.hub.part.clubs ?? [];
    return s ? clubs.find((c) => this.label(c) === s) ?? clubs.find((c) => c.name === s) : null;
  }
  private noClub(club: string): void {
    this.hub.part.say(() => t('There is no club called "{club}". Pick one from the list, or leave it empty for no club.', { club }), true);
  }
  protected join(e: Event): void {
    const typed = (e.target as HTMLInputElement).value, c = this.clubOf(typed);
    this.typed = c === undefined ? typed : null;
    if (c !== undefined) this.give(this.row() === null && c && c.nation >= 0 ? { club: c.id, nation: c.nation } : { club: c?.id ?? -1 });     // the club's nation is a good guess for a new player's
    else if (this.row() !== null) this.noClub(typed);
  }

  protected add(): void {
    if (this.typed !== null) { this.noClub(this.typed); return; }
    const f = this.v(), names = { first: f.first!, second: f.second!, common: f.common! };
    try {
      // Create player writes as the made squad does: no name count moves (code review C61).
      const row = this.f().creating ? this.data.addMade({ ...f, names }) : this.data.add(f);
      this.hub.part.change(row);
      this.f().added(row);
      const club = f.club! >= 0 ? this.data.club(f.club!) : null;
      this.hub.part.say(() => (club ? tn(club.squad.length, { one: 'Added to {club}: {n} player in its squad now. Save the data set to keep the changes.', other: 'Added to {club}: {n} players in its squad now. Save the data set to keep the changes.' }, { club: club.name })
        : t('Added. Save the data set to keep the changes.')));
    } catch (err) { this.refused(err); }
  }
}

@Component({
  selector: 'hub-player',
  imports: [PlayerFormBeside],
  styles: ':host { display: contents; }',
  // A form of its own for each opening: what is typed for one player is never the next one's.
  template: `@for (o of [opened()]; track o.at) { @if (o.form; as f) { <player-form [f]="f" /> } }`,
})
export class HubPlayer {
  private readonly hub = inject(Hub);
  private at = 0;
  protected readonly opened = computed(() => ({ form: this.hub.form(), at: ++this.at }));
}
