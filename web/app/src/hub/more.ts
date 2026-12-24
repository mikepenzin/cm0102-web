// What a saved game keeps of a player or a member of staff beyond the list, group by group, as the GK Save Game Editor shows it
// (docs/research/2026-11-26-player-editor-fields.md). Each group shows it (More) and tells the change of one value (Edit), which
// the form makes in what the save holds at that moment and writes (savedit.js writeMore, which writes only what differs): what a
// group shows can be older, by the changes since the screen was last drawn.
import { Component, computed, inject, input, output } from '@angular/core';
import { Badge } from '../early';
import { language, t } from '../texts';
import { Form, HubChoice, HubDate, HubMoney, HubNames, HubNumber, HubTick, type Choices, type Picked } from './fields';
import { Hub } from './hub';
import type { Condition, Contract, Edit, Fitness, GrievanceKey, Loan, MoneyKey, More, PrefKey, SwitchKey } from './more-types';
import { clubGrievances, grievances, personalityNames, statusNames } from '/playerwords.js';
import { PERSONALITY } from '/savedit.js';

const CONTENTS = ':host { display: contents; }';

@Component({
  selector: 'more-details',
  imports: [Badge, HubChoice, HubMoney, HubNumber, HubTick],
  styles: CONTENTS,
  template: `<section><h4>{{ player() ? t('Player details') : t('Details') }}<cm-badge feature="player-details" /></h4><div class="ed-grid">
      <hub-choice field="nation" [label]="t('Nationality')" [choices]="nations" [value]="m().nation" (given)="give({ nation: $event })" />
      <hub-choice field="nation2" [label]="t('Second nationality')" [choices]="orNone()" [value]="m().nation2" (given)="give({ nation2: $event })" />
      <hub-number field="caps" [label]="t('Caps')" [max]="255" [value]="m().caps" (given)="give({ caps: $event })" />
      <hub-number field="goals" [label]="t('International goals')" [max]="255" [value]="m().goals" (given)="give({ goals: $event })" />
      @if (player()) { <hub-money field="value" [label]="t('Transfer value')" [value]="m().value!" (given)="give({ value: $event })" /> }
    </div>
    @if (player()) {
      <div class="ticks">
        <hub-tick field="clubMain" [label]="t('Club first team squad')" [value]="m().clubMain!" (given)="give({ clubMain: $event })" />
        <hub-tick field="clubReserve" [label]="t('Club reserve squad')" [value]="m().clubReserve!" (given)="give({ clubReserve: $event })" />
        <hub-tick field="nationSquad" [label]="t('National squad')" [value]="m().nationMain! || m().nationU21!" disabled />
        <hub-tick field="euro" [label]="t('Registered for Europe')" [value]="m().euro === 2" disabled />
      </div>
    }
    @if (m().retiring === 1) { <p class="small">{{ t('Retiring at the end of the season.') }}</p> } @else if (m().retiring === 2) { <p class="small">{{ t('Retired.') }}</p> }
  </section>`,
})
export class MoreDetails {
  readonly m = input.required<More>();
  readonly given = output<Edit>();
  protected readonly t = t;
  protected readonly player = computed(() => this.m().morale !== undefined);
  protected readonly nations: Choices = [...(inject(Hub).save().model.nations as Map<number, string>)].sort((a, b) => a[1].localeCompare(b[1]));
  protected readonly orNone = computed<Choices>(() => [[-1, t('None')], ...this.nations]);
  protected give(patch: Partial<More>): void { this.given.emit((m) => ({ ...m, ...patch })); }
}

