// The entry of the page's Angular screens (web/README.md, "Angular screens"). web/appscreens.js imports it when the first
// screen is opened, or about to be. The build keeps the names of its exports because it is the entry.
import { type ApplicationRef, type ComponentRef, ErrorHandler, createComponent } from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { MATERIAL, mount, unmount } from './in-screen';
import { PAGE, type Page, ToPageLog } from './page';
import { SCREENS } from './screens';
import { Theme } from './theme';

async function start(page: Page): Promise<ApplicationRef> {
  const ref = await createApplication({ providers: [
    { provide: PAGE, useValue: page },
    { provide: ErrorHandler, useClass: ToPageLog },
    MATERIAL,
  ] });
  createComponent(Theme, { environmentInjector: ref.injector });
  return ref;
}

declare const CM_BUILD: string;
export const build = CM_BUILD;                         // what built this file: its name must change with it (web/build-app.mjs)

let app: Promise<ApplicationRef> | null = null;        // one application, made at the first opening and kept

// The page's thread, which the game and its sound share, gets a turn: without it, making and first drawing a screen are one
// long stop, a third longer than its longest part (web/test/app-measure.mjs).
const turn = () => new Promise<void>((r) => setTimeout(r));

const made = (page: Page): Promise<ApplicationRef> => app ??= start(page).catch((err) => { app = null; throw err; });

// What an opening of that screen needs, before it: the application and the screen's code. Draws nothing.
export async function getReady(name: string, page: Page): Promise<void> {
  await made(page);
  await turn();
  await SCREENS[name]?.();
}

// Draws the screen of that name in host and gives back the call that takes it away. data: what belongs to this opening,
// for a screen that declares it (readonly data = input.required<…>()). ended: closed meanwhile, so it is not made at all.
export async function openScreen(name: string, host: HTMLElement, page: Page, data?: unknown, ended: () => boolean = () => false): Promise<() => void> {
  const load = SCREENS[name];
  if (!load) throw new Error(`no Angular screen is called ${name}`);
  const [ref, screen] = await Promise.all([made(page), load()]);
  await turn();
  if (ended()) return () => {};
  const el = document.createElement('div');
  el.className = 'cm-app';                             // around the component, not on it: its menus and questions come in here too
  let c: ComponentRef<unknown> | null = null;
  const off = (): void => { try { c?.destroy(); } finally { unmount(el); el.remove(); } };
  try {
    c = createComponent(screen, { environmentInjector: ref.injector });    // no hostElement: it would lose the component's own styles
    if (data !== undefined) c.setInput('data', data);
    await turn();
    if (ended()) { off(); return () => {}; }
    el.append(c.location.nativeElement);
    host.append(el);
    mount(el);
    ref.attachView(c.hostView);
    c.changeDetectorRef.detectChanges();
  } catch (err) {
    off();
    throw err;
  }
  return off;
}
