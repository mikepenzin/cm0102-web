// The Progress tab of Squad Hub: the players of a club or of a Short List in two saves of one career, what they won and
// lost, who joined and who left (web/README.md, "Progress between saves"). It reads through page.progress and writes nothing.
import { Component, DestroyRef, ElementRef, Injector, afterNextRender, computed, effect, inject, signal, untracked } from '@angular/core';
import { Loading } from '../loading';
import { Badge, Locked } from '../early';
import { Account, PAGE } from '../page';
import { t, tn } from '../texts';
import { Hub } from './hub';
import { Row } from './progress/row';
import type { Change, Compared, Facts, SaveRow, Scope } from './progress/types';
import * as w from './progress/words';

const KEY = 'squad-progress';
const STEP = 40;                       // rows drawn at once: a list can be a whole Short List
type Both = Extract<Change, { status: 'stayed' | 'joined' | 'left' }>;
type Show = 'all' | 'better' | 'worse' | 'moves';
type Fail = 'gone' | 'unreadable';
const both = (c: Change): c is Both => c.status === 'stayed';

@Component({
  selector: 'hub-progress',
  imports: [Badge, Loading, Locked, Row],
  styleUrl: './progress/progress.scss',
  template: `
    @if (locked()) {
      <p>{{ t('Who grew and who faded between two saves of your career: attributes, value, wage, and who came and went.') }}</p>
      <cm-locked [feature]="KEY" />
    } @else {
      @if (saves().length) {
        @if (folded()) {
          <p class="fold"><span>{{ t('{from} to {to}', { from: w.day(before()!.date), to: w.day(facts()!.date) }) }} · {{ whose() }}</span>
            <button type="button" id="pg-change" (click)="unfold()">{{ t('Choose others') }}</button></p>
        }
        <div class="pick" [class.folded]="folded()">
          <label><span>{{ t('Then') }}</span><select id="pg-then" (change)="choose('older', $event)">
            @if (!older()) { <option value="" selected>{{ t('Choose a save') }}</option> }
            @for (s of saves(); track s.path) { <option [value]="s.path" [selected]="s.path === older()" [disabled]="!s.date || s.path === newer()" data-raw>{{ w.save(s) }}</option> }
          </select><small class="file" aria-hidden="true" data-raw>{{ file(older()) }}</small></label>
          <span class="to" aria-hidden="true" data-raw>→</span>
          <label><span>{{ t('Now') }}</span><select id="pg-now" (change)="choose('newer', $event)">
            @if (!newer()) { <option value="" selected>{{ t('Choose a save') }}</option> }
            @for (s of saves(); track s.path) { <option [value]="s.path" [selected]="s.path === newer()" [disabled]="!s.date || s.path === older()" data-raw>{{ w.save(s) }}</option> }
          </select><small class="file" aria-hidden="true" data-raw>{{ file(newer()) }}</small></label>
          @if (facts(); as f) {
            <label class="squad"><span>{{ t('Players') }}</span><select id="pg-players" (change)="who.set(value($event)); folded.set(false)">
              @for (m of f.managers; track m.place) {
                @if (m.club >= 0) { <option [value]="'m' + m.place" [selected]="who() === 'm' + m.place">{{ squadOf(m.name) }}</option> }
                @if (m.list.length) { <option [value]="'l' + m.place" [selected]="who() === 'l' + m.place">{{ listOf(m.name) }}</option> }
              }
              <option value="club" [selected]="who() === 'club'">{{ t('Another club') }}</option>
            </select></label>
          }
        </div>
        @if (who() === 'club') {
          <label class="club"><span>{{ t('Club') }}</span><input id="pg-club" type="text" list="pg-clubs" autocomplete="off" spellcheck="false" [value]="club()" (input)="club.set(value($event))" [placeholder]="t('Type a club')">
            <datalist id="pg-clubs">@for (n of names(); track n) { <option [value]="n"></option> }</datalist></label>
        }
        @if (unsaved()) { <p class="small">{{ t('Changes that you have not saved yet are not counted.') }}</p> }
      }

      @if (busy(); as text) { <cm-loading>{{ text() }}</cm-loading> }
      @else if (fail(); as why) {
        <div class="box" role="alert"><p><b>{{ why === 'gone' ? t('This save is not here any more, or it is not stored yet.') : t('This save could not be read.') }}</b></p><p>{{ t('Choose another save above.') }}</p></div>
      } @else if (some(); as x) {
        <div class="box"><p><b>{{ x.of === 1 ? t('One other save could be of this career, but it could not be read.') : t('Of {n} saves that could be of this career, {tried} were looked at, and none can be compared with this one.', { n: x.of, tried: x.tried }) }}</b></p><p>{{ t('Choose another save above.') }}</p></div>
      } @else if (alone()) {
        <div class="box"><p><b>{{ t('There is no second save of this career yet.') }}</b></p><p>{{ t('Save the game under a new name now and then, for example at the start of each season. Older copies count too.') }}</p></div>
      } @else {
        @if (result(); as r) {
          @if (r.why) {
            <div class="box" role="alert">
              @if (r.why === 'career') {
                <p><b>{{ t('These two saves are not of one career.') }}</b></p>
                <p>{{ t('They come from two separate games, so their players grew apart from the first day. Choose two saves of the same career.') }}</p>
              } @else {
                <p><b>{{ t('There are too many seasons between these two saves.') }}</b></p>
                <p>{{ t('Hardly a player is in both of them. Choose two saves that are closer together.') }}</p>
              }
            </div>
          } @else {
            <p class="tot">{{ w.span(r.days) }} · {{ stayed() }}@if (numbers) {: <b class="up">{{ better() }}</b>, <b class="dn">{{ worse() }}</b>}@if (moves()) { · {{ moves() }} }<cm-badge [feature]="KEY" /></p>
            @if (!numbers) { <p class="small">{{ t('Your game options hide the attributes, so they are hidden here too.') }}</p> }
            @if (thenAt()) { <p class="small">{{ thenAt() }}</p> }
            <div class="tools">
              <div class="chips" role="group" [attr.aria-label]="t('Show')">
                @for (s of shows(); track s[0]) { <button type="button" [id]="'pg-show-' + s[0]" [attr.aria-pressed]="show() === s[0]" (click)="show.set(s[0]); limit.set(STEP)">{{ s[1] }}</button> }
              </div>
              @if (show() !== 'moves') {
                <label>{{ t('Sort by') }} <select id="pg-sort" (change)="sort.set(value($event))">
                  @for (s of sorts(); track s[0]) { <option [value]="s[0]" [selected]="sort() === s[0]">{{ s[1] }}</option> }
                  @if (numbers) { <optgroup [label]="t('One attribute')">@for (k of attributes(); track k) { <option [value]="'a' + k" [selected]="sort() === 'a' + k">{{ w.attribute(k) }}</option> }</optgroup> }
                </select></label>
              }
            </div>
            @if (show() !== 'moves') {
              @if (rows().length) {
                <div class="cols" [class.plain]="!numbers" aria-hidden="true"><span>{{ t('Player') }}</span>@if (numbers) { <span>{{ t('Change') }}</span><span>{{ t('What changed most') }}</span> }<span>{{ t('Value') }}</span><span>{{ t('Wage a week') }}</span><span>{{ t('Age') }}</span><span></span></div>
                @for (c of rows().slice(0, limit()); track c.row) { <pg-row [change]="c" [clubs]="r.clubs" [numbers]="numbers" [extra]="extra" [open]="at() === c.row" (toggle)="at.set(at() === c.row ? null : c.row)" /> }
                @if (rows().length > limit()) { <button type="button" id="pg-more" (click)="limit.set(limit() + STEP)">{{ t('Show more') }}</button> }
              } @else { <p class="small">{{ t('No player here.') }}</p> }
            }
            @if (show() === 'all' || show() === 'moves') {
              @for (g of groups(); track g.key) {
                <h4>{{ g.title }} <span data-raw>{{ g.list.length }}</span></h4>
                @for (c of g.list; track c.row) {
                  <div class="move"><b data-raw>{{ c.name }}</b><span data-raw>{{ (c.now ?? c.was)!.pos }} · {{ w.where(c, r.clubs) }}</span><span class="r">{{ (c.now ?? c.was)!.age }} · {{ w.money((c.now ?? c.was)!.value) }}</span></div>
                }
              } @empty { @if (show() === 'moves') { <p class="small">{{ t('Nobody joined or left.') }}</p> } }
            }
          }
        }
      }
    }
  `,
})
export class HubProgress {
  protected readonly KEY = KEY;
  protected readonly STEP = STEP;
  protected readonly t = t;
  protected readonly w = w;
  private readonly page = inject(PAGE);
  private readonly account = inject(Account);
  private readonly part = this.page.progress;
  private readonly hub = inject(Hub);
  private readonly injector = inject(Injector);
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  protected readonly locked = computed(() => this.account.access(KEY).state === 'locked');
  protected readonly saves = signal<SaveRow[]>([]);
  protected readonly older = signal('');
  protected readonly newer = signal('');
  protected readonly facts = signal<Facts | null>(null);  // of the newer save
  protected readonly before = signal<Facts | null>(null);   // of the older one
  protected readonly who = signal('');
  protected readonly club = signal('');
  protected readonly result = signal<Compared | null>(null);
  protected readonly busy = signal<(() => string) | null>(null);
  protected readonly fail = signal<Fail | null>(null);
  protected readonly alone = signal(false);
  protected readonly some = signal<{ tried: number; of: number } | null>(null);      // no pair found, and not every save looked at
  protected readonly show = signal<Show>('all');
  protected readonly limit = signal(STEP);
  protected readonly at = signal<number | null>(null);
  protected readonly unsaved = computed(() => this.hub.changes() > 0);
  protected readonly numbers = this.part.attributes() !== 'none';        // the game's own options, as they are when the tab opens
  protected readonly extra = this.part.attributes() === 'more';
  protected readonly sort = signal(this.numbers ? 'gain' : 'value');
  // On a phone the choices are one line until the player wants others: the players come first.
  protected readonly folded = signal(false);

