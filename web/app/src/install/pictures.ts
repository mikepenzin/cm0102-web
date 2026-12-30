// The drawn pictures of the steps: a phone's or a Mac's screen in our colours, with the one thing to press lit. Only for
// the eye: the step beside each says the same. No browser's or maker's logo.
import { Component, input } from '@angular/core';
import { t } from '../texts';

export type Picture = 'more' | 'share' | 'share-top' | 'list' | 'add' | 'file' | 'dock';

@Component({
  selector: 'ins-picture',
  styleUrl: './pictures.scss',
  host: { 'aria-hidden': 'true', '[class]': "'pic-' + of()" },
  template: `
    @switch (of()) {
      @case ('more') {
        <div class="page"></div>
        <div class="menu"><span class="lit"><svg viewBox="0 0 24 24"><path [attr.d]="share" /></svg>{{ t('Share') }}</span><i></i><i></i></div>
        <div class="tools"><b class="round"></b><b class="address" data-raw>{{ host() }}</b><b class="round lit" data-raw>•••</b></div>
      }
      @case ('share') {
        <div class="page"></div>
        <div class="tools"><b class="round"></b><b class="address" data-raw>{{ host() }}</b><b class="round lit"><svg viewBox="0 0 24 24"><path [attr.d]="share" /></svg></b></div>
      }
      @case ('share-top') {
        <div class="tools"><b class="address" data-raw>{{ host() }}</b><b class="round lit"><svg viewBox="0 0 24 24"><path [attr.d]="share" /></svg></b></div>
        <div class="page"></div>
      }
      @case ('list') {
        <div class="sheet"><i></i><i></i><span class="lit">{{ t('Add to Home Screen') }}<svg viewBox="0 0 24 24"><rect x="4.5" y="4.5" width="15" height="15" rx="3.5" /><path d="M12 8.5v7M8.5 12h7" /></svg></span><i></i></div>
      }
      @case ('add') {
        <div class="sheet"><span class="head"><em></em><b class="lit">{{ t('Add') }}</b></span>
          <span class="app"><img src="/icon-180.png" alt="" width="30" height="30" /><b data-raw>{{ name }}</b></span>
          @if (webApp()) { <span class="switch">{{ t('Open as Web App') }}<u></u></span> } @else { <i></i> }</div>
      }
      @case ('file') {
        <div class="top"><em></em><b class="lit">{{ t('File') }}</b><em></em><em></em></div>
        <div class="menu"><i></i><i></i><span class="lit">{{ t('Add to Dock') }}</span></div>
      }
      @case ('dock') {
        <div class="page"></div>
        <div class="dock"><i></i><i></i><img src="/icon-180.png" alt="" width="34" height="34" /><i></i></div>
      }
    }
  `,
})
export class InstallPicture {
  readonly of = input.required<Picture>();
  readonly host = input('');
  readonly webApp = input(false);
  protected readonly t = t;
  protected readonly name = 'CM 01/02';
  protected readonly share = 'M12 15V4m0 0L8.5 7.5M12 4l3.5 3.5M8 10.5H6.5A1.5 1.5 0 0 0 5 12v6.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V12a1.5 1.5 0 0 0-1.5-1.5H16';
}
