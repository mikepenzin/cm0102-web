// Create player, a tab of Squad Hub on an open data set (features.js 'own-club', as Create club): a player made by hand, in the
// form of a new player beside the list (the page draws it: web/editor.js). The list has those made since the data set was opened.
import { Component, WritableSignal, computed, effect, inject, signal, untracked } from '@angular/core';
import { Locked } from '../early';
import { Account } from '../page';
import { language, t } from '../texts';
import { Hub } from './hub';
import { Place } from './place';
import type { SetModel } from './player-types';
import type { ListedPlayer, OpenFile } from './types';
import { reason } from '/hub.js';

const kept = new WeakMap<OpenFile, WritableSignal<number[]>>();      // the rows of those made; they go with the file

@Component({
  selector: 'hub-ownplayer',
  imports: [Locked],
  providers: [Place],
  styles: ':host { display: contents; }',
  template: `
    @if (locked()) { <cm-locked feature="own-club" /> }
    @else if (problem) { <p class="small" id="op-layout">{{ layout() }}</p> }
    @else {
      <div class="row oc-tools"><button type="button" id="op-new" (click)="begin()">{{ t('A new player') }}</button></div>
      <p class="small">{{ t('A player made by hand: you as a 16-year-old wonderkid, for example. He joins the club you choose: your made club or any club of the data set.') }}</p>
      @if (made().length) {
        <h4 class="small">{{ t('Made here') }}</h4>
        <div class="oc-list">
          @for (p of made(); track p.row) {
            <button type="button" class="ed-row" [attr.data-row]="p.row" (click)="open(p.row)"><b data-raw>{{ p.name }}</b>
              <span><span data-raw>{{ p.pos }}</span> · <span data-raw>{{ p.club || t('No club') }}</span></span><i>{{ p.ca }}/{{ p.pa }}</i></button>
          }
        </div>
      }
    }
  `,
})
export class HubOwnPlayer {
  protected readonly t = t;
  private readonly hub = inject(Hub);
  private readonly account = inject(Account);
  private readonly file = this.hub.open();                 // the tab lives within one open file
  private readonly model = this.file.model as SetModel;
  protected readonly locked = computed(() => this.account.access('own-club').state === 'locked');
  // A layout the page does not know (dataset.js): one line in place of the list, and no form.
  protected readonly problem = this.model.layoutProblem();
  protected readonly layout = computed(() => { language(); return this.problem ? String(reason(this.problem)) : ''; });
  private readonly rows = kept.get(this.file) ?? signal<number[]>([]);
  protected readonly made = computed(() => {
    this.hub.changes();
    const by = new Map(this.model.players().map((p) => [p.row, p]));
    return this.rows().map((r) => by.get(r)).filter((p): p is ListedPlayer => Boolean(p));
  });
  // On a phone a form's link leads to this list.
  private readonly back = { text: () => t('← Create player'), go: () => this.hub.part.closePlayer() };

  constructor() {
    kept.set(this.file, this.rows);
    inject(Place).rows();
    // The form opens with the tab, and when the account gets it.
    effect(() => {
      const open = !this.locked() && !this.problem;
      untracked(() => { if (open) this.begin(); else this.hub.part.closePlayer(); });
    });
  }

  protected begin(): void {
    this.hub.part.showPlayer(null, { beside: true, creating: true, back: this.back, added: (row) => { this.rows.update((r) => (r.includes(row) ? r : [...r, row])); this.open(row); } });
  }
  protected open(row: number): void { this.hub.part.showPlayer(row, { beside: true, back: this.back }); }
}
