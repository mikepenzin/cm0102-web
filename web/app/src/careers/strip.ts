// A career at a glance: a box a season with the place in it, the league's trophy for champions, a dash for a year with no
// season finished, a space where the club changes. The mouse or a tap shows a box's season, league and place (web/tips.js). A
// screen reader gets one sentence with all of it.
import { Component, ElementRef, afterNextRender, inject, input } from '@angular/core';
import { tipsOf } from '/tips.js';
import { awaited, drawn, fetchTrophies, pictureOf } from './trophies';
import type { Box, Row } from './types';
import * as w from './words';

// Where a career's first trophies stand above it (tops.ts), a career that won its league every season needs no strip: it
// would be the same picture again and again.
export const needsStrip = (c: Row): boolean => !(c.strip.every((b) => !b.gap && b.champions) && (drawn() || awaited()));

@Component({
  selector: 'cd-strip',
  styles: `
    :host { display: flex; flex-wrap: wrap; gap: 3px; margin: 4px 0 2px; }
    b { min-width: 24px; height: 24px; padding: 0 4px; border-radius: 4px; background: var(--raised); display: grid; place-items: center;
      font-size: 12px; font-weight: 600; font-variant-numeric: tabular-nums; }
    .won { background: var(--warn); color: #1a1300; }
    .cup { padding: 0; background: none; }
    img { display: block; width: 24px; height: 24px; }
    .none { background: none; border: 1px dashed var(--line-hi); color: var(--muted); }
    .moved { margin-left: 10px; }
  `,
  host: { role: 'img', '[attr.aria-label]': 'w.strip(boxes())', 'data-raw': '' },
  template: `@for (b of boxes(); track b.year + ':' + $index) {@let cup = cupOf(b);<b [class.won]="!b.gap && b.champions" [class.cup]="cup" [class.none]="b.gap" [class.moved]="!b.gap && b.moved" data-tip="">@if (cup) {<img [src]="cup" alt="">} @else {{{ w.box(b) }}}</b>}`,
})
export class Strip {
  readonly boxes = input.required<Box[]>();
  protected readonly w = w;
  protected readonly cupOf = (b: Box): string | null => (!b.gap && b.champions ? pictureOf(b.comp, true) : null);
  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    tipsOf.set(el, (box) => w.place(this.boxes()[[...el.children].indexOf(box)]));
    afterNextRender(fetchTrophies);
  }
}
