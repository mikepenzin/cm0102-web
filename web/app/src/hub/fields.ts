// The fields of Squad Hub's forms (the page's one field system: web/index.html, "The fields"). A field shows the model's value
// and tells what the player gave. The form writes it and calls Form.drawn(): then every box shows the model's value again, also
// where the text typed was cut or refused.
import { Component, Directive, ElementRef, Injectable, afterRenderEffect, booleanAttribute, computed, inject, input, output, signal } from '@angular/core';
import { amount, amountOf } from '../texts';
import { Hub } from './hub';
import { band } from '/playerwords.js';

// One for each form: in its providers.
@Injectable()
export class Form {
  private readonly part = inject(Hub).part;
  private readonly times = signal(0);
  marks = false;                                            // a box with another value than at first is marked, as in the player's form
  readonly offered = signal<ReadonlyMap<string, number>>(new Map());     // the last people or clubs offered: label → id

  drawn(): void { this.times.update((n) => n + 1); }
  again(): number { return this.times(); }

  offer(kind: 'person' | 'club', text: string): void {
    if (!this.offered().has(text.trim())) this.offered.set(this.part.offers(kind, text));      // a choice made keeps its list
  }
}

// The model's value in a box. The one with the focus is drawn with care (review C341: an amount typed was added to the old one):
// - while the player types in it, nothing is written into it; left, it is drawn at the next drawing, not at once: what was given
//   a moment before has not come back from the form yet, and the old value would show until then;
// - money stays in plain digits there, as HubMoney's focus made it;
// - after Enter, and wherever its text is written anew, all of it is chosen: what is typed next replaces it. A click into
//   money after Enter chooses it all again, as the first click did: the box is left before it, so that it gets the focus anew.
@Directive({ selector: '[shows]' })
export class Shows {
  readonly shows = input.required<string | number | boolean>();

  constructor() {
    const el = inject<ElementRef<HTMLInputElement | HTMLSelectElement>>(ElementRef).nativeElement, form = inject(Form);
    const left = signal(0);
    let typing = false, waits = false, entered = false, first: string | null = null;
    // What the box says of itself while it is typed in, and after: whether it is changed, and the colour of a value of 1 to 20.
    const tell = (): void => {
      const now = el.type === 'checkbox' ? String((el as HTMLInputElement).checked) : el.dataset['money'] !== undefined ? String(amountOf(el.value)) : el.value;
      first ??= now;
      if (form.marks) el.classList.toggle('changed', now !== first);
      if (el.dataset['band'] !== undefined) el.dataset['band'] = band(el.value);
    };
    const draw = (v: string | number | boolean): void => { write(v); tell(); };
    const write = (v: string | number | boolean): void => {
      if (typeof v === 'boolean') { (el as HTMLInputElement).checked = v; return; }
      waits = typing;
      if (typing) return;
      const has = el === document.activeElement, text = has && el.dataset['money'] !== undefined ? String(amountOf(String(v))) : String(v);
      if (el.value === text) return;
      el.value = text;
      if (has && el instanceof HTMLInputElement) el.select();
    };
    el.addEventListener('input', tell);
    if (el instanceof HTMLInputElement) {
      el.addEventListener('input', () => { typing = true; entered = false; });
      // A change with the focus still here is Enter's (the box that is left has none by then; the page's keys do not come here). But
      // a date tells one at each digit that makes a date, also of the year 2 on the way to 2004: it is typed in until it is left (and
      // select() would take the player back to its first part, in Chrome 109).
      el.addEventListener('change', () => {
        typing = el.type === 'date';
        entered = !typing && el === document.activeElement;
        if (entered && el.type !== 'checkbox') el.select();
      });
      el.addEventListener('mousedown', () => { if (entered && el.dataset['money'] !== undefined) el.blur(); });
      el.addEventListener('blur', () => { typing = entered = false; if (waits) left.update((n) => n + 1); });
    }
    afterRenderEffect(() => {                              // after the choices of a select are there
      const v = this.shows();
      form.again();
      left();
      draw(v);
    });
  }
}

const valueOf = (e: Event): string => (e.target as HTMLInputElement | HTMLSelectElement).value;

@Component({
  selector: 'hub-number',
  imports: [Shows],
  styles: ':host { display: contents; }',
  template: `<label [class.big]="max() > 255"><span [attr.title]="hint() || null">@if (hint()) {<bdi data-raw>{{ label() }}</bdi>} @else {{{ label() }}}</span><input type="number" inputmode="numeric" step="1" [min]="min()" [max]="max()"
    [attr.data-cf]="field()" [attr.data-band]="max() === 20 ? band(value()) : null" [shows]="value()" (change)="given.emit(number($event))"></label>`,
})
export class HubNumber {
  readonly field = input.required<string>();
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly min = input(0);
  readonly max = input.required<number>();
  readonly hint = input('');                                 // for a label cut short
  readonly given = output<number>();
  protected readonly band = band;
  protected number(e: Event): number { return Number(valueOf(e)); }
}

