// A career's most important trophies, each once with how often it was won: "[picture] ×10". On the career itself each is a
// button; in the list (`plain`) they are one sentence for a screen reader and no stops for the keyboard. A tap or the mouse
// shows the name and the number (tips.ts). While the pictures are on their way there are places only, for which four are the most
// important the drawings know (the seasons have every name); the first has the sign for it when this row has it (`sign`: one a
// screen). All the others are in the trophy cabinet.
import { Component, booleanAttribute, computed, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Loading } from '../loading';
import { awaited, cabinetOf } from './trophies';
import type { Row } from './types';
import * as w from './words';

const FIRST = 4;

@Component({
  selector: 'cd-tops',
  imports: [Loading, NgTemplateOutlet],
  styles: `
    :host { display: block; }
    .tops { display: flex; gap: 4px; min-height: 40px; margin: 6px 0; }
    .top { position: relative; flex: 0 1 auto; display: flex; align-items: center; justify-content: center; gap: 4px; min-width: 44px; height: 40px; padding: 0 8px 0 6px;
      background: var(--raised); border: 1px solid var(--line); border-radius: var(--r-sm); }
    [aria-busy] .top { width: 66px; }          /* a place: as wide as a picture with ×1 */
    .top:active { border-color: var(--line-hi); }
    img { flex: none; display: block; width: 28px; height: 28px; }
    b { color: var(--warn); font-size: 14px; font-weight: 650; font-variant-numeric: tabular-nums; }
    @media (pointer: coarse) { .tops { min-height: 44px; } .top { height: 44px; } }
    @media (max-width: 380px) { .tops { gap: 3px; } .top { gap: 1px; padding: 0 2px; } [aria-busy] .top { width: 47px; } img { width: 24px; height: 24px; } b { font-size: 12px; } }
  `,
  host: { 'data-raw': '' },
  template: `
    @if (awaited()) {
      @if (places().length) { <span class="tops" aria-busy="true">@for (x of places(); track x.id) { <span class="top">@if ($first && sign()) { <cm-loading over /> }</span> }</span> }
    } @else if (tops(); as l) {
      @if (l.length) {
        @if (plain()) { <span class="tops" role="img" [attr.aria-label]="said()">@for (x of l; track x.id) { <span class="top" [attr.data-tip]="w.times(x)"><ng-container [ngTemplateOutlet]="one" [ngTemplateOutletContext]="{ $implicit: x }" /></span> }</span> }
        @else { <span class="tops">@for (x of l; track x.id) { <button type="button" class="top" [attr.aria-label]="w.times(x)" [attr.data-tip]="w.times(x)"><ng-container [ngTemplateOutlet]="one" [ngTemplateOutletContext]="{ $implicit: x }" /></button> }</span> }
      }
    }
    <ng-template #one let-x><img [src]="x.src" alt=""><b aria-hidden="true">×{{ w.number(x.n) }}</b></ng-template>
  `,
})
export class Tops {
  readonly career = input.required<Row>();
  readonly plain = input(false, { transform: booleanAttribute });
  readonly sign = input(false);
  protected readonly w = w;
  protected readonly awaited = awaited;
  protected readonly tops = computed(() => cabinetOf(this.career()).slice(0, FIRST));
  protected readonly places = computed(() => this.career().won.slice(0, FIRST));
  protected readonly said = computed(() => this.tops().map((x) => w.times(x)).join('; '));
}
