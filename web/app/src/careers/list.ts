// The careers, the one played last first, with what there is to say of the account and of the saves.
import { Component, ElementRef, Injector, afterNextRender, computed, effect, inject, input, output, signal } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { Badge } from '../early';
import { Account, PAGE } from '../page';
import { t } from '../texts';
import { Strip, needsStrip } from './strip';
import { Tops } from './tops';
import { whyOf, type Diary, type ListRow, type Status, type Why } from './types';
import * as w from './words';

const FIRST = 5, STEP = 6;

@Component({
  selector: 'cd-list',
  imports: [Badge, MatMenuModule, Strip, Tops],
  styleUrl: './careers.scss',
  template: `
    <p class="small">{{ t('Every career you play here, kept also when its save is gone. Only you see it.') }}<cm-badge feature="career-diary" /></p>

    @let s = status();
    @for (e of s.errors; track e.save) {
      <div class="cd-box"><p class="cd-warn"><b>{{ w.why(e.why, e.save) }}</b></p>@if (ids().length) { <p class="small">{{ t('What the diary already had is below.') }}</p> }</div>
    }
    @if (s.full) { <p class="small cd-warn">{{ t('Your diary is full. Remove a career to make room.') }}</p> }
    @if (!s.kept) {
      <p class="small cd-warn">{{ t('Your browser keeps nothing for this site now, so this diary is here only until you close the page.') }}</p>
    } @else if (w.cloud(s); as text) {
      <p class="small" [class.cd-warn]="s.cloud === 'behind'">{{ text }}</p>
    } @else if (s.cloud === 'off' && account.me() && (ids().length || !busy())) {
      <div class="cd-box">
        <p>{{ t("This diary is only in this browser. If the browser's data is cleared, it goes.") }}</p>
        <div class="row">
          @if (!account.me()?.user) { <button type="button" (click)="page.signIn()">{{ t('Sign in') }}</button> }
          @else { <button type="button" (click)="page.signIn()">{{ t('See Membership') }}</button> }
          <span class="small">{{ t('With Cloud Saves it is on all your devices.') }}</span>
        </div>
      </div>
    }

    @for (c of drawn(); track c.id) {
      <article class="car" [attr.aria-labelledby]="'cd-name-' + c.id">
        <h3 class="who" [id]="'cd-name-' + c.id" data-raw>{{ c.name }}</h3>
        <div class="act row">
          <button type="button" [id]="'cd-open-' + c.id" [attr.aria-describedby]="'cd-name-' + c.id" (click)="open.emit(c.id)">{{ t('Open') }}</button>
          @if (!c.newer) {
            <button type="button" class="dots" [matMenuTriggerFor]="more" [matMenuTriggerData]="{ id: c.id }" [attr.aria-label]="t('More')" [attr.aria-describedby]="'cd-name-' + c.id"><span aria-hidden="true" data-raw>⋯</span></button>
          }
        </div>
        <div class="what">
          <p class="clubs" data-raw>{{ w.clubs(c.clubs) }}</p>
          <p class="tot">{{ w.seasons(c.totals.seasons) }}@if (w.trophies(c.totals); as won) { · <span class="gold">{{ won }}</span> } @else if (w.noTrophies(c.totals); as none) { · {{ none }} }</p>
          <cd-tops [career]="c" [sign]="c.id === signed()" plain />
          @if (needsStrip(c)) { <cd-strip [boxes]="c.strip" /> }
        </div>
        <p class="where small">
          @if (c.newer) { <span class="cd-warn">{{ w.why('newer') }}</span> }
          @else if (!c.save) { @if (!busy()) { {{ t('Its save is not on this device. The diary keeps this career.') }} } }
          @else {
            @if (w.toOpen(c); as why) { <span class="cd-warn">{{ why }}</span>{{ ' ' }} }<span data-raw>{{ c.save }}</span>
          }
        </p>
      </article>
    }
    <mat-menu #more="matMenu">
      <ng-template matMenuContent let-id="id"><button mat-menu-item class="danger" (click)="remove.emit(id)">{{ t('Remove from the diary') }}</button></ng-template>
    </mat-menu>

    @if (busy()) {
      <p class="small cd-looking late" role="status">{{ s.looking ? w.reading(s.looking.done, s.looking.of) : t('Reading your saves…') }}</p>
    } @else if (!ids().length) {
      <p class="cd-none">{{ t('No careers yet') }}</p>
      <p>{{ t('A career comes in by itself when its first season ends and the game has written the final table, a little after you save the game.') }}</p>
      <p class="small">{{ t('Have a save from the PC game? Upload it under Saves, and its finished seasons come in too.') }}</p>
    }

    @if (diary().removed(); as gone) {
      @if (gone.length) {
        <p class="cd-back-again">
          <button type="button" class="link" [attr.aria-expanded]="bringing()" (click)="bringing.set(!bringing())">{{ t('Bring back a career…') }}</button>
        </p>
        @if (bringing()) {
          <p class="small">{{ t('You removed these careers. Their saves still have them. The notes are gone for good.') }}</p>
          @for (g of gone; track g.id) {
            <div class="row cd-gone"><span class="name" data-raw>{{ g.saves.join(', ') }}</span>
              <button type="button" [attr.aria-disabled]="back() !== null" (click)="bringBack(g.id)">{{ back() === g.id ? t('Reading…') : t('Bring back') }}</button></div>
          }
        }
        <p class="small cd-warn" role="status">{{ failed() ? w.why(failed()!) : '' }}</p>
      }
    }
  `,
})
export class List {
  readonly diary = input.required<Diary>();
  readonly ids = input.required<string[]>();         // a new list at each change of the diary
  readonly status = input.required<Status>();
  readonly busy = input(false);                    // the saves are still being looked at
  readonly open = output<string>();
  readonly remove = output<string>();