  protected readonly names = computed(() => {
    const word = this.club().trim().toLowerCase(), f = this.facts();
    return !f || word.length < 2 ? [] : [...new Set(f.clubs.map((c) => c[1]).filter((n) => n.toLowerCase().includes(word)))].slice(0, 20);
  });
  private readonly scope = computed<Scope | null>(() => {
    const f = this.facts(), who = this.who();
    if (!f) return null;
    if (who === 'club') { const c = f.clubs.find((x) => x[1].toLowerCase() === this.club().trim().toLowerCase()); return c ? { club: c[0] } : null; }
    const m = f.managers.find((x) => String(x.place) === who.slice(1));
    return !m ? null : who[0] === 'm' ? { club: m.club } : { list: m.list };
  }, { equal: (a, b) => JSON.stringify(a) === JSON.stringify(b) });

  private readonly list = computed(() => this.result()?.list ?? []);
  private readonly kept = computed(() => this.list().filter(both));
  protected readonly stayed = computed(() => tn(this.kept().length, { one: '{n} player compared', other: '{n} players compared' }));
  protected readonly better = computed(() => tn(this.kept().filter((c) => c.diff.sum > 0).length, { one: '{n} better', other: '{n} better' }));
  protected readonly worse = computed(() => tn(this.kept().filter((c) => c.diff.sum < 0).length, { one: '{n} worse', other: '{n} worse' }));
  protected readonly groups = computed(() => {
    const of = (...s: Change['status'][]): Change[] => this.list().filter((c) => s.includes(c.status)).sort((a, b) => (b.now ?? b.was)!.value - (a.now ?? a.was)!.value);
    return [{ key: 'in', title: t('Joined'), list: of('joined', 'new') }, { key: 'out', title: t('Left the club'), list: of('left') }, { key: 'end', title: t('Retired'), list: of('retired') }].filter((g) => g.list.length);
  });
  protected readonly moves = computed(() => {
    const n = (key: string): number => this.groups().find((g) => g.key === key)?.list.length ?? 0;
    return [n('in') && tn(n('in'), { one: '{n} joined', other: '{n} joined' }), n('out') && tn(n('out'), { one: '{n} left', other: '{n} left' }), n('end') && tn(n('end'), { one: '{n} retired', other: '{n} retired' })].filter(Boolean).join(', ');
  });
  protected readonly shows = computed<[Show, string][]>(() => [['all', t('All')], ...(this.numbers ? [['better', t('Better')], ['worse', t('Worse')]] as [Show, string][] : []), ['moves', t('Joined and left')]]);
  protected readonly sorts = computed<[string, string][]>(() => [...(this.numbers ? [['gain', t('Attributes, most gained')], ['loss', t('Attributes, most lost')]] as [string, string][] : []), ['value', t('Value, most gained')], ['wage', t('Wage, highest first')], ['age', t('Age, youngest first')], ['name', t('Name')]]);
  protected readonly attributes = computed(() => (this.kept()[0]?.diff.attrs ?? []).map((_, k) => k).filter(w.isShown));
  protected readonly rows = computed(() => {
    const s = this.sort(), k = Number(s.slice(1)), show = this.show();
    const by: Record<string, (a: Both, b: Both) => number> = {
      gain: (a, b) => b.diff.sum - a.diff.sum, loss: (a, b) => a.diff.sum - b.diff.sum, value: (a, b) => b.diff.value - a.diff.value,
      wage: (a, b) => b.now.wage - a.now.wage, age: (a, b) => a.now.age - b.now.age, name: () => 0,
    };
    const order = by[s] ?? ((a: Both, b: Both) => b.diff.attrs[k] - a.diff.attrs[k]);
    return this.kept().filter((c) => show === 'better' ? c.diff.sum > 0 : show === 'worse' ? c.diff.sum < 0 : true)
      .sort((a, b) => order(a, b) || a.name.localeCompare(b.name));
  });
  // The manager was at another club in the older save: the squad is still the one of the club he has now.
  protected readonly thenAt = computed(() => {
    const m = this.facts()?.managers.find((x) => 'm' + x.place === this.who()), was = m && this.before()?.managers.find((x) => x.name === m.name);
    const clubs = this.result()?.clubs;
    return m && was && was.club !== m.club && clubs?.get(was.club) ? t('You managed {then} then. This is the squad of {now}.', { then: clubs.get(was.club)!, now: clubs.get(m.club) ?? '' }) : '';
  });

