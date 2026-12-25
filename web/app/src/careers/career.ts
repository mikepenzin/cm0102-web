// One career: its seasons with the player's notes, its hall of fame, and the picture to share. Opening it reads the
// players of its seasons from the save, when there are some to read; beside a running game on an iPhone or iPad only
// after a yes, because of the memory.
import { Component, DestroyRef, type OnDestroy, type OnInit, ElementRef, Injector, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { fromDiary } from '/story.js';
import { Locked } from '../early';
import { Loading } from '../loading';
import { Account } from '../page';
import { t } from '../texts';
import { Timeline } from '../timeline/timeline';
import type { StorySeason } from '../timeline/types';
import { Hall } from './hall';
import { Note } from './note';
import { Picture } from './picture';
import { Strip, needsStrip } from './strip';
import { Tops } from './tops';
import { awaited, cabinetOf, inPictures, wonIn } from './trophies';
import { whyOf, type Career as Facts, type CareersPart, type Named, type ReviewOf, type Season, type Status, type Why } from './types';
import * as w from './words';

type View = 'seasons' | 'timeline' | 'hall';

@Component({
  selector: 'cd-career',
  imports: [Hall, Loading, Locked, MatMenuModule, Note, Picture, Strip, Timeline, Tops],
  styleUrl: './careers.scss',
  template: `
    @let c = career();
    @if (sharing()) {
      <cd-picture [career]="c" [share]="part().share" (back)="shared()" />
    } @else {
    <div class="back">
      <h3 class="big" tabindex="-1" #name data-raw [title]="c.name">{{ c.name }}</h3>
      <button type="button" class="link" (click)="back.emit()">{{ t('← Careers') }}</button>
    </div>
    <p class="small clubs" data-raw>{{ w.clubs(c.clubs) }}</p>
    <cd-tops [career]="c" [sign]="true" />
    @if (needsStrip(c)) { <cd-strip [boxes]="c.strip" /> }
    @let sums = w.totals(c.totals);
    <div class="nums">
      <div>
        @for (n of sums.career; track $index) { @if (!n.gold || !inPictures()) { <span [class.gold]="n.gold"><b>{{ n.n }}</b> {{ n.label }}</span> } }
        @if (inPictures() && c.totals.titles + c.totals.cups) {
          <button type="button" class="cab" [attr.aria-controls]="cabinet() ? 'cd-cabinet' : null" [attr.aria-expanded]="cabinet()" (click)="cabinet.set(!cabinet())">
            @for (n of sums.career; track $index) { @if (n.gold) { <span class="gold"><b>{{ n.n }}</b> {{ n.label }}</span>{{ ' ' }} } }<i aria-hidden="true" data-raw>▾</i>
          </button>
        }
      </div>
      <div>@for (n of sums.matches; track $index) { <span><b>{{ n.n }}</b> {{ n.label }}</span> }</div>
    </div>
    @if (cabinet() && shelves().length) {
    <ul class="shelves" id="cd-cabinet" data-raw [class.waits]="awaited()">
      @for (x of shelves(); track x.id) {
        <li><button type="button" class="cup" [attr.aria-label]="w.times(x)" [attr.data-tip]="x.name"><img [src]="x.src" alt=""><span>×{{ w.number(x.n) }}</span></button></li>
      }
    </ul>
    }
    @if (w.totalsNote(c.totals); as note) { <p class="small">{{ note }}</p> }

    @if (c.newer) { <p class="small cd-warn">{{ w.why('newer') }}</p> }
    @if (!c.save) { <p class="small">{{ t("Its save is not on this device, so Season review can't open these seasons. This is what the diary kept.") }}</p> }
    @if (c.versions.length > 1) {
      <div class="row version small">
        <span>{{ w.versions(c.versions.length) }}</span>
        <button type="button" [matMenuTriggerFor]="versions" [attr.aria-label]="t('Version shown: {version}', { version: shown() })">{{ shown() }} <span aria-hidden="true" data-raw>▾</span></button>
        <mat-menu #versions="matMenu">
          <ng-template matMenuContent>
            @for (v of career().versions; track v.tip) {
              <button mat-menu-item role="menuitemradio" class="ver" [attr.aria-checked]="v.shown" (click)="choose(v.tip)">@if (v.shown) { <span class="tick" aria-hidden="true" data-raw>✓</span> }<b>{{ w.version(v) }}</b><br><span class="small">{{ w.seasons(v.seasons) }} · @if (v.save) { <span data-raw>{{ v.save }}</span> } @else { {{ t('its save is not on this device') }} }</span></button>
            }
          </ng-template>
        </mat-menu>
      </div>
    }

    @if (progress(); as p) {
      <div class="cd-box">
        <p><b>{{ t('Reading the players of your seasons…') }}</b></p>
        <div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="p.percent" [attr.aria-label]="t('Reading the players of your seasons…')"><i [style.transform]="'scaleX(' + p.percent / 100 + ')'"></i></div>
        <p class="small">{{ t('Once for this save. The seasons below are already kept.') }} <button type="button" class="link" (click)="stop()">{{ t('Stop') }}</button></p>
      </div>
    } @else if (failed(); as why) {
      <div class="cd-box">
        <p class="cd-warn" role="alert"><b>{{ w.why(why, failedSave()) }}</b></p>
        @if (why === 'saving' || why === 'unreadable') { <p class="small">{{ t('What the diary already had is below.') }}</p><div class="row"><button type="button" (click)="read()">{{ t('Try again') }}</button></div> }
      </div>
    } @else if (asking()) {
      <div class="cd-box">
        <p><b>{{ t("Read this career's results and players?") }}</b></p>
        @if (part().diary.mustAsk()) { <p class="small">{{ t('Save your game first: it can need a lot of memory.') }}</p> }
        <div class="row"><button type="button" class="primary" (click)="read()">{{ t('Read them') }}</button><button type="button" (click)="ask.set(false)">{{ t('Not now') }}</button></div>
      </div>
    }

    <div class="cd-views">
      <div class="views" role="tablist" [attr.aria-label]="t('Career')" (keydown)="keys($event)">
        <button type="button" role="tab" id="cd-tab-seasons" aria-controls="cd-seasons" [attr.data-label]="t('Seasons')" [attr.aria-selected]="view() === 'seasons'" [tabIndex]="view() === 'seasons' ? 0 : -1" (click)="picked.set('seasons')">{{ t('Seasons') }}</button>
        @if (!timeline().hidden) { <button type="button" role="tab" id="cd-tab-timeline" data-gate="career-timeline" aria-controls="cd-timeline" [attr.data-label]="t('Timeline')" [attr.aria-selected]="view() === 'timeline'" [tabIndex]="view() === 'timeline' ? 0 : -1" (click)="picked.set('timeline')">{{ t('Timeline') }}</button> }
        <button type="button" role="tab" id="cd-tab-hall" aria-controls="cd-hall" [attr.data-label]="t('Hall of fame')" [attr.aria-selected]="view() === 'hall'" [tabIndex]="view() === 'hall' ? 0 : -1" (click)="picked.set('hall')">{{ t('Hall of fame') }}</button>
      </div>
      <span class="acts">
        @if (some()) { <button type="button" class="primary" id="cd-share" (click)="sharing.set(true)">{{ t('Share') }}</button> }
        @if (!c.newer) {
          <button type="button" class="dots" [matMenuTriggerFor]="more" [attr.aria-label]="t('More')"><span aria-hidden="true" data-raw>⋯</span></button>
          <mat-menu #more="matMenu"><ng-template matMenuContent><button mat-menu-item class="danger" (click)="remove.emit(c.id)">{{ t('Remove from the diary') }}</button></ng-template></mat-menu>
        }
      </span>
    </div>

    @if (view() === 'timeline') {
      <div id="cd-timeline" role="tabpanel" aria-labelledby="cd-tab-timeline">
        @if (timeline().state === 'locked') { <p>{{ t('Your seasons as a timeline with their main events, to save or share as a PDF or a picture.') }}</p><cm-locked feature="career-timeline" /> }
        @else {
          @defer (on immediate) { <cm-timeline [brief]="true" [whose]="c.id + '|' + c.tip" [name]="c.name" [seasons]="story()" [canReview]="canReview()" (review)="openReview($event)" /> }
          @placeholder { <cm-loading>{{ t('Loading…') }}</cm-loading> }
          @error { <p class="cd-warn" role="alert">{{ t('The timeline did not load. Check your connection and open it again.') }}</p> }
        }
      </div>
    } @else if (view() === 'hall') {
      <div id="cd-hall" role="tabpanel" aria-labelledby="cd-tab-hall"><cd-hall [career]="c" /></div>
    } @else {
      <div id="cd-seasons" class="seasons" role="tabpanel" aria-labelledby="cd-tab-seasons">
        @for (s of c.seasons; track s.gap ? s.year : s.key) {
          @if (s.gap) { <p class="gap">{{ t('{season}: no season finished at a club.', { season: s.label }) }}</p> }
          @else {
            <article class="sea" [attr.aria-labelledby]="'cd-year-' + s.key">
              <h4 class="year" [id]="'cd-year-' + s.key">{{ w.label(s) }}</h4>
              @if (s.review && reviews()) { <button type="button" class="review" [attr.aria-describedby]="'cd-year-' + s.key" (click)="part().openReview(s.review)">{{ t('Season review') }}</button> }
              <div class="main">
                <p class="fin" data-raw>{{ w.finish(s) }}</p>
                @if (s.champions || cups(s).length) {
                  <p class="won">@if (inPictures()) { @for (x of wonIn(s); track $index) { <button type="button" class="cup" data-raw [attr.aria-label]="w.won(x.comp, x.league)" [attr.data-tip]="w.won(x.comp, x.league)"><img [src]="x.src" alt=""></button> } } @else { @if (s.champions) { <span>{{ t('Champions') }}</span> }@for (cup of cups(s); track $index) { <span data-raw>{{ s.champions || $index ? ' · ' : '' }}{{ cup.name }}</span> } }</p>
                }
                @for (m of s.milestones; track $index) { <p class="mile">{{ w.milestone(m) }}</p> }
                @for (f of w.facts(s); track $index) { <p class="facts">{{ f }}</p> }
                <cd-note [diary]="part().diary" [career]="c.id" [season]="s" [locked]="c.newer" [kept]="status().kept" (changed)="changed.emit()" />
              </div>
            </article>
          }
        }
      </div>
    }
    <p class="small end">@if (c.save) { {{ t('From {save}.', { save: c.save }) }}{{ ' ' }} }{{ t("Matches are your clubs' matches in the seasons you finished there.") }}</p>
    }
  `,
})
export class Career implements OnInit, OnDestroy {
  readonly part = input.required<CareersPart>();
  readonly career = input.required<Facts>();
  readonly status = input.required<Status>();
  readonly back = output();
  readonly remove = output<string>();
  readonly changed = output();

  protected readonly t = t;
  protected readonly w = w;
  protected readonly needsStrip = needsStrip;
  protected readonly picked = signal<View>('seasons');
  protected readonly timeline = computed(() => this.account.access('career-timeline'));
  protected readonly view = computed<View>(() => (this.picked() === 'timeline' && this.timeline().hidden ? 'seasons' : this.picked()));
  protected readonly story = computed(() => fromDiary(this.career()) as unknown as StorySeason[]);
  protected readonly canReview = computed(() => { const open = this.reviews(); return (ref: unknown): boolean => open && Boolean((ref as Season).review); });
  protected readonly inPictures = inPictures;
  protected readonly awaited = awaited;
  protected readonly wonIn = wonIn;
  protected readonly cabinet = signal(false);
  protected readonly shelves = computed(() => cabinetOf(this.career()));
  protected readonly sharing = signal(false);
  protected readonly ask = signal(false);
  protected readonly failed = signal<Why | null>(null);
  protected readonly failedSave = signal<string | null>(null);
  private readonly account = inject(Account);
  private readonly injector = inject(Injector);
  private readonly gone = inject(DestroyRef);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly name = viewChild<ElementRef<HTMLElement>>('name');
  private going: AbortController | null = null;

  protected readonly shown = computed(() => { const v = this.career().versions.find((x) => x.shown); return v ? w.version(v) : ''; });
  protected readonly reviews = computed(() => this.account.access('season-review').state !== 'locked');
  // A season for the picture: without one it has no years to name.
  protected readonly some = computed(() => this.career().seasons.some((s) => !s.gap));
  // Something of this version is not read yet and still can be.
  private readonly toRead = computed(() => { const c = this.career(); return this.part().diary.toRead(c.id, c.tip) > 0; });
  protected readonly asking = computed(() => this.ask() && this.toRead());
  protected readonly progress = computed(() => {
    const r = this.status().reading;
    return r && r.id === this.career().id && r.of ? { percent: Math.round((100 * r.done) / r.of) } : null;
  });

  ngOnInit(): void {
    this.toTop();
    this.begin();
  }
  ngOnDestroy(): void { this.going?.abort(); }

  private toTop(): void {
    afterNextRender(() => {
      for (const box of [this.el.closest('.dlg-body'), this.el.closest('dialog')]) box?.scrollTo?.(0, 0);   // on a phone the whole dialog scrolls
      this.name()?.nativeElement.focus({ preventScroll: true });
    }, { injector: this.injector });
  }
  private begin(c = this.career()): void {
    if (c.newer || !c.save) return;
    if (this.part().diary.mustAsk()) this.ask.set(true); else void this.read(c);
  }
  protected async read(c = this.career()): Promise<void> {
    const stop = new AbortController();
    this.going?.abort();
    this.going = stop;
    this.ask.set(false);
    this.failed.set(null);
    try {
      const done = await this.part().diary.readPeople(c.id, c.tip, { signal: stop.signal });
      if (done.stopped && this.going === stop) this.ask.set(true);         // Stop: the rest can be asked for again
    } catch (err) {
      if (this.going !== stop) return;
      this.failedSave.set((err as { save?: string }).save ?? null);
      this.failed.set(whyOf(err));
    }
  }
  protected stop(): void { this.going?.abort(); }

  protected async choose(tip: string): Promise<void> {
    if (this.career().tip === tip) return;
    this.going?.abort();
    this.going = null;
    const { diary } = this.part(), { id } = this.career();
    await diary.choose(id, tip);
    if (!this.gone.destroyed) this.begin(diary.career(id) ?? undefined);   // the chosen one: career() has it from the next drawing on
  }
  protected openReview(ref: unknown): void { this.part().openReview((ref as Season).review as ReviewOf); }
  protected cups(s: Season): Named[] { return 'value' in s.results ? s.results.value.cups : []; }
  protected shared(): void {
    this.sharing.set(false);
    afterNextRender(() => this.el.querySelector<HTMLElement>('#cd-share')?.focus(), { injector: this.injector });
  }
  // The keys of a tab list, as Saved games has them for its own (loader.js savesTabKeys).
  protected keys(e: KeyboardEvent): void {
    const all: View[] = this.timeline().hidden ? ['seasons', 'hall'] : ['seasons', 'timeline', 'hall'], at = all.indexOf(this.view()), n = all.length;
    const to = ({ ArrowRight: all[(at + 1) % n], ArrowLeft: all[(at + n - 1) % n], Home: all[0], End: all[n - 1] } as Record<string, View>)[e.key];
    if (!to) return;
    e.preventDefault();
    this.picked.set(to);
    this.el.querySelector<HTMLElement>(`#cd-tab-${to}`)?.focus();
  }
}