  protected readonly t = t;
  protected readonly w = w;
  protected readonly needsStrip = needsStrip;
  protected readonly page = inject(PAGE);
  protected readonly account = inject(Account);
  protected readonly bringing = signal(false);
  protected readonly back = signal<string | null>(null);
  protected readonly failed = signal<Why | null>(null);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);

  // The first screenful at once, the rest a few at a time: forty careers in one go hold an iPhone up for half a second.
  private readonly many = signal(FIRST);
  private readonly known = computed(() => (this.ids(), new Map<string, ListRow>()));
  protected readonly drawn = computed(() => {
    const known = this.known(), { row } = this.diary();
    return this.ids().slice(0, this.many()).map((id) => { const c = known.get(id) ?? row(id); known.set(id, c); return c; });
  });
  // The first career with trophies has the sign that their pictures are on the way.
  protected readonly signed = computed(() => this.drawn().find((c) => c.won.length)?.id);
  constructor() {
    effect((done) => {
      if (this.many() >= this.ids().length) return;
      let next: ReturnType<typeof setTimeout>;                // after the browser has shown what is there
      const shown = requestAnimationFrame(() => { next = setTimeout(() => this.many.update((n) => n + STEP)); });
      done(() => { cancelAnimationFrame(shown); clearTimeout(next); });
    });
  }

  // Back from a career: the button it was opened with.
  focus(id: string | null): void {
    const place = this.ids().indexOf(id ?? '');
    if (place >= this.many()) {
      this.many.set(place + 1);
      afterNextRender(() => this.focus(id), { injector: this.injector });
      return;
    }
    const at = [...this.el.querySelectorAll<HTMLElement>('button')].find((b) => id !== null && b.id === `cd-open-${id}`);
    at?.focus();
  }
  protected async bringBack(id: string): Promise<void> {
    if (this.back() !== null) return;
    this.back.set(id);
    this.failed.set(null);
    try {
      await this.diary().bringBack(id);
      setTimeout(() => this.focus(id));
    } catch (err) { this.failed.set(whyOf(err)); } finally { this.back.set(null); }
  }
}
