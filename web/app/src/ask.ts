// A question over the open screen: const ask = injectAsk(); in the component, then
//   if (await ask({ title: t('Delete the note?'), text: t('…'), yes: t('Delete'), no: t('Keep it') })) …
// true for yes; false for no, Escape and a click beside it, and when the screen closes under it or has closed already.
import { Component, DestroyRef, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialog, MatDialogClose } from '@angular/material/dialog';

export interface Question {
  title: string;
  text?: string;
  yes: string;
  no: string;
  danger?: boolean;                      // yes takes something away: its button is red, not the green of a yes
}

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

export function injectAsk(): (q: Question) => Promise<boolean> {
  const dialogs = inject(MatDialog), screen = inject(DestroyRef);
  return (q) => new Promise((answer) => {
    if (screen.destroyed) { answer(false); return; }   // asked after an await, and the player has left the screen
    // autoFocus 'dialog': no button is outlined before the player does anything (web/README.md, "Focus").
    const ref = dialogs.open(Ask, { data: q, autoFocus: 'dialog', role: 'alertdialog', ariaLabelledBy: 'cm-ask-title',
      ariaDescribedBy: q.text ? 'cm-ask-text' : null, maxWidth: 'min(420px, calc(100vw - 32px))' });
    const off = screen.onDestroy(() => ref.close(false));
    ref.afterClosed().subscribe((yes) => { off(); answer(yes === true); });
  });
}
