// Where the player had scrolled a list to, for the way back from another tab: the tab is made anew then. It goes with the file.
import { DestroyRef, ElementRef, Injectable, afterRenderEffect, inject, signal, untracked } from '@angular/core';
import { Hub } from './hub';
import type { OpenFile } from './types';

const places = new WeakMap<OpenFile, Map<string, number>>();

// In the providers of a tab. What scrolls is found by its id: the list, or on a phone the whole tab (index.html).
@Injectable()
export class Place {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly drawn = signal(false);

  private at = new Map<string, number>();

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
        for (const [id, top] of at) { const el = document.getElementById(id); if (el && tab.contains(el)) el.scrollTop = top; }
        tab.addEventListener('scroll', (e) => { const { id, scrollTop } = e.target as HTMLElement; if (id) at.set(id, scrollTop); }, { capture: true, passive: true, signal: gone.signal });
      });
    });
  }

  // How far down that is: a list drawn in parts has its rows up to there first.
  furthest(): number { return Math.max(0, ...this.at.values()); }

  // The rows are in the page (called once or more): the list goes to its place.
  rows(): void { this.drawn.set(true); }
}
