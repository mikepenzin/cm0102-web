// Add leagues to a career: the player picks a save and the countries, and the page makes a new save beside it (web/leaguesadd.js does the work in
// some two minutes; the save picked is only read). The countries come from the months that were tried (web/addleaguesmonths.js).
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Locked } from '../early';
import { Account, PAGE } from '../page';
import { language, t } from '../texts';
import type { Look, Month, Step, Why } from './types';

@Component({
  selector: 'cm-leagues',
  imports: [Locked],
  styleUrl: './leagues.scss',
  template: `
    @if (locked()) { <cm-locked [feature]="key" /> } @else if (!part.fits) {
      <p id="leagues-browser">{{ t('For now this works in Chrome, Edge and Firefox on a computer.') }}</p>
    } @else if (part.playing()) {
      <p id="leagues-playing">{{ t('A game is running. Save it in the game, load this page again, and come back here before you load a save.') }}</p>
    } @else if (!saves.length) { <p>{{ t('No saved games yet.') }}</p> } @else {
      @switch (state()) {
        @case ('choose') {
          <p>{{ t('More leagues to play and to follow, in a career you already have. You get a new save; the one you pick stays as it is.') }}</p>
          <p class="pick"><label for="leagues-save">{{ t('Saved game') }}</label>
            <select id="leagues-save" (change)="pick($any($event.target).value)">@for (s of saves; track s) { <option [value]="s" [selected]="s === save()" data-raw>{{ s }}</option> }</select>
            @if (look(); as l) { <span class="small" id="leagues-day">{{ day() }}</span> }</p>
          @if (reading()) { <p class="small" role="status">{{ t('Opening the saved game…') }}</p> }
          @if (no(); as w) { <p class="warn" id="leagues-no" role="alert">{{ said(w) }}</p> } @else if (look()) {
            @if (open().length) {
              <fieldset id="leagues-open"><legend>{{ t('Add the leagues of') }}</legend>
                <div class="grid">@for (c of open(); track c) {
                  <label class="check"><input type="checkbox" [value]="c" [checked]="chosen().has(c)" [disabled]="full() && !chosen().has(c)" (change)="toggle(c)"> <span data-raw>{{ c }}</span></label> }</div>
              </fieldset>
              @if (full()) { <p class="small" role="status">{{ t('A career can have 15 countries at most.') }}</p> }
            } @else { <p id="leagues-none"><b>{{ t('Nothing can be added in {month}.', { month: now() }) }}</b></p> }
            @if (later().length || never().length) {
              <section class="not" id="leagues-not"><h3>{{ t('Not in {month}', { month: now() }) }}</h3>
                <p class="small">{{ t('A country is offered only in the months where the new saves we tried were right.') }}</p>
                @if (later().length) { <ul>@for (g of later(); track g.month) { <li><b>{{ t('From {month}:', { month: g.month }) }}</b> <span data-raw>{{ g.names }}</span></li> }</ul> }
                @if (never().length) { <p><b>{{ t('Not possible yet:') }}</b> <span data-raw>{{ never().join(', ') }}</span></p> }
              </section>
            }
            <p class="small" id="leagues-cups">{{ t('A cup of an added country that has already begun this season is not played until next season.') }}</p>
            <div class="row"><span class="small grow">{{ t('Takes two or three minutes.') }}</span>
              <button type="button" class="primary" id="leagues-go" [disabled]="!chosen().size" (click)="go()">{{ t('Make the new save') }}</button></div>
          }
        }
        @case ('work') {
          <p><b data-raw>{{ countries() }}</b></p>
          <ol class="steps" id="leagues-steps">@for (s of steps(); track $index) { <li [class.done]="$index < at()" [class.now]="$index === at()" [attr.aria-current]="$index === at() ? 'step' : null">{{ s }}</li> }</ol>
          <progress [value]="at()" max="5" [attr.aria-label]="t('Making the new save')"></progress>
          <p class="small">{{ t('Keep this window open: closing it stops the work. The save you picked is not touched.') }}</p>
          <div class="row"><span class="grow"></span><button type="button" id="leagues-stop" (click)="halt()">{{ t('Stop') }}</button></div>
        }
        @case ('done') {
          <p id="leagues-done" role="status"><b>{{ t('Your new save is ready:') }} <span data-raw>{{ made() }}</span></b></p>
          <p>{{ t('It passed every check. Load it in the game as any other save.') }}</p>
          <div class="row"><span class="grow"></span><button type="button" class="primary" id="leagues-show" (click)="part.show()">{{ t('Open Saved games') }}</button></div>
        }
        @case ('failed') {
          <p class="warn" id="leagues-failed" role="alert"><b>{{ t('No new save was made.') }}</b> {{ failure() }}</p>
          <p>{{ t('The save you picked is as it was.') }}</p>
          <div class="row"><span class="grow"></span><button type="button" class="primary" id="leagues-back" (click)="state.set('choose')">{{ t('Choose again') }}</button></div>
        }
      }
    }
  `,
})
export class Leagues {
  protected readonly t = t;
  protected readonly key = 'add-leagues';
  private readonly account = inject(Account);
  private readonly page = inject(PAGE);
  protected readonly part = this.page.leagues;
  protected readonly locked = computed(() => this.account.access(this.key).state === 'locked');
  protected readonly saves = this.part.fits ? this.part.saves() : [];
  protected readonly state = signal<'choose' | 'work' | 'done' | 'failed'>('choose');
  protected readonly save = signal('');
  protected readonly reading = signal(false);
  protected readonly look = signal<Look | null>(null);
  protected readonly no = signal<Why | null>(null);
  protected readonly chosen = signal<ReadonlySet<string>>(new Set());
  protected readonly at = signal(0);
  protected readonly made = signal('');
  private readonly why = signal<Why | null>(null);
  private work: AbortController | null = null;

