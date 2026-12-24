// The review of one season: its trophies, the league table around the club, and what the save knows of it on cards.
import { Component, ElementRef, afterRenderEffect, computed, inject, input, output } from '@angular/core';
import { tableRows } from '/review.js';
import { tipsOf } from '../tips';
import { t } from '../texts';
import { Loading } from '../loading';
import { awaited, inPictures, pictured } from '../trophies';
import type { Line, Reviewed } from './types';
import * as w from './words';

@Component({
  selector: 'rv-season',
  imports: [Loading],
  template: `
    @let r = review();
    <div class="rv-head"><div><div class="small" data-raw>{{ r.manager }}</div><div class="rv-big" tabindex="-1" data-raw>{{ w.name(r) }}</div></div>
      <button type="button" class="link" data-review-back="seasons" (click)="back.emit()">{{ t('← Seasons') }}</button></div>
    @if (r.trophies.length) {
      <div class="rv-trophies" [attr.aria-busy]="(awaited() && won().length > 0) || null">
        @if (inPictures()) {
          @for (x of cups(); track $index) { <button type="button" class="rv-cup" data-raw [attr.aria-label]="x.name" [attr.data-tip]="x.name"><img [src]="x.src" alt="">@if ($first && awaited()) { <cm-loading over /> }</button> }
        } @else {
          @for (x of won(); track $index) { <span class="rv-trophy" data-raw>{{ x.compName }}</span> }
        }
        @for (x of lost(); track $index) { <span class="rv-trophy lost">{{ t('Final lost: {comp}', { comp: x.compName }) }}</span> }
      </div>
    }
    @if (r.table.length) {
      <div class="rv-table"><table>
        <thead><tr>@for (h of w.heads(); track $index) { <th>{{ h }}</th> }</tr></thead>
        <tbody>
          @for (x of rows(); track $index) {
            @if (x) { <tr [class.me]="x.club === r.club"><td>{{ x.pos }}</td><td data-raw><span data-tip="">{{ x.clubName }}</span></td><td>{{ x.games ?? x.p }}</td><td>{{ x.w }}</td><td>{{ x.d }}</td><td>{{ x.l }}</td><td>{{ x.gf }}</td><td>{{ x.ga }}</td><td>{{ x.pts }}</td></tr> }
            @else { <tr class="gap"><td colspan="9">…</td></tr> }
          }
        </tbody>
      </table></div>
    }
    <div class="rv-facts">
      @for (f of w.facts(r); track f.key) {
        <div class="rv-fact"><div class="k">{{ f.label }}</div><div class="v" [attr.data-raw]="f.raw === 'value' ? '' : null">{{ f.value }}</div>@if (f.more || f.unsure) { <div class="s"><span [attr.data-raw]="f.raw === 'more' ? '' : null">{{ f.more }}</span>@if (f.unsure) { <div data-unsure>{{ f.unsure }}</div> }</div> }</div>
      }
    </div>
    @if (r.unsure && (r.playerOfSeason || r.signing || r.sale)) { <p class="small" data-unsure-players>{{ t('Some players of this season may be gone from the save (the game removes retired players), so the player of the season and the biggest signing and sale are not certain.') }}</p> }
    @if (r.half && players()) { <p class="small" data-halves>{{ t('This league has two tables a season. The facts about players, signings and sales are for the whole season, both halves.') }}</p> }
    @if (r.shared && players()) { <p class="small" data-leagues>{{ t('This club played in two leagues that year. The facts about players, signings and sales are for the whole year, both leagues.') }}</p> }
    <div class="row"><button type="button" class="primary" data-review-picture (click)="picture.emit()">{{ t('Make a picture to share') }}</button></div>
  `,
})
export class SeasonView {
  readonly review = input.required<Reviewed>();
  readonly back = output();
  readonly picture = output();

  protected readonly t = t;
  protected readonly w = w;
  protected readonly awaited = awaited;
  protected readonly inPictures = inPictures;
  protected readonly rows = computed<(Line | null)[]>(() => tableRows(this.review().table, this.review().club));
  protected readonly won = computed(() => this.review().trophies.filter((x) => x.won));
  protected readonly lost = computed(() => this.review().trophies.filter((x) => !x.won));
  protected readonly cups = computed(() => pictured(this.won().map((x) => ({ comp: { id: x.comp, name: x.compName }, league: x.comp === this.review().comp })))
    .map((x) => ({ src: x.src, name: x.league ? w.champions(x.comp.name) : x.comp.name })));
  protected readonly players = computed(() => { const r = this.review(); return Boolean(r.topScorer || r.playerOfSeason || r.signing || r.sale); });

  constructor() {
    const el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    // A club's name shows in full in a bubble while the table cuts it.
    afterRenderEffect(() => {
      this.rows();
      for (const club of el.querySelectorAll('.rv-table [data-tip]')) if (club.parentElement) tipsOf.set(club.parentElement, (x) => (x.scrollHeight > x.clientHeight + 1 ? x.textContent ?? '' : ''));
    });
  }
}
