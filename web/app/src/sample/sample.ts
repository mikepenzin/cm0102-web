// The sample screen of the browser checks (web/test/app-check.mjs), with one of everything a screen is made of: tabs, a
// table with a menu in each row, a form, a question, a badge and a locked line. Its words are for the checks, not for a
// player: the search for texts leaves this folder out, and only 'Apply' and the count are in the tables.
import { Component, computed, inject, input, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatMenuModule } from '@angular/material/menu';
import { MatTabsModule } from '@angular/material/tabs';
import { injectAsk } from '../ask';
import { Badge, Locked } from '../early';
import { Account, PAGE } from '../page';
import { language, t, tn } from '../texts';

@Component({
  selector: 'cm-sample',
  imports: [Badge, Locked, MatMenuModule, MatTabsModule, ReactiveFormsModule],
  styles: `
    .panel { padding: 12px 2px 2px; }
    td:last-child { text-align: right; }
  `,
  template: `
    <mat-tab-group>
      <mat-tab id="sample-tab-list" label="List">
        <div class="panel">
          <p class="small" id="sample-count">{{ tn(rows().length, { one: '{n} save', other: '{n} saves' }) }} · {{ language() }}<cm-badge feature="own-club" /></p>
          <table>
            <tr><th>Season</th><th></th></tr>
            @for (r of rows(); track r) {
              <tr>
                <td data-raw>{{ r }}</td>
                <td>
                  <button type="button" class="sample-gone" (click)="remove(r)">Remove at once</button>
                  <button type="button" class="sample-more" [matMenuTriggerFor]="menu" aria-label="More">⋯</button>
                  <mat-menu #menu="matMenu">
                    <button mat-menu-item class="sample-ask" (click)="askRemove(r)">Remove</button>
                    <button mat-menu-item class="sample-toast" (click)="page.toast(r)">Say it</button>
                  </mat-menu>
                </td>
              </tr>
            }
          </table>
        </div>
      </mat-tab>
      <mat-tab id="sample-tab-form" label="Form">
        <div class="panel">
          <p><label>Note <input id="sample-note" [formControl]="note"></label></p>
          <div class="row"><button type="button" class="primary" id="sample-save" (click)="page.toast(note.value)">{{ save() }}</button></div>
        </div>
      </mat-tab>
      <mat-tab id="sample-tab-early" label="Early">
        <div class="panel">
          <p id="sample-who">{{ account.me()?.user?.email ?? 'nobody' }}</p>
          <cm-locked id="sample-locked" feature="own-club" />
          <button type="button" id="sample-break" (click)="broken()">Throw</button>
        </div>
      </mat-tab>
    </mat-tab-group>
  `,
})
export class Sample {
  readonly data = input<{ rows?: string[] }>({});
  protected readonly page = inject(PAGE);
  protected readonly account = inject(Account);
  protected readonly tn = tn;
  protected readonly language = language;
  protected readonly note = new FormControl('', { nonNullable: true });
  protected readonly save = computed(() => t('Apply'));
  private readonly gone = signal<string[]>([]);
  protected readonly rows = computed(() => (this.data().rows ?? Array.from({ length: 24 }, (_, i) => `${2001 + i}/${String(2 + i).padStart(2, '0')}`))
    .filter((r) => !this.gone().includes(r)));
  private readonly ask = injectAsk();

  protected remove(row: string): void { this.gone.update((g) => [...g, row]); }

  protected async askRemove(row: string): Promise<void> {
    if (await this.ask({ title: `Remove ${row}?`, text: 'This is a question of the sample.', yes: 'Remove', no: 'Keep it' })) this.remove(row);
  }

  protected broken(): void { throw new Error('the sample broke'); }
}
