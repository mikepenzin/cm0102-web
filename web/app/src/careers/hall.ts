// The hall of fame of a career: five names each, and what they leave out.
import { Component, computed, input } from '@angular/core';
import { t, tn } from '../texts';
import type { Career, HallRow } from './types';
import * as w from './words';

@Component({
  selector: 'cd-hall',
  styles: `
    :host { display: block; }
    .cols { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 0 26px; }
    h4 { font-size: 14px; margin: 6px 0 4px; }
    ol { list-style: none; margin: 0; padding: 0; }
    li { display: grid; grid-template-columns: 20px minmax(0, 1fr) auto; gap: 6px; padding: 7px 0; border-top: 1px solid var(--line); overflow-wrap: anywhere; }
    li i { font-style: normal; color: var(--muted); }
    small { display: block; color: var(--muted); font-size: 12px; }
    li b { font-size: 15px; font-variant-numeric: tabular-nums; }
    li:first-child b { color: var(--warn); }
    .notes { margin-top: 12px; }
    .notes p { margin: 0 0 4px; }
    @media (max-width: 560px) { .cols { grid-template-columns: minmax(0, 1fr); } h4 { margin-top: 14px; } }
  `,
  template: `
    @if (lists().length) {
      <div class="cols">
        @for (l of lists(); track $index) {
          <section [attr.aria-labelledby]="'cd-hall-' + $index">
            <h4 [id]="'cd-hall-' + $index">{{ l.title }}</h4>
            <ol>
              @for (p of l.rows; track $index) {
                <li><i aria-hidden="true">{{ $index + 1 }}</i><span><span data-raw>{{ p.name }}</span>@if (l.games) { <small>{{ tn(p.games, { one: '{n} league game', other: '{n} league games' }) }}</small> } @else { <small data-raw>{{ p.club }}</small> }</span><b>{{ l.of(p) }}</b></li>
              }
            </ol>
          </section>
        }
      </div>
    } @else { <p>{{ t('No players yet: the diary has not read them from the save.') }}</p> }
    <div class="notes small">
      @if (lists().length) { <p>{{ t('League games of the seasons you finished at the club. Ratings: 30 league games or more.') }}</p> }
      @if (early().later.length) { <p>{{ t('{seasons}: the game adds the players to the save in the summer, so not all are counted here yet.', { seasons: w.years(early().later, career().strip) }) }}</p> }
      @if (early().never.length) { <p>{{ t('{seasons}: the save went before the game had added all players, so not all are counted here.', { seasons: w.years(early().never, career().strip) }) }}</p> }
      @if (hall().incomplete.length) { <p>{{ t('{seasons}: some players had left the save before the diary read it, so they are not counted here.', { seasons: w.years(hall().incomplete, career().strip) }) }}</p> }
      @if (unread().later.length) { <p>{{ t('{seasons}: players not read yet.', { seasons: w.years(unread().later, career().strip) }) }}</p> }
      @if (unread().never.length) { <p>{{ t('{seasons}: the save went before the diary read the players.', { seasons: w.years(unread().never, career().strip) }) }}</p> }
    </div>
  `,
})
export class Hall {
  readonly career = input.required<Career>();
  protected readonly w = w;
  protected readonly hall = computed(() => this.career().hall);
  // A season whose save is gone can't be read any more.
  private readonly saved = computed(() => new Set(this.career().seasons.filter((s) => !s.gap && s.save).map((s) => s.year)));
  private split(all: number[]): { later: number[]; never: number[] } { return { later: all.filter((y) => this.saved().has(y)), never: all.filter((y) => !this.saved().has(y)) }; }
  protected readonly unread = computed(() => this.split(this.hall().unread));
  protected readonly early = computed(() => this.split(this.hall().early));
  protected readonly t = t;
  protected readonly tn = tn;
  protected readonly lists = computed(() => [
    { title: t('Most league games'), rows: this.hall().games, games: false, of: (p: HallRow) => w.number(p.games) },
    { title: t('Most league goals'), rows: this.hall().goals, games: false, of: (p: HallRow) => w.number(p.goals) },
    { title: t('Best average rating'), rows: this.hall().rating, games: true, of: (p: HallRow) => w.rating(p.rating) },
  ].filter((l) => l.rows.length));
}
