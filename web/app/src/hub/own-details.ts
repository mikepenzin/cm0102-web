// Create club's third step: the names, the ground, the kits, the money and the standing. What is typed is kept (own-club.ts) and
// written when the squad is made, or the details applied.
import { Component, computed, inject, input } from '@angular/core';
import { amount, language, t } from '../texts';
import { Form, HubChoice, HubMoney, HubNumber, HubText, type Choices } from './fields';
import type { Details, Kit, OwnClub } from './own-club';
import type { SetModel } from './player-types';
import { cashLimit } from '/ownclub.js';

@Component({
  selector: 'own-details',
  imports: [HubChoice, HubMoney, HubNumber, HubText],
  providers: [Form],
  styles: ':host { display: contents; }',
  template: `
    @if (own().details(); as d) {
      <section><h4>{{ t('Names') }}</h4><div class="ed-grid">
        <hub-text field="name" full [label]="t('Name')" [max]="50" [value]="d.name" (given)="give({ name: $event })" />
        <hub-text field="short" full [label]="t('Short name')" [max]="25" [value]="d.short" (given)="give({ short: $event })" /></div></section>
      <section><h4>{{ t('Ground') }}</h4><div class="ed-grid">
        <hub-text field="stadium" full [label]="t('Ground')" [max]="50" [value]="d.stadium" (given)="give({ stadium: $event })" />
        <hub-number field="capacity" [label]="t('Capacity')" [min]="1" [max]="250000" [value]="d.capacity" (given)="give({ capacity: $event })" /></div></section>
      <section><h4>{{ t('Kits') }}</h4><div class="ed-grid kits">
        @for (k of kits(); track k[0]) { <hub-choice [field]="k[0]" [label]="k[1]" [choices]="colours()" [value]="d.kit[k[0]]" (given)="colour(k[0], $event)" /> }</div></section>
      <section><h4>{{ t('Money and standing') }} <span class="small">{{ t('from the style; change them as you like') }}</span></h4><div class="ed-grid">
        <hub-number field="reputation" [label]="t('Reputation')" [min]="1" [max]="10000" [value]="d.reputation" (input)="typed($event)" (given)="give({ reputation: $event })" />
        <hub-money field="cash" [label]="t('Cash')" [value]="d.cash" (given)="give({ cash: $event > 0 ? $event : 0 })" />
        <hub-choice field="status" [label]="t('Professional status')" [choices]="statuses()" [value]="d.status" (given)="give({ status: $event })" /></div>
        <p class="small" id="oc-limit">{{ limit() }}</p></section>
    }
  `,
})
export class OwnDetails {
  readonly own = input.required<OwnClub>();
  readonly model = input.required<SetModel>();
  protected readonly t = t;
  private readonly form = inject(Form);
  protected readonly kits = computed((): [keyof Kit, string][] => [['homeText', t('Home text')], ['homeBack', t('Home shirt')], ['awayText', t('Away text')], ['awayBack', t('Away shirt')], ['thirdText', t('Third text')], ['thirdBack', t('Third shirt')]]);
  protected readonly colours = computed<Choices>(() => [[-2, t('None')], ...this.model().colours().map((c) => [c.id, c.name] as const)]);
  protected readonly statuses = computed<Choices>(() => [[1, t('Professional')], [2, t('Semi-Professional')], [3, t('Amateur')]]);
  protected readonly limit = computed(() => {
    const rep = Math.round(this.own().details()?.reputation ?? 0);
    return rep >= 1 && rep <= 10000
      ? t('At a reputation of {reputation} the game uses a cash of at most {limit}: above that it sets the money from the reputation. Raise the reputation for more.', { reputation: rep.toLocaleString(language()), limit: amount(cashLimit(rep)) })
      : t('a reputation is 1 to 10,000');
  });

  protected give(change: Partial<Details>): void { this.own().details.update((d) => d && { ...d, ...change }); this.form.drawn(); }
  protected colour(k: keyof Kit, id: number): void { this.give({ kit: { ...this.own().details()!.kit, [k]: id } }); }
  // The line of the highest cash follows while the reputation is typed.
  protected typed(e: Event): void { const reputation = Number((e.target as HTMLInputElement).value); this.own().details.update((d) => d && { ...d, reputation }); }
}