// In the language's own way of writing it; with the focus the plain digits, all chosen, so what is typed replaces them.
@Component({
  selector: 'hub-money',
  imports: [Shows],
  styles: ':host { display: contents; }',
  template: `<label class="big"><span>{{ label() }}</span><input type="text" inputmode="numeric" data-money autocomplete="off" [attr.data-cf]="field()"
    [shows]="text()" (focus)="plain($event)" (blur)="written($event)" (change)="given.emit(amountOf($event))"></label>`,
})
export class HubMoney {
  readonly field = input.required<string>();
  readonly label = input.required<string>();
  readonly value = input.required<number>();
  readonly given = output<number>();
  protected readonly text = computed(() => amount(this.value()));
  protected amountOf(e: Event): number { return amountOf(valueOf(e)); }
  protected plain(e: Event): void {
    const box = e.target as HTMLInputElement, n = amountOf(box.value);
    if (Number.isFinite(n)) box.value = String(n);
    box.select();
  }
  protected written(e: Event): void {
    const box = e.target as HTMLInputElement, n = amountOf(box.value);
    if (box.value.trim() !== '' && Number.isFinite(n)) box.value = amount(n);
  }
}

@Component({
  selector: 'hub-tick',
  imports: [Shows],
  styles: ':host { display: contents; }',
  template: `<label><input type="checkbox" [attr.data-cf]="field()" [disabled]="disabled()" [shows]="value()" (change)="given.emit(on($event))"><span>{{ label() }}</span></label>`,
})
export class HubTick {
  readonly field = input.required<string>();
  readonly label = input.required<string>();
  readonly value = input.required<boolean>();
  readonly disabled = input(false, { transform: booleanAttribute });
  readonly given = output<boolean>();
  protected on(e: Event): boolean { return (e.target as HTMLInputElement).checked; }
}

@Component({
  selector: 'hub-text',
  imports: [Shows],
  styles: ':host { display: contents; }',
  template: `<label [class.big]="!full()"><span>{{ label() }}</span><input type="text" autocomplete="off" spellcheck="false" [attr.data-cf]="field()" [maxLength]="max()" [shows]="value()" (change)="given.emit(text($event))"></label>`,
})
export class HubText {
  readonly field = input.required<string>();
  readonly label = input.required<string>();
  readonly value = input.required<string>();
  readonly max = input.required<number>();
  readonly full = input(false, { transform: booleanAttribute });      // the box as wide as its place
  readonly given = output<string>();
  protected text(e: Event): string { return valueOf(e); }
}

export interface Day { year: number; month: number; day: number }

@Component({
  selector: 'hub-date',
  imports: [Shows],
  styles: ':host { display: contents; }',
  template: `<label class="when"><span>{{ label() }}</span><input type="date" [attr.data-cf]="field()" [min]="min()" [max]="max()" [shows]="text()" (change)="day($event)"></label>`,
})
export class HubDate {
  readonly field = input.required<string>();
  readonly label = input.required<string>();
  readonly value = input.required<Day | null>();
  readonly min = input.required<string>();
  readonly max = input('2060-12-31');
  readonly given = output<Day>();
  readonly none = output();                                 // emptied
  protected readonly text = computed(() => { const d = this.value(); return d ? [d.year, d.month, d.day].map((n, i) => String(n).padStart(i ? 2 : 4, '0')).join('-') : ''; });
  // One of a year the save cannot hold (savedit.js readDate): nothing is given.
  protected day(e: Event): void {
    if (!valueOf(e)) { this.none.emit(); return; }
    const [year, month, day] = valueOf(e).split('-').map(Number);
    if (year! > 1900 && year! < 10000) this.given.emit({ year: year!, month: month!, day: day! });
  }
}

export type Choices = readonly (readonly [number, string])[];

@Component({
  selector: 'hub-choice',
  imports: [Shows],
  styles: ':host { display: contents; }',
  template: `<label class="choice"><span>{{ label() }}</span><select [attr.data-cf]="field()" [shows]="value()" (change)="given.emit(number($event))">
    @for (c of choices(); track c[0]) { <option [value]="c[0]">{{ c[1] }}</option> }
  </select></label>`,
})
export class HubChoice {
  readonly field = input.required<string>();
  readonly label = input.required<string>();
  readonly choices = input.required<Choices>();
  readonly value = input.required<number>();
  readonly given = output<number>();
  protected number(e: Event): number { return Number(valueOf(e)); }
}

export type Picked = readonly [at: number, id: number];

// People or clubs, typed by name with suggestions; an empty box is none (-1). A name that is none of those offered writes
// nothing and stays in the box. The form has the list they share: <datalist id="club-picks">.
@Component({
  selector: 'hub-names',
  imports: [Shows],
  host: { class: 'pref' },
  template: `<h5>{{ label() }}</h5>
    @for (id of ids(); track $index) {
      <input type="text" list="club-picks" autocomplete="off" spellcheck="false" data-raw [attr.data-pick]="field() + ':' + $index" [attr.data-kind]="kind()"
        [placeholder]="none()" [shows]="name(id)" (input)="form.offer(kind(), $any($event.target).value)" (change)="choose($index, $event)">
    }`,
})
export class HubNames {
  readonly field = input.required<string>();
  readonly label = input.required<string>();
  readonly none = input.required<string>();
  readonly kind = input.required<'person' | 'club'>();
  readonly ids = input.required<number[]>();
  readonly given = output<Picked>();
  readonly unknown = output();
  protected readonly form = inject(Form);
  private readonly part = inject(Hub).part;

  protected name(id: number): string { return this.kind() === 'person' ? this.part.personLabel(id) : id >= 0 ? this.part.clubLabel(id) : ''; }
  protected choose(at: number, e: Event): void {
    const typed = valueOf(e).trim(), id = typed ? this.form.offered().get(typed) : -1;
    if (id === undefined) this.unknown.emit(); else this.given.emit([at, id]);
  }
}
