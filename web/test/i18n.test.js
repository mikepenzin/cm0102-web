// The page's translations (web/i18n.js; docs/superpowers/specs/2026-11-22-page-languages-design.md): the choice of
// language, the lookup with English as the floor, placeholders and plurals.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { LANGUAGES, amountText, parseAmount, pickLanguage, priceText, useTable, t, tn } from '../i18n.js';

test('the languages: English and the nine of the game, each named in its own language', () => {
  assert.deepEqual(LANGUAGES.map((l) => l.code), ['en', 'es', 'pt', 'it', 'fr', 'de', 'nl', 'da', 'no', 'sv']);
  assert.equal(LANGUAGES.find((l) => l.code === 'de').name, 'Deutsch');
});

test('the language: the stored choice, else the browser\'s first match, else English', () => {
  assert.equal(pickLanguage({ stored: 'de', browser: ['fr'] }), 'de');
  assert.equal(pickLanguage({ stored: 'xx', browser: ['pt-BR', 'en'] }), 'pt');
  assert.equal(pickLanguage({ browser: ['nb-NO'] }), 'no');
  assert.equal(pickLanguage({ browser: ['nn'] }), 'no');
  assert.equal(pickLanguage({ browser: ['ja', 'sv-SE'] }), 'sv');
  assert.equal(pickLanguage({ browser: ['ja'] }), 'en');
  assert.equal(pickLanguage({}), 'en');
});

test('t: the translation, or the English as it is; placeholders filled', () => {
  useTable('de', { 'Saved {name}': '{name} gespeichert' });
  assert.equal(t('Saved {name}', { name: 'Arsenal.sav' }), 'Arsenal.sav gespeichert');
  assert.equal(t('Not in the table <b>x</b>'), 'Not in the table <b>x</b>', 'an unknown text (a save name) comes back as it is');
  assert.equal(t('Saved {name}'), '{name} gespeichert', 'no value: the placeholder stays');
  assert.equal(t('{a} and {a}', { a: 1 }), '1 and 1');
  useTable('en', {});
  assert.equal(t('Saved {name}', { name: 'x' }), 'Saved x');
});

test('tn: plural forms by the language\'s own rules, English as the floor', () => {
  useTable('de', { '{n} save': { one: '{n} Spielstand', other: '{n} Spielstände' } });
  const de = [0, 1, 2, 21].map((n) => tn(n, { one: '{n} save', other: '{n} saves' }));
  assert.deepEqual(de, ['0 Spielstände', '1 Spielstand', '2 Spielstände', '21 Spielstände']);
  useTable('de', {});
  assert.deepEqual([1, 3].map((n) => tn(n, { one: '{n} save', other: '{n} saves' }, {})), ['1 save', '3 saves']);
  useTable('pt', { '{n} save in {where}': { one: '{n} jogo salvo em {where}', other: '{n} jogos salvos em {where}' } });
  assert.equal(tn(2, { one: '{n} save in {where}', other: '{n} saves in {where}' }, { where: 'X' }), '2 jogos salvos em X');
  useTable('en', {});
});

// The tables against the page (web/test/i18n-strings.mjs): placeholders equal, no entry left behind by an edited
// sentence; the missing ones listed, and a failure only with I18N_STRICT=1 (before a language is announced).
test('the translation tables match the page\'s English', async () => {
  const { pageStrings, pagePlurals, tables, checkTables } = await import('./i18n-strings.mjs');
  const strings = pageStrings();
  const report = checkTables(strings, await tables(), pagePlurals());
  for (const [code, r] of report) if (r.missing.length) console.log(`# ${code}: ${r.missing.length} missing`);
  assert.deepEqual([...report].flatMap(([code, r]) => r.placeholders.map((e) => `${code}: ${e}`)), [], 'placeholders of a translation equal its English\'s');
  assert.deepEqual([...report].flatMap(([code, r]) => r.stale.map((e) => `${code}: ${e}`)), [], 'no entry whose English is no longer on the page');
  assert.deepEqual([...report].flatMap(([code, r]) => r.forms.map((e) => `${code}: ${e}`)), [], 'a plural has every form of its language');
  if (process.env.I18N_STRICT === '1') assert.deepEqual([...report].flatMap(([code, r]) => r.missing.map((e) => `${code}: ${e}`)), []);
});

