// Season review: the seasons of a saved game's manager, one season's review, and its picture to share
// (docs/superpowers/specs/2026-12-03-season-review-design.md). Opened for a save, from its row in Saved games, from Squad
// Hub's head, or for one season from Careers. The save is only read. Its title, badge and Close are the page's (web/review.js).
import { Component, DestroyRef, ElementRef, Injector, ViewEncapsulation, afterNextRender, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { tips } from '../tips';
import { Loading } from '../loading';
import { Locked } from '../early';
import { Account, PAGE } from '../page';
import { t } from '../texts';
import { fetchTrophies } from '../trophies';
import { PictureView } from './picture';
import { SeasonView } from './season';
import { Seasons } from './seasons';
import type { Career, Opening, Reviewed, Season } from './types';
import * as w from './words';

@Component({
  selector: 'rv-review',
  imports: [Loading, Locked, PictureView, SeasonView, Seasons],
  encapsulation: ViewEncapsulation.None,
  styleUrl: './review.scss',
  template: `
    @if (back(); as b) { <div class="rv-back"><button type="button" class="link" [attr.data-review-back]="b.to" (click)="b.go()">{{ b.label }}</button></div> }
    @if (locked()) {
      <cm-locked feature="season-review" (leaving)="close()" /><p class="small">{{ t('A review of each finished season of your career, with a picture to share.') }}</p>
    } @else if (failed(); as err) {
      <p class="small bad">{{ t('This saved game cannot be reviewed: {why}', { why: w.why(err.why) }) }}</p>
    } @else if (career(); as c) {
      @if (review(); as r) {
        @if (sharing()) { <rv-picture [review]="r" [at]="{ file: data().file, version, manager: manager() }" /> }
        @else { <rv-season [review]="r" (picture)="toPicture(r)" /> }
      } @else {
        <rv-seasons [career]="c" [file]="data().file" [managers]="managers()" [chosen]="manager()" (manager)="chosen.set($event)" (season)="open($event)" (leaving)="close()" />
      }
    } @else {
      <cm-loading>{{ t('Reading the saved game…') }}</cm-loading>
    }
  `,
})
export class Review {
  readonly data = input.required<Opening>();

  private readonly page = inject(PAGE);
  private readonly account = inject(Account);
  private readonly injector = inject(Injector);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly t = t;
  protected readonly w = w;
  protected version = '';
  protected readonly locked = computed(() => this.account.access('season-review').state === 'locked');
  protected readonly career = signal<Career | null>(null);
  protected readonly failed = signal<{ why: unknown } | null>(null);
  protected readonly review = signal<Reviewed | null>(null);             // the season that shows; none: the list
  protected readonly sharing = signal(false);                             // its picture
  protected readonly chosen = signal<number | null>(null);
  protected readonly managers = computed(() => { const c = this.career(); return c ? c.managers().filter((m) => c.seasons(m.id).length) : []; });
  // At first, the manager with the most finished seasons (a network game's other places may have none yet).
  protected readonly manager = computed(() => {
    const c = this.career(), all = this.managers(), chosen = this.chosen();
    if (!c || !all.length || all.some((m) => m.id === chosen)) return chosen ?? -1;
    const finished = (id: number): number => c.seasons(id).filter((s) => !s.running).length;
    return all.reduce((a, m) => (finished(m.id) > finished(a.id) ? m : a)).id;
  });

  // The one way back at the window's top: a step at a time inside the review, then to where it was opened from.
  protected readonly back = computed<{ to: string; label: string; go: () => void } | null>(() => {
    const r = this.locked() || this.failed() ? null : this.review();
    if (r) return this.sharing() ? { to: 'review', label: t('← Review'), go: () => this.show(r) } : { to: 'seasons', label: t('← Seasons'), go: () => this.toSeasons() };
    const from = this.data().from;
    if (!from) return null;
    const label = from.to === 'careers' ? t('← Careers') : from.to === 'hub' ? t('← Squad Hub') : t('← Saved games');
    return { to: from.to, label, go: () => from.go() };
  });

  constructor() {
    let gone = false, reading = false;
    const noTips = tips(this.el);
    inject(DestroyRef).onDestroy(() => { gone = true; noTips(); });
    // Once, when it is open to this player: at once, or after they signed in here.
    effect(() => {
      if (this.locked() || reading) return;
      reading = true;
      void untracked(() => this.read(() => gone));
    });
  }

  private async read(gone: () => boolean): Promise<void> {
    const { file, season } = this.data(), part = this.page.review, t0 = Date.now();
    fetchTrophies();
    this.version = part.version(file);
    try {
      const career = await part.read(file);
      if (gone()) { this.page.log(`page: season review of ${file} read after it was left (${Date.now() - t0} ms)`); return; }
      if (season) this.chosen.set(career.managerAt(season.place));
      this.career.set(career);
      this.page.log(`page: season review of ${file} opened in ${Date.now() - t0} ms`);
      if (season) this.openAt(season.year, season.club, season.half, season.comp);
      afterNextRender(() => part.opened(career), { injector: this.injector });
    } catch (err) {
      this.page.log(`page: season review of ${file}: ${(err as Error)?.message}`);
      if (!gone()) this.failed.set({ why: err });
    }
  }

  protected open(s: Season): void { this.make(s.year, s.club, s.half ?? 0, s.n ?? 1); }
  // The button in Careers knows the league the season was in. half: 1 or 2 in a league with two tables a season; a save from
  // its first winter doesn't know yet that December's finish is a half, there it is the season with none. A season that is
  // not in the save after all leaves the list.
  private openAt(year: number, club: number, half: number, comp: number): void {
    const s = this.career()?.seasons(this.manager()).find((x): x is Season => !x.running && x.year === year && x.club === club && x.comp === comp && (!half || !x.half || x.half === half));
    this.make(year, club, s ? s.half ?? 0 : half, s ? s.n ?? 1 : -1);
  }
  private make(year: number, club: number, half: number, n: number): void {
    const c = this.career();
    if (!c) return;
    const id = this.manager();
    try { this.show({ ...c.review(id, year, club, half, n), manager: c.managers().find((m) => m.id === id)?.name ?? '' }); }
    catch (err) {
      this.page.log(`page: season review of ${this.data().file}: ${(err as Error)?.message}`);
      this.page.toast(t('This season cannot be reviewed: {why}', { why: w.why(err) }));
    }
  }

  protected show(r: Reviewed): void { this.review.set(r); this.sharing.set(false); this.focus(() => this.el.querySelector('.rv-big')); }
  protected toPicture(r: Reviewed): void {
    this.sharing.set(true);
    this.page.log(`page: season review picture of ${this.data().file} ${r.year}`);
    this.focus(() => this.el.querySelector('.rv-big'));
  }
  // Back to the list, at the button of the season that was open.
  protected toSeasons(): void {
    const r = this.review(), at = this.career()?.seasons(this.manager()).filter((s) => !s.running).findIndex((s) => !s.running && s.year === r?.year && s.club === r.club && s.half === r.half && s.n === r.n) ?? -1;
    this.review.set(null);
    this.focus(() => this.el.querySelectorAll<HTMLElement>('[data-review-year]')[at] ?? null, false);
  }
  // The pressed button is gone: the focus goes on to what came, or the keyboard would start at the top again. Not at the
  // opening, where the window itself has it.
  private focus(to: () => HTMLElement | null, top = true): void {
    if (!this.el.contains(document.activeElement)) { if (top) this.toTop(); return; }
    afterNextRender(() => { if (top) this.toTop(); to()?.focus({ preventScroll: top }); }, { injector: this.injector });
  }
  private toTop(): void { this.el.closest('.dlg-body')?.scrollTo?.(0, 0); }

  protected close(): void { this.el.closest('dialog')?.close(); }
}
