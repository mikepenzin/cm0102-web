// A member of staff of the open save in Squad Hub's right-hand panel: his ability and the attributes the game keeps
// (docs/research/2026-11-26-manager-attributes.md), a human manager's name, and what the save keeps of every person (more.ts). A
// change is written into the save at once and counts as a change of it.
import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { t } from '../texts';
import { HubBeside } from './beside';
import { HubColours } from './colours';
import { Form, HubChoice, HubNumber, HubText, type Choices } from './fields';
import { FormTabs, type FormTab } from './form-tabs';
import { Hub } from './hub';
import { MoreContract, MoreDetails, MorePersonality, MorePreferences, MoreUnhappiness } from './more';
import type { Edit, More } from './more-types';
import { staffAttributes } from './staff-words';
import { reason } from '/hub.js';
import { FORMATIONS, managerAttributes, managerName, nonPlayers, writeManagerAttributes, writeManagerName } from '/savedit.js';

interface Rated { name: string; group: string; value: number }
interface Ability { ca: number; pa: number; homeRep: number; currentRep: number; worldRep: number; formation: number; attrs: Rated[]; hidden: Rated[] }
type Numbers = 'ca' | 'pa' | 'homeRep' | 'currentRep' | 'worldRep' | 'formation';
interface Name { first: string; second: string }

const chosen = signal('attributes');                        // the tab chosen last: the next one opens on it

@Component({
  selector: 'hub-member',
  imports: [FormTabs, HubBeside, HubChoice, HubColours, HubNumber, HubText, MoreContract, MoreDetails, MorePersonality, MorePreferences, MoreUnhappiness],
  providers: [Form],
  template: `
    <hub-beside [name]="name()" [back]="t('← Staff')" (left)="left.emit()">
      <form-tabs [tabs]="tabs()" [shown]="tab()" (chosen)="choose($event)" />
      <div class="ed-tab" role="tabpanel">
        @switch (tab()) {
          @case ('attributes') {
            @if (own(); as n) {
              <section><h4>{{ t('Name') }}</h4><div class="ed-grid">
                  <hub-text field="first" [label]="t('First name')" [max]="25" [value]="n.first" (given)="rename({ first: $event })" />
                  <hub-text field="second" [label]="t('Surname')" [max]="25" [value]="n.second" (given)="rename({ second: $event })" />
                </div>
                <p class="small">{{ t("Your manager's name in this save, as the game shows it everywhere, old news too.") }}</p></section>
            }
            @if (ability(); as a) {
              <section><h4>{{ t('Ability') }}</h4><div class="ed-grid">
                <hub-number field="ca" [label]="t('Current ability')" [min]="1" [max]="200" [value]="a.ca" (given)="write({ ca: $event })" />
                <hub-number field="pa" [label]="t('Potential ability')" [min]="1" [max]="200" [value]="a.pa" (given)="write({ pa: $event })" />
                <hub-number field="homeRep" [label]="t('Home reputation')" [max]="10000" [value]="a.homeRep" (given)="write({ homeRep: $event })" />
                <hub-number field="currentRep" [label]="t('Current reputation')" [max]="10000" [value]="a.currentRep" (given)="write({ currentRep: $event })" />
                <hub-number field="worldRep" [label]="t('World reputation')" [max]="10000" [value]="a.worldRep" (given)="write({ worldRep: $event })" />
                <hub-choice field="formation" [label]="t('Preferred formation')" [choices]="formations()" [value]="a.formation" (given)="write({ formation: $event })" />
              </div></section>
              <hub-colours />
              <div class="ed-attrs">
                @for (g of groups(); track g[0]) {
                  <section><h4>{{ g[1] }}</h4><div class="ed-grid">
                    @for (y of of(a.attrs, g[0]); track y.name) { <hub-number [field]="y.name" [label]="words()[y.name]!" [min]="1" [max]="20" [value]="y.value" (given)="write({}, one(y.name, $event))" /> }
                  </div></section>
                }
              </div>
              <div class="ed-attrs">
                @for (g of hidden(); track g[0]) {
                  <section><h4>{{ g[1] }} <span class="small">{{ t('the game does not show these') }}</span></h4><div class="ed-grid">
                    @for (y of of(a.hidden, g[0]); track y.name) { <hub-number [field]="y.name" [label]="words()[y.name]!" [min]="1" [max]="20" [value]="y.value" (given)="write({}, {}, one(y.name, $event))" /> }
                  </div></section>
                }
              </div>
            }
          }
          @case ('details') { <more-details [m]="more()" (given)="writeMore($event)" /> }
          @case ('personality') {
            <more-personality [m]="more()" without="Adaptability" (given)="writeMore($event)" />
            <more-preferences [m]="more()" (given)="writeMore($event)" (unknown)="refused(t('pick a name from the list'))" />
          }
          @case ('contract') { <more-contract [m]="more()" (given)="writeMore($event)" /> }
          @case ('unhappiness') { <more-unhappiness [m]="more()" (given)="writeMore($event)" /> }
        }
      </div>
    </hub-beside>
  `,
})
export class HubMember {
  readonly id = input.required<number>();
  readonly left = output();                                 // back to the list, on a phone
  protected readonly t = t;
  protected readonly form = inject(Form);
  private readonly part = inject(Hub).part;
  private readonly model = inject(Hub).save().model;
  private readonly read = signal(false);                    // the tables beyond the list: his contract, his preferences

