// What the page hands to its Angular screens (web/README.md, "Angular screens"): the things loader.js makes and no module
// exports. Everything else of the page is imported by its address ('/i18n.js'). The object is made once, so what changes
// is a function. A screen that needs more adds a part of its own here, named after it (page.diary), and loader.js fills it.
import { ErrorHandler, Injectable, InjectionToken, inject, signal } from '@angular/core';
import type { CareersPart } from './careers/types';
import type { HubPart, MembershipPart } from './hub/types';
import type { PlannerPart } from './hub/planner-types';
import type { InstallPart } from './install/types';
import type { LeaguesPart } from './leagues/types';
import type { PollPart } from './poll/types';
import type { ReviewPart } from './review/types';
import type { StoryPart } from './timeline/types';
import type { ProgressPart } from './hub/progress/types';
import { language } from './texts';

// What /api/me answers, as far as a screen reads it (web/account.js).
export interface Me {
  user?: { id?: string; email?: string; name?: string; cloud?: boolean } | null;    // another id: another account, not the same one read again
}
// loader.js featureAccess: badge and locked are ready HTML (web/early.js, which escapes what it puts in).
export interface FeatureAccess {
  state: 'open' | 'early' | 'locked';
  hidden?: boolean;                               // not released to this player: locked, with no line; nothing of it shows (data-gate="<key>" takes off what is around it)
  badge: string;
  locked: string;
}
export interface Page {
  log(text: string): void;
  toast(text: string, options?: { ms?: number; kind?: string }): void;
  me(): Me | null;
  onAccountChange(fn: () => void): void;          // there is no way to take it back: Account below listens once for all
  access(key: string): FeatureAccess;             // a key of features.js
  signIn(): void;                                 // opens the account's view of Settings
  joining(): void;                                // the player went to the membership page: the page watches for the change
  readonly careers: CareersPart;                  // the Careers tab of Saved games: the diary, its picture, Season review
  readonly leagues: LeaguesPart;                  // Add leagues, from Squad Hub: the saves and the work (web/leaguespart.js)
  readonly hub: HubPart;                          // Squad Hub: what is open, for its Angular tabs (hub/hub.ts; web/hub.js)
  readonly membership: MembershipPart;            // whether this player has what Membership holds in Squad Hub, and the invitation
  readonly planner: PlannerPart;                  // Squad Hub's Planner: who has it, and what it may show
  readonly install: InstallPart;                  // Install the game: the steps, and the saves to bring (web/install.js)
  readonly poll: PollPart;                        // the open poll: its questions, and Send (web/poll.js)
  readonly review: ReviewPart;                    // Season review: a save's career, and Share (web/review.js)
  readonly story: StoryPart;                      // the timeline of a career: its PDF and picture (web/story.js)
  readonly progress: ProgressPart;                // the Progress tab of Squad Hub: the comparison of two saves (web/squadbook.js)
}

export const PAGE = new InjectionToken<Page>('page');

// The account as signals: a template that calls these is drawn again when the player signs in or out, when the level
// changes, and when the language does (the badge and the locked line are words).
@Injectable({ providedIn: 'root' })
export class Account {
  private readonly page = inject(PAGE);
  private readonly changed = signal(0);

  constructor() {
    this.page.onAccountChange(() => this.changed.update((n) => n + 1));
  }

  me(): Me | null {
    this.changed();
    return this.page.me();
  }

  access(key: string): FeatureAccess {
    this.changed();
    language();
    return this.page.access(key);
  }
}

// An error in a screen goes to the page's log, and with it into a report to the developer; Angular alone would write it
// to the browser's console only.
@Injectable()
export class ToPageLog implements ErrorHandler {
  private readonly page = inject(PAGE);

  handleError(err: unknown): void {
    const e = err as { message?: string; stack?: string } | null;
    const text = e?.stack?.includes(e.message ?? '') ? e.stack : [e?.message ?? String(err), e?.stack].filter(Boolean).join('\n');
    this.page.log(`page: a screen's error: ${text}`);
  }
}
