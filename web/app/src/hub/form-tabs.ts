// The tabs of a form in Squad Hub's right-hand panel (a member of staff's), in the page's own look. The form draws what the tab
// shown holds. One tab alone needs none.
import { Component, input, output } from '@angular/core';

export type FormTab = readonly [key: string, label: string];

@Component({
  selector: 'form-tabs',
  styles: ':host { display: contents; }',
  template: `@if (tabs().length > 1) {
    <div class="ed-tabs ed-ftabs" role="tablist">
      @for (b of tabs(); track b[0]) { <button type="button" role="tab" [attr.data-form-tab]="b[0]" [attr.data-label]="b[1]" [attr.aria-selected]="b[0] === shown()" (click)="chosen.emit(b[0])">{{ b[1] }}</button> }
    </div>
  }`,
})
export class FormTabs {
  readonly tabs = input.required<readonly FormTab[]>();
  readonly shown = input.required<string>();
  readonly chosen = output<string>();
}
