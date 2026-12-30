// The Scout's filters, over its results (hub-scout.ts).
import { Component, Directive, ElementRef, afterRenderEffect, computed, inject, input, untracked } from '@angular/core';
import { Badge, Locked } from '../early';
import { amount, amountOf, language, t } from '../texts';
import { Form, Shows } from './fields';
import { Hub } from './hub';
import { ScoutSearch, type TextFilter } from './scout-search';
import { attributeNames, positionNames } from '/playerwords.js';
import { ATTRIBUTES, POSITIONS } from '/savedit.js';

// A box with the filter as it is kept: written into it when it is made, by a preset (Form.drawn()) and in another language. Not
// while the player types, whose text may be no number yet.
@Directive({ selector: '[kept]' })
export class Kept {
  readonly kept = input.required<string>();

  constructor() {
    const el = inject<ElementRef<HTMLInputElement | HTMLSelectElement>>(ElementRef).nativeElement, form = inject(Form);
    afterRenderEffect(() => { form.again(); language(); el.value = untracked(this.kept); });
  }
}

@Component({
  selector: 'scout-filters',
  imports: [Badge, Kept, Locked, Shows],
  // The fields take the width there is, not that of the longest nation: on a phone they went out of the window.
  styles: ':host { display: contents; } .scout-filters { grid-template-columns: auto minmax(0, 1fr); }',
  template: `<div id="scout-filters" class="scout-filters">
    @if (s.managers().length > 1 && (s.listOpen() || s.askOpen())) {
      <span>{{ t('Manager') }}</span><span class="pair"><select data-sl-manager [attr.aria-label]="t('Manager')" [shows]="hub.manager() ?? ''" (change)="hub.part.setManager(number($event))">
        @for (m of s.managers(); track m.id) { <option [value]="m.id" data-raw>{{ m.name }}</option> }</select>
        <cm-badge [feature]="s.listOpen() ? 'shortlist' : 'scout-request'" /></span>
    }
    <span>{{ t('Presets') }}</span><span class="pair"><button type="button" class="small" data-preset="wonderkids" (click)="s.preset('wonderkids')">{{ t('Wonderkids') }}</button></span>
    <span></span><span class="small">{{ t('19 or younger, potential 180 or more') }}</span>
    <span>{{ t('Age') }}</span><span class="pair"><input type="number" inputmode="numeric" min="0" max="60" data-k="ageMin" [attr.aria-label]="t('Age from')" [kept]="f().ageMin" (input)="set('ageMin', $event)"> – <input
      type="number" inputmode="numeric" min="0" max="60" data-k="ageMax" [attr.aria-label]="t('Age to')" [kept]="f().ageMax" (input)="set('ageMax', $event)"></span>
    @if (s.nationOpen()) {
      <span>{{ t('Nationality') }}</span><span class="pair"><select data-k="nation" [attr.aria-label]="t('Nationality')" [kept]="f().nation" (change)="set('nation', $event)"><option value="">{{ t('Any nationality') }}</option>
        @for (n of nations; track n) { <option [value]="n" data-raw>{{ n }}</option> }</select></span>
    }
    <span>{{ t('Position') }}</span><span class="pair"><select data-k="position" [attr.aria-label]="t('Position')" [kept]="f().position" (change)="set('position', $event)"><option value="">{{ t('Any position') }}</option>
      @for (p of positions(); track $index) { <option [value]="$index">{{ p }}</option> }</select></span>
    <span>{{ t('Potential ≥') }}</span><span class="pair"><input type="number" inputmode="numeric" min="0" max="200" data-k="paMin" [attr.aria-label]="t('Lowest potential ability')" [kept]="f().paMin" (input)="set('paMin', $event)"></span>
    <span>{{ t('Ability ≥') }}</span><span class="pair"><input type="number" inputmode="numeric" min="0" max="200" data-k="caMin" [attr.aria-label]="t('Lowest current ability')" [kept]="f().caMin" (input)="set('caMin', $event)"></span>
    @for (a of f().attrs; track $index) {
      <span>{{ $first ? t('Attributes') : '' }}</span><span class="pair"><select [attr.data-attr]="$index" [attr.aria-label]="t('An attribute')" [kept]="a.name" (change)="s.setAttribute($index, { name: value($event) })"><option value="">{{ t('An attribute') }}</option>
        @for (x of attributes(); track x[0]) { <option [value]="x[0]">{{ x[1] }}</option> }</select>
        ≥ <input type="number" inputmode="numeric" min="1" max="20" [attr.data-min]="$index" [attr.aria-label]="t('Lowest value')" [kept]="a.min" (input)="s.setAttribute($index, { min: value($event) })"></span>
    }
    @if (s.worthOpen()) {
      <span>{{ t('Sort by') }}</span><span class="pair"><select data-k="order" [attr.aria-label]="t('Sort by')" [kept]="f().order" (change)="s.set({ order: value($event) === 'worth' ? 'worth' : '' })"><option value="">{{ t('Potential') }}</option>
        <option value="worth">{{ t('Value for money') }}</option></select><cm-badge feature="value-for-money" /></span>
      @if (s.worth()) {
        <span></span><span class="small" id="scout-worth-note">{{ t("His value and a year's wages, against what players of his ability usually cost in this save.") }}</span>
        <span>{{ t('Value up to') }}</span><span class="pair"><span data-raw>£</span> <input type="text" inputmode="numeric" autocomplete="off" class="scout-money" data-k="valueMax"
          [attr.aria-label]="t('Value up to')" [kept]="valueMax()" (input)="typedValue($event)" (change)="$any($event.target).value = valueMax()"></span>
      }
    } @else { <span data-gate="value-for-money">{{ t('Value for money') }}</span><span id="scout-worth-locked" data-gate="value-for-money"><cm-locked feature="value-for-money" /></span> }
  </div>`,
})
export class ScoutFilters {
  protected readonly t = t;
  protected readonly s = inject(ScoutSearch);
  protected readonly hub = inject(Hub);
  protected readonly f = this.s.filters;
  protected readonly nations: string[] = this.s.model.nationNames();
  protected readonly positions = computed<string[]>(() => { language(); const names: Record<string, string> = positionNames(); return POSITIONS.map((p: string) => names[p] ?? p); });
  protected readonly attributes = computed<[string, string][]>(() => { language(); const names: Record<string, string> = attributeNames(); return ATTRIBUTES.map(({ name }) => [String(name), names[name] ?? String(name)]); });
  protected readonly valueMax = computed(() => (this.f().valueMax === '' ? '' : amount(Number(this.f().valueMax))));

  protected value(e: Event): string { return (e.target as HTMLInputElement | HTMLSelectElement).value; }
  protected number(e: Event): number { return Number(this.value(e)); }
  protected set(key: TextFilter, e: Event): void { this.s.set({ [key]: this.value(e) }); }
  // An amount with the thousands as any language writes them, as in the forms' money boxes.
  protected typedValue(e: Event): void {
    const n = amountOf(this.value(e));
    this.s.set({ valueMax: Number.isNaN(n) ? '' : String(n) });
  }
}
