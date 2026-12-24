// Staff, a tab of Squad Hub (web/README.md, "Managers"): the save's human managers, and every member of staff by name, club or
// job, with what the game keeps of him beside the list (member.ts). Part of Membership, as the Scout's potential; features.js
// 'manager-attributes'.
import { Component, DestroyRef, computed, effect, inject, signal, untracked } from '@angular/core';
import { Loading } from '../loading';
import { Badge, Locked } from '../early';
import { Account, PAGE } from '../page';
import { t } from '../texts';
import { Hub } from './hub';
import { HubMember } from './member';
import { Place } from './place';
import { jobNames } from './staff-words';
import { fold } from '/hub.js';
import { STAFF_JOBS, managerAttributes, nonPlayers } from '/savedit.js';

interface Person { id: number; name: string; key: string; club: string; job: number; ca: number }     // savedit.js nonPlayers
const MOST = 60;

@Component({
  selector: 'hub-staff',
  imports: [Badge, HubMember, Loading, Locked],
  providers: [Place],
  styles: ':host { display: flex; flex-direction: column; gap: 10px; }',
  template: `
    @if (locked()) { <cm-locked feature="manager-attributes" /> }
    @else if (!member()) {
      <p class="small">{{ t("A member sees the attributes of the save's human managers here: coaching, judging players, motivating and the rest, which the game keeps hidden.") }}</p>
      <p><button type="button" id="managers-invite" class="primary" (click)="part.invite()">{{ t('Become a member') }}</button></p>
    } @else if (state() === 'reading') { <cm-loading>{{ t('Reading the managers of this save…') }}</cm-loading> }
    @else if (state() === 'none') { <p class="small">{{ t('This save has no human manager whose attributes it keeps.') }}</p> }
    @else {
      <p class="small">{{ t('The attributes the game keeps for each member of staff of this save, as it rates them (1 to 20): managers, coaches, scouts, physios, chairmen. The game does not show them for your own manager. A change is saved with the game file.') }}<cm-badge feature="manager-attributes" /></p>
      <input id="managers-search" type="search" [placeholder]="t('Search staff by name or club')" [attr.aria-label]="t('Search staff by name or club')" autocomplete="off" spellcheck="false" (input)="typed.set($any($event.target).value)">
      <label class="small staff-job">{{ t('Job') }} <select id="managers-job" (change)="job.set($any($event.target).value)"><option value="">{{ t('Any job') }}</option>
        @for (k of jobs; track k) { <option [value]="k">{{ names()[k] }}</option> }</select></label>
      <div id="managers-results">
        @for (p of found(); track p.id) {
          <button type="button" class="ed-row" [class.edited]="hub.isChanged('mgr:' + p.id)" [class.on]="p.id === shown()" [attr.data-mgr]="p.id" (click)="show(p.id)"><b data-raw>{{ p.name }}</b><span>@if (asked()) {@if (p.club) {<i data-raw>{{ p.club }}</i>}{{ p.club && names()[p.job] ? ' · ' : '' }}{{ names()[p.job] }}}</span></button>
        }
        @empty { @if (asked()) { <p class="small">{{ t('No member of staff found.') }}</p> } }
      </div>
      <!-- A form of its own for each: what is typed for one is never the next one's. -->
      @if (beside()) { @for (id of [shown()]; track id) { @if (id !== null) { <hub-member [id]="id" (left)="beside.set(false)" /> } } }
    }
  `,
})
export class HubStaff {
  protected readonly t = t;
  private readonly account = inject(Account);
  protected readonly part = inject(PAGE).membership;
  protected readonly hub = inject(Hub);
  private readonly model = this.hub.save().model;           // the tab lives within one open file
  protected readonly locked = computed(() => this.account.access('manager-attributes').state === 'locked');
  protected readonly member = computed(() => { this.account.me(); return this.part.member(); });
  protected readonly state = signal<'reading' | 'none' | 'there'>('reading');
  private all: Person[] = [];
  private humans: Person[] = [];
  protected jobs: number[] = [];
  protected readonly names = computed(jobNames);

  protected readonly typed = signal('');
  protected readonly job = signal('');
  private readonly words = computed(() => fold(this.typed()).split(/\s+/).filter(Boolean) as string[]);
  protected readonly asked = computed(() => this.words().length > 0 || this.job() !== '');
  // The human managers first. A search or a job finds any member of staff: a job alone its staff best first, as a scout is chosen.
  // The rows stay as they were found when one gets another name.
  protected readonly found = computed<Person[]>(() => {
    if (this.state() !== 'there') return [];
    if (!this.asked()) return this.humans;
    const words = this.words(), job = this.job();
    const hit = this.all.filter((p) => (job === '' || p.job === Number(job)) && words.every((w) => p.key.includes(w) || fold(p.club).includes(w)));
    return (words.length ? hit : hit.sort((a, b) => b.ca - a.ca)).slice(0, MOST);
  });
  protected readonly shown = signal<number | null>(null);
  protected readonly beside = signal(false);

  constructor() {
    let asked = false, gone = false;
    const place = inject(Place);
    effect(() => { if (this.state() === 'there') place.rows(); });
    inject(DestroyRef).onDestroy(() => { gone = true; });
    // Nothing more of the save is read for a player who does not have the tab.
    effect(() => {
      if (asked || this.locked() || !this.member()) return;
      asked = true;
      untracked(async () => {
        const managers = await this.hub.managers();
        try { await this.model.file.load(['nonplayer.dat']); } catch { /* none: no values */ }
        if (gone) return;
        if (!this.model.file.has('nonplayer.dat')) { this.state.set('none'); return; }
        this.all = nonPlayers(this.model) as Person[];
        this.humans = managers.filter((m) => managerAttributes(this.model, m.id)).flatMap((m) => this.all.find((p) => p.id === m.id) ?? []);
        this.jobs = [...new Set(this.all.map((p) => p.job))].filter((k) => STAFF_JOBS[k]).sort((a, b) => a - b);
        this.state.set('there');
      });
    });
  }

  protected show(id: number): void { this.shown.set(id); this.beside.set(true); }
}
