// A career as a picture to share, with the text that goes with it (web/diarycard.js draws and sends).
import { Component, ElementRef, type OnDestroy, afterNextRender, afterRenderEffect, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { PAGE } from '../page';
import { language, t } from '../texts';
import { Loading } from '../loading';
import { awaited, forPicture } from './trophies';
import type { Career, Share } from './types';

@Component({
  selector: 'cd-picture',
  imports: [Loading],
  styleUrl: './careers.scss',
  template: `
    <div class="back">
      <h3 class="big" tabindex="-1" #name data-raw [title]="career().name">{{ career().name }}</h3>
      <button type="button" class="link" (click)="back.emit()">{{ t('← Career') }}</button>
    </div>
    <div class="drawing" [attr.aria-busy]="coming() || null">
      <canvas #canvas width="1200" height="675" role="img" [attr.aria-label]="text()" data-raw></canvas>
      @if (coming()) { <cm-loading over /> }
    </div>
    <div class="row share">
      <button type="button" class="primary" [attr.aria-disabled]="busy() || null" [attr.aria-busy]="kept() === 'send' || null" (click)="send()">{{ t('Share') }}@if (kept() === 'send') { <cm-loading over /> }</button>
      <button type="button" [attr.aria-busy]="kept() === 'save' || null" (click)="save()">{{ t('Save picture') }}@if (kept() === 'save') { <cm-loading over /> }</button>
      <button type="button" (click)="copy()">{{ t('Copy text') }}</button>
    </div>
    <p class="small post">{{ text() }}</p>
    <p class="small">{{ t('Share makes a link that anyone who has it can open. Your notes are never in the picture.') }}</p>
  `,
})
export class Picture implements OnDestroy {
  readonly career = input.required<Career>();
  readonly share = input.required<Share>();
  readonly back = output();

  protected readonly t = t;
  // Share waits while the picture that shows now is on its way; one that changed since does not hold it up.
  private readonly sending = signal<string | null>(null);
  protected readonly busy = computed(() => { language(); return this.sending() !== null && this.sending() === this.share().key(this.career(), this.art()); });
  // The trophies' pictures: drawn once, with them. A press on Share or Save picture before that is kept (the last one), its button
  // says so, and it is done with them; or with the words, when they can't be had. Not a Share the browser no longer counts as a press by
  // then, for it would refuse the share sheet and the clipboard: the player is asked for another one (C473).
  protected readonly coming = computed(() => awaited() && this.career().won.length > 0);
  protected readonly kept = signal<'send' | 'save' | null>(null);
  private pressedAt = 0;
  private readonly linked = signal(0);
  private readonly page = inject(PAGE);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly name = viewChild.required<ElementRef<HTMLElement>>('name');
  private readonly art = computed(forPicture);
  private here = true;
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  // The text has the link once there is one, and is in the page's language: read again for both.
  protected readonly text = computed(() => { this.linked(); language(); return this.share().text(this.career(), this.art()); });

  constructor() {
    afterRenderEffect(() => { language(); if (!this.coming()) this.share().draw(this.canvas().nativeElement, this.career(), this.art()); });
    afterRenderEffect(() => {                              // after the drawing above
      const press = this.kept();
      if (!press || this.coming()) return;
      this.kept.set(null);
      if (press === 'send' && !this.counts()) this.page.toast(t('Your picture is ready: press Share again.'));
      else void this[press]();
    });
    afterNextRender(() => {
      this.el.closest('.dlg-body')?.scrollTo?.(0, 0);
      this.name().nativeElement.focus({ preventScroll: true });
    });
  }
  ngOnDestroy(): void { this.here = false; }

  // A browser that does not say it (Safari before 16.4, Firefox before 120): one second.
  private counts(): boolean { return navigator.userActivation?.isActive ?? performance.now() - this.pressedAt < 1000; }

  // still(): this picture still shows, in an open window (a closed dialog's screen is taken away only a moment later).
  private shown(key: string): () => boolean {
    return () => this.here && this.share().key(this.career(), this.art()) === key && this.el.closest('dialog')?.open !== false;
  }

  // Its own link is for this picture alone: another version, a cup put right, another language or a closed screen does not take it.
  protected async send(): Promise<void> {
    if (this.busy()) return;
    if (this.coming()) { this.kept.set('send'); this.pressedAt = performance.now(); return; }
    const career = this.career(), art = this.art(), key = this.share().key(career, art);
    this.sending.set(key);
    try {
      await this.share().send(career, { art, still: this.shown(key), onLink: () => this.linked.update((n) => n + 1) });
    } catch (err) { this.page.log(`page: career share: ${(err as Error)?.message}`); } finally { if (this.sending() === key) this.sending.set(null); }
  }
  protected async save(): Promise<void> {
    if (this.coming()) { this.kept.set('save'); return; }
    const career = this.career(), art = this.art();
    try { await this.share().save(career, art, this.shown(this.share().key(career, art))); } catch (err) { this.page.log(`page: career picture: ${(err as Error)?.message}`); }
  }
  protected async copy(): Promise<void> {
    try { await this.share().copy(this.career(), this.art()); this.page.toast(t('Copied')); } catch (err) { this.page.log(`page: career text: ${(err as Error)?.message}`); }
  }
}
