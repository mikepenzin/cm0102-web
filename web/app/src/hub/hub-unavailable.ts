// Injuries and bans, the second view of Squad Hub's tab Planner (web/README.md, "Injuries and bans"): who can't play for the manager's club, and
// for the club it plays next. It reads the save that is open there and changes nothing.
import { Component, computed, inject, resource, signal } from '@angular/core';
import { loadUnavailable, today, unavailable } from '/unavailable.js';
import { Loading } from '../loading';
import { Badge, Locked } from '../early';
import { Account } from '../page';
import { t } from '../texts';
import { Hub } from './hub';
import { Missing } from './unavailable/missing';
import type { Side } from './unavailable/types';
import * as w from './unavailable/words';

@Component({
  selector: 'cm-hub-unavailable',
  imports: [Badge, Loading, Locked, Missing],
  styleUrl: './hub-unavailable.scss',
  template: `
    @if (locked()) {
      <p>{{ t("Who can't play for your club and for your next opponent, and how long it still takes.") }}</p>
      <cm-locked feature="injuries-bans" />
    } @else if (read.isLoading()) {
      <cm-loading>{{ t('Reading the saved game…') }}</cm-loading>
    } @else if (read.error()) {
      <p role="alert">{{ t('The injuries and bans of this save could not be read.') }}</p>
    } @else if (read.value(); as r) {
      <p class="small">{{ t('As it was on {date}, the date of this save.', { date: w.date(r.now) }) }}<cm-badge feature="injuries-bans" /></p>
      @if (r.sides.length > 1) {
        <p><label>{{ t('Manager') }}
          <select (change)="choose(+$any($event.target).value)">
            @for (s of r.sides; track s.id) { <option [value]="s.id" [selected]="s === side()" data-raw>{{ s.manager }}</option> }
          </select></label></p>
      }
      @if (side(); as s) {
        @if (s.own; as own) {
          <cm-missing [club]="own" [now]="r.now" />
          @if (s.match; as m) {
            <p class="next"><b>{{ t('Next match') }}</b> · <span>{{ m.home ? t('at home') : t('away') }}</span> · <span>{{ w.when(m) }}</span> · <span data-raw>{{ m.comp }}</span></p>
            @if (s.other; as other) { <cm-missing [club]="other" [now]="r.now" /> }
          } @else {
            <p class="next small">{{ t('This save has no next match for your club yet.') }}</p>
          }
        } @else {
          <p>{{ t('This manager has no club.') }}</p>
        }
      } @else {
        <p>{{ t('This save has no manager.') }}</p>
      }
    }
  `,
})
export class HubUnavailable {
  private readonly hub = inject(Hub);
  private readonly account = inject(Account);
  protected readonly t = t;
  protected readonly w = w;

  protected readonly locked = computed(() => this.account.access('injuries-bans').state === 'locked');
  // A locked board reads nothing.
  protected readonly read = resource({
    params: () => (this.locked() ? undefined : this.hub.save().model as never),
    loader: async ({ params: game }) => {
      await this.hub.managers();                             // the one chosen in the Scout is the one shown here
      await loadUnavailable(game);
      const now = today(game), sides = unavailable(game) as Side[] | null;
      if (now === null || !sides) throw new Error('the save does not say its date');
      return { now, sides };
    },
  });
  private readonly chosen = signal<number | null>(null);
  protected readonly side = computed(() => {
    const sides = this.read.value()?.sides, id = this.chosen() ?? this.hub.manager();
    return sides?.find((s) => s.id === id) ?? sides?.[0];
  });

  protected choose(id: number): void { this.chosen.set(id); this.hub.part.setManager(id); }
}
