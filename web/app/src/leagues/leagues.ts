// Add leagues to a career: the player picks a save and the countries, and the page makes a new save beside it (web/leaguesadd.js does the work in
// some two minutes; the save picked is only read). The countries come from the months that were tried (web/addleaguesmonths.js).
import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, signal } from '@angular/core';
import { Locked } from '../early';
import { Account, PAGE } from '../page';
import { language, t } from '../texts';
import type { Added, Look, Month, Step, Why } from './types';

// web/leaguespart.js CUT, for a page that the phone closed.
const CUT: Why = { key: 'The work was interrupted: this page has to stay open, with the screen on, until the new save is ready. Try again, with one country if it happens again.', message: '' };

@Component({
  selector: 'cm-leagues',
  imports: [Locked],
  styleUrl: './leagues.scss',
  template: `
    <div class="body">
    @if (phone?.alone && !locked() && (state() === 'work' || (state() === 'choose' && look() && !no() && open().length))) { <p class="warn" id="leagues-phone">{{ t('Keep this page open and the screen on until the new save is ready. On a phone it can take several minutes.') }}</p> }
    @if (locked()) { <cm-locked [feature]="key" /> } @else if (!part.fits) {
      <p id="leagues-browser">{{ t('For now this works in Chrome, Edge and Firefox (115 or newer) on a computer.') }}</p>
      <p id="leagues-elsewhere">@if (account.me()?.user?.cloud) { {{ t('Cloud Saves are on: open the game on a computer and add the leagues there. The new save comes to this device the next time the game starts here.') }} } @else { {{ t('Download the save in Saved games, upload it on the computer and add the leagues there. The new save comes back the same way.') }} }</p>
    } @else if (phone && !phone.alone) {
      <p>{{ t('On a phone this needs the memory that the game holds, so the page loads again with this window only.') }}</p>
      <p><b>{{ t('Save your game first: what you did since your last save is lost.') }}</b></p>
    } @else if (part.playing()) {
      <p id="leagues-playing">{{ t('A game is running, and this work needs the memory it holds. Save it in the game, load this page again, and come back here before you load a save. The work starts from the save as you last saved it.') }}</p>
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
              @if (phone) { <p>{{ t('On a phone, two countries at most at a time.') }}</p> }
              <fieldset id="leagues-open"><legend>{{ t('Add the leagues of') }}</legend>
                <div class="grid">@for (c of open(); track c) {
                  <label class="check"><input type="checkbox" [value]="c" [checked]="chosen().has(c)" [disabled]="full() && !chosen().has(c)" (change)="toggle(c)"> <span data-raw>{{ c }}</span></label> }</div>
              </fieldset>
              @if (noRoom()) { <p class="small" role="status">{{ t('A career can have 15 countries at most.') }}</p> }
            } @else { <p id="leagues-none"><b>{{ t('Nothing can be added in {month}.', { month: now() }) }}</b></p> }
            @if (later().length) {
              <section class="not" id="leagues-later"><h3>{{ t('Later in this career') }}</h3>
                <p class="small">{{ t('Each country can be added only in some months. Play on to the month, save, and come back.') }}</p>
                <ul>@for (g of later(); track g.month) { <li><b>{{ t('From {month}:', { month: g.month }) }}</b>&ngsp;<span data-raw>{{ g.names }}</span></li> }</ul>
              </section>
            }
            @if (never().length) {
              <section class="not" id="leagues-never"><h3>{{ t('Not possible yet') }}</h3>
                <p class="small">{{ t('These countries cannot be added to this career yet, in any month that we have tried.') }}</p>
                <p data-raw>{{ never().join(', ') }}</p>
              </section>
            }
            @if (open().length) {
              <p class="small" id="leagues-cups">{{ t('Most cups of an added country are still played this season. One whose day has passed, a super cup in August for example, comes next season.') }}</p>
              @if (!phone) { <p class="small" id="leagues-time">{{ minutes() }}</p> }
            }
          }
        }
        @case ('work') {
          <p><b data-raw>{{ countries() }}</b></p>
          <ol class="steps" id="leagues-steps">@for (s of steps(); track $index) { <li [class.done]="$index < at()" [class.now]="$index === at()" [attr.aria-current]="$index === at() ? 'step' : null">{{ s }}</li> }</ol>
          <p class="small">{{ t('Keep this window open: closing it stops the work. The save you picked is not touched.') }}</p>
        }
        @case ('done') {
          <p id="leagues-done" role="status"><b>{{ t('Your new save is ready:') }} <span data-raw>{{ made() }}</span></b></p>
          <p>{{ t('It passed every check. Load it in the game as any other save.') }}</p>
          <section class="not" id="leagues-added"><h3>{{ t('Added') }}</h3>
            <ul>@for (a of added(); track a.name) { <li><b data-raw>{{ a.name }}</b>@if (a.first) {<span>&ngsp;{{ t('first league match {date}', { date: a.first }) }}</span>}</li> }</ul>
            @if (waits(); as w) { <p class="small" id="leagues-waits">{{ w }}</p> }</section>
        }
        @case ('failed') {
          @if (why()?.download) {
            <p class="warn" id="leagues-failed" role="alert"><b>{{ t('The new save is made, but this browser did not keep it.') }}</b> {{ failure() }}</p>
            <p>{{ t('Download it now: it goes when you close this window. Later you can upload it in Saved games.') }}</p>
          } @else {
            <p class="warn" id="leagues-failed" role="alert"><b>{{ t('No new save was made.') }}</b> {{ failure() }}</p>
          }
          <p>{{ t('The save you picked is as it was.') }}</p>
        }
      }
    }
    </div>
    <div class="row foot">
      @if (state() === 'choose' && look() && !no() && open().length && !chosen().size) { <span class="small" id="leagues-tick">{{ t('Tick at least one country.') }}</span> }
      <span class="grow"></span>
      @if (state() === 'work') { <button type="button" id="leagues-stop" (click)="halt()">{{ t('Stop') }}</button> } @else {
        <button type="button" id="leagues-shut" (click)="part.close()">{{ t('Close') }}</button>
      }
      @switch (state()) {
        @case ('choose') { @if (phone && !phone.alone && !locked()) { <button type="button" class="primary" id="leagues-alone" (click)="phone.open()">{{ t('Open it on its own') }}</button> } @if (look() && !no() && open().length) { <button type="button" class="primary" id="leagues-go" [disabled]="!chosen().size" (click)="go()">{{ t('Make the new save') }}</button> } }
        @case ('done') { @if (phone) { <button type="button" class="primary" id="leagues-game" (click)="phone.game()">{{ t('Back to the game') }}</button> } @else { <button type="button" class="primary" id="leagues-show" (click)="part.show()">{{ t('Open Saved games') }}</button> } }
        @case ('failed') {
          @if (why()?.download) { <button type="button" class="primary" id="leagues-download" (click)="why()?.download?.()">{{ t('Download') }}</button> }
          @else { <button type="button" class="primary" id="leagues-back" (click)="again()">{{ t('Choose again') }}</button> }
        }
      }
    </div>
  `,
})
export class Leagues {
  protected readonly t = t;
  protected readonly key = 'add-leagues';
  protected readonly account = inject(Account);
  private readonly page = inject(PAGE);
  protected readonly part = this.page.leagues;
  protected readonly locked = computed(() => this.account.access(this.key).state === 'locked');
  protected readonly phone = this.part.phone ?? null;
  protected readonly saves = this.part.fits && (!this.phone || this.phone.alone) ? this.part.saves() : [];
  protected readonly state = signal<'choose' | 'work' | 'done' | 'failed'>('choose');
  protected readonly save = signal('');
  protected readonly reading = signal(false);
  protected readonly look = signal<Look | null>(null);
  protected readonly no = signal<Why | null>(null);
  protected readonly chosen = signal<ReadonlySet<string>>(new Set());
  protected readonly at = signal(0);
  protected readonly made = signal('');
  private readonly told = signal<Added>({ countries: [], cups: [] });
  protected readonly why = signal<Why | null>(null);
  private work: AbortController | null = null;

