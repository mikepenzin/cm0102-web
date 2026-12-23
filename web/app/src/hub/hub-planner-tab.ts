// The Planner, a tab of Squad Hub with two views of the manager's club: the squad (hub-planner.ts) and the injuries and
// bans (hub-unavailable.ts). Each view has its own key in features.js and says itself who has it.
import { Component, inject, signal } from '@angular/core';
import { t } from '../texts';
import { Hub } from './hub';
import { HubPlanner } from './hub-planner';
import { HubUnavailable } from './hub-unavailable';

type View = 'squad' | 'unavailable';
// The view the tab comes back to, after another tab or a player's form; another file starts with the squad.
let last = { file: '', view: 'squad' as View };

@Component({
  selector: 'cm-hub-planner-tab',
  imports: [HubPlanner, HubUnavailable],
  styleUrl: './hub-planner-tab.scss',
  template: `
    <div class="views" role="group" [attr.aria-label]="t('Planner')">
      <button type="button" id="planner-view-squad" [attr.aria-pressed]="view() === 'squad'" (click)="choose('squad')">{{ t('Squad') }}</button>
      <button type="button" id="planner-view-unavailable" [attr.aria-pressed]="view() === 'unavailable'" (click)="choose('unavailable')">{{ t('Injuries and bans') }}</button>
    </div>
    @if (view() === 'squad') { <hub-planner /> } @else { <cm-hub-unavailable /> }
  `,
})
export class HubPlannerTab {
  protected readonly t = t;
  private readonly file = inject(Hub).save().name;
  protected readonly view = signal<View>(last.file === this.file ? last.view : 'squad');

  protected choose(view: View): void { last = { file: this.file, view }; this.view.set(view); }
}
