// Create club's line of steps: each that can be reached is a link to it (the owner, 8 December 2026, C66).
import { Component, booleanAttribute, computed, input } from '@angular/core';
import { t } from '../texts';
import type { OwnClub, Step } from './own-club';

@Component({
  selector: 'own-steps',
  styles: ':host { display: contents; }',
  template: `<p class="small oc-steps" [class.oc-steps-list]="list()">
    @for (s of steps(); track s[0]) {@if (!$first) {&ngsp;<span aria-hidden="true">›</span>&ngsp;}@if (s[0] === at()) {<b>{{ s[1] }}</b>} @else if (own().reachable(s[0])) {<button type="button" class="link" [attr.data-oc-step]="s[0]" (click)="own().to(s[0])">{{ s[1] }}</button>} @else {{{ s[1] }}}}</p>`,
})
export class OwnSteps {
  readonly own = input.required<OwnClub>();
  readonly at = input.required<Step>();
  readonly list = input(false, { transform: booleanAttribute });      // over the squad's list, on a phone
  protected readonly steps = computed((): [Step, string][] => [['club', t('1 Club')], ['style', t('2 Style')], ['details', t('3 Details')], ['squad', t('4 Squad')]]);
}