@Component({
  selector: 'more-personality',
  imports: [HubNumber],
  styles: CONTENTS,
  template: `<section><h4>{{ t('Personality') }} <span class="small">{{ t('the game does not show these') }}</span></h4><div class="ed-grid">
    @for (p of shown(); track p[0]) { <hub-number [field]="p[0]" [label]="p[1]" [min]="1" [max]="20" [value]="m().personality[p[0]]!" (given)="give(p[0], $event)" /> }
  </div></section>`,
})
export class MorePersonality {
  readonly m = input.required<More>();
  readonly without = input('');                             // one shown elsewhere in the form
  readonly given = output<Edit>();
  protected readonly t = t;
  protected readonly shown = computed<[string, string][]>(() => {
    language();
    const names: Record<string, string> = personalityNames();
    return PERSONALITY.map(([n]) => String(n)).filter((n) => n !== this.without()).map((n) => [n, names[n] ?? n]);
  });
  protected give(name: string, value: number): void { this.given.emit((m) => ({ ...m, personality: { ...m.personality, [name]: value } })); }
}

@Component({
  selector: 'more-preferences',
  imports: [HubNames],
  styles: CONTENTS,
  template: `@if (m().prefs; as prefs) {
    <section><h4>{{ t('Preferences') }}</h4><datalist id="club-picks">@for (o of form.offered().keys(); track o) { <option [value]="o"></option> }</datalist><div class="prefs four">
      @for (k of kinds(); track k[0]) { <hub-names [field]="k[0]" [label]="k[1]" [kind]="k[2]" [none]="t('None')" [ids]="prefs[k[0]]" (given)="give(k[0], $event)" (unknown)="unknown.emit()" /> }
    </div></section>
  }`,
})
export class MorePreferences {
  readonly m = input.required<More>();
  readonly given = output<Edit>();
  readonly unknown = output();                              // a name that is none of those offered
  protected readonly t = t;
  protected readonly form = inject(Form);
  protected readonly kinds = computed<[PrefKey, string, 'person' | 'club'][]>(() => [['favStaff', t('Favourite players and staff'), 'person'], ['dislikedStaff', t('Disliked players and staff'), 'person'],
    ['favClubs', t('Favourite clubs'), 'club'], ['dislikedClubs', t('Disliked clubs'), 'club']]);
  protected give(key: PrefKey, [at, id]: Picked): void { this.given.emit((m) => ({ ...m, prefs: { ...m.prefs!, [key]: m.prefs![key].map((x, n) => (n === at ? id : x)) } })); }
}

