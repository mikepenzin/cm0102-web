// What a tab of Squad Hub shows beside its list: a club, a member of staff. It is drawn in the page's right-hand panel, which
// the plain tabs use too, so it looks and scrolls as theirs. On a phone it covers the list, and its link leads back.
//   <hub-beside [name]="club.name" [back]="t('← Clubs')" (left)="…"> … </hub-beside>
// The tab's button in index.html has data-beside: without it a screen gets the whole width.
import { Component, DestroyRef, ElementRef, afterNextRender, afterRenderEffect, inject, input, output, viewChild } from '@angular/core';

// hub-panel is the place alone, for a tab with a head of its own. covers: on a phone, over the list.
@Component({
  selector: 'hub-panel',
  styles: ':host { display: none; }',                      // what is left in the list's place
  template: '<div #panel><ng-content /></div>',
})
export class HubPanel {
  readonly covers = input(true);
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, destroyed = inject(DestroyRef);
    afterRenderEffect(() => { host.closest('.ed-body')?.classList.toggle('detail', this.covers()); });
    afterNextRender(() => {
      const panel = this.panel().nativeElement, body = host.closest('.ed-body');
      body?.querySelector('.ed-form')?.replaceChildren(panel);
      // A player's form may have its place by then (editor.js), and covers the list itself.
      destroyed.onDestroy(() => { if (panel.isConnected) body?.classList.remove('detail'); panel.remove(); });
    });
  }
}

@Component({
  selector: 'hub-beside',
  imports: [HubPanel],
  styles: ':host { display: contents; }',
  template: `
    <hub-panel>
      <div class="ed-title"><button class="link ed-back" type="button" (click)="left.emit()">{{ back() }}</button><div class="ed-name"><h3 data-raw>{{ name() }}</h3></div></div>
      <ng-content />
    </hub-panel>
  `,
})
export class HubBeside {
  readonly name = input.required<string>();
  readonly back = input.required<string>();
  readonly left = output();
}
