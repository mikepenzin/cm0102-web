// The one sign that something is on its way, for all screens: the page's own ring (index.html, .spin), in the middle of the
// thing it stands for. It takes no room and is seen after 300 ms only, so what comes sooner shows no sign at all. The place
// around it is `position: relative` and has the size of what comes; the part that waits has aria-busy.
import { Component } from '@angular/core';

@Component({
  selector: 'cm-loading',
  styles: `
    :host { position: absolute; inset: 0; display: grid; place-items: center; pointer-events: none; animation: cm-late .15s .3s backwards; }
    @keyframes cm-late { from { opacity: 0; } }
  `,
  host: { 'aria-hidden': 'true' },
  template: '<i class="spin"></i>',
})
export class Loading {}
