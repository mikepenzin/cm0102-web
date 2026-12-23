// The player's note on a season. What is typed is a draft, kept in this browser at every change (the design, section 5);
// it becomes the note only at Save note. A draft from before opens the box again, without the focus.
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, inject, input, output, signal, viewChild } from '@angular/core';
import { t, tn } from '../texts';
import { aboveKeyboard } from './keyboard';
import { whyOf, type Diary, type OtherNote, type Season } from './types';
import * as w from './words';

export const NOTE_LENGTH = 500;
// As the diary counts it (web/diary.js cleanNote): without the space around it.
const clean = (text: string): string => text.replace(/\r\n?/g, '\n').trim();

@Component({
  selector: 'cd-note',
  styles: `
    :host { display: block; }
    .text { margin: 6px 0 0; padding: 7px 10px; background: var(--bg); border-radius: var(--r-sm); white-space: pre-line; overflow-wrap: anywhere; }
    textarea { display: block; width: 100%; min-height: 92px; max-height: 260px; margin-top: 6px; padding: 8px 10px; resize: vertical; field-sizing: content;
      font: inherit; font-size: 16px; line-height: 1.4; color: var(--text); background: var(--bg); border: 1px solid var(--line-hi); border-radius: var(--r-sm); }
    textarea:focus-visible { outline: none; border-color: var(--accent); }
    .row { margin-top: 8px; }
    .link { margin: 4px 0 0 -4px; }
    .small { margin: 6px 0 0; }
    .row .small { margin: 0; font-variant-numeric: tabular-nums; }
    .other { margin-top: 8px; padding: 12px 14px; background: var(--raised); border: 1px solid var(--line-hi); border-radius: var(--r); }
    .other .text { margin: 4px 0 0; padding: 0; background: none; }
    .cd-warn { color: var(--warn); }
    p:empty { margin: 0; }
  `,
  template: `
    @let note = season().note;
    @if (note?.text && (box() === null || season().draft?.stale)) { <p class="text" data-raw>{{ note!.text }}</p> }
    @if (!locked()) {
      @if (box() !== null) {
        <textarea #area rows="3" [value]="box()" [attr.aria-label]="t('Your note on {season}', { season: w.label(season()) })" maxlength="20000" [attr.aria-describedby]="id('left')" (input)="typed(area.value)" (focus)="typing(area)"></textarea>
        <div class="row" #acts>
          <button type="button" class="primary" [attr.aria-disabled]="busy() || left() < 0" (click)="save()">{{ t('Save note') }}</button>
          <button type="button" (click)="discard()">{{ same() ? t('Cancel') : t('Discard') }}</button>
          <span class="small" [class.cd-warn]="left() < 0" [id]="id('left')">{{ left() < 0 ? tn(-left(), { one: '{n} character too many', other: '{n} characters too many' }) : tn(left(), { one: '{n} character left', other: '{n} characters left' }) }}</span>
        </div>
        @if (!same()) {
          @if (season().draft?.lost; as lost) { <p class="small cd-warn" role="alert">{{ lost === 'full' ? t("Your browser's storage is full, so this note is not kept: it goes when you leave the page. Delete saves you no longer need, then press Save note.") : t('Your browser did not keep this note: it goes when you leave the page. Press Save note to try again.') }}</p> }
          @else { <p class="small">{{ kept() ? t('Not saved yet. Kept in this browser.') : t('Not saved yet.') }}</p> }
        }
      } @else {
        <button type="button" class="link" #open (click)="edit()">{{ note?.text ? t('Edit note') : t('Write a note') }}</button>
      }
      <p class="small cd-warn" role="status">{{ failed() }}</p>
      @for (o of note?.others ?? []; track o.id) {
        <div class="other">
          <p class="small">{{ t('You also wrote this on another device, a little earlier:') }}</p>
          <p class="text" data-raw>{{ o.text }}</p>
          <div class="row"><button type="button" (click)="settle(o, true)">{{ t('Use this one') }}</button><button type="button" (click)="settle(o, false)">{{ t('Delete it') }}</button></div>
        </div>
      }
    }
  `,
})
export class Note {
  readonly diary = input.required<Diary>();
  readonly career = input.required<string>();
  readonly season = input.required<Season>();
  readonly locked = input(false);                  // a newer page wrote this career: shown, not changed
  readonly kept = input(true);                     // whether this browser keeps the diary (status().kept)
  readonly changed = output();                     // a draft went: the diary itself does not tell

  protected readonly t = t;
  protected readonly tn = tn;
  protected readonly w = w;
  protected readonly busy = signal(false);
  private readonly text = signal<string | null>(null);         // what is in the box since it was opened here
  private readonly code = signal<ReturnType<typeof whyOf> | null>(null);
  protected readonly box = computed(() => this.text() ?? this.season().draft?.t ?? null);
  protected readonly same = computed(() => clean(this.box() ?? '') === (this.season().note?.text ?? ''));
  protected readonly left = computed(() => NOTE_LENGTH - clean(this.box() ?? '').length);
  protected readonly failed = computed(() => { const c = this.code(); return c && !(this.season().draft?.lost && (c === 'noRoom' || c === 'notKept')) ? w.why(c) : ''; });
  private readonly area = viewChild<ElementRef<HTMLTextAreaElement>>('area');
  private readonly open = viewChild<ElementRef<HTMLElement>>('open');
  private readonly acts = viewChild<ElementRef<HTMLElement>>('acts');
  private readonly injector = inject(Injector);
  private readonly gone = inject(DestroyRef);
  private rest = (): void => {};                             // ends the room made for the keyboard

  constructor() { this.gone.onDestroy(() => this.rest()); }
  protected typing(area: HTMLElement): void {
    this.rest();
    this.rest = aboveKeyboard(area, () => this.acts()?.nativeElement);
  }

  protected id(what: string): string { return `cd-${what}-${this.season().key}`; }
  private focus(what: () => ElementRef<HTMLElement> | undefined): void {
    afterNextRender(() => what()?.nativeElement.focus(), { injector: this.injector });
  }

  protected edit(): void {
    this.text.set(this.season().note?.text ?? '');
    this.focus(this.area);
  }
  protected typed(text: string): void {
    this.text.set(text);
    this.code.set(null);
    this.diary().setDraft(this.career(), this.season().key, text);
  }
  protected discard(): void {
    this.diary().setDraft(this.career(), this.season().key, null);
    this.close();
  }
  private close(): void {
    if (this.gone.destroyed) return;                           // the player left while the note was stored
    this.rest();
    this.text.set(null);
    this.code.set(null);
    this.changed.emit();
    this.focus(this.open);
  }
  protected async save(): Promise<void> {
    const text = this.box();
    if (text === null || this.busy() || this.left() < 0) return;
    if (this.same() && !this.season().draft) { this.discard(); return; }
    this.busy.set(true);
    try {
      await this.diary().setNote(this.career(), this.season().key, text);
      if (this.text() === text || this.text() === null) this.close();          // typed on meanwhile: the box stays
    } catch (err) {
      this.code.set(whyOf(err));
    } finally { this.busy.set(false); }
  }
  protected async settle(o: OtherNote, use: boolean): Promise<void> {
    try {
      await this.diary().dropAlt(this.career(), this.season().key, { id: o.id, use });
      if (!this.gone.destroyed) this.focus(this.open);
    } catch (err) { this.code.set(whyOf(err)); }
  }
}
