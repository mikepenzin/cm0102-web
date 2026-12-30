// The box of a question (ask.ts), with Material's dialog: loaded at the first question.
import { Component, DestroyRef, inject, Injector } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogClose } from '@angular/material/dialog';
import type { Question } from './ask';

@Component({
  selector: 'cm-ask',
  imports: [MatDialogClose],
  styles: `
    :host { display: block; padding: 18px 20px 16px; }
    #cm-ask-text { white-space: pre-line; }
    .danger { color: var(--bad); border-color: var(--bad); }
  `,
  template: `
    <h2 id="cm-ask-title">{{ q.title }}</h2>
    @if (q.text) { <p id="cm-ask-text">{{ q.text }}</p> }
    <div class="row">
      <span class="spacer"></span>
      <button type="button" id="cm-ask-no" [mat-dialog-close]="false">{{ q.no }}</button>
      <button type="button" id="cm-ask-yes" [class.primary]="!q.danger" [class.danger]="q.danger" [mat-dialog-close]="true">{{ q.yes }}</button>
    </div>
  `,
})
class Ask {
  protected readonly q = inject<Question>(MAT_DIALOG_DATA);
}

// The answer: true for yes; false for no, Escape, a click beside it, and when the screen closes under it.
export function askIn(injector: Injector, q: Question): Promise<boolean> {
  return new Promise((answer) => {
    // autoFocus 'dialog': no button is outlined before the player does anything (web/README.md, "Focus").
    const ref = injector.get(MatDialog).open(Ask, { data: q, autoFocus: 'dialog', role: 'alertdialog', ariaLabelledBy: 'cm-ask-title',
      ariaDescribedBy: q.text ? 'cm-ask-text' : null, maxWidth: 'min(420px, calc(100vw - 32px))' });
    const off = injector.get(DestroyRef).onDestroy(() => ref.close(false));
    ref.afterClosed().subscribe((yes) => { off(); answer(yes === true); });
  });
}