  private month({ month, year }: Month): string {
    return new Date(Date.UTC(year, month, 1)).toLocaleDateString(language() === 'en' ? 'en-GB' : language(), { month: 'long', year: 'numeric', timeZone: 'UTC' });
  }
  private readonly date = computed(() => { const l = this.look(); return l && new Date(Date.UTC(l.day.year, 0, 1 + l.day.day)); });
  private on(date: Date): string { return date.toLocaleDateString(language() === 'en' ? 'en-GB' : language(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }); }
  protected readonly day = computed(() => { const d = this.date(); return d ? this.on(d) : ''; });
  protected readonly added = computed(() => this.told().countries.map(({ name, first }) => ({ name, first: first && this.on(new Date(Date.UTC(first.year, 0, 1 + first.day))) })));
  protected readonly waits = computed(() => { const { cups } = this.told(); return !cups ? t('Some of their cups have begun without them and are played from next season.') : cups.length ? t('Begun already, so played from next season: {cups}', { cups: cups.join(', ') }) : ''; });
  protected readonly now = computed(() => { const d = this.date(); return d ? this.month({ month: d.getUTCMonth(), year: d.getUTCFullYear() }) : ''; });
  private of(state: string): string[] { return (this.look()?.countries ?? []).filter((c) => c.state === state).map((c) => c.name); }
  protected readonly open = computed(() => this.of('open'));
  protected readonly never = computed(() => this.of('no'));
  protected readonly later = computed(() => {
    const at = ({ month, year }: Month) => 12 * year + month, months = new Map<number, string[]>();
    for (const c of this.look()?.countries ?? []) if (c.from) months.set(at(c.from), [...months.get(at(c.from)) ?? [], c.name]);
    return [...months].sort((a, b) => a[0] - b[0]).map(([m, names]) => ({ month: this.month({ month: m % 12, year: Math.floor(m / 12) }), names: names.join(', ') }));
  });
  protected readonly full = computed(() => this.chosen().size >= Math.min(this.look()?.room ?? 0, this.phone?.most ?? Infinity));
  protected readonly noRoom = computed(() => this.chosen().size >= (this.look()?.room ?? 0));
  protected readonly countries = computed(() => [...this.chosen()].join(', '));
  // Measured in Chromium: 2 min 25 s with two countries, 5 min 25 s with fourteen (docs/research/2026-12-24-add-leagues-by-month.md, In a browser).
  protected readonly minutes = computed(() => { const n = this.chosen().size; return n ? t('Takes about {n} minutes with the countries you ticked.', { n: Math.ceil(2 + n / 4) }) : t('Takes a few minutes, longer with many countries.'); });
  protected readonly steps = computed(() => [t('Reading your career'), t('Making a second game of the same season, for the clubs and players'), t('Putting them into a new save'), t('Loading the new save for the first time'), t('Checking it')]);
  protected readonly failure = computed(() => { const w = this.why(); return w?.key ? this.said(w) : t('Something in it was not right, so it was not kept. Try fewer countries, or another month of the career.'); });
  protected said(w: Why): string { language(); return this.part.said(w); }

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterNextRender(() => el.closest('dialog')?.setAttribute('data-foot', ''));      // the row at its foot is this screen's own: web/index.html hides the window's
    inject(DestroyRef).onDestroy(() => this.work?.abort());
    const cut = this.phone?.cut;
    if (cut && this.saves.length && !this.locked()) { this.phone!.cut = null; this.save.set(this.saves.includes(cut.save) ? cut.save : this.saves[0]!); this.why.set(CUT); this.state.set('failed'); }
    else if (this.saves.length && !this.locked()) void this.pick(this.saves[0]!);
  }

  protected again(): void { this.state.set('choose'); if (!this.look()) void this.pick(this.save()); }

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
      const { name, added } = await this.part.add(this.save(), this.open().filter((c) => this.chosen().has(c)), { onStep: (s) => this.at.set(order.indexOf(s)), stop: work.signal });
      this.made.set(name); this.told.set(added);
      this.state.set('done');
    } catch (err) {
      if (work.signal.aborted) return;
      this.why.set(err as Why); this.state.set('failed');
    }
  }

  protected halt(): void { this.work?.abort(); this.state.set('choose'); }
}
