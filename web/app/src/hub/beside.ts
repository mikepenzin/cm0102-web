// What a tab of Squad Hub shows beside its list: a club, a member of staff. It is drawn in the page's right-hand panel, which
// the plain tabs use too, so it looks and scrolls as theirs. On a phone it covers the list, and its link leads back.
//   <hub-beside [name]="club.name" [back]="t('← Clubs')" (left)="…"> … </hub-beside>
// The tab's button in index.html has data-beside: without it a screen gets the whole width.
import { Component, DestroyRef, ElementRef, afterNextRender, inject, input, output, viewChild } from '@angular/core';

@Component({
  selector: 'hub-beside',
  styles: ':host { display: none; }',                      // what is left in the list's place
  template: `
    <div #panel>
      <div class="ed-title"><button class="link ed-back" type="button" (click)="left.emit()">{{ back() }}</button><div class="ed-name"><h3 data-raw>{{ name() }}</h3></div></div>
      <ng-content />
    </div>
  `,
})
export class HubBeside {
  readonly name = input.required<string>();
  readonly back = input.required<string>();
  readonly left = output();
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement, destroyed = inject(DestroyRef);
    afterNextRender(() => {
      const panel = this.panel().nativeElement, body = host.closest('.ed-body');
      body?.querySelector('.ed-form')?.replaceChildren(panel);
      body?.classList.add('detail');
      destroyed.onDestroy(() => { panel.remove(); body?.classList.remove('detail'); });
    });
  }
}
