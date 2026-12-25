// A season as a picture to share, with the text that goes with it (web/review.js draws, web/sharing.js sends).
import { Component, ElementRef, type OnDestroy, afterRenderEffect, computed, inject, input, linkedSignal, output, untracked, viewChild } from '@angular/core';
import { drawPicture, shareItem } from '/review.js';
import { Account, PAGE } from '../page';
import { language, t } from '../texts';
import type { Item, Reviewed } from './types';
import * as w from './words';

@Component({
  selector: 'rv-picture',
  template: `
    <div class="rv-head"><div class="rv-big" tabindex="-1" data-raw>{{ w.name(review()) }}</div>
      <button type="button" class="link" data-review-back="review" (click)="back.emit()">{{ t('← Review') }}</button></div>
    <div class="rv-picture"><canvas #canvas role="img" [attr.aria-label]="plain()" data-raw></canvas></div>
    <div class="row"><button type="button" class="primary" data-review-share (click)="share.send(item())">{{ t('Share') }}</button><button type="button" data-review-save (click)="share.save(item())">{{ t('Save picture') }}</button><button type="button" data-review-copy (click)="copy()">{{ t('Copy text') }}</button></div>
    <p #said class="small rv-text" id="review-text" data-raw>{{ text() }}</p>
    <p class="small">{{ t('Signed in, Share makes a link to this picture that anyone with the link can open.') }}</p>
  `,
})
export class PictureView implements OnDestroy {
  readonly review = input.required<Reviewed>();
  readonly at = input.required<{ file: string; version: string; manager: number }>();
  readonly back = output();

  private readonly page = inject(PAGE);
  protected readonly share = this.page.review.share;
  protected readonly t = t;
  protected readonly w = w;
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly said = viewChild.required<ElementRef<HTMLElement>>('said');
  private here = true;
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly account = inject(Account);
  private readonly who = computed(() => this.account.me()?.user?.id ?? null);
  // The link in the text, once there is one: of this season, language and account.
  private readonly link = linkedSignal<unknown, string | undefined>({ source: () => [this.review(), language(), this.who()], computation: () => undefined });
  protected readonly plain = computed(() => w.shareText(this.review()));
  protected readonly text = computed(() => w.shareText(this.review(), this.link()));
  protected readonly item = computed<Item>(() => {
    const review = this.review(), lang = language(), who = this.who();
    // Its screen there and its window open: a closed dialog's screen is taken away only a moment later (appscreens.js).
    const still = (): boolean => this.here && untracked(this.review) === review && this.el.closest('dialog')?.open !== false;
    return shareItem(review, this.at(), { canvas: () => this.canvas().nativeElement, still,
      onLink: (url: string) => { if (still() && untracked(language) === lang && untracked(this.who) === who) this.link.set(url); } });
  });

  constructor() {
    afterRenderEffect(() => {
      const item = this.item();
      drawPicture(this.canvas().nativeElement, this.review());
      const here = (url: string): void => { if (this.here && untracked(this.item) === item) this.link.set(url); };
      this.share.made(item)?.then(here, () => {});         // a link made before: its text
    });
  }
  ngOnDestroy(): void { this.here = false; }

  protected async copy(): Promise<void> {
    const el = this.said().nativeElement;
    try { await navigator.clipboard.writeText(this.text()); this.page.toast(t('Copied')); }
    catch { const r = document.createRange(); r.selectNodeContents(el); getSelection()?.removeAllRanges(); getSelection()?.addRange(r); }
  }
}
