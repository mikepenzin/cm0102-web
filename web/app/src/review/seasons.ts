// The seasons of a save's manager, the newest first; with more than one manager who has a season, which of them.
import { Component, input, output } from '@angular/core';
import { t } from '../texts';
import type { Career, Manager, Running, Season } from './types';
import * as w from './words';

@Component({
  selector: 'rv-seasons',
  template: `
    @if (!managers().length) {
      <p class="small">{{ t('No finished season yet: the first review comes at the end of the season') }}</p>
    } @else {
      <p class="small" data-raw>{{ file() }}</p>
      @if (managers().length > 1) {
        <label class="rv-manager">{{ t('Manager') }}
          <select #pick id="review-manager" (change)="manager.emit(+pick.value)">
            @for (m of managers(); track m.id) { <option [value]="m.id" [selected]="m.id === chosen()" data-raw>{{ m.clubName ? m.name + ', ' + m.clubName : m.name }}</option> }
          </select>
        </label>
      }
      <ul class="rv-seasons">
        @for (s of career().seasons(chosen()); track $index) {
          @if (s.running) {
            <li><span class="rv-year">{{ s.called }}</span><span class="rv-what"><span data-raw>{{ s.clubName }}</span> · {{ t('Running season') }}</span><span></span></li>
          } @else {
            @let won = trophies(s);
            <li><span class="rv-year">{{ s.called }}</span>
              <span class="rv-what" [class.gold]="won"><span data-raw>{{ s.clubName }}</span> · @if (s.half) { <span data-raw>{{ w.month(s) }}</span> · }{{ w.finish(s) }}@if (won) { · <span data-raw>{{ won }}</span> }</span>
              <button type="button" [attr.data-review-year]="s.year" [attr.data-review-half]="s.half ?? 0" [attr.data-review-n]="s.n ?? 1" (click)="season.emit(s)">{{ t('Review') }}</button></li>
          }
        }
      </ul>
    }
  `,
})
export class Seasons {
  readonly career = input.required<Career>();
  readonly file = input.required<string>();
  readonly managers = input.required<Manager[]>();       // who have a season
  readonly chosen = input.required<number>();
  readonly manager = output<number>();
  readonly season = output<Season>();

  protected readonly t = t;
  protected readonly w = w;
  protected trophies(s: Season | Running): string { return s.running ? '' : this.career().trophies(s.club, s).filter((x) => x.won).map((x) => x.compName).join(', '); }
}
