// For the component tests (*.spec.ts): a stand-in of what the page hands over (page.ts), and a screen drawn with it.
import { ErrorHandler, type Type } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import type { CareersPart } from './careers/types';
import type { HubPart, MembershipPart } from './hub/types';
import type { PlannerPart } from './hub/planner-types';
import type { InstallPart } from './install/types';
import type { LeaguesPart } from './leagues/types';
import type { PollPart } from './poll/types';
import type { ReviewPart } from './review/types';
import { MATERIAL } from './in-screen';
import type { StoryPart } from './timeline/types';
import type { ProgressPart } from './hub/progress/types';
import { PAGE, type FeatureAccess, type Me, type Page } from './page';

export interface FakePage extends Page {
  logged: string[];
  toasts: string[];
  calls: string[];                       // 'signIn', 'joining'
  account: Me | null;
  features: Record<string, FeatureAccess>;
  changed(): void;                       // the account changed
}

export function fakePage(): FakePage {
  const on: (() => void)[] = [];
  const page: FakePage = {
    logged: [], toasts: [], calls: [], account: null, features: {},
    changed: () => on.forEach((f) => f()),
    log: (text) => { page.logged.push(text); },
    toast: (text) => { page.toasts.push(text); },
    me: () => page.account,
    onAccountChange: (f) => { on.push(f); },
    access: (key) => page.features[key] ?? { state: 'open', badge: '', locked: '' },
    signIn: () => { page.calls.push('signIn'); },
    joining: () => { page.calls.push('joining'); },
    get careers(): CareersPart { throw new Error('a test of the Careers screen gives its own'); },
    get leagues(): LeaguesPart { throw new Error('a test of the Add leagues screen gives its own'); },
    get hub(): HubPart { throw new Error('a test of a tab of Squad Hub gives its own'); },
    get membership(): MembershipPart { throw new Error('a test of a part of Membership gives its own'); },
    get planner(): PlannerPart { throw new Error('a test of the Squad planner gives its own'); },
    get install(): InstallPart { throw new Error('a test of the Install screen gives its own'); },
    get poll(): PollPart { throw new Error('a test of the poll gives its own'); },
    get review(): ReviewPart { throw new Error('a test of Season review gives its own'); },
    get story(): StoryPart { throw new Error('a test of the timeline gives its own'); },
    get progress(): ProgressPart { throw new Error('a test of the Progress tab gives its own'); },
  };
  return page;
}

// An error in the screen fails the test.
export async function draw<T>(screen: Type<T>, { page = fakePage(), data }: { page?: FakePage; data?: unknown } = {}): Promise<{ f: ComponentFixture<T>; el: HTMLElement; page: FakePage }> {
  TestBed.configureTestingModule({ providers: [MATERIAL, { provide: PAGE, useValue: page },
    { provide: ErrorHandler, useValue: { handleError: (e: unknown) => { throw e; } } }] });
  const f = TestBed.createComponent(screen);
  if (data !== undefined) f.componentRef.setInput('data', data);
  await f.whenStable();
  return { f, el: f.nativeElement as HTMLElement, page };
}