test('the check finds a wrong placeholder, a stale entry and a missing one', async () => {
  const { checkTables } = await import('./i18n-strings.mjs');
  const strings = new Map([['Saved {name}', new Set(['x.js'])], ['Help', new Set(['index.html'])], ['{n} save', new Set(['x.js'])]]);
  const r = checkTables(strings, new Map([['de', { 'Saved {name}': 'Gespeichert {nom}', 'Gone': 'Weg', '{n} save': { one: '{n} Spielstand', other: 'Spielstände' } }]])).get('de');
  assert.deepEqual(r.placeholders, ['Saved {name} → Gespeichert {nom}', '{n} save (other) → Spielstände']);
  assert.deepEqual(r.stale, ['Gone']);
  assert.deepEqual(r.missing, ['Help']);
});

test('the check finds a plural without its forms: a plain string, or a category of the language left out', async () => {
  const { checkTables } = await import('./i18n-strings.mjs');
  const strings = new Map([['{n} save', new Set(['x.js'])], ['{n} file', new Set(['x.js'])], ['{n} tactic', new Set(['x.js'])]]);
  const plurals = new Map([['{n} save', '{n} saves'], ['{n} file', '{n} files'], ['{n} tactic', '{n} tactics']]);
  const r = checkTables(strings, new Map([['fr', { '{n} save': '{n} sauvegardes', '{n} file': { one: '{n} fichier', other: '{n} fichiers' },
    '{n} tactic': { one: '{n} tactique', many: '{n} tactiques', other: '{n} tactiques' } }]]), plurals).get('fr');
  assert.deepEqual(r.forms, ['{n} save: not a plural', '{n} file: no many']);
});

test('the page\'s strings: t, tn and data-t found in the code and the page', async () => {
  const { stringsOf, htmlStrings } = await import('./i18n-strings.mjs');
  const js = "toast(t('Saved {name}', { name })); x = tn(n, { one: '{n} save', other: '{n} saves' }); t(\"Two\"); t(`Three`); t(variable);";
  assert.deepEqual([...stringsOf(js)].sort(), ['Saved {name}', 'Three', 'Two', '{n} save']);
  const { pluralsOf } = await import('./i18n-strings.mjs');
  assert.deepEqual([...pluralsOf(js)], [['{n} save', '{n} saves']]);
  const html = `<h2 data-t>How to play
    here</h2><p data-t-html>Read <a href="/x">this</a>.</p><button data-t-attr="title,aria-label" title="Close it" aria-label="Close">x</button>`;
  assert.deepEqual([...htmlStrings(html)].sort(), ['Close', 'Close it', 'How to play here', 'Read <a href="/x">this</a>.']);
});

// ---- The Angular screens (web/app/src; web/README.md, "Angular screens"). ----

test('the English of an Angular screen counts as the page\'s: its scripts and templates, not its tests nor the sample', async () => {
  const { pagePlurals, pageStrings } = await import('./i18n-strings.mjs');
  const web = mkdtempSync(join(tmpdir(), 'cm0102-i18n-')), src = join(web, 'app/src');
  mkdirSync(join(src, 'diary'), { recursive: true });
  mkdirSync(join(src, 'sample'));
  writeFileSync(join(web, 'x.js'), "t('Of the page')");
  writeFileSync(join(src, 'diary/diary.ts'), "@Component({ template: `<p>{{ t('In a template') }} {{ tn(n(), { one: '{n} season', other: '{n} seasons' }) }}</p>` })\nconst k = { key: 'Enter' };\n  // t('In a comment')\nconst c = computed(() => t(\"Don't\"));");
  writeFileSync(join(src, 'diary/row.html'), "<b [title]=\"t('In a file')\"></b>");
  writeFileSync(join(src, 'diary/diary.spec.ts'), "t('In a test')");
  writeFileSync(join(src, 'sample/sample.ts'), "t('In the sample')");
  const found = pageStrings(web);
  assert.deepEqual([...found.keys()].sort(), ["Don't", 'In a file', 'In a template', 'Of the page', '{n} season'], 'and a key: is no text there');
  assert.deepEqual([...found.get('In a file')], ['app/src/diary/row.html']);
  assert.deepEqual([...pagePlurals(web)], [['{n} season', '{n} seasons']]);
  rmSync(web, { recursive: true });
});

