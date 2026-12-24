// One club's two lists: the injured, the soonest back first, and the banned.
import { Component, input } from '@angular/core';
import { t } from '../../texts';
import type { Club } from './types';
import * as w from './words';

@Component({
  selector: 'cm-missing',
  styleUrl: '../hub-unavailable.scss',
  template: `
    <h3 data-raw>{{ club().name }}</h3>
    @if (club().injured.length) {
      <table>
        <thead><tr><th scope="col">{{ t('Injured') }}</th><th scope="col">{{ t('Injury') }}</th><th scope="col">{{ t('Time left') }}</th></tr></thead>
        <tbody>
          @for (p of club().injured; track p.row) {
            <tr><th scope="row" data-raw>{{ p.name }}&ngsp;<small>{{ p.pos }}</small></th>
              <td>{{ w.injury(p) }}@if (p.light) { &ngsp;<small>{{ t('back in light training') }}</small> }</td>
              <td>{{ w.back(p) }}</td></tr>
          }
        </tbody>
      </table>
    } @else {
      <p class="none">{{ t('Nobody is injured.') }}</p>
    }
    @if (club().banned; as banned) {
      @if (banned.length) {
        <table>
          <thead><tr><th scope="col">{{ t('Banned') }}</th><th scope="col">{{ t('Reason') }}</th><th scope="col">{{ t('Still to serve') }}</th></tr></thead>
          <tbody>
            @for (p of banned; track $index) {
              <tr><th scope="row" data-raw>{{ p.name }}&ngsp;<small>{{ p.pos }}</small></th>
                <td>{{ w.reason(p) }}</td>
                <td>{{ w.ban(p) }}&ngsp;<small>{{ w.scope(p) }}</small>@if (p.starts) { &ngsp;<small>{{ t('starts on {date}', { date: w.date(now() + p.starts) }) }}</small> }</td></tr>
            }
          </tbody>
        </table>
      } @else {
        <p class="none">{{ t('Nobody is banned.') }}</p>
      }
    } @else {
      <p class="none" role="note">{{ t("The bans of this save can't be read here. The game shows them on each player's screen.") }}</p>
    }
  `,
})
export class Missing {
  readonly club = input.required<Club>();
  readonly now = input.required<number>();
  protected readonly t = t;
  protected readonly w = w;
}