  private mine: string | null = null;
  private gone = false;
  private turn = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => { this.gone = true; this.part.book.stop(); });
    // Open to this player, now or once they signed in: the list of the saves and the pair to start with.
    effect(() => { if (!this.locked()) untracked(() => { void this.begin(); }); });
    // Another squad of the same two saves.
    effect(() => {
      const scope = this.scope(), busy = this.busy();
      untracked(() => { if (!busy && scope && this.older() && this.newer() && this.before()) void this.compare(scope); });
    });
  }

  protected squadOf(name: string): string { return this.facts()!.managers.length > 1 ? t('Squad of {name}', { name }) : t('My squad'); }
  protected listOf(name: string): string { return this.facts()!.managers.length > 1 ? t('Short List of {name}', { name }) : t('My Short List'); }
  protected whose(): string {
    const who = this.who(), m = this.facts()?.managers.find((x) => String(x.place) === who.slice(1));
    return !m ? this.club() : who[0] === 'm' ? this.squadOf(m.name) : this.listOf(m.name);
  }
  // A name that a phone's select may cut, whole.
  protected file(path: string): string { return this.saves().find((s) => s.path === path)?.name ?? ''; }
  protected unfold(): void {
    this.folded.set(false);
    afterNextRender(() => this.el.querySelector<HTMLElement>('#pg-then')?.focus(), { injector: this.injector });
  }

  protected value(e: Event): string { return (e.target as HTMLInputElement | HTMLSelectElement).value; }

  // What a read gives, unless a newer one has begun or the tab was closed; its failure in words.
  private async doing(text: () => string, fn: (here: () => boolean) => Promise<void>): Promise<void> {
    const mine = ++this.turn, here = (): boolean => !this.gone && mine === this.turn;
    this.part.book.stop();
    this.busy.set(text);
    this.fail.set(null);
    try { await fn(here); } catch (err) {
      const e = err as { stopped?: boolean; why?: string; message?: string };
      if (here() && !e.stopped) {
        this.page.log(`page: progress: not compared: ${e.message}`);
        this.fail.set(e.why === 'gone' ? 'gone' : 'unreadable');
      }
    } finally { if (here()) this.busy.set(null); }
  }

  private begin(): Promise<void> {
    this.result.set(null);
    this.alone.set(false);
    this.some.set(null);
    return this.doing(() => t('Reading your saves…'), async (here) => {
      const book = this.part.book, saves = await book.saves((n, of) => { if (here()) this.busy.set(() => t('Reading your saves: {n} of {of}', { n, of })); });
      if (!here()) return;
      this.saves.set([...saves].sort((a, b) => (b.date ? Date.UTC(b.date.year, b.date.month, b.date.day) : 0) - (a.date ? Date.UTC(a.date.year, a.date.month, a.date.day) : 0) || a.name.localeCompare(b.name)));
      const name = this.hub.save().name, own = saves.find((s) => !s.older && s.name === name);
      if (!own) throw Object.assign(new Error(`${name} is not among the saves`), { why: 'gone' });
      this.newer.set(own.path);
      if (own.error) throw own.error;                   // damaged, or not stored yet (squadbook.js): not a career with one save
      this.mine = (await this.hub.managers()).find((m) => m.id === this.hub.manager())?.name ?? null;      // the one chosen in Squad Hub
      if (!here()) return;
      const pair = await book.start(own.path, this.mine);
      if (!here()) return;
      const found = pair && 'older' in pair ? pair : null;
      this.older.set(found?.older ?? '');
      this.newer.set(found?.newer ?? own.path);
      if (!found) { if (pair && 'of' in pair) this.some.set(pair); else this.alone.set(true); return; }
      await this.load(here);
      if (here()) this.folded.set(this.result()?.why === null);
    });
  }

  protected choose(which: 'older' | 'newer', e: Event): void {
    this.folded.set(false);
    this[which].set(this.value(e));
    this.alone.set(false);
    this.some.set(null);
    if (this.older() && this.newer()) void this.doing(() => t('Reading the two saves…'), (here) => this.load(here));
  }

  // The facts of both saves, whose players to show, and the comparison. The earlier save goes to Then, whatever was chosen.
  private async load(here: () => boolean): Promise<void> {
    const book = this.part.book, one = await book.facts(this.older());
    if (!here()) return;
    const two = await book.facts(this.newer());
    if (!here()) return;
    const at = (f: Facts): number => Date.UTC(f.date.year, f.date.month, f.date.day), turned = at(one) > at(two), [a, b] = turned ? [two, one] : [one, two];
    if (turned) { const x = this.older(); this.older.set(this.newer()); this.newer.set(x); }
    this.before.set(null);
    this.facts.set(b);
    const has = (v: string): boolean => v === 'club' || b.managers.some((m) => (v === 'm' + m.place && m.club >= 0) || (v === 'l' + m.place && m.list.length > 0));
    if (!has(this.who())) { const m = b.managers.find((x) => x.name === this.mine && (x.club >= 0 || x.list.length)) ?? b.managers.find((x) => x.club >= 0) ?? b.managers.find((x) => x.list.length); this.who.set(m ? (m.club >= 0 ? 'm' : 'l') + m.place : 'club'); }
    this.before.set(a);
    const scope = this.scope();
    if (scope) await this.put(scope, here); else this.result.set(null);
  }
  private async put(scope: Scope, here: () => boolean): Promise<void> {
    this.done = JSON.stringify([this.older(), this.newer(), scope]);      // asked once, also when it fails
    const r = await this.part.book.compare(this.older(), this.newer(), scope);
    if (here()) { this.at.set(null); this.limit.set(STEP); this.result.set(r); }
  }
  private done = '';
  private compare(scope: Scope): Promise<void> | void {
    if (this.done === JSON.stringify([this.older(), this.newer(), scope])) return;
    return this.doing(() => t('Reading the two saves…'), (here) => this.put(scope, here));
  }
}
