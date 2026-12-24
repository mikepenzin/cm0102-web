// A club of the open save in Squad Hub's right-hand panel: what the GK Save Game Editor changes of a club
// (docs/research/2026-11-26-club-editor-fields.md), in its groups, then its finances (2026-11-26-club-finances.md there). A
// change is written into the save at once and counts as a change of it.
import { Component, computed, effect, inject, input, output, untracked } from '@angular/core';
import { amount, t } from '../texts';
import { HubBeside } from './beside';
import type { ClubInfo, Finances, KitKey, YearKey } from './club-types';
import { Form, HubChoice, HubMoney, HubNames, HubNumber, HubTick, Shows, type Choices, type Picked } from './fields';
import { Hub } from './hub';
import { reason } from '/hub.js';
import { clubFinances, clubInfo, writeClub } from '/savedit.js';

@Component({
  selector: 'hub-club',
  imports: [HubBeside, HubChoice, HubMoney, HubNames, HubNumber, HubTick, Shows],
  providers: [Form],
  template: `
    <hub-beside [name]="name()" [back]="t('← Clubs')" (left)="left.emit()">
      @if (club(); as c) {
        <datalist id="club-picks">@for (o of form.offered().keys(); track o) { <option [value]="o"></option> }</datalist>
        <section><h4>{{ t('General') }}</h4>
          <table class="fin"><tr><td>{{ t('Nation') }}</td><td data-raw>{{ c.nation || '–' }}</td></tr></table>
          <div class="ed-grid">
            <hub-choice field="status" [label]="t('Professional status')" [choices]="statuses()" [value]="c.status" (given)="write({ status: $event })" />
            <hub-number field="training" [label]="t('Training facilities')" [min]="1" [max]="20" [value]="c.training" (given)="write({ training: $event })" />
            <hub-number field="reputation" [label]="t('Reputation')" [min]="1" [max]="10000" [value]="c.reputation" (given)="write({ reputation: $event })" />
            <hub-number field="euroSeeding" [label]="t('Euro seeding')" [min]="-1" [max]="127" [value]="c.euroSeeding" (given)="write({ euroSeeding: $event })" />
          </div>
          <div class="ticks">
            <hub-tick field="plc" [label]="t('Public limited company')" [value]="c.plc" (given)="write({ plc: $event })" />
            <hub-tick field="linked" [label]="t('Has a linked club')" [value]="c.linked" disabled />
          </div></section>
        <section><h4>{{ t('Preferences') }}</h4><div class="prefs">
          <hub-names field="favourites" kind="person" [label]="t('Favourite players and staff')" [none]="t('None')" [ids]="c.favourites" (given)="pick('favourites', $event)" (unknown)="unknown()" />
          <hub-names field="disliked" kind="person" [label]="t('Disliked players and staff')" [none]="t('None')" [ids]="c.disliked" (given)="pick('disliked', $event)" (unknown)="unknown()" />
          <hub-names field="rivals" kind="club" [label]="t('Rival clubs')" [none]="t('None')" [ids]="c.rivals" (given)="pick('rivals', $event)" (unknown)="unknown()" />
        </div></section>
        <section><h4>{{ t('Kits') }}</h4><div class="ed-grid kits">
          @for (k of kits(); track k[0]) {
            <label><span>{{ k[1] }}</span><select [attr.data-kit]="k[0]" [shows]="c.kit[k[0]]" (change)="kit(k[0], $event)">
              <option value="-1">{{ t('None') }}</option>
              @for (o of c.colours; track o.id) { <option data-raw [value]="o.id">{{ o.name }}</option> }
            </select><i class="swatch" [style.background]="colour(c, k[0])"></i></label>
          }
        </div></section>
        @if (finances(); as f) {
          <section><h4>{{ t('Finances') }}</h4>
            <table class="fin"><tr><td>{{ t('Top wage a week') }}</td><td>{{ amount(f.topWage) }}</td></tr></table>
            <div class="ed-grid">
              <hub-money field="balance" [label]="t('Bank balance')" [value]="f.balance" (given)="write({ balance: $event })" />
              <hub-money field="wageLimit" [label]="t('Highest wage allowed')" [value]="f.wageLimit" (given)="write({ wageLimit: $event })" />
              <hub-choice field="bankrupt" [label]="t('Bankrupt')" [choices]="bankrupt()" [value]="f.bankrupt" (given)="write({ bankrupt: $event })" />
            </div>
            <p class="small">{{ t('The game works out the transfer budget from the balance: a larger balance, a larger budget. It works out the highest wage allowed and bankruptcy again in its own finance runs.') }}</p></section>
        } @else { <p class="small">{{ t('The game keeps no finances for this club.') }}</p> }
        <section><h4>{{ t('Stadium') }}</h4>
          @if (c.stadium; as s) {
            <table class="fin">
              <tr><td>{{ t('Stadium') }}</td><td data-raw>{{ s.name }}</td></tr>
              @if (s.city; as city) { <tr><td>{{ t('City') }}</td><td data-raw>{{ city.name }}</td></tr> }
            </table>
          }
          <div class="ed-grid">
            @if (c.stadium; as s) {
              <hub-number field="capacity" [label]="t('Capacity')" [max]="250000" [value]="s.capacity" (given)="write({ capacity: $event })" />
              <hub-number field="seating" [label]="t('Seating')" [max]="250000" [value]="s.seating" (given)="write({ seating: $event })" />
              <hub-number field="expansion" [label]="t('Expansion')" [max]="250000" [value]="s.expansion" (given)="write({ expansion: $event })" />
              @if (s.city; as city) { <hub-number field="attraction" [label]="t('City attraction')" [max]="20" [value]="city.attraction" (given)="write({ attraction: $event })" /> }
            }
            <hub-number field="attendance" [label]="t('Average attendance')" [max]="250000" [value]="c.attendance" (given)="write({ attendance: $event })" />
            <hub-number field="minAttendance" [label]="t('Minimum attendance')" [max]="250000" [value]="c.minAttendance" (given)="write({ minAttendance: $event })" />
            <hub-number field="maxAttendance" [label]="t('Maximum attendance')" [max]="250000" [value]="c.maxAttendance" (given)="write({ maxAttendance: $event })" />
            <hub-choice field="matchDay" [label]="t('Home match day')" [choices]="days()" [value]="c.matchDay" (given)="write({ matchDay: $event })" />
          </div>
          <div class="ticks">
            <hub-tick field="owns" [label]="t('Club owns stadium')" [value]="c.owns" (given)="write({ owns: $event })" />
            @if (c.stadium; as s) {
              <hub-tick field="roof" [label]="t('Retractable roof')" [value]="s.roof" (given)="write({ roof: $event })" />
              <hub-tick field="heating" [label]="t('Undersoil heating')" [value]="s.heating" (given)="write({ heating: $event })" />
            }
          </div>
          @if (c.stadium) { <p class="small">{{ t('A stadium and its city can be shared: a change here changes them for every club that plays there.') }}</p> }
        </section>
        @if (finances(); as f) {
          <section class="fin">
            <table>
              <tr><td>{{ t('Bank balance') }}</td><td data-fin="balance" [class.neg]="f.balance < 0">{{ amount(f.balance) }}</td></tr>
              <tr><td>{{ t('Wage bill a week') }}</td><td data-fin="wageBill" [class.neg]="f.wageBill < 0">{{ amount(f.wageBill) }}</td></tr>
              <tr><td>{{ t('Top wage a week') }}</td><td data-fin="topWage" [class.neg]="f.topWage < 0">{{ amount(f.topWage) }}</td></tr>
            </table>
            <table>
              <tr><th></th><th>{{ t('This year') }}</th><th>{{ t('Last year') }}</th></tr>
              @for (l of lines(); track l[0]) {
                <tr><td>{{ l[1] }}</td>
                  <td [attr.data-fin]="'thisYear.' + l[0]" [class.neg]="f.thisYear[l[0]] < 0">{{ amount(f.thisYear[l[0]]) }}</td>
                  <td [attr.data-fin]="'lastYear.' + l[0]" [class.neg]="f.lastYear[l[0]] < 0">{{ amount(f.lastYear[l[0]]) }}</td></tr>
              }
            </table></section>
        }
      }
    </hub-beside>
  `,
})
export class HubClub {
  readonly id = input.required<number>();
  readonly left = output();                                 // back to the list, on a phone
  protected readonly t = t;
  protected readonly amount = amount;
  protected readonly form = inject(Form);
  private readonly hub = inject(Hub);
  private readonly model = this.hub.save().model;

