// One player of the Progress tab: a row that opens in place to each attribute that changed.
import { Component, computed, input, output } from '@angular/core';
import { t } from '../../texts';
import type { Change } from './types';
import * as w from './words';

@Component({
  selector: 'pg-row',
  styleUrl: './progress.scss',
  host: { '[class.on]': 'open()', '[class.plain]': '!numbers()' },
  template: `
    @let c = change(); @let d = c.diff;
    <button type="button" class="line" [id]="'pg-' + c.row" [attr.aria-expanded]="open()" (click)="toggle.emit()">
      <span class="who"><b data-raw>{{ c.name }}</b> <small data-raw>{{ c.now.pos }}</small></span>
      @if (numbers()) { <span class="sum" [class.up]="d.sum > 0" [class.dn]="d.sum < 0">{{ w.signed(d.sum) }}</span>
      <span class="top">
        @for (k of moved().slice(0, 3); track k) { <span>{{ w.attribute(k) }} <b [class.up]="d.attrs[k] > 0" [class.dn]="d.attrs[k] < 0">{{ w.signed(d.attrs[k]) }}</b></span> }
        @empty { <span>{{ t('No change') }}</span> }
        @if (moved().length > 3) { <span>{{ t('{n} more', { n: moved().length - 3 }) }}</span> }
      </span> }
      <span class="val"><span class="lab">{{ t('Value') }} </span>@if (d.value) { <i>{{ w.money(c.was.value) }} →</i> }{{ ' ' }}{{ w.money(c.now.value) }}</span>
      <span class="wag">@if (d.wage) { <i>{{ w.money(c.was.wage) }} →</i> }{{ ' ' }}{{ w.money(c.now.wage) }}</span>
      <span class="age"><span class="lab">{{ t('Age') }} </span>@if (d.age) { <i>{{ c.was.age }} →</i> }{{ ' ' }}{{ c.now.age }}</span>
      <span class="chev" aria-hidden="true" data-raw>▾</span>
    </button>
    @if (open()) {
      <div class="details">
        @if (where()) { <p class="small" data-raw>{{ where() }}</p> }
        <p class="small wage-line">{{ t('Wage a week') }}: @if (d.wage) { <i>{{ w.money(c.was.wage) }} →</i> }{{ ' ' }}{{ w.money(c.now.wage) }}</p>
        @if (d.pos) { <p class="small">{{ t('Position') }}: <span data-raw>{{ c.was.pos }} → {{ c.now.pos }}</span></p> }
        @if (c.now.contract; as end) {
          <p class="small">{{ was() && was() !== w.day(end) ? t('Contract until {date} (was {before})', { date: w.day(end), before: was() }) : t('Contract until {date}', { date: w.day(end) }) }}</p>
        }
        @if (c.now.at !== c.now.club && loan()) { <p class="small">{{ t('On loan at {club}', { club: loan() }) }}</p> }
        @if (numbers()) {
        <ul>
          @for (k of all(); track k) {
            <li><span>{{ w.attribute(k) }}@if (!w.isShown(k)) { <small> {{ t('Hidden') }}</small> }</span><span class="num"><i>{{ c.was.attrs[k] }} →</i> {{ c.now.attrs[k] }}</span>
              <b [class.up]="d.attrs[k] > 0" [class.dn]="d.attrs[k] < 0">{{ w.signed(d.attrs[k]) }}</b></li>
          }
        </ul>
        @if (SHOWN - moved().length; as rest) { <p class="small">{{ moved().length ? w.attributesLeft(rest) : t('None of his attributes changed.') }}</p> }
        }
      </div>
    }
  `,
})
export class Row {
  readonly change = input.required<Extract<Change, { status: 'stayed' | 'joined' | 'left' }>>();
  readonly open = input(false);
  readonly numbers = input(true);                // his attributes; false while the game hides them
  readonly extra = input(false);                 // the hidden attributes of the game's own option too
  readonly clubs = input.required<Map<number, string>>();
  readonly toggle = output<void>();
  protected readonly t = t;
  protected readonly w = w;
  protected readonly SHOWN = 31;
  protected readonly moved = computed(() => w.moved(this.change().diff, w.isShown));
  protected readonly all = computed(() => [...this.moved(), ...(this.extra() ? w.moved(this.change().diff, w.isExtra) : [])]);
  protected readonly where = computed(() => w.where(this.change(), this.clubs()));
  protected readonly was = computed(() => w.day(this.change().was.contract));
  protected readonly loan = computed(() => this.clubs().get(this.change().now.at) ?? '');
}
