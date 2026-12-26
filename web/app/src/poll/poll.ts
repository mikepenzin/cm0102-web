// The site's poll (web/polls.js, web/poll.js): its questions, each with one answer or none, Send, and the thank-you. What was
// chosen stays for the visit when the window closes before Send. No results are shown.
import { Component, DestroyRef, ElementRef, afterNextRender, computed, inject, Injector, signal } from '@angular/core';
import { PAGE } from '../page';
import { language, t } from '../texts';
import type { Answers, Sent } from './types';

@Component({
  selector: 'cm-poll',
  styleUrl: './poll.scss',
  template: `
    @if (done(); as d) {
      <p class="done" id="poll-done" tabindex="-1" role="status"><b>{{ d === 'sent' ? t('Thank you! Your answers help us decide what comes next.') : t('This poll is closed now. Thank you for wanting to take part!') }}</b></p>
    } @else if (poll(); as p) {
      <p class="intro">{{ p.intro }}</p>
      <form (submit)="send($event)">
        @for (q of questions(); track q.id) {
          <fieldset [attr.data-question]="q.id">
            <legend>{{ q.text }}</legend>
            @for (a of q.answers; track a.id) {
              <label [class.on]="answers()[q.id] === a.id"><input type="radio" [name]="'poll-' + q.id" [value]="a.id" [checked]="answers()[q.id] === a.id" (change)="choose(q.id, a.id)"><span>{{ a.text }}</span></label>
            }
            @if (answers()[q.id]) { <button type="button" class="link" [attr.data-clear]="q.id" [attr.aria-label]="t('Clear my answer: {question}', { question: q.text })" (click)="clear(q.id)">{{ t('Clear my answer') }}</button> }
          </fieldset>
        }
        <p class="small">{{ t('You can leave out any question. We only count the answers: they are kept without your name, account or address.') }} <a href="/privacy" target="_blank" rel="noopener">{{ t('Privacy') }}</a> <span class="legal-en">{{ t('(English)') }}</span></p>
        <p class="warn" id="poll-problem" role="alert">{{ problem() }}</p>
        <div class="row"><button type="submit" class="primary" id="poll-send" [attr.aria-disabled]="busy() || null">{{ busy() ? t('Sending…') : t('Send') }}</button></div>
      </form>
    }
  `,
})
export class PollScreen {
  protected readonly t = t;
  private readonly part = inject(PAGE).poll;
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private gone = false;
  private readonly drawn = signal(0);                  // the account changed
  protected readonly poll = computed(() => { this.drawn(); language(); return this.part.now(); });
  protected readonly answers = signal<Answers>({});
  protected readonly done = signal<'sent' | 'closed' | null>(null);
  protected readonly busy = signal(false);
  private readonly wrong = signal<Exclude<Sent, 'sent' | 'closed'> | 'none' | null>(null);
  protected readonly questions = computed(() => {
    const p = this.poll(), asked = p ? this.part.asked(p.id, this.answers()) : [];
    return p?.questions.filter((q) => asked.includes(q.id)) ?? [];
  });
  protected readonly problem = computed(() => {
    switch (this.wrong()) {
      case 'none': return t('Choose an answer first.');
      case 'many': return t('Many answers came from your network just now. Try again in an hour.');
      case 'failed': return t('Not sent: the server did not answer. Try again.');
      default: return '';
    }
  });

  constructor() {
    const leave = this.part.onChange(() => this.drawn.update((n) => n + 1));
    inject(DestroyRef).onDestroy(() => { this.gone = true; leave(); });
    const p = this.part.now();
    if (p?.sent) this.done.set('sent');
    else if (p) this.answers.set({ ...this.part.draft(p.id) });
  }

  protected choose(question: string, answer: string): void {
    this.wrong.set(null);
    this.answers.update((a) => ({ ...a, [question]: answer }));
    this.keep();
  }

  // The button goes with the answer: the keys stay at the question.
  protected clear(question: string): void {
    this.answers.update(({ [question]: _, ...rest }) => rest);
    this.keep();
    this.el.querySelector<HTMLElement>(`[data-question="${question}"] input`)?.focus();
  }

  protected async send(e: Event): Promise<void> {
    e.preventDefault();
    const p = this.poll();
    if (!p || this.busy()) return;
    // An answer to a question that is no longer asked does not go along.
    const asked = this.part.asked(p.id, this.answers()), answers = Object.fromEntries(Object.entries(this.answers()).filter(([q]) => asked.includes(q)));
    if (!Object.keys(answers).length) { this.wrong.set('none'); return; }
    this.wrong.set(null);
    this.busy.set(true);
    const how = await this.part.send(p.id, answers);
    if (this.gone) return;                             // the window closed meanwhile; poll.js has kept the answer
    this.busy.set(false);
    if (how !== 'sent' && how !== 'closed') { this.wrong.set(how); return; }
    this.done.set(how);
    afterNextRender(() => this.el.querySelector<HTMLElement>('#poll-done')?.focus(), { injector: this.injector });
  }

  private keep(): void {
    const p = this.poll();
    if (!p) return;
    const draft = this.part.draft(p.id);
    for (const q of Object.keys(draft)) delete draft[q];
    Object.assign(draft, this.answers());
  }
}
