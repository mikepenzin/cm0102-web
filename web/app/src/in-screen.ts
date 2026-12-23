// Menus and questions inside the open screen. An open modal dialog makes everything outside it dead, and Material puts its
// overlays at the end of <body>, where they would show and not react.
import { Injectable, type Provider } from '@angular/core';
import { OverlayContainer } from '@angular/cdk/overlay';
import { MATERIAL_ANIMATIONS, MAT_RIPPLE_GLOBAL_OPTIONS } from '@angular/material/core';

// The screens that are there. One can lie over another, each in a dialog of its own: the overlays go into the one on top, the
// only one that reacts. Which dialog that is, web/modal.js writes on it at its opening; of two in one dialog, the later.
const mounted: HTMLElement[] = [];
const over = (el: HTMLElement): number => Number(el.closest('dialog')?.dataset['over'] ?? 0);
const onTop = (): HTMLElement | undefined => mounted.reduce<HTMLElement | undefined>((top, el) => (top && over(top) > over(el) ? top : el), undefined);
export const mount = (el: HTMLElement): void => { mounted.push(el); };
export const unmount = (el: HTMLElement): void => {
  const at = mounted.indexOf(el);
  if (at >= 0) mounted.splice(at, 1);
};

@Injectable()
export class InScreen extends OverlayContainer {
  override getContainerElement(): HTMLElement {
    const at = onTop();
    if (at && this._containerElement?.parentElement !== at) {
      this._containerElement?.remove();
      this._containerElement = undefined;
    }
    return super.getContainerElement();
  }

  protected override _createContainer(): void {
    super._createContainer();
    if (this._containerElement) onTop()?.append(this._containerElement);
  }
}

// Material as the page has it, for the application (main.ts) and the component tests (testing.ts): its overlays inside the
// screen, and nothing that moves.
export const MATERIAL: Provider[] = [
  { provide: OverlayContainer, useClass: InScreen },
  { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
  { provide: MAT_RIPPLE_GLOBAL_OPTIONS, useValue: { disabled: true } },
];