@Component({
  selector: 'more-contract',
  imports: [HubChoice, HubDate, HubMoney, HubNumber, HubTick],
  styles: CONTENTS,
  template: `@if (m().contract; as c) {
    <section><h4>{{ t('Contract') }}</h4><div class="ed-grid">
        <hub-money field="wage" [label]="t('Wage a week')" [value]="c.wage" (given)="give({ wage: $event })" />
        <hub-number field="number" [label]="t('Squad number')" [max]="50" [value]="c.number" (given)="give({ number: $event })" />
        <hub-date field="start" [label]="t('Contract starts')" min="1960-01-01" [value]="c.start" (given)="give({ start: $event })" />
        <hub-date field="end" [label]="t('Contract ends')" min="1990-01-01" [value]="c.end" (given)="give({ end: $event })" />
        <hub-choice field="status" [label]="t('Squad status')" [choices]="statuses()" [value]="c.status" (given)="give({ status: $event })" />
        <hub-number field="playedInRow" [label]="t('Played in a row')" [max]="100" [value]="c.playedInRow" (given)="give({ playedInRow: $event })" />
        <hub-number field="missedInRow" [label]="t('Missed in a row')" [max]="100" [value]="c.missedInRow" (given)="give({ missedInRow: $event })" />
      </div>
      <h5>{{ t('Bonuses and release fee') }}</h5><div class="ed-grid">
        @for (b of bonuses(); track b[0]) { <hub-money [field]="b[0]" [label]="b[1]" [value]="c[b[0]]" (given)="set(b[0], $event)" /> }
      </div>
      <h5>{{ t('Release clauses') }}</h5><div class="ticks">
        @for (s of clauses(); track s[0]) { <hub-tick [field]="s[0]" [label]="s[1]" [value]="c[s[0]]" (given)="set(s[0], $event)" /> }
      </div>
      <h5>{{ t('Transfer status') }}</h5><div class="ticks">
        @for (s of listings(); track s[0]) { <hub-tick [field]="s[0]" [label]="s[1]" [value]="c[s[0]]" (given)="set(s[0], $event)" /> }
      </div>
      <p class="small">{{ t('A bonus of 0 is none. The game moves morale, reputations, value and squad numbers itself as the season goes on.') }}</p></section>
  }`,
})
export class MoreContract {
  readonly m = input.required<More>();
  readonly given = output<Edit>();
  protected readonly t = t;
  protected readonly statuses = computed<Choices>(() => { language(); return statusNames().map((l: string, k: number) => [k, l] as const); });
  protected readonly bonuses = computed<[MoneyKey, string][]>(() => [['goalBonus', t('Goal bonus')], ['assistBonus', t('Assist bonus')], ['cleanSheetBonus', t('Clean sheet bonus')], ['fee', t('Release fee')]]);
  protected readonly clauses = computed<[SwitchKey, string][]>(() => [['nonPromotion', t('Non-promotion release clause')], ['nonPromotionActive', t('Non-promotion clause active')],
    ['nonPlaying', t('Non-playing release clause')], ['nonPlayingActive', t('Non-playing clause active')], ['relegation', t('Relegation release clause')], ['relegationActive', t('Relegation clause active')],
    ['minFee', t('Minimum fee release clause')], ['managerJob', t('Manager job release clause')]]);
  protected readonly listings = computed<[SwitchKey, string][]>(() => [['listed', t('Transfer listed by club')], ['listedByRequest', t('Transfer listed by request')], ['loanListed', t('Listed for loan')],
    ['bosman', t('Leaving on a Bosman')]]);
  protected give(patch: Partial<Contract>): void { this.given.emit((m) => ({ ...m, contract: { ...m.contract!, ...patch } })); }
  protected set(key: MoneyKey | SwitchKey, value: number | boolean): void { this.give({ [key]: value }); }
}

@Component({
  selector: 'more-unhappiness',
  imports: [HubTick],
  styles: CONTENTS,
  template: `@if (m().contract; as c) {
    <section><h4>{{ t('Unhappiness') }}</h4><div class="ticks long">
      @for (b of his(); track b[0]) { <hub-tick [field]="'g:' + b[0]" [label]="b[1]" [value]="has(c.grievances, b[0])" (given)="give('grievances', b[0], $event)" /> }
    </div></section>
    <section><h4>{{ t('Unhappy with the club') }}</h4><div class="ticks long">
      @for (b of club(); track b[0]) { <hub-tick [field]="'cg:' + b[0]" [label]="b[1]" [value]="has(c.clubGrievances, b[0])" (given)="give('clubGrievances', b[0], $event)" /> }
    </div><p class="small">{{ t('Clearing a grievance does not withdraw a transfer request he has already made.') }}</p></section>
  }`,
})
export class MoreUnhappiness {
  readonly m = input.required<More>();
  readonly given = output<Edit>();
  protected readonly t = t;
  protected readonly his = computed(() => { language(); return grievances() as [number, string][]; });
  protected readonly club = computed(() => { language(); return clubGrievances() as [number, string][]; });
  protected has(all: number, bit: number): boolean { return (all & bit) !== 0; }
  protected give(key: GrievanceKey, bit: number, on: boolean): void {
    this.given.emit((m) => { const c = m.contract!; return { ...m, contract: { ...c, [key]: (on ? c[key] | bit : c[key] & ~bit) >>> 0 } }; });
  }
}

const STATES: Fitness[] = ['normal', 'exhausted', 'lacking'];

