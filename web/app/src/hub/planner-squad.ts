// The squad by position and side, with its gaps: the picture of the Squad planner (web/planner.js has the facts). It
// draws what it is given and says which player was pressed.
import { Component, ElementRef, computed, inject, input, output } from '@angular/core';
import { t } from '../texts';
import type { Group, GroupKey, Placed, Plan } from './planner-types';
import * as w from './planner-words';

// The lines of the team, a column each on a wide screen.
const LINES: GroupKey[][] = [['gk', 'rb', 'cb', 'lb'], ['dm', 'rm', 'cm', 'lm'], ['am', 'st']];
// The jumps of a phone: the page's own short names of the positions (savedit.js positionText), and the first group of each.
const JUMPS: [string, GroupKey][] = [['GK', 'gk'], ['D', 'rb'], ['DM', 'dm'], ['M', 'rm'], ['AM', 'am'], ['F', 'st']];

// nobody: none here plays there well (the gap says the same).
interface Drawn { key: GroupKey; players: Placed[]; cover: Placed[]; nobody: boolean }

@Component({
  selector: 'hub-planner-squad',
  styleUrl: './planner-squad.scss',
  template: `
    @if (plan().gaps.length) {
      <section class="gaps" aria-labelledby="planner-gaps">
        <h4 id="planner-gaps">{{ t('Gaps in the first team') }}</h4>
        <ul>
          @for (g of plan().gaps; track g.group) { <li><button type="button" class="link" [attr.data-gap]="g.group" (click)="jump(g.group)">{{ w.gap(g) }}</button></li> }
        </ul>
      </section>
    } @else { <p class="small">{{ t('No gaps in the first team.') }}</p> }

    @if (whole()) {
    <nav class="jumps" [attr.aria-label]="t('Positions')">
      @for (j of jumps; track j[1]) { <button type="button" data-raw [attr.data-jump]="j[1]" (click)="jump(j[1])">{{ j[0] }}</button> }
    </nav>

    <div class="lines">
      @for (line of lines(); track $index) {
        <div>
          @for (g of line; track g.key) {
            <section class="group" [attr.data-group]="g.key" [attr.aria-labelledby]="'planner-' + g.key">
              <h4 tabindex="-1" [id]="'planner-' + g.key"><span>{{ w.group(g.key) }}</span><span data-raw>{{ g.players.length }}</span></h4>
              @for (p of g.players; track p.row) {
                <button type="button" class="player" [attr.data-row]="p.row" [class.this]="p.ends === 'this'" [class.next]="p.ends === 'next'" [class.away]="p.loan?.out" (click)="open.emit(p.row)">
                  <b data-raw>{{ p.name }}</b>
                  @if (ability()) { <i data-raw [title]="t('Current ability')">{{ p.ability }}</i> }
                  <span class="signs">
                    <span>{{ t('Age {n}', { n: p.age }) }}</span>
                    @for (s of w.signs(p); track s.text) { <span class="sign" [class]="s.kind">@if (s.mark) { <span aria-hidden="true" data-raw>{{ s.mark }}</span> }{{ s.text }}</span> }
                    @if (p.reserve && !p.loan) { <span>{{ t('Reserves') }}</span> }
                  </span>
                </button>
              } @empty { @if (g.nobody) { <p class="none">{{ t('Nobody plays here first') }}</p> } }
              @if (g.cover.length) {
                <div class="cover"><span>{{ t('Cover:') }}</span>
                  @for (p of g.cover; track p.row) { <button type="button" data-raw [attr.data-row]="p.row" (click)="open.emit(p.row)">{{ p.name }}</button> }
                </div>
              }
            </section>
          }
        </div>
      }
    </div>
    }
  `,
})
export class PlannerSquad {
  readonly plan = input.required<Plan>();
  readonly ability = input(true);                   // the ability number shows (not with Show attributes as: Hidden)
  readonly reserves = input(false);                 // the reserves show too
  readonly whole = input(true);                     // the positions too, not only the gaps
  readonly open = output<number>();                 // a player's staff row
  protected readonly t = t;
  protected readonly w = w;
  protected readonly jumps = JUMPS;
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  // A reserve shows on request; one out on loan always, wherever he comes back to.
  protected readonly lines = computed<Drawn[][]>(() => {
    const by = new Map(this.plan().groups.map((g: Group) => [g.key, g.players.filter((p) => this.reserves() || !p.reserve || p.loan)]));
    return LINES.map((line) => line.map((key) => { const all = by.get(key) ?? []; return { key, players: all.filter((p) => !p.cover), cover: all.filter((p) => p.cover), nobody: !all.some((p) => p.well && !p.reserve && !p.loan?.out) }; }));
  });

  // To a position: its heading at the top, with the focus, so that Tab goes on from there.
  protected jump(key: GroupKey): void {
    const head = this.el.querySelector<HTMLElement>(`#planner-${key}`);
    head?.scrollIntoView({ block: 'start' });
    head?.focus({ preventScroll: true });
  }
}
