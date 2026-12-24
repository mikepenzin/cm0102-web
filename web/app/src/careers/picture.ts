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
      <button type="button" class="primary" [attr.aria-disabled]="busy() || coming()" (click)="send()">{{ t('Share') }}</button>
      <button type="button" [attr.aria-disabled]="coming()" (click)="save()">{{ t('Save picture') }}</button>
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
  protected readonly busy = signal(false);
  // The trophies' pictures: drawn once, with them, and not sent or kept before.
  protected readonly coming = computed(() => awaited() && this.career().won.length > 0);
  private readonly linked = signal(0);
  private readonly page = inject(PAGE);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly name = viewChild.required<ElementRef<HTMLElement>>('name');
  private readonly art = computed(forPicture);
  private here = true;
  // The text has the link once there is one, and is in the page's language: read again for both.
  protected readonly text = computed(() => { this.linked(); language(); return this.share().text(this.career(), this.art()); });

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    afterRenderEffect(() => { language(); if (!this.coming()) this.share().draw(this.canvas().nativeElement, this.career(), this.art()); });
    afterNextRender(() => {
      el.closest('.dlg-body')?.scrollTo?.(0, 0);
      this.name().nativeElement.focus({ preventScroll: true });
    });
  }
  ngOnDestroy(): void { this.here = false; }

  // Its own link is for this picture alone: another version, a cup put right, another language or a closed screen does not take it.
  protected async send(): Promise<void> {
    if (this.busy() || this.coming()) return;
    const career = this.career(), art = this.art(), key = this.share().key(career, art);
    this.busy.set(true);
    try {
      await this.share().send(career, { art, still: () => this.here && this.share().key(this.career(), this.art()) === key, onLink: () => this.linked.update((n) => n + 1) });
    } catch (err) { this.page.log(`page: career share: ${(err as Error)?.message}`); } finally { this.busy.set(false); }
  }
  protected async save(): Promise<void> {
    if (this.coming()) return;
    try { await this.share().save(this.career(), this.art()); } catch (err) { this.page.log(`page: career picture: ${(err as Error)?.message}`); }
  }
  protected async copy(): Promise<void> {
    try { await this.share().copy(this.career(), this.art()); this.page.toast(t('Copied')); } catch (err) { this.page.log(`page: career text: ${(err as Error)?.message}`); }
  }
}
