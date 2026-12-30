// Early access in a screen (skill early-access): what the page draws for a feature of features.js.
//   <cm-badge feature="career-diary" />     the badge while it is early and this player has it, else nothing
//   <cm-locked feature="career-diary" />    the line with the day and Sign in while it is locked, else nothing
// The words and the HTML are web/early.js's. Account.access(key).state says which of the three it is.
import { Component, ElementRef, afterRenderEffect, inject, input, output } from '@angular/core';
import { Account, PAGE } from './page';

// No box of its own: with no badge there is nothing, not even the gap of a row.
@Component({ selector: 'cm-badge', styles: ':host, span { display: contents; }', template: '<span [innerHTML]="account.access(feature()).badge"></span>' })
export class Badge {
  readonly feature = input.required<string>();
  protected readonly account = inject(Account);
}

@Component({ selector: 'cm-locked', template: '', host: { '(click)': 'clicked($event)' } })
export class Locked {
  readonly feature = input.required<string>();
  readonly leaving = output();                             // before Settings opens over the window: for one that closes then
  private readonly account = inject(Account);
  private readonly page = inject(PAGE);

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // Not [innerHTML]: Angular takes the button and its mark out of it. early.js escapes everything it puts in.
    afterRenderEffect(() => { el.innerHTML = this.account.access(this.feature()).locked; });
  }

  protected clicked(e: Event): void {
    const at = e.target as Element;
    if (at.closest('[data-early-signin]')) { this.leaving.emit(); this.page.signIn(); }
    else if (at.closest('.early-join')) this.page.joining();      // the link itself opens the membership page
  }
}
