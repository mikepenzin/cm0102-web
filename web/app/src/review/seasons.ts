// The seasons of a save's manager, the newest first; with more than one manager who has a season, which of them. As the timeline of
// the career (../timeline/, early access 'career-timeline'); without it a plain list. No @defer here: it draws a frame of its own first, 70 ms on a slow phone.
import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { fromCareer, readFacts } from '/story.js';
import { Locked } from '../early';
import { Account, PAGE } from '../page';
import { released } from '../press';
import { t } from '../texts';
import { Timeline } from '../timeline/timeline';
import type { Running as Now, StorySeason } from '../timeline/types';
import type { Career, Manager, Running, Season } from './types';
import * as w from './words';

// What the timeline needs of the players and matches, once read of a career: back from a season's review nothing is read again.
type Facts = NonNullable<Awaited<ReturnType<typeof readFacts>>>;
const read = new WeakMap<Career, Map<number, Facts>>();

@Component({
  selector: 'rv-seasons',
  imports: [Locked, NgTemplateOutlet, Timeline],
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
      @if (timeline()) {
        <cm-timeline [whose]="whose()" [name]="name()" [seasons]="seasons()" [running]="running()" [reading]="reading()" (review)="season.emit(asSeason($event))" />
      } @else {
        <ng-container [ngTemplateOutlet]="plain" />
        <cm-locked feature="career-timeline" (leaving)="leaving.emit()" />
      }
      <ng-template #plain>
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
      </ng-template>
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
  readonly leaving = output();                            // to sign in: the window closes

  private readonly page = inject(PAGE);
  private readonly account = inject(Account);
  protected readonly timeline = computed(() => this.account.access('career-timeline').state !== 'locked');
  private readonly facts = signal<Facts | undefined>(undefined);
  protected readonly reading = signal(false);
  protected readonly name = computed(() => this.managers().find((m) => m.id === this.chosen())?.name ?? '');
  protected readonly whose = computed(() => ({ career: this.career(), manager: this.chosen() }));      // another object for another manager, or back to the first
  protected readonly seasons = computed(() => fromCareer(this.career(), this.chosen(), this.facts()) as unknown as StorySeason[]);
  protected readonly running = computed<Now | null>(() => { const s = this.career().seasons(this.chosen()).find((x) => x.running); return s ? { called: s.called, club: { id: s.club, name: s.clubName } } : null; });

  protected readonly t = t;
  protected readonly w = w;
  constructor() {
    let turn = 0;
    inject(DestroyRef).onDestroy(() => { turn++; });
    // The places and the trophies stand at once; the players and the matches of all the seasons follow, read in small pieces.
    effect(() => {
      const career = this.career(), manager = this.chosen(), mine = ++turn;
      if (!this.timeline() || !this.managers().length) return;
      untracked(async () => {
        const kept = read.get(career)?.get(manager);
        this.facts.set(kept);
        this.reading.set(!kept);
        if (kept) return;
        await new Promise((r) => { setTimeout(r, 100); });          // the timeline is drawn first
        if (mine !== turn) return;
        const t0 = Date.now();
        try {
          const got = await readFacts(career, manager, { pause: () => new Promise<void>((r) => { setTimeout(r); }), gone: () => mine !== turn });
          if (!got || mine !== turn) return;
          read.set(career, (read.get(career) ?? new Map<number, Facts>()).set(manager, got));
          this.page.log(`page: the career's timeline, ${got.size} seasons read in ${Date.now() - t0} ms`);
          await released();                                          // lines are added to the seasons, and the Review buttons move
          if (mine !== turn) return;
          this.facts.set(got);
        } catch (err) { this.page.log(`page: the career's timeline: ${(err as Error)?.message}`); }
        if (mine === turn) this.reading.set(false);
      });
    });
  }
  protected asSeason(ref: unknown): Season { return ref as Season; }
  protected trophies(s: Season | Running): string { return s.running ? '' : this.career().trophies(s.club, s).filter((x) => x.won).map((x) => x.compName).join(', '); }
}
