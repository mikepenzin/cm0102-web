// A question over the open screen: const ask = injectAsk(); in the component, then
//   if (await ask({ title: t('Delete the note?'), text: t('…'), yes: t('Delete'), no: t('Keep it') })) …
// true for yes; false for no, Escape and a click beside it, and when the screen closes under it or has closed already.
// The box (ask-box.ts) and Material's dialog load at the first question: few openings of a screen ask one. When they cannot
// load, the browser's own box asks.
import { DestroyRef, inject, Injector } from '@angular/core';

export interface Question {
  title: string;
  text?: string;
  yes: string;
  no: string;
  danger?: boolean;                      // yes takes something away: its button is red, not the green of a yes
}

export function injectAsk(): (q: Question) => Promise<boolean> {
  const injector = inject(Injector), screen = inject(DestroyRef);
  let loading = false;
  return async (q) => {
    if (loading) return false;                         // pressed twice while the box loads: one question
    loading = true;
    const box = await import('./ask-box').catch(() => null);
    loading = false;
    if (screen.destroyed) return false;                // the player has left the screen meanwhile
    return box ? box.askIn(injector, q) : confirm(q.text ? `${q.title}\n\n${q.text}` : q.title);
  };
}