  // Read again after each change: the game's ranges cut it, and a stadium's is every club's that plays there.
  protected readonly club = computed(() => { this.form.again(); return clubInfo(this.model, this.id(), { colours: true }) as ClubInfo | null; });
  protected readonly finances = computed(() => { this.form.again(); return clubFinances(this.model, this.id()) as Finances | null; });
  protected readonly name = computed(() => this.club()?.name ?? this.model.clubs.get(this.id()) ?? '');

  protected readonly statuses = computed<Choices>(() => [[1, t('Professional')], [2, t('Semi-professional')], [3, t('Amateur')]]);
  protected readonly bankrupt = computed<Choices>(() => [[0, t('No')], [1, t('Receivers in')], [2, t('Still in debt')]]);
  protected readonly days = computed<Choices>(() => [[0, t('Monday')], [1, t('Tuesday')], [2, t('Wednesday')], [3, t('Thursday')], [4, t('Friday')], [5, t('Saturday')], [6, t('Sunday')], [255, t('None')]]);
  protected readonly kits = computed<[KitKey, string][]>(() => [['homeText', t('Home text')], ['homeBack', t('Home shirt')], ['awayText', t('Away text')],
    ['awayBack', t('Away shirt')], ['thirdText', t('Third text')], ['thirdBack', t('Third shirt')]]);
  protected readonly lines = computed<[YearKey, string][]>(() => [['sold', t('Players sold')], ['prize', t('Prize money')], ['tv', t('TV money')], ['bought', t('Players bought')],
    ['wages', t('Wages')], ['bonuses', t('Bonuses')], ['signOn', t('Signing-on fees')], ['otherCosts', t('Other costs')], ['fines', t('League fines')]]);

