// Create club's second step: the style of the club, each measured against the players of its league, and how many players it gets.
import { Component, computed, inject, input } from '@angular/core';
import { language, t } from '../texts';
import { Form, HubNumber } from './fields';
import type { OwnClub, Style } from './own-club';
import type { SetModel } from './player-types';
import { styleLevels } from '/ownclub.js';

export const styleName = (k: Style): string => (k === 'pro' ? t('Professional') : k === 'semi' ? t('Semi-professional') : k === 'amateur' ? t('Amateur') : t('Youth-driven'));

@Component({
  selector: 'own-style',
  imports: [HubNumber],
  providers: [Form],
  styles: ':host { display: contents; }',
  template: `
    <section><p class="small">{{ t('Each style is measured against the players of {league} (current ability, CA).', { league: league() }) }}</p>
      <div class="oc-styles">
        @for (s of styles(); track s.style) {
          <label class="ed-row oc-style" [class.on]="s.style === own().style()"><input type="radio" name="oc-style" [value]="s.style" [checked]="s.style === own().style()" (change)="own().choose(s.style)">
            <span><b>{{ s.name }}</b><span>{{ s.line }}</span></span></label>
        }
      </div></section>
    <section><div class="ed-grid"><hub-number field="size" [label]="t('Players in the squad')" [min]="16" [max]="30" [value]="own().size()" (given)="size($event)" /></div>
      <p class="small">{{ t('16 to 30. Three goalkeepers in 22.') }}</p></section>
  `,
})
export class OwnStyle {
  readonly own = input.required<OwnClub>();
  readonly model = input.required<SetModel>();
  protected readonly t = t;
  private readonly form = inject(Form);
  protected readonly league = computed(() => this.model().leagueOf(this.own().club()!));
  private readonly levels = computed(() => styleLevels(this.model(), this.own().club()!) as { style: Style; best: number; rest: number; reputation: number }[]);
  protected readonly styles = computed(() => this.levels().map(({ style, best, rest, reputation }) => {
    const vars = { best, rest, reputation: reputation.toLocaleString(language()) };
    return { style, name: styleName(style), line: style === 'youth' ? t('Five or six experienced players, the rest 17 to 21: low ability now, high potential (PA). Reputation {reputation}.', vars)
      : style === 'pro' ? t("About the league's level: the best 11 near CA {best}, the rest near {rest}. Ages 18 to 34. Reputation {reputation}.", vars)
        : style === 'semi' ? t("Below the league's level: the best 11 near CA {best}, the rest near {rest}. Older, less growth. Reputation {reputation}.", vars)
          : t('Weak and older: the best 11 near CA {best}, the rest near {rest}. Ages 18 to 36. Reputation {reputation}.', vars) };
  }));

  protected size(n: number): void { this.own().size.set(Math.max(16, Math.min(30, Math.round(n) || 22))); this.form.drawn(); }
}
