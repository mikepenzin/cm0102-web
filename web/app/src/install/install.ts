// Install the game: the steps of this browser, for one that has no question of its own (web/install.js decides which).
// On an iPhone, an iPad and a Mac's Safari the installed app has a storage apart from the browser's, so the saves come
// first: what to do with them stands before the steps.
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { Locked } from '../early';
import { Account, PAGE } from '../page';
import { t, tn } from '../texts';
import { InstallPicture, type Picture } from './pictures';
import type { Saves } from './types';

interface Step { text: string; more?: string; picture?: Picture }

@Component({
  selector: 'cm-install',
  imports: [InstallPicture, Locked],
  styleUrl: './install.scss',
  template: `
    @if (locked()) { <cm-locked [feature]="key" /> } @else {
      <ul class="why">
        @for (w of why(); track $index) { <li>{{ w }}</li> }
      </ul>

      @switch (how().kind) {
        @case ('installed') { <p id="install-done"><b>{{ t('The game is installed on this device as an app: open it from your apps.') }}</b></p> }
        @case ('prompt') { <div class="row"><button type="button" class="primary" id="install-ask" (click)="part.ask()">{{ t('Install') }}</button></div> }
        @case ('in-app') { <p id="install-elsewhere"><b>{{ how().ipad || apple ? t('The app you are in cannot install it. Open {host} in Safari, then press Install the game there.', { host: part.host }) : t('The app you are in cannot install it. Open {host} in Chrome, then press Install the game there.', { host: part.host }) }}</b></p> }
        @default {
          @if (apart() && bring()) {
            <section class="saves" id="install-saves">
              <p><b>{{ t('Your saves do not come along by themselves.') }}</b> @if (files()) { {{ how().kind === 'mac-safari' ? t('Press Download all: one zip with your saves goes to Downloads.') : t('Press Download all and save the zip to Files.') }} } @else if (!saves()) { {{ t('Have saves here? Bring them with Download all in Saved games.') }} }</p>
              @if (playing) { <p id="install-playing">{{ t('A game is running: save it in the game first, then come back here.') }}</p> }
              @if (files()) {
                <div class="row"><button type="button" id="install-download" [disabled]="busy()" (click)="download()">{{ busy() ? t('Making the zip…') : t('Download all') }}</button>
                  <span class="small">{{ tn(saves()!.saves, { one: '{n} save', other: '{n} saves' }) }}</span></div>
                @if (left().length) { <p class="warn" id="install-left-out" role="alert">{{ t("Left out, because the browser's storage no longer has them: {names}.", { names: left().join(', ') }) }}</p> }
                @if (account.me()?.user?.cloud) { <p class="small">{{ t('Those marked In the cloud also come when you sign in there.') }}</p> }
              }
            </section>
          } @else if (playing) { <p id="install-playing">{{ t('A game is running: save it in the game before you open the app.') }}</p> }
          @if (counted()) {
            <h3>{{ apart() && bring() ? t('Then, install it') : t('How to install it') }}</h3>
            <ol class="steps" id="install-steps">
              @for (s of steps(); track $index) {
                <li [class.drawn]="s.picture">
                  @if (s.picture; as p) { <ins-picture [of]="p" [host]="part.host" [webApp]="how().version >= 26" /> }
                  <div><b class="n" data-raw>{{ $index + 1 }}</b><p>{{ s.text }}@if (s.more) { <span class="small">{{ s.more }}</span> }</p></div>
                </li>
              }
            </ol>
            @if (apart()) {
              <section id="install-after">
                <h3>{{ t('Last, in the app') }}</h3>
                <p>{{ size() ? t('The game files load once more there ({size}).', { size: size() }) : t('The game files load once more there.') }}
                  @if (bring()) { {{ t('Then open Saved games, Upload a save…, and choose the zip.') }} <b>{{ t('Keep the saves in this browser until yours open in the app.') }}</b> }</p>
                @if (saves()?.sets) { <p class="small">{{ t('Your data sets are in the zip too, in the folder Databases: add them in Saved games, Databases.') }}</p> }
              </section>
            } @else { <p class="small" id="install-same">{{ t('Your saves come along: the app and this browser share them.') }} {{ t('Installed already? Then open it from your apps.') }}</p> }
          }
        }
      }
    }
  `,
})
export class Install {
  protected readonly t = t;
  protected readonly tn = tn;
  protected readonly key = 'install-app';
  protected readonly account = inject(Account);
  private readonly page = inject(PAGE);
  protected readonly part = this.page.install;
  protected readonly how = signal(this.part.now());
  protected readonly saves = signal<Saves | null>(null);
  protected readonly asked = signal(false);
  protected readonly left = signal<string[]>([]);
  protected readonly size = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly apple = /iPhone|iPod/.test(navigator.userAgent);
  protected readonly locked = computed(() => this.account.access(this.key).state === 'locked');
  // The app's storage is not the browser's: iOS, iPadOS, and Safari on a Mac.
  protected readonly apart = computed(() => /^(ios-|mac-)/.test(this.how().kind));
  // The steps wait for the count of the saves, or they would jump down as the saves' part comes above them.
  protected readonly counted = computed(() => this.asked() || !this.apart());
  // Something to bring: saves or data sets, a game in play that is no save yet, or a storage that did not answer.
  protected readonly playing = this.part.playing();
  protected readonly files = computed(() => { const s = this.saves(); return Boolean(s && s.saves + s.sets > 0); });
  protected readonly bring = computed(() => this.asked() && (this.files() || !this.saves() || this.playing));

