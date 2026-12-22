// The entry of the page's Angular screens (web/README.md, "Angular screens"). web/appscreens.js imports it when the first
// screen is opened, never before. The build keeps the names of its exports because it is the entry.
import { type ApplicationRef, createComponent } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { SCREENS } from './screens';

declare const CM_BUILD: string;
export const build = CM_BUILD;                         // what built this file: its name must change with it (web/build-app.mjs)

let app: Promise<ApplicationRef> | null = null;        // one application, made at the first opening and kept

// Draws the screen of that name in host and gives back the call that takes it away.
export async function openScreen(name: string, host: HTMLElement): Promise<() => void> {
  const load = SCREENS[name];
  if (!load) throw new Error(`no Angular screen is called ${name}`);
  const [ref, screen] = await Promise.all([app ??= createApplication(), load()]);
  const c = createComponent(screen, { environmentInjector: ref.injector });
  host.append(c.location.nativeElement);
  ref.attachView(c.hostView);
  c.changeDetectorRef.detectChanges();
  return () => { c.destroy(); };
}
