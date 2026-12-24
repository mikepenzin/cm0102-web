// The one sign that something is on its way, for all screens: the page's ring (index.html, .cm-wait), seen after 300 ms only.
//   <cm-loading>{{ t('Reading the squad…') }}</cm-loading>    where the content will be, with words
//   <cm-loading over />    in the middle of a thing whose place stands already: it takes no room (the place is position: relative)
// The part that waits has aria-busy.
import { Component, booleanAttribute, input } from '@angular/core';

@Component({
  selector: 'cm-loading',
  host: { class: 'cm-wait small', '[class.over]': 'over()', '[attr.aria-hidden]': 'over() || null', '[attr.role]': "over() ? null : 'status'" },
  template: '<i class="spin"></i><span><ng-content /></span>',
})
export class Loading { readonly over = input(false, { transform: booleanAttribute }); }
