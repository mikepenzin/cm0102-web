// The timeline of a career, in Season review and in Careers: clubs as chapters, a season as a stop on the line with its place,
// trophies and main events, and the whole story as a PDF or a picture. The facts, the rule of the events and their words are
// web/story.js's; the files are web/storyfile.js's, fetched at the press. The newest season first, as both screens had it: the season
// just finished is what a player opens them for; the PDF and the picture tell the story from its start.
// A feature in early access (features.js 'career-timeline'): whoever shows it asks for that.
import { Component, DestroyRef, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import * as story from '/story.js';
import { Badge } from '../early';
import { Loading } from '../loading';
import { Account, PAGE } from '../page';
import { language, t } from '../texts';
import { inPictures, pictured, pictures } from '../trophies';
import type { Chapter, Gap, Kind, Running, Stop, Story, StorySeason } from './types';

// A word of story.js, made again when the language changes.
const drawn = <A extends unknown[]>(fn: (...a: A) => string) => (...a: A): string => (language(), fn(...a));
const w = {
  event: drawn(story.eventText as (e: Stop['events'][number]) => string), place: drawn(story.placeText as (s: Stop) => string), half: drawn(story.halfText as (s: Stop) => string),
  gap: drawn(story.gapText as (g: Gap) => string), years: drawn(story.chapterYears as (c: Chapter) => string), number: drawn(story.countText as (n: number) => string),
  span: drawn((s: Story) => [story.yearsText(s), story.seasonsText(story.totalsOf(s).seasons)].join(' · ')),
  praise: drawn((s: Story) => story.praiseOf(s)),
  won: drawn((s: Story) => { const all = story.totalsOf(s); return [all.titles ? story.titlesText(all.titles) : '', all.cups ? story.cupsText(all.cups) : ''].filter(Boolean).join(' · '); }),
};

let made = 0;
@Component({
  selector: 'cm-timeline',
  imports: [Badge, Loading],
  styleUrl: './timeline.scss',
  template: `
    @let all = story();
    @if (all.stops.length) {
      <div class="sum">
        <p>@if (!brief()) { <span class="who" data-raw>{{ all.name }}</span>&ngsp;<span>· </span> }<span>{{ w.span(all) }}</span><cm-badge feature="career-timeline" />@if (!brief() && (w.won(all) || (!reading() && w.praise(all))); as won) { <b>{{ won }}</b> }</p>
        <button type="button" data-story-share [attr.aria-expanded]="sharing()" [attr.aria-controls]="sharing() ? id + '-files' : null" (click)="sharing.set(!sharing())">{{ t('Share the story') }}</button>
      </div>
      @if (sharing()) { <div class="share" [id]="id + '-files'" data-story-box role="group" [attr.aria-label]="t('Share the story')">
        <div><span data-raw>PDF</span><span class="acts">
          <button type="button" class="primary" data-story="save-pdf" [attr.aria-disabled]="waits() || null" [attr.aria-busy]="busy() === 'save-pdf' || null" (click)="make('pdf', false)">{{ t('Save as PDF') }}@if (busy() === 'save-pdf') { <cm-loading over /> }</button>
          @if (shares.pdf) { <button type="button" data-story="share-pdf" [attr.aria-disabled]="waits() || null" [attr.aria-busy]="busy() === 'share-pdf' || null" (click)="make('pdf', true)">{{ t('Share PDF') }}@if (busy() === 'share-pdf') { <cm-loading over /> }</button> }
        </span></div>
        <div><span>{{ t('Picture') }}</span><span class="acts">
          <button type="button" data-story="save-picture" [attr.aria-disabled]="waits() || null" [attr.aria-busy]="busy() === 'save-picture' || null" (click)="make('picture', false)">{{ t('Save as picture') }}@if (busy() === 'save-picture') { <cm-loading over /> }</button>
          @if (shares.picture) { <button type="button" data-story="share-picture" [attr.aria-disabled]="waits() || null" [attr.aria-busy]="busy() === 'share-picture' || null" (click)="make('picture', true)">{{ t('Share picture') }}@if (busy() === 'share-picture') { <cm-loading over /> }</button> }
        </span></div>
        <p class="small">{{ t('Made on this device: nothing is sent to our server. Your notes are never in it.') }}</p>
      </div> }
    }
    @if (reading()) { <cm-loading>{{ t('Reading the players of your seasons…') }}</cm-loading> }
    @for (c of chapters(); track c.key) {
      <section class="club" [attr.aria-labelledby]="c.key">
        <header><h3 [id]="c.key" data-raw>{{ c.club.name }}</h3>@if (c.stops.length) { <span>{{ w.years(c) }}</span> }</header>
        <ol>
          @if (c.now; as now) {
            <li class="stop now"><span class="year">{{ now.called }}</span><span class="mark" aria-hidden="true"></span><div class="body"><p class="place">{{ t('Running season') }}</p></div></li>
          }
          @for (s of c.stops; track s.key) {
            @if (s.gap) { <li class="stop gap"><p>{{ w.gap(s) }}</p></li> }
            @else {
              @let won = trophies(s);
              @let cups = cupsOf(s);
              <li [class]="'stop ' + s.look">
                <span class="year" [id]="id + '-' + s.key">{{ s.called }}@if (s.half) { <small>{{ w.half(s) }}</small> }</span>
                <span class="mark" aria-hidden="true">@if (won.length) { <img [src]="won[0].src" alt=""> } @else { {{ s.pos ? w.number(s.pos) : '–' }} }</span>
                <div class="body">
                  @if (s.champion) { <p class="place">{{ t('Champions') }}</p><p class="league" data-raw>{{ s.comp.name }}</p> } @else { <p class="place">{{ w.place(s) }}</p> }
                  @if (cups.length) {
                    @if (inPictures() && won.length > 1) { <p class="cups wide" data-raw>@for (x of cups; track $index) { <span><img [src]="x.src" alt="">{{ x.comp.name }}</span> }</p><p class="cups">@for (x of cups; track $index) { <button type="button" data-raw [attr.aria-label]="x.comp.name" [attr.data-tip]="x.comp.name"><img [src]="x.src" alt=""></button> }</p> }
                    @else { <p class="cups named" data-raw>{{ names(s) }}</p> }
                  }
                  @if (s.events.length) { <ul class="events">@for (e of s.events; track e.kind + $index) { <li [class.more]="FILLERS.includes(e.kind)">{{ w.event(e) }}</li> }</ul> }
                </div>
                @if (canReview()(s.ref)) { <button type="button" class="review" [attr.data-review-year]="s.year" [attr.data-review-half]="s.half ?? 0" [attr.data-review-n]="number(s.ref)" [attr.aria-describedby]="id + '-' + s.key" (click)="review.emit(s.ref)">{{ t('Review') }}</button> }
              </li>
            }
          }
        </ol>
      </section>
    }
  `,
})
export class Timeline {
  readonly name = input.required<string>();
  readonly whose = input.required<unknown>();                            // which career: the same value while it is the same one
  readonly seasons = input.required<StorySeason[]>();                    // story.js fromCareer or fromDiary: the first one first
  readonly running = input<Running | null>(null);                        // the season that is played now: on the screen only
  readonly reading = input(false);                                       // more facts of them are on their way
  readonly brief = input(false);                                         // the name and what was won stand over it already
  readonly canReview = input<(ref: unknown) => boolean>(() => true);
  readonly review = output<unknown>();                                   // a season's ref

  private readonly page = inject(PAGE);
  private readonly account = inject(Account);
  // Two timelines can be in the page at once (Season review opens over Careers): ids of their own.
  protected readonly id = `story-${++made}`;
  protected readonly t = t;
  protected readonly w = w;
  protected readonly FILLERS = story.FILLERS;
  protected readonly inPictures = inPictures;
  protected readonly sharing = signal(false);
  protected readonly busy = signal<string | null>(null);
  protected readonly waits = computed(() => this.reading() || this.busy() !== null);
  protected readonly shares = { pdf: takes('career.pdf', 'application/pdf'), picture: takes('career.png', 'image/png') };
  protected readonly story = computed(() => story.storyOf(this.name(), this.seasons(), pictures()) as unknown as Story);
  // The clubs, the last one first, each with its seasons, the last one first.
  protected readonly chapters = computed(() => {
    const now = this.running(), all: (Chapter & { key: string; now?: Running })[] = this.story().chapters.map((c, i) => ({ ...c, key: `${this.id}-club-${i}`, stops: [...c.stops].reverse() })).reverse();
    if (!now) return all;
    if (all[0]?.club.id === now.club.id) return [{ ...all[0], now }, ...all.slice(1)];
    return [{ key: `${this.id}-club-now`, club: { ...now.club, name: story.letters(now.club.name) }, from: 0, to: 0, stops: [], now }, ...all];
  });
  // Whom a file is for: the career that shows, the account and the language. Any of them another one, there and back too, or the window
  // closed: what was being made is dropped. More facts read of the same career, or the same account read again, is no change: the file
  // is still that person's career, as it stood at the press. (The next press makes a new one of the new facts: `made.of`.)
  private readonly of = computed(() => [this.whose(), this.account.me()?.user?.id ?? null, language()], { equal: (a, b) => a.every((x, i) => x === b[i]) });
  private making: AbortController | null = null;
  // A file the browser would not share without another press: the next press takes it as it is.
  private made: { of: Story; kind: Kind; file: File } | null = null;

  constructor() {
    effect(() => { this.of(); untracked(() => this.drop()); });
    inject(DestroyRef).onDestroy(() => this.drop());
  }
  private drop(): void {
    this.making?.abort();
    this.making = this.made = null;
    this.busy.set(null);
  }

  protected trophies(s: Stop) { return pictured(s.won.map((x) => ({ comp: x, league: x.league }))); }
  // Of a champion the league stands in the words and in the mark. A trophy that is the season's only one is in the mark: its name alone
  // then; more of them: with their names, and where that has no room (a phone) the name at a tap.
  protected cupsOf(s: Stop): { comp: { name: string }; src: string }[] {
    const cups = s.won.filter((x) => !x.league);
    return inPictures() ? pictured(cups.map((x) => ({ comp: x, league: false }))) : cups.map((x) => ({ comp: x, src: '' }));
  }
  protected names(s: Stop): string { return s.won.filter((x) => !x.league).map((x) => x.name).join(' · '); }
  protected number(ref: unknown): number { return (ref as { n?: number }).n ?? 1; }

  protected async make(kind: Kind, share: boolean): Promise<void> {
    if (this.waits()) return;
    const whose = this.of(), story = this.story(), t0 = Date.now(), stop = new AbortController();
    // Asked after every wait: drop() may not have run yet when what shows has just changed.
    const left = (): boolean => stop.signal.aborted || this.of() !== whose;
    this.making = stop;
    this.busy.set(`${share ? 'share' : 'save'}-${kind}`);
    try {
      const files = await this.page.story.files();
      if (left()) return;
      let file = this.made?.of === story && this.made.kind === kind ? this.made.file : null;
      if (!file) {
        file = await files.makeFile(kind, story, { art: pictures(), light: this.page.story.light(), signal: stop.signal });
        if (left()) return;
        this.page.log(`page: career story as ${kind}, ${story.stops.length} stops: ${file.size} bytes in ${Date.now() - t0} ms`);
      }
      this.made = { of: story, kind, file };
      if (!share) { files.saveFile(file); return; }
      const shared = await files.shareFile(file);
      if (!shared && !left()) this.page.toast(kind === 'pdf' ? t('Your PDF is ready: press Share PDF again.') : t('Your picture is ready: press Share picture again.'));
    } catch (err) {
      if (left()) return;
      this.page.log(`page: career story as ${kind}: ${(err as Error)?.message}`);
      this.page.toast(kind === 'pdf' ? t('The PDF could not be made. Check your connection and try again.') : t('The picture could not be made. Check your connection and try again.'));
    } finally { if (this.making === stop) { this.making = null; this.busy.set(null); } }
  }
}

// Whether this browser's own share sheet takes such a file.
function takes(name: string, type: string): boolean {
  try { return typeof navigator.share === 'function' && Boolean(navigator.canShare?.({ files: [new File([''], name, { type })] })); } catch { return false; }
}
