// The sample screen of the browser checks. Its words are for the checks, not for a player: they are in no table.
import { Component } from '@angular/core';
import { language } from '/i18n.js';

@Component({ selector: 'cm-sample', template: `<p id="sample-language">{{ language }}</p>` })
export class Sample {
  readonly language = language();
}
