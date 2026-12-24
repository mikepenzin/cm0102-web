// The Planner, a tab of Squad Hub with two views of the manager's club: the squad (hub-planner.ts) and the injuries and
// bans (hub-unavailable.ts). Each view has its own key in features.js and says itself who has it.
import { Component, computed, inject, signal } from '@angular/core';
import { Account, PAGE } from '../page';
import { t } from '../texts';
import { Hub } from './hub';
import { HubPlanner } from './hub-planner';
import { HubUnavailable } from './hub-unavailable';

type View = 'squad' | 'unavailable';
// The view the player chose for this file: the tab comes back to it after another tab or a player's form.
let last = { file: '', view: 'squad' as View };

@Component({
  selector: 'cm-hub-planner-tab',
  imports: [HubPlanner, HubUnavailable],
  styleUrl: './hub-planner-tab.scss',
  template: `
    @if (both()) { <div class="views" role="group" [attr.aria-label]="t('Planner')">
      <button type="button" id="planner-view-squad" [attr.aria-pressed]="view() === 'squad'" (click)="choose('squad')">{{ t('Squad') }}</button>
      <button type="button" id="planner-view-unavailable" [attr.aria-pressed]="view() === 'unavailable'" (click)="choose('unavailable')">{{ t('Injuries and bans') }}</button>
    </div> }
    @if (view() === 'squad') { <hub-planner /> } @else { <cm-hub-unavailable /> }
  `,
})
export class HubPlannerTab {
  protected readonly t = t;
  private readonly file = inject(Hub).save().name;
  private readonly account = inject(Account);
  private readonly planner = inject(PAGE).planner;
  private readonly chosen = signal<View | null>(last.file === this.file ? last.view : null);
  // Until one is chosen: the squad, but the injuries and bans for a player who has those and not the squad (HubPlanner's open()).
  private readonly first = computed<View>(() => {
    this.account.me();
    const has = (key: string) => this.account.access(key).state !== 'locked';
    return has('injuries-bans') && !(has('squad-planner') && this.planner.member()) ? 'unavailable' : 'squad';
  });
  private readonly gone = computed(() => ({ squad: Boolean(this.account.access('squad-planner').hidden), unavailable: Boolean(this.account.access('injuries-bans').hidden) }));
  // A view not released to this player is not there, and with one left there is nothing to choose.
  protected readonly both = computed(() => !this.gone().squad && !this.gone().unavailable);
  protected readonly view = computed<View>(() => (this.gone().squad ? 'unavailable' : this.gone().unavailable ? 'squad' : this.chosen() ?? this.first()));

  protected choose(view: View): void { last = { file: this.file, view }; this.chosen.set(view); }
}