  // Read again after each change: the game's ranges cut it, and an ability moves what the attributes show.
  protected readonly ability = computed(() => { this.form.again(); return managerAttributes(this.model, this.id()) as Ability | null; });
  protected readonly own = computed(() => { this.form.again(); return managerName(this.model, this.id()) as Name | null; });
  protected readonly more = computed(() => { this.form.again(); this.read(); return this.model.readMore(this.id()) as unknown as More; });
  protected readonly name = computed(() => { this.form.again(); return nonPlayers(this.model).find((p: { id: number }) => p.id === this.id())?.name ?? ''; });

  protected readonly tabs = computed<FormTab[]>(() => [['attributes', t('Attributes')], ['details', t('Details')], ['personality', t('Personality')],
    ...(this.more().contract ? [['contract', t('Contract')], ['unhappiness', t('Unhappiness')]] as const : [])]);
  protected readonly tab = computed(() => (this.tabs().some(([k]) => k === chosen()) ? chosen() : 'attributes'));

  protected readonly words = computed(staffAttributes);
  protected readonly groups = computed(() => [['Coaching', t('Coaching')], ['Mental', t('Mental')], ['Knowledge', t('Knowledge')]] as const);
  protected readonly hidden = computed(() => [['Style', t('Playing style')], ['Chairman', t('As a chairman')]] as const);
  protected readonly formations = computed<Choices>(() => [t('None'), ...FORMATIONS].map((l, k) => [k, l] as const));

  constructor() {
    void this.part.more().then(() => this.read.set(true));
    effect(() => { this.id(); t('None'); untracked(() => this.form.drawn()); });     // another one or a language: no text typed before stays in a box
  }

  protected choose(tab: string): void { chosen.set(tab); }
  protected one(name: string, value: number): Record<string, number> { return { [name]: value }; }
  protected of(list: Rated[], group: string): Rated[] { return list.filter((y) => y.group === group); }

  protected refused(why: string): void {
    const name = this.name();
    this.part.say(() => t('{name} was not changed: {why}', { name, why }), true);
  }
  // Written, or the line says why not; the boxes show the save's values again.
  private change(write: () => void, said: () => () => string): void {
    try { write(); } catch (err) { this.refused(reason(err)); this.form.drawn(); return; }
    this.form.drawn();
    this.part.change(`mgr:${this.id()}`);
    this.part.say(said());
  }
  private readonly changed = () => { const name = this.name(); return () => t('{name} changed. Save the game file to keep the changes.', { name }); };

  // With another current ability the attributes are written again, so that they show the same numbers.
  protected write(patch: Partial<Record<Numbers, number>>, attrs: Record<string, number> = {}, hidden: Record<string, number> = {}): void {
    const a = this.ability()!, values = { ...Object.fromEntries(a.attrs.map((y) => [y.name, y.value])), ...attrs };
    this.change(() => writeManagerAttributes(this.model, this.id(), { ca: a.ca, pa: a.pa, ...patch, values, hidden } as never), this.changed);
  }
  protected writeMore(edit: Edit): void { this.change(() => this.model.writeMore(this.id(), edit(this.more()) as never), this.changed); }
  protected rename(patch: Partial<Name>): void {
    const was = this.name();
    this.change(() => {
      writeManagerName(this.model, this.id(), { ...this.own()!, ...patch });
      const now = managerName(this.model, this.id()) as Name;
      this.part.managerRenamed(this.id(), `${now.first} ${now.second}`);
    }, () => { const name = this.name(); return () => t('{was} is now {name}. Save the game file to keep the change.', { was, name }); });
  }
}