@Component({
  selector: 'more-condition',
  imports: [HubChoice, HubNumber],
  styles: CONTENTS,
  template: `@if (m().condition; as c) {
    <section><h4>{{ t('Playing condition') }}</h4><div class="ed-grid">
      <hub-number field="k:percent" [label]="t('Condition (%)')" [min]="1" [max]="100" [value]="c.percent" (given)="give({ percent: $event })" />
      <hub-choice field="k:state" [label]="t('Fitness')" [choices]="states()" [value]="state()" (given)="give({ state: all[$event]! })" />
    </div><p class="small">{{ t('The game works out exhausted and lacking match practice from his fatigue (lacking match practice only after few games this season), and moves condition and fatigue every day.') }}</p></section>
  }`,
})
export class MoreCondition {
  readonly m = input.required<More>();
  readonly given = output<Edit>();
  protected readonly t = t;
  protected readonly all = STATES;
  protected readonly states = computed<Choices>(() => [[0, t('Normal')], [1, t('Exhausted')], [2, t('Lacking match practice')]]);
  protected readonly state = computed(() => STATES.indexOf(this.m().condition!.state));
  protected give(patch: Partial<Condition>): void { this.given.emit((m) => ({ ...m, condition: { ...m.condition!, ...patch } })); }
}

@Component({
  selector: 'more-reputation',
  imports: [HubNumber],
  styles: CONTENTS,
  template: `@if (m().morale !== undefined) {
    <section><h4>{{ t('Reputation and morale') }}</h4><div class="ed-grid">
      <hub-number field="homeRep" [label]="t('Home reputation')" [max]="10000" [value]="m().homeRep!" (given)="give({ homeRep: $event })" />
      <hub-number field="currentRep" [label]="t('Current reputation')" [max]="10000" [value]="m().currentRep!" (given)="give({ currentRep: $event })" />
      <hub-number field="worldRep" [label]="t('World reputation')" [max]="10000" [value]="m().worldRep!" (given)="give({ worldRep: $event })" />
      <hub-number field="morale" [label]="t('Morale')" [min]="1" [max]="20" [value]="m().morale!" (given)="give({ morale: $event })" />
    </div></section>
  }`,
})
export class MoreReputation {
  readonly m = input.required<More>();
  readonly given = output<Edit>();
  protected readonly t = t;
  protected give(patch: Partial<More>): void { this.given.emit((m) => ({ ...m, ...patch })); }
}

@Component({
  selector: 'more-loan',
  imports: [HubChoice, HubDate, HubMoney, HubTick],
  styles: CONTENTS,
  template: `@if (m().loan; as l) {
    <section><h4>{{ t('Loan') }} <span class="small" data-raw>{{ l.club }}</span></h4><div class="ed-grid">
        <hub-money field="l:wage" [label]="t('Weekly wage contribution')" [value]="l.wage" (given)="give({ wage: $event })" />
        <hub-choice field="l:status" [label]="t('Squad status')" [choices]="statuses()" [value]="l.status" (given)="give({ status: $event })" />
        <hub-date field="l:start" [label]="t('Loan starts')" min="1960-01-01" [value]="l.start" (given)="give({ start: $event })" />
        <hub-date field="l:end" [label]="t('Loan ends')" min="1960-01-01" [value]="l.end" (given)="give({ end: $event })" />
      </div>
      <div class="ticks">
        <hub-tick field="l:cup" [label]="t('Can play in cup matches')" [value]="l.cup" (given)="give({ cup: $event })" />
        <hub-tick field="l:againstParent" [label]="t('Can play against his parent club')" [value]="l.againstParent" (given)="give({ againstParent: $event })" />
      </div></section>
  }`,
})
export class MoreLoan {
  readonly m = input.required<More>();
  readonly given = output<Edit>();
  protected readonly t = t;
  protected readonly statuses = computed<Choices>(() => { language(); return statusNames().map((l: string, k: number) => [k, l] as const); });
  protected give(patch: Partial<Loan>): void { this.given.emit((m) => ({ ...m, loan: { ...m.loan!, ...patch } })); }
}
