// The Squad planner, a tab of Squad Hub (web/README.md, "Squad planner"): the squad of the human manager's club by position
// and side, and its gaps. It only reads. The facts are web/planner.js's, the picture planner-squad.ts's.
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { Loading } from '../loading';
import { Badge, Locked } from '../early';
import { Account, PAGE } from '../page';
import { painted, pauses } from '../painted';
import { t } from '../texts';
import { Hub } from './hub';
import { PlannerSquad } from './planner-squad';
import type { Plan } from './planner-types';
import type { HubManager } from './types';
import { loadMembers, plan, squadOf } from '/planner.js';

// What the tab comes back to after a player's form: the save, whether the reserves showed, and the player pressed.
let last = { file: '', reserves: false, row: null as number | null };

@Component({
  selector: 'hub-planner',
  imports: [Badge, Loading, Locked, PlannerSquad],
  styleUrl: './hub-planner.scss',
  template: `
    @if (!open()) {
      <p>{{ about() }}</p>
      @if (locked()) { <cm-locked feature="squad-planner" /> }
      @else if (invite(); as text) { <p><button type="button" class="primary" id="planner-invite" (click)="part.invite()">{{ text }}</button></p> }
    } @else if (state() === 'failed') {
      <p role="alert">{{ t('The squad of this save could not be read.') }}</p>
    } @else {
      <header>
        <h3><span data-raw>{{ clubName() || t('Planner') }}</span> <cm-badge feature="squad-planner" /></h3>
        @if (managers().length > 1) {
          <label>{{ t('Manager') }}
            <select id="planner-manager" (change)="choose($event)">
              @for (m of managers(); track m.id) { <option data-raw [value]="m.id" [selected]="m.id === hub.manager()">{{ m.name }}</option> }
            </select></label>
        }
        @if (squad() || state() === 'reading') { <label><input type="checkbox" id="planner-reserves" [checked]="reserves()" (change)="toggle()"> {{ t('Show the reserves') }}</label> }
      </header>
      @if (state() === 'reading') {
        <cm-loading>{{ t('Reading the squad…') }}</cm-loading>
      } @else if (squad(); as s) {
        @if (ability()) { <p class="small">{{ t("The number is the player's current ability, as in the Players list.") }}</p> }
        <hub-planner-squad [plan]="s" [ability]="ability()" [reserves]="reserves()" [whole]="state() === 'there'" (open)="show($event)" />
      } @else { <p>{{ t('This manager has no club now, so there is no squad to show.') }}</p> }
    }
  `,
})
export class HubPlanner {
  protected readonly t = t;
  protected readonly hub = inject(Hub);
  private readonly page = inject(PAGE);
  protected readonly part = this.page.planner;
  private readonly account = inject(Account);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly file = this.hub.save();                 // the tab lives within one open file
  // The frame with a quiet line, then the club and its gaps, then the positions under them: each is on screen before the next
  // is worked out, and none moves what is there.
  protected readonly state = signal<'reading' | 'gaps' | 'there' | 'failed'>('reading');
  protected readonly managers = signal<HubManager[]>([]);
  protected readonly reserves = signal(last.file === this.file.name && last.reserves);

  protected readonly locked = computed(() => this.account.access('squad-planner').state === 'locked');
  private readonly member = computed(() => { this.account.me(); return this.part.member(); });
  protected readonly open = computed(() => !this.locked() && this.member());
  protected readonly ability = computed(() => { this.account.me(); return this.part.ability(); });

  protected readonly about = computed(() => (this.locked()
    ? t("Your club's squad by position and side: who plays where, whose contract ends, who is on loan, injured or banned, and where you are short.")
    : t("The Planner is part of Membership: your club's squad by position and side, whose contract ends, who is on loan, injured or banned, and where you are short.")));
  protected readonly invite = computed(() => {
    this.account.me();
    switch (this.part.inviteKind()) {
      case 'signin': return t('Sign in');
      case 'member': return t('Become a member');
      case 'free': return t('Sign in with Google, free');
      default: return '';
    }
  });

  private readonly club = computed(() => this.managers().find((m) => m.id === this.hub.manager())?.club ?? null);
  protected readonly clubName = computed(() => { const c = this.club(); return c === null ? '' : this.file.model.clubs.get(c) ?? ''; });
  // Read again after a change in the other tabs that is not saved yet: it is in the model at once.
  protected readonly squad = computed<Plan | null>(() => {
    const club = this.club();
    this.hub.changes();
    return this.state() !== 'reading' && club !== null ? (plan(squadOf(this.file.model, club), { ability: this.ability() }) as Plan) : null;
  });

  constructor() {
    const injector = inject(Injector);
    let gone = false, asked = false;
    inject(DestroyRef).onDestroy(() => { gone = true; });
    // Nothing more of the save is read for a player who does not have the tab.
    effect(() => {
      if (!this.open() || asked) return;
      asked = true;
      untracked(async () => {
        try {
          await painted();
          const managers = await this.hub.managers();
          await loadMembers(this.file.model, pauses());
          if (gone) return;
          this.managers.set(managers);
          this.state.set('gaps');
          await painted();
          if (gone) return;
          this.state.set('there');
          afterNextRender(() => this.back(), { injector });
        } catch (e) {
          if (gone) return;
          this.page.log(`page: ${this.file.name}: the squad was not read (${(e as Error).message})`);
          this.state.set('failed');
        }
      });
    });
  }

  protected choose(e: Event): void { this.hub.part.setManager(Number((e.target as HTMLSelectElement).value)); }
  protected toggle(): void { this.reserves.update((on) => !on); }
  protected show(row: number): void {
    last = { file: this.file.name, reserves: this.reserves(), row };
    this.hub.part.showPlayer(row);
  }

  // Back from a player's form: where the player stands is in view again.
  private back(): void {
    if (last.file === this.file.name && last.row !== null) this.el.querySelector(`.player[data-row="${last.row}"]`)?.scrollIntoView({ block: 'center' });
    last = { ...last, row: null };
  }
}
