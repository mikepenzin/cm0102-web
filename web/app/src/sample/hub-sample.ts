// A sample tab of Squad Hub for the browser checks (web/test/app-check.mjs): what the page hands to a tab (hub/types.ts).
import { Component, inject, signal } from '@angular/core';
import { Hub } from '../hub/hub';

@Component({
  selector: 'cm-hub-sample',
  template: `
    <p id="hub-sample-of" data-raw>{{ hub.save().name }}: {{ hub.save().model.players().length }} players, {{ hub.changes() }} changed, manager {{ hub.manager() }}</p>
    <button type="button" id="hub-sample-change" (click)="change()">Change</button>
    <button type="button" id="hub-sample-player" (click)="hub.part.showPlayer(1)">Player</button>
    <button type="button" id="hub-sample-other" (click)="other()">Other save</button>
    <p id="hub-sample-read" data-raw>{{ read() }}</p>
  `,
})
export class HubSample {
  protected readonly hub = inject(Hub);
  protected readonly read = signal('');

  constructor() { void this.hub.managers(); }

  protected change(): void { this.hub.part.change('sample:1'); this.hub.part.say(() => 'Sample changed'); }

  protected async other(): Promise<void> {
    const f = this.hub.part.saves().find((x) => x.name === this.hub.save().name)!;
    this.read.set(`${f.name}: ${(await this.hub.part.read(f)).players().length}`);
  }
}