  private month({ month, year }: Month): string {
    return new Date(Date.UTC(year, month, 1)).toLocaleDateString(language() === 'en' ? 'en-GB' : language(), { month: 'long', year: 'numeric', timeZone: 'UTC' });
  }
  private readonly date = computed(() => { const l = this.look(); return l && new Date(Date.UTC(l.day.year, 0, 1 + l.day.day)); });
  protected readonly day = computed(() => this.date()?.toLocaleDateString(language() === 'en' ? 'en-GB' : language(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) ?? '');
  protected readonly now = computed(() => { const d = this.date(); return d ? this.month({ month: d.getUTCMonth(), year: d.getUTCFullYear() }) : ''; });
  private of(state: string): string[] { return (this.look()?.countries ?? []).filter((c) => c.state === state).map((c) => c.name); }
  protected readonly open = computed(() => this.of('open'));
  protected readonly never = computed(() => this.of('no'));
  protected readonly later = computed(() => {
    const at = ({ month, year }: Month) => 12 * year + month, months = new Map<number, string[]>();
    for (const c of this.look()?.countries ?? []) if (c.from) months.set(at(c.from), [...months.get(at(c.from)) ?? [], c.name]);
    return [...months].sort((a, b) => a[0] - b[0]).map(([m, names]) => ({ month: this.month({ month: m % 12, year: Math.floor(m / 12) }), names: names.join(', ') }));
  });
  protected readonly full = computed(() => this.chosen().size >= (this.look()?.room ?? 0));
  protected readonly countries = computed(() => [...this.chosen()].join(', '));
  protected readonly steps = computed(() => [t('Reading your career'), t('Making a second game of the same season, for the clubs and players'), t('Putting them into a new save'), t('Loading the new save for the first time'), t('Checking it')]);
  protected readonly failure = computed(() => { const w = this.why(); return w?.key ? this.said(w) : t('Something in it was not right, so it was not kept. Try fewer countries, or another month of the career.'); });
  protected said(w: Why): string { language(); return this.part.said(w); }

  constructor() {
    inject(DestroyRef).onDestroy(() => this.work?.abort());
    if (this.saves.length && !this.locked()) void this.pick(this.saves[0]!);
  }

  protected async pick(name: string): Promise<void> {
    this.save.set(name); this.look.set(null); this.no.set(null); this.chosen.set(new Set()); this.reading.set(true);
    const mine = () => this.save() === name;
    try { const l = await this.part.look(name); if (mine()) { this.look.set(l); this.no.set(l.no); } }
    catch (err) { this.page.log(`page: leagues: ${name} was not read: ${(err as Why)?.message ?? err}`); if (mine()) this.no.set(err as Why); }
    finally { if (mine()) this.reading.set(false); }
  }

  protected toggle(name: string): void {
    this.chosen.update((was) => { const now = new Set(was); if (!now.delete(name)) now.add(name); return now; });
  }

  protected async go(): Promise<void> {
    const work = this.work = new AbortController(), order: Step[] = ['read', 'season', 'merge', 'load', 'check'];
    this.at.set(0); this.state.set('work');
    try {
      this.made.set(await this.part.add(this.save(), this.open().filter((c) => this.chosen().has(c)), { onStep: (s) => this.at.set(order.indexOf(s)), stop: work.signal }));
      this.state.set('done');
    } catch (err) {
      if (work.signal.aborted) return;
      this.why.set(err as Why); this.state.set('failed');
    }
  }

  protected halt(): void { this.work?.abort(); this.state.set('choose'); }
}
