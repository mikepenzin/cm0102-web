// Where the player had scrolled a list to, for the way back from another tab: the tab is made anew then. It goes with the file.
import { DestroyRef, ElementRef, Injectable, afterRenderEffect, inject, signal, untracked } from '@angular/core';
import { Hub } from './hub';
import type { OpenFile } from './types';

// row, off: which of its children was at its top, and how far that one was scrolled out. The heights of rows not seen yet are a guess
// (index.html, content-visibility), so pixels alone lead to another row (code review C351).
interface Spot { top: number; row: number; off: number }
const places = new WeakMap<OpenFile, Map<string, Spot>>();

const spotOf = (el: HTMLElement): Spot => {
  const { left, top } = el.getBoundingClientRect(), at = (y: number) => document.elementsFromPoint(left + 20, top + y).find((x) => x !== el && el.contains(x));
  // What lies over the list does not count, and the gap between two rows may be at the top.
  let row: Element | null | undefined = at(1) ?? at(7);
  while (row && row.parentElement !== el) row = row.parentElement;
  return { top: el.scrollTop, row: row ? Array.prototype.indexOf.call(el.children, row) : -1, off: row ? top - row.getBoundingClientRect().top : 0 };
};
const goTo = (el: HTMLElement, { top, row, off }: Spot): void => {
  el.scrollTop = top;
  const it = el.children[row];
  if (it) el.scrollTop += it.getBoundingClientRect().top - el.getBoundingClientRect().top + off;
};

// In the providers of a tab. What scrolls is found by its id: the list, or on a phone the whole tab (index.html).
@Injectable()
export class Place {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly drawn = signal(false);

  private at = new Map<string, Spot>();

  constructor() {
    const file = inject(Hub).file();
    if (!file) return;
    const at = this.at = places.get(file) ?? this.at;
    places.set(file, at);
    const gone = new AbortController();
    inject(DestroyRef).onDestroy(() => gone.abort());
    afterRenderEffect(() => {
      if (!this.drawn()) return;
      untracked(() => {
        const tab = this.el.nativeElement.closest<HTMLElement>('[data-app]');
        if (!tab || gone.signal.aborted) return;
        for (const [id, spot] of at) { const el = document.getElementById(id); if (el && tab.contains(el)) goTo(el, spot); }
        tab.addEventListener('scroll', (e) => { const el = e.target as HTMLElement; if (el.id) at.set(el.id, spotOf(el)); }, { capture: true, passive: true, signal: gone.signal });
      });
    });
  }

  // How far down that is: a list drawn in parts has its rows up to there first.
  furthest(): number { return Math.max(0, ...[...this.at.values()].map((x) => x.top)); }

  // The rows are in the page (called once or more): the list goes to its place.
  rows(): void { this.drawn.set(true); }
}