test('bare English in a template is found, and what is not English to translate is not', async () => {
  const { bareEnglish } = await import('./i18n-strings.mjs');
  const of = (template) => bareEnglish(`@Component({ template: \`${template}\` })`, 'a.ts');
  for (const [template, words] of [
    ['<p>Hello <b>you</b></p>', ['Hello', 'you']],
    ['@if (n() < 3) { <i>Few</i> } @else { Many }', ['Few', 'Many']],
    ['<button title="Close it" aria-label="Close">x</button>', ['Close it', 'Close', 'x']],
    ['<input placeholder=\'Your name\'><mat-tab label="Seasons">', ['Your name', 'Seasons']],
    ["{{ on() ? 'Yes, all' : t('No') }}", ['Yes, all']],
    ['<b [title]="late() ? \'Too late\' : null"></b>', ['Too late']],
    ["<b [attr.aria-label]=\"'Close'\"></b>", ['Close']],
  ]) assert.deepEqual(of(template), words, template);
  for (const template of [
    "<p class=\"small wide\" id=\"diary-top\">{{ t('Hello') }} · {{ n() }} – 3/4 &nbsp;</p>",
    "@for (r of rows(); track r.id) { <td data-raw>{{ r.name }}</td> } @empty { <td>{{ t('None (yet)') }}</td> }",
    '@let last = rows().at(-1); @switch (kind()) { @case ("a") { <hr> } @default { <br> } }',
    "<mat-tab [label]=\"t('Seasons')\"><b [title]=\"tn(n(), { one: '{n} season', other: '{n} seasons' })\"></b></mat-tab><!-- a note -->",
    "<b [class]=\"on() ? 'a wide' : 'b'\" (click)=\"go('Next one')\">{{ date(d(), 'short') }}</b>",
  ]) assert.deepEqual(of(template), [], template);
  assert.deepEqual(bareEnglish('<p>In a file</p>', 'a.html'), ['In a file']);
  // In the code: a message, and the words of a question (ask.ts).
  assert.deepEqual(bareEnglish("this.page.toast('Saved it'); ask({ title: `Remove ${x}?`, yes: t('Remove'), no: 'Keep it' }); log('page: fine')", 'a.ts'), ['Saved it', 'Remove ${x}?', 'Keep it']);
  // The same with a choice (review C305), and nothing of what the options say.
  assert.deepEqual(bareEnglish("this.page.toast(ok ? 'Saved it' : 'Not saved', { kind: 'warn' });", 'a.ts'), ['Saved it', 'Not saved']);
  assert.deepEqual(bareEnglish("page.toast(n ? `Took ${n} away` : t('None'));\nask({ title: late ? 'Too late' : t('Sure?'), yes: t('Yes') + ' now', no: t('No') })", 'a.ts'), ['Took ${n} away', 'Too late', ' now']);
  assert.deepEqual(bareEnglish("page.toast(kind === 'late' ? t('Late') : t('Early')); const q = { title: t(\"Don't\"), no: string };", 'a.ts'), []);
});

// What stringsOf and pluralsOf do not read is in no table, and stays English in nine languages (review C305).
test('a call of t or tn whose English the tables would miss is refused, with its line', async () => {
  const { missedCalls } = await import('./i18n-strings.mjs');
  for (const [code, calls] of [
    ["{{ t(open() ? 'Show less' : 'Show more') }}", ["1: t(open() ? 'Show less' : 'Show more')"]],
    ["\n{{ tn(max(a, b), { one: '{n} trophy', other: '{n} trophies' }) }}", ["2: tn(max(a, b), { one: '{n} trophy', other: '{n} trophies' })"]],
    ["{{ tn(n, { other: '{n} trophies', one: '{n} trophy' }) }}", ["1: tn(n, { other: '{n} trophies', one: '{n} trophy' })"]],
    ["t('Show ' + what)", ["1: t('Show ' + what)"]],
    ['t(`Show ${what}`)', ['1: t(`Show ${what}`)']],
    ['this.t(name)', ['1: t(name)']],
    ["tn(n, FORMS)", ['1: tn(n, FORMS)']],
    ["import { t as say, tn } from '../texts';", ['1: t as say']],
    ['protected readonly say = t;', ['1: say = t']],
  ]) assert.deepEqual(missedCalls(code), calls, code);
  for (const code of ["{{ t('Show less') }} {{ open() ? t('Less') : t(\"More\", { n: n(), who: name(a, b) }) }}", "tn(n(), { one: '{n} season', other: '{n} seasons' }, { who })",
    "tn(n, {\n  one: '{n} season',\n  other: '{n} seasons',\n})", 'protected readonly t = t; protected readonly tn = tn;', "import { t, tn } from '../texts';", 'date(d); at(1); const count = n;']) {
    assert.deepEqual(missedCalls(code), [], code);
  }
});