  protected readonly why = computed(() => {
    const { kind } = this.how(), phone = !/^(mac-safari|chrome|prompt|installed)$/.test(kind) || /Android/.test(navigator.userAgent);
    return [
      phone ? t('Full screen, and it starts without a connection once it has run.') : t('A window of its own, and it starts without a connection once it has run.'),
      ...(kind === 'ios-safari' ? [t("Your saves stay: Safari deletes a site's files after 7 days without a visit, but not an app's.")] : []),
    ];
  });

  protected readonly steps = computed((): Step[] => {
    const { kind, ipad, version } = this.how();
    const add: Step[] = [
      { text: t('In the list, tap Add to Home Screen.'), more: t('Not there? Scroll down, tap Edit Actions, and add it.'), picture: 'list' },
      { text: version >= 26 ? t('Leave Open as Web App on, and tap Add.') : t('Tap Add.'), picture: 'add' }];
    switch (kind) {
      case 'ios-safari':
        if (ipad) return [{ text: t('Tap Share, at the top right.'), picture: 'share-top' }, ...add];
        return [version >= 26 ? { text: t('Tap ••• beside the address, then Share.'), more: t('No •••? Tap the Share button.'), picture: 'more' }
          : { text: t('Tap Share, at the bottom of the screen.'), picture: 'share' }, ...add];
      case 'ios-chrome': return [{ text: t('Tap Share, at the right end of the address.'), picture: 'share-top' }, ...add];
      case 'ios-other': return [{ text: t("Open the browser's menu and tap Share."), more: t('No Share there? Open {host} in Safari.', { host: this.part.host }), picture: 'more' }, ...add];
      case 'mac-safari': return [
        { text: t('In the menu bar at the top, open File and choose Add to Dock.'), more: t('Not there? It needs macOS Sonoma 14 or later.'), picture: 'file' },
        { text: t('Press Add. The game is in your Dock.'), picture: 'dock' }];
      case 'android-firefox': return [{ text: t('Open the menu ⋮ and tap Add app to Home screen.') }, { text: t('Tap Add.') }];
      case 'android': return [{ text: t("Open the browser's menu, ⋮ in Chrome.") }, { text: t('Tap Install, or Add to Home screen.'), more: t('In Chrome it can be under Install and create shortcut.') }];
      default: return [{ text: t('Press the install button at the right end of the address bar.'),
        more: t("Not there? It is in the browser's menu. In Chrome: Cast, save, and share, then Install page as app. In Edge: Apps.") }, { text: t('Press Install.') }];
    }
  });

  constructor() {
    inject(DestroyRef).onDestroy(this.part.onChange(() => this.how.set(this.part.now())));
    // A storage that is slow to answer counts as one that does not: the steps are not kept back for it.
    void Promise.race([this.part.saves(), new Promise<null>((r) => { setTimeout(() => r(null), 2000); })]).then((s) => { this.saves.set(s); this.asked.set(true); });
    void this.part.size().then((s) => this.size.set(s), () => {});
  }

  protected async download(): Promise<void> {
    this.busy.set(true);
    try { this.left.set(await this.part.downloadAll()); } catch (err) {
      const why = err instanceof Error ? err.message : String(err);
      this.page.log(`page: install: Download all failed: ${why}`);
      this.page.toast(t('Not downloaded: {why}', { why }), { kind: 'bad' });
    } finally { this.busy.set(false); }
  }
}
