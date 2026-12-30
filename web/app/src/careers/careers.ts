// The Careers tab of Saved games: the career diary (docs/superpowers/specs/2026-12-22-career-diary-design.md, section 7).
// The list, or the career that is open. What it shows is the diary's (web/diarybook.js), asked again at each change.
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, effect, inject, linkedSignal, signal, untracked, viewChild } from '@angular/core';
import { injectAsk } from '../ask';
import { Locked } from '../early';
import { Account, PAGE } from '../page';
import { t } from '../texts';
import { Career } from './career';
import { List } from './list';
import { tips } from '../tips';
import { fetchTrophies } from '../trophies';
import { whyOf } from './types';
import * as w from './words';

@Component({
  selector: 'cd-careers',
  imports: [Career, List, Locked],
  template: `
    @if (locked()) {
      <p>{{ t('Every career you play here, season by season, kept also when its save is gone: titles and cups, your best players, your own notes, and a picture to share.') }}</p>
      <cm-locked feature="career-diary" />
    } @else if (career(); as c) {
      <cd-career [part]="part" [career]="c" [status]="status()" (back)="close()" (remove)="remove($event)" (changed)="changed()" />
    } @else if (ready()) {
      <cd-list [diary]="part.diary" [ids]="ids()" [status]="status()" [busy]="busy() || status().looking !== null" (open)="open($event)" (remove)="remove($event)" />
    } @else if (!account.me()) {
      <p class="small">{{ t('Your careers show here once the page knows whether you are signed in. Check your connection.') }}</p>
    }
  `,
})
export class Careers {
  private readonly page = inject(PAGE);
  protected readonly account = inject(Account);
  private readonly injector = inject(Injector);
  private readonly ask = injectAsk();
  protected readonly t = t;
  protected readonly part = this.page.careers;
  private readonly diary = this.part.diary;
  private readonly kept = signal(0);                       // the diary's changes
  protected readonly ready = signal(false);
  protected readonly busy = signal(true);
  private readonly list = viewChild(List);

  protected readonly locked = computed(() => this.account.access('career-diary').state === 'locked');
  private readonly player = computed(() => this.account.me()?.user?.id ?? '');
  // Another player: the career that was open is not theirs.
  private readonly at = linkedSignal<string, string | null>({ source: this.player, computation: () => null });
  protected readonly ids = computed(() => (this.kept(), this.diary.ids()));
  protected readonly status = computed(() => (this.kept(), this.diary.status()));
  protected readonly career = computed(() => { this.kept(); const id = this.at(); return id === null ? null : this.diary.career(id); });

  constructor() {
    let gone = false, turn = 0;
    const off = this.diary.onChange(() => this.changed());
    const noTips = tips(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement);
    inject(DestroyRef).onDestroy(() => { gone = true; off(); noTips(); });
    // Open to this player, now or once they signed in, and again for the next one: what is kept, then a look at the saves.
    // A locked diary is asked nothing.
    effect(() => {
      this.player();
      if (this.locked()) return;
      const mine = ++turn, here = () => !gone && mine === turn;
      untracked(async () => {
        fetchTrophies();
        this.ready.set(false);
        this.busy.set(true);
        await this.diary.ready;
        if (!here()) return;
        this.ready.set(true);
        try { await this.diary.refresh(); } finally { if (here()) this.busy.set(false); }
      });
    });
  }

  protected changed(): void { this.kept.update((n) => n + 1); }
  protected open(id: string): void { fetchTrophies(); this.at.set(id); }
  protected close(): void {
    const id = this.at();
    this.at.set(null);
    afterNextRender(() => this.list()?.focus(id), { injector: this.injector });
  }
  protected async remove(id: string): Promise<void> {
    const yes = await this.ask({ title: t('Remove this career from the diary?'),
      text: [t("Its seasons, players and your notes go from the diary, on all your devices. Your notes can't be brought back."),
        t('Your saved game stays, and so do the links you shared. While a save has the career, "Bring back a career" reads its seasons again.')].join('\n'),
      yes: t('Remove from the diary'), no: t('Keep it'), danger: true });
    if (!yes) return;
    try {
      await this.diary.remove(id);
      if (this.at() === id) this.at.set(null);
    } catch (err) { this.page.toast(w.why(whyOf(err))); }
  }
}