test('no Angular screen has English beside t and tn, nor an HTML entity in a text', async () => {
  const { appSources, bareEnglish, missedCalls, pageStrings } = await import('./i18n-strings.mjs');
  const files = appSources();
  assert.ok(files.length > 5, 'web/app/src is read');
  assert.deepEqual(files.flatMap(({ name, text }) => bareEnglish(text, name).map((w) => `${name}: ${w}`)), [], "a player reads these: t('…')");
  assert.deepEqual(files.filter((f) => f.name !== 'app/src/texts.ts').flatMap(({ name, text }) => missedCalls(text).map((c) => `${name}:${c}`)), [],
    "the English stands in the call, as a plain string: t('…'), tn(n, { one: '…', other: '…' }), with a count that has no comma; a choice is on ? t('…') : t('…')");
  const own = new Set(files.map((f) => f.name));
  assert.deepEqual([...pageStrings()].filter(([s, at]) => /&#?\w+;/.test(s) && [...at].some((f) => own.has(f))).map(([s]) => s), [], 'the character itself, not its entity');
});

test('the price from the server (CM_PRICE, "$5 a month"): its period in the page\'s language, any other as it is', () => {
  useTable('de', { '{amount} a month': '{amount} im Monat' });
  assert.equal(priceText('$5 a month'), '$5 im Monat');
  assert.equal(priceText('€4.50 a month'), '€4.50 im Monat');
  assert.equal(priceText('$50 once'), '$50 once', 'a price the page does not know: as it comes');
  assert.equal(priceText(undefined), '');
  useTable('en', {});
  assert.equal(priceText('$5 a month'), '$5 a month');
});

// Squad Hub's money boxes (editor.js cash): shown as the language writes an amount, read back the same. Norwegian and
// Swedish write a negative with U+2212, the minus sign, not a hyphen: it must stay negative.
test('an amount reads back as written in every language, a negative one too', () => {
  for (const { code } of LANGUAGES) {
    for (const n of [-2000000000, -1234567, -1, 0, 7, 59516431, 2000000000]) assert.equal(parseAmount(amountText(n, code)), n, `${code}: ${amountText(n, code)}`);
  }
  assert.equal(parseAmount('\u22121\u00a0234\u00a0567'), -1234567, 'Swedish and Norwegian: the minus sign');
  assert.equal(parseAmount(' -5000 '), -5000, 'typed: a hyphen');
  assert.equal(parseAmount('12-34'), 1234, 'a hyphen inside a number is not a sign');
  assert.ok(Number.isNaN(parseAmount('')), 'nothing typed: no number');
});

// Two buttons side by side in a player's head (editor.js): the shortlist and the scouts. A language that names them
// the same leaves the player to guess which is which.
test('the shortlist button and the scout button have different words in every language', async () => {
  for (const { code } of LANGUAGES.filter((l) => l.code !== 'en')) {
    const table = (await import(`../i18n-${code}.js`)).default;
    assert.notEqual(table['+ Shortlist'], table['+ Scout'], `${code}: both "${table['+ Scout']}"`);
    assert.notEqual(table['On shortlist ✓'], table['Scouting ✓'], `${code}: the pressed buttons`);
  }
});

// A sentence that sends the player to a tab of Saved games names it with the tab's own words, in every language.
test('a data set goes in the tab Databases: each text names the tab as its language does', async () => {
  const page = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(page, /id="tab-sets"[^>]*>Databases</);
  for (const { code } of LANGUAGES.filter((l) => l.code !== 'en')) {
    const { default: table } = await import(`../i18n-${code}.js`);
    const naming = Object.keys(table).filter((k) => /in the tab Databases\b/.test(k));
    assert.equal(naming.length, 4, `${code}: ${naming.length} texts name the tab`);
    for (const k of naming) assert.ok(table[k].includes(` ${table.Databases}`), `${code}: ${table[k]}`);
    assert.deepEqual(Object.keys(table).filter((k) => /under Data sets/.test(k)), [], code);
  }
});
