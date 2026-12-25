// The home of Squad Hub: the saved games and the data sets that can be changed, and a new data set (hub.js makes and deletes them;
// the page opens them: web/editor.js), and Add leagues to a career (features.js 'add-leagues'), whose screen is a window of its own (../leagues).
import { Component, computed, inject, signal } from '@angular/core';
import { Badge, Locked } from '../early';
import { Account } from '../page';
import { t } from '../texts';
import { Hub } from './hub';

@Component({
  selector: 'hub-home',
  imports: [Badge, Locked],
  styles: ':host { display: contents; }',
  template: `
    <section><h4>{{ t('A saved game') }}</h4><p class="small">{{ t('Change the players of a career: ability, attributes, positions, age. Load the save in the game afterwards.') }}</p>
      @if (saves.length) {
        <div class="ed-files">@for (name of saves; track name) { <div class="ed-file"><span data-raw>{{ name }}</span> <button type="button" [attr.data-open-save]="name" (click)="part.show('save', name)">{{ t('Edit') }}</button></div> }</div>
      } @else { <p class="small">{{ t('No saved games yet.') }}</p> }
      <div id="editor-leagues-part" class="row" data-gate="add-leagues"><span class="small">{{ t('More leagues in a career') }} <cm-badge feature="add-leagues" /></span>
        @if (locked()) { <cm-locked feature="add-leagues" /> } @else { <button id="editor-leagues" type="button" [disabled]="!saves.length" (click)="part.addLeagues()">{{ t('Add leagues…') }}</button> }</div></section>
    <section><h4>{{ t('A data set, for new games') }}</h4><p class="small">{{ t("Your own copy of the game's database: change players or add new ones. To play with one: Saved games, Databases, Use, then start a new game (or choose it under Database on the game's new-game screen). Each data set takes about 60 MB of this browser's storage.") }}</p>
      @if (sets().length) {
        <div class="ed-files">@for (name of sets(); track name) { <div class="ed-file"><span data-raw>{{ name }}</span> <button type="button" [attr.data-open-set]="name" (click)="part.show('set', name)">{{ t('Edit') }}</button>
          @if (!part.openDatabases) { <button type="button" class="link danger" [attr.data-delete-set]="name" (click)="remove(name)">{{ t('Delete') }}</button> }</div> }</div>
      }
      <div class="row"><input #box id="editor-new-name" type="text" [placeholder]="t('Name, for example My data set')" [attr.aria-label]="t('Name of the new data set')" maxlength="60" autocomplete="off">
        <button class="primary" id="editor-new" type="button" (click)="part.makeSet(box.value)">{{ t('New data set') }}</button></div>
      @if (part.openDatabases; as open) { <p class="small">{{ t('Use, download, upload, delete: Saved games, Databases.') }} <button class="link" id="editor-databases" type="button" (click)="open()">{{ t('Open Databases') }}</button></p> }</section>
  `,
})
export class HubHome {
  protected readonly t = t;
  protected readonly part = inject(Hub).part;
  private readonly account = inject(Account);
  protected readonly locked = computed(() => this.account.access('add-leagues').state === 'locked');
  protected readonly saves = this.part.saves().filter((f) => !f.older).map((f) => f.name);
  private readonly times = signal(0);                      // one was deleted
  protected readonly sets = computed(() => { this.times(); return this.part.sets(); });

  protected remove(name: string): void {
    if (!confirm(t('Delete the data set {name}? Games started with it keep running; their saves hold their own data.', { name }))) return;
    this.part.removeSet(name);
    this.times.update((n) => n + 1);
  }
}
