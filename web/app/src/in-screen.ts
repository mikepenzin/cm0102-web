// Menus and questions inside the open screen. An open modal dialog makes everything outside it dead, and Material puts its
// overlays at the end of <body>, where they would show and not react.
import { Injectable, type Provider } from '@angular/core';
import { OverlayContainer } from '@angular/cdk/overlay';
import { MATERIAL_ANIMATIONS, MAT_RIPPLE_GLOBAL_OPTIONS } from '@angular/material/core';

const mounted: HTMLElement[] = [];                     // the last one is the open screen
export const mount = (el: HTMLElement): void => { mounted.push(el); };
export const unmount = (el: HTMLElement): void => {
  const at = mounted.indexOf(el);
  if (at >= 0) mounted.splice(at, 1);
};

@Injectable()
export class InScreen extends OverlayContainer {
  override getContainerElement(): HTMLElement {
    const at = mounted.at(-1);
    if (at && this._containerElement?.parentElement !== at) {
      this._containerElement?.remove();
      this._containerElement = undefined;
    }
    return super.getContainerElement();
  }

  protected override _createContainer(): void {
    super._createContainer();
    if (this._containerElement) mounted.at(-1)?.append(this._containerElement);
  }
}

// Material as the page has it, for the application (main.ts) and the component tests (testing.ts): its overlays inside the
// screen, and nothing that moves.
export const MATERIAL: Provider[] = [
  { provide: OverlayContainer, useClass: InScreen },
  { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
  { provide: MAT_RIPPLE_GLOBAL_OPTIONS, useValue: { disabled: true } },
];
