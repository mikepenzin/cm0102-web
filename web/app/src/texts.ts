// The page's words in a screen: the page's own t and tn (web/i18n.js), drawn again when the player picks another language.
//
//   protected readonly t = t;          in the component, then in its template:   {{ t('Save') }}
//   {{ tn(n, { one: '{n} season', other: '{n} seasons' }) }}
//
// The English is written in the call, as a plain quoted string: web/test/i18n-strings.mjs reads the templates and finds
// nothing in t(name). A value made in code from t() is a computed() or a function, or it stays in its first language.
import { signal } from '@angular/core';
import * as page from '/i18n.js';

const drawn = signal(0);
page.onLanguage(() => drawn.update((n) => n + 1));

export const t = (english: string, vars?: Record<string, unknown>): string => {
  drawn();
  return page.t(english, vars);
};
export const tn = (n: number, forms: { one: string; other: string }, vars?: Record<string, unknown>): string => {
  drawn();
  return page.tn(n, forms, vars);
};
// A whole number as the player's language writes it, and what is typed in any of the ten read back (NaN: no number).
export const amount = (n: number): string => page.amountText(n, language());
export const amountOf = (text: string): number => page.parseAmount(text);
// The language's code ('en', 'de'), for dates and numbers.
export const language = (): string => {
  drawn();
  return page.language();
};