  constructor() {
    effect(() => { this.id(); t('None'); untracked(() => this.form.drawn()); });     // another club or language: no text typed before stays in a box
  }

  protected colour(c: ClubInfo, key: KitKey): string { const k = c.colours[c.kit[key]]; return k ? `rgb(${k.rgb.join(',')})` : 'transparent'; }
  protected kit(key: KitKey, e: Event): void { this.write({ kit: { [key]: Number((e.target as HTMLSelectElement).value) } }); }

  protected pick(key: 'favourites' | 'disliked' | 'rivals', [at, id]: Picked): void { this.write({ [key]: this.club()![key].map((x, n) => (n === at ? id : x)) }); }

  protected write(patch: object): void {
    const id = this.id(), name = this.name();
    try {
      writeClub(this.model, id, patch);
    } catch (err) {
      this.hub.part.say(() => t('{name} was not changed: {why}', { name, why: reason(err) }), true);
      this.form.drawn();
      return;
    }
    this.hub.part.change(`club:${id}`);
    this.form.drawn();
    this.hub.part.say(() => t('{name} changed. Save the game file to keep the changes.', { name }));
  }
  protected unknown(): void {
    const name = this.name();
    this.hub.part.say(() => t('{name} was not changed: {why}', { name, why: t('pick a name from the list') }), true);
  }
}
