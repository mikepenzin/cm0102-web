// The colours of the 1 to 20 values (features.js 'attribute-colours'): green for the best, or red. The choice is the whole
// window's and the game's: editor.js takes the change of this box as it comes up through the panel, and paints.
import { Component, computed, inject } from '@angular/core';
import { Badge } from '../early';
import { Account } from '../page';
import { t } from '../texts';
import { coloursChoice } from '/gamecolours.js';

@Component({
  selector: 'hub-colours',
  imports: [Badge],
  styles: ':host { display: contents; }',
  template: `@if (open()) {
    <p class="small ed-colours"><label>{{ t('Colours') }}
      <select id="ed-colours"><option value="green" [selected]="!red">{{ t('Green for the best') }}</option><option value="red" [selected]="red">{{ t('Red for the best') }}</option></select></label><cm-badge feature="attribute-colours" /></p>
  }`,
})
export class HubColours {
  protected readonly t = t;
  protected readonly red = coloursChoice() === 'red';
  private readonly account = inject(Account);
  protected readonly open = computed(() => this.account.access('attribute-colours').state !== 'locked');
}
