// The club made in an open data set (Create club): what the player chose, the step shown, and what the buttons do. It goes with the
// open file, so after Save, which opens the data set again, the tab starts anew. The making is web/ownclub.js.
import { signal } from '@angular/core';
import { t } from '../texts';
import type { SetModel } from './player-types';
import type { HubPart, OpenFile } from './types';
import { reason } from '/hub.js';
import { applyDetails, firstDetails, makeClub, playerAgain, squadAgain } from '/ownclub.js';

export type Style = 'pro' | 'semi' | 'amateur' | 'youth';
export type Step = 'club' | 'style' | 'details' | 'squad';
export type Kit = Record<'homeText' | 'homeBack' | 'awayText' | 'awayBack' | 'thirdText' | 'thirdBack', number>;
export interface Details { name: string; short: string; stadium: string; capacity: number; kit: Kit; reputation: number; cash: number; status: number }
export interface Made { rows: number[]; squad: readonly unknown[]; replaced: string }      // squad: of web/clubgen.js, to make one again

const kept = new WeakMap<OpenFile, OwnClub>();

export class OwnClub {
  readonly step = signal<Step>('club');
  readonly covers = signal(false);                          // on a phone the step is over the list
  readonly nation = signal(-1);
  readonly division = signal(-1);
  readonly club = signal<number | null>(null);
  readonly style = signal<Style>('pro');
  readonly size = signal(22);
  readonly details = signal<Details | null>(null);
  readonly made = signal<Made | null>(null);

  private constructor(private readonly ds: SetModel, private readonly part: HubPart, private readonly log: (text: string) => void) {}

  static of(file: OpenFile, part: HubPart, log: (text: string) => void): OwnClub {
    const it = kept.get(file) ?? new OwnClub(file.model as SetModel, part, log);
    kept.set(file, it);
    return it;
  }

  // Club always; Style and Details once a club is picked; Squad once it is made. Going to a step only shows it.
  reachable(step: Step): boolean { return step === 'club' || (step === 'squad' ? this.made() !== null : this.club() !== null); }

  to(step: Step): void {
    const club = this.club();
    if (step === 'details' && club !== null && !this.details()) this.details.set(firstDetails(this.ds, club, this.style()) as Details);
    this.step.set(step);
    this.covers.set(step !== 'squad' && club !== null);
  }

  // The tab is shown again: a made club's squad, unless its details were open.
  shown(): void { this.to(this.made() && this.step() !== 'details' ? 'squad' : this.step()); }

  pick(club: number): void { this.club.set(club); this.details.set(null); this.to('club'); }

  // Another style sets the money to start with until the club is made; a made club keeps its details as typed (the owner, 8 December
  // 2026: Apply the details would otherwise write the style's over them).
  choose(style: Style): void { this.style.set(style); if (!this.made()) this.details.set(null); }

  // The squad is made, or a made club's details are written again. false: refused, and the line under the head says why.
  make(keys: ReadonlySet<string>): boolean {
    const club = this.club(), details = this.details(), was = this.made();
    if (club === null || !details) return false;
    try {
      if (was) applyDetails(this.ds, club, details, keys);
      else {
        const { released, ...made } = makeClub(this.ds, club, { style: this.style(), size: this.size(), details, keys });
        this.made.set(made);
        this.log(`page: Create club: ${details.name.trim()} in the place of ${made.replaced} (${this.style()}, ${made.rows.length} players, ${released} released)`);
        for (const row of made.rows) this.part.change(row);
      }
    } catch (e) { this.refused(e); return false; }
    this.part.change(`club:${club}`);
    this.part.clubsChanged();
    this.part.say(() => t('Made. Save the data set to keep the changes.'));
    this.to('squad');
    return true;
  }

  allAgain(): void {
    const made = this.made(), club = this.club();
    if (!made || club === null) return;
    try {
      this.made.set({ ...made, squad: squadAgain(this.ds, club, made, this.style()) });
      for (const row of made.rows) this.part.change(row);
      this.part.say(() => t('A new squad. Save the data set to keep the changes.'));
    } catch (e) { this.refused(e); }
    this.to('squad');
  }

  again(k: number): void {
    const made = this.made(), club = this.club();
    if (!made || club === null) return;
    try {
      this.made.set({ ...made, squad: playerAgain(this.ds, club, made, this.style(), k) });
      this.part.change(made.rows[k]!);
    } catch (e) { this.refused(e); }
  }

  private refused(e: unknown): void { this.part.say(() => { const why: string = reason(e); return why.charAt(0).toUpperCase() + why.slice(1); }, true); }
}
