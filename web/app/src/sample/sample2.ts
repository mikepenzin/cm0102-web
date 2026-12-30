// A second, small sample screen: with two of them the build splits what screens share from a screen's own files, as it
// will on the site (web/test/app-size.mjs), and one can be opened over the other (web/test/app-check.mjs).
import { Component, inject } from '@angular/core';
import { MatMenuModule } from '@angular/material/menu';
import { MatTabsModule } from '@angular/material/tabs';
import { injectAsk } from '../ask';
import { PAGE } from '../page';

@Component({
  selector: 'cm-sample2',
  imports: [MatMenuModule, MatTabsModule],
  template: `
    <mat-tab-group>
      <mat-tab id="sample2-tab" label="Second">
        <table><tr><td data-raw>One row</td></tr></table>
        <button type="button" id="sample2-more" [matMenuTriggerFor]="menu">More</button>
        <mat-menu #menu="matMenu"><button mat-menu-item id="sample2-ask" (click)="sure()">Ask</button></mat-menu>
      </mat-tab>
    </mat-tab-group>
  `,
})
export class Sample2 {
  private readonly page = inject(PAGE);
  private readonly ask = injectAsk();

  protected async sure(): Promise<void> {
    if (await this.ask({ title: 'Sure?', yes: 'Yes', no: 'No' })) this.page.toast('Yes');
  }
}
