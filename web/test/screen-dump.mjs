// What a player can see and press in a window, as text: for a window that moves to Angular, before and after
// (docs/features/angular/moving-the-screens.md, section 7). The two texts must be the same.
//   node web/build-app.mjs --check
//   NODE_PATH=$(npm root -g) node web/test/screen-dump.mjs <window> <file>              the window as it is, into the file
//   NODE_PATH=$(npm root -g) node web/test/screen-dump.mjs <window> <file> --against    the lines that differ from the file; none: exit 0
// The window is opened signed out, as Free, Squad Player and Club Legend; with its features early (so locked for all but
// the Club Legend) and open to everyone; on a laptop and a phone; with a game loaded and without. In each the same steps
// are taken, and after each one the dialog's visible controls and text are written, in their order. Steps find things by
// role and name, not by the page's own ids and classes, which a move may change. --only=<part of a state's name>: fewer.
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FEATURES } from '../features.js';
import { careerSave } from './career-fake.mjs';
import { startDemoSite } from './demo-site.mjs';
import { fakeSaveGame, withPlayerManager } from './fakes.mjs';
import { clubData, clubExe } from './ownclub-fake.mjs';

const { chromium, devices } = createRequire(import.meta.url)('playwright');
const args = process.argv.slice(2), [window_, file] = args.filter((a) => !a.startsWith('--')), against = args.includes('--against'), only = args.find((a) => a.startsWith('--only='))?.slice(7) ?? '';

const button = (p, box, name, n = 0) => p.locator(box).getByRole('button', { name, exact: true }).nth(n).click();
const tab = (p, box, name) => p.locator(box).getByRole('tab', { name, exact: true }).click();
const choice = (p, box, name) => p.locator(box).getByLabel(name, { exact: true }).locator('visible=true').first();
const list = (p, box, name) => p.locator(box).getByRole('combobox', { name, exact: true }).first();
const typed = async (box, value) => { await box.fill(value); await box.press('Enter'); };
const fromSaves = async (p, name, which) => {
  await p.click('#saves-open');
  const row = p.locator('#saves-list tr', { hasText: name });
  if (which === 'edit') { await row.locator('button[data-more]').click(); await row.locator('button[data-edit]').click(); } else await row.locator('button[data-review]').click();
};
const field = (p, box, role, name) => p.locator(box).getByRole(role, { name, exact: true }).first();
const say = (p, code) => p.evaluate(async (c) => (await import('/i18n.js')).setLanguage(c, { keep: false }), code);
// Many fields of a form one after another: [label, value], a number's box unless the label starts with "text:", "list:", "date:" or "tick:".
const fill = (steps) => steps.map(([what, value]) => [`${what} ${value ?? ''}`.trim(), async (p) => {
  const [, kind = 'number', name] = /^(?:(text|list|date|tick):)?(.*)$/.exec(what);
  if (kind === 'list') await field(p, '#editor-form', 'combobox', name).selectOption(typeof value === 'number' ? { index: value } : value);
  else if (kind === 'tick') await field(p, '#editor-form', 'checkbox', name).click();
  else if (kind === 'date') { await p.locator('#editor-form').getByLabel(name, { exact: true }).fill(value); await p.locator('#editor-form').getByLabel(name, { exact: true }).press('Tab'); }
  else await typed(field(p, '#editor-form', kind === 'text' ? 'textbox' : 'spinbutton', name), value);
}]);
// The files in the user folder of that name, by what is in them: written into the dump.
const written = (p, path) => p.evaluate(async (at) => {
  const { FS } = window.Module, all = FS.isDir(FS.stat(at).mode) ? FS.readdir(at).filter((f) => f[0] !== '.').sort().map((f) => `${at}/${f}`) : [at], out = [];
  for (const f of all) out.push(`(${f.split('/').at(-1)} ${[...new Uint8Array(await crypto.subtle.digest('SHA-256', FS.readFile(f)))].slice(0, 8).map((x) => x.toString(16).padStart(2, '0')).join('')})`);
  return out.join('\n');
}, path);
// Per window: its dialog, its features' keys, its saves and the steps [name, what to do]. A step whose control is not there
// (a locked line in its place) is written as such, and the ones after it are taken all the same.
const WINDOWS = {
  review: {
    box: '#review', keys: ['season-review'], saves: async () => ({ 'Career 2002-05-30.sav': await careerSave() }),
    steps: [
      ['opened from Saved games', (p) => fromSaves(p, 'Career 2002-05-30.sav', 'review')],
      ['the review of 2002/03', (p, box) => button(p, box, 'Review', 0)],
      ['back to the seasons', (p, box) => button(p, box, '← Seasons')],
      ['the review of 2001/02', (p, box) => button(p, box, 'Review', 1)],
      ['its picture', (p, box) => button(p, box, 'Make a picture to share')],
      ['back to the review', (p, box) => button(p, box, '← Review')],
      ['in German', (p) => p.evaluate(async () => (await import('/i18n.js')).setLanguage('de', { keep: false }))],
    ],
  },
  players: {
    box: '#editor', keys: ['shortlist', 'scout-request', 'nationality', 'league-club', 'manager-attributes', 'club-finances', 'own-club', 'player-details', 'attribute-colours', 'season-review',
      'value-for-money', 'scout-export', 'squad-planner', 'injuries-bans'],
    saves: async () => ({ 'Hub 2001-07-29.sav': await withPlayerManager(await fakeSaveGame(['Alessandro', 'Gianluigi', 'Pavel', 'Filippo'].map((first, i) =>
      ({ first, second: ['Del Piero', 'Buffon', 'Nedved', 'Inzaghi'][i], ca: 150 + i, pa: 190 - i, gk: i === 1 ? 20 : 1, born: [1975 + i, 1, 1], club: 0, fill: 10 + i })),
    { managers: [{ first: 'Klaus', second: 'Kastelmann' }, { first: 'Anna', second: 'Testa' }], contracts: true, prefs: true,
      finance: { balance: 59516431, wageBill: 889495, topWage: 65497, thisYear: { 0x08: 19491130, 0x20: 33094379 }, lastYear: { 0x20: 51520409 } } }), 1, 1) }),
    steps: [
      ['opened from Saved games', (p) => fromSaves(p, 'Hub 2001-07-29.sav', 'edit')],
      ['a club searched', (p, box) => p.locator(box).getByRole('searchbox', { name: 'Search a player or a club' }).fill('JUV')],
      ['two words', (p, box) => p.locator(box).getByRole('searchbox', { name: 'Search a player or a club' }).fill('juv del')],
      ['nobody', (p, box) => p.locator(box).getByRole('searchbox', { name: 'Search a player or a club' }).fill('zzz')],
      ['a nationality', async (p, box) => { await p.locator(box).getByRole('searchbox', { name: 'Search a player or a club' }).fill(''); await list(p, box, 'Nationality').selectOption({ index: 1 }); }],
      ['any nationality', (p, box) => list(p, box, 'Nationality').selectOption('')],
      ['a league', (p, box) => list(p, box, 'League').selectOption({ index: 1 })],
      ['a club of it', (p, box) => list(p, box, 'Club').selectOption({ index: 1 })],
      ['Clubs, and Players again', async (p, box) => { await tab(p, box, 'Clubs'); await tab(p, box, 'Players'); }],
      ['any league', async (p, box) => { await list(p, box, 'League').selectOption(''); await list(p, box, 'Club').selectOption(''); }],
      ['the list in German', (p) => say(p, 'de')], ['the list in English', (p) => say(p, 'en')],
      ['a player', (p, box) => p.locator(box).getByRole('button', { name: /^Gianluigi Buffon/ }).first().click()],
      ...fill([['Current ability', '171'], ['Current ability', '999'], ['Potential ability', '180'], ['date:Born', '1979-02-03'], ['date:Born', ''], ['list:Nationality', 1], ['list:Second nationality', 1], ['Caps', '300'], ['International goals', '12'],
        ['text:Transfer value', '1234567'], ['tick:Club first team squad'], ['tick:Club reserve squad'], ['Condition (%)', '55'], ['list:Fitness', 'Exhausted']]),
      ['his tab Attributes', (p, box) => tab(p, box, 'Attributes')],
      ...fill([['Home reputation', '4321'], ['World reputation', '99999'], ['Morale', '7'], ['GK', '3'], ['FR', '25'], ['Finishing', '19'], ['Passing', '1'], ['Pace', '0'], ['Consistency', '14']]),
      ['red for the best', (p, box) => list(p, box, 'Colours').selectOption({ label: 'Red for the best' })],
      ['his tab Personality', (p, box) => tab(p, box, 'Personality')],
      ...fill([['Ambition', '3'], ['Loyalty', '33']]),
      ['a favourite club', async (p, box) => { const b = p.locator(box).getByPlaceholder('None').nth(-6); await b.fill('Ital'); await typed(b, 'Italy (Italy)'); }],
      ['his tab Contract', (p, box) => tab(p, box, 'Contract')],
      ...fill([['text:Wage a week', '12345'], ['Squad number', '77'], ['date:Contract starts', '2000-01-02'], ['date:Contract ends', '2005-06-30'], ['list:Squad status', 'Backup'], ['Played in a row', '9'], ['text:Goal bonus', '-5'],
        ['text:Release fee', '1000001'], ['tick:Relegation release clause'], ['tick:Leaving on a Bosman']]),
      ['his tab Unhappiness', (p, box) => tab(p, box, 'Unhappiness')],
      ...fill([['tick:Is homesick']]),
      ['his tab Loan', (p, box) => tab(p, box, 'Loan')],
      ...fill([['text:Weekly wage contribution', '777'], ['list:Squad status', 'Backup'], ['date:Loan ends', '2002-02-03'], ['tick:Can play in cup matches']]),
      ['in German, he is open', (p) => say(p, 'de')], ['in English, he is open', (p) => say(p, 'en')],
      ['back to the list', async (p, box, phone) => { if (phone) await button(p, box, '← Players'); }],
      ['another player', (p, box) => p.locator(box).getByRole('button', { name: /^Alessandro Del Piero/ }).first().click()],
      ['his ability', (p, box) => typed(field(p, box, 'spinbutton', 'Current ability'), '100')],
      ['his changes undone', (p, box) => button(p, box, 'Undo changes')],
      ['saved', async (p, box) => { await p.click('#editor-save'); await p.waitForSelector('#editor-save[hidden]', { state: 'attached' }); return written(p, '/user/Hub 2001-07-29.sav'); }],
      ['changed after it', async (p, box, phone) => { await tab(p, box, 'Attributes').catch(() => {}); await typed(field(p, box, 'spinbutton', 'Finishing'), '9'); }],
      ['undone after it', (p, box) => button(p, box, 'Undo changes')],
      ['back to the list again', async (p, box, phone) => { if (phone) await button(p, box, '← Players'); }],
      ['Squad Hub\'s home', (p, box) => button(p, box, '← Squad Hub')],
    ],
  },
  set: {
    box: '#editor', keys: ['nationality', 'league-club', 'own-club', 'player-details', 'attribute-colours'], saves: async () => ({}),
    steps: [
      ['Squad Hub', (p) => p.evaluate(() => document.getElementById('editor-open').click())],
      ['a new data set', async (p, box) => { await p.locator(box).getByRole('textbox', { name: 'Name of the new data set' }).fill('Mine'); await button(p, box, 'New data set'); }],
      ['a club searched', (p, box) => p.locator(box).getByRole('searchbox', { name: 'Search a player or a club' }).fill('juv')],
      ['a league', async (p, box) => { await p.locator(box).getByRole('searchbox', { name: 'Search a player or a club' }).fill(''); await list(p, box, 'League').selectOption({ index: 1 }); }],
      ['any league', (p, box) => list(p, box, 'League').selectOption('')],
      ['a player', (p, box) => p.locator(box).getByRole('button', { name: /^Gianluigi Buffon/ }).first().click()],
      ...fill([['text:First name', 'Gigi'], ['text:Surname', 'Example'], ['text:Known as (optional)', 'Gig'], ['text:First name', ''], ['list:Nationality', 1], ['list:Second nationality', 1]]),
      ['a club that is none', (p, box) => typed(field(p, '#editor-form', 'combobox', 'Club'), 'zzz')],
      ['no club', (p, box) => typed(field(p, '#editor-form', 'combobox', 'Club'), '')],
      ...fill([['date:Contract ends', '2006-06-30'], ['date:Contract ends', ''], ['date:Born', ''], ['date:Born', '1980-04-05'], ['Current ability', '0'], ['Potential ability', '-2'], ['Potential ability', '-3'], ['GK', '4'], ['Finishing', '0'], ['Finishing', '25'], ['Pace', '17']]),
      ['red for the best', (p, box) => list(p, box, 'Colours').selectOption({ label: 'Red for the best' })],
      ['his changes undone', (p, box) => button(p, box, 'Undo changes')],
      ['his pace once more', (p, box) => typed(field(p, box, 'spinbutton', 'Pace'), '16')],
      ['in German, he is open', (p) => say(p, 'de')], ['in English, he is open', (p) => say(p, 'en')],
      ['back to the list', async (p, box, phone) => { if (phone) await button(p, box, '← Players'); }],
      ['Add a player', (p, box) => button(p, box, 'Add a player')],
      ['added with no name', (p, box) => button(p, box, 'Add this player')],
      ...fill([['text:First name', 'Mario'], ['text:Surname', 'Rossi'], ['Finishing', '18']]),
      ['his club', async (p, box) => { const b = field(p, '#editor-form', 'combobox', 'Club'), v = await p.locator('#editor-club-names option').first().getAttribute('value'); await typed(b, v); }],
      ['in German, a new one', (p) => say(p, 'de')], ['in English, a new one', (p) => say(p, 'en')],
      ['cleared', (p, box) => button(p, box, 'Clear')],
      ...fill([['text:First name', 'Mario'], ['text:Surname', 'Rossi'], ['Finishing', '18']]),
      ['added', (p, box) => button(p, box, 'Add this player')],
      ['his new ability', (p, box) => typed(field(p, box, 'spinbutton', 'Current ability'), '88')],
      ['back to the list again', async (p, box, phone) => { if (phone) await button(p, box, '← Players'); }],
      ['Create player', (p, box) => tab(p, box, 'Create player')],
      ['Players again', (p, box) => tab(p, box, 'Players')],
      ['saved', async (p) => { await p.click('#editor-save'); await p.waitForSelector('#editor-save[hidden]', { state: 'attached' }); return written(p, '/user/Databases/Mine'); }],
    ],
  },
  // The home of Squad Hub, Create club and Create player. The squad is made by chance: Math.random stands still for it.
  create: {
    box: '#editor', keys: ['own-club'], saves: async () => ({ 'Older 2001-07-29.sav': await fakeSaveGame(), 'Newer 2002-07-29.sav': await fakeSaveGame() }), still: true,
    game: () => ({ 'cm0102.exe': clubExe(), ...Object.fromEntries(Object.entries(clubData()).map(([f, b]) => [`Data/${f}`, b])) }),
    steps: [
      ['Squad Hub', (p) => p.evaluate(() => document.getElementById('editor-open').click())],
      ...[['no name', ''], ['a name with a slash', 'a/b'], ['a season for a name', 'May 2026']].map(([what, name]) => [what, async (p, box) => { await p.locator(box).getByRole('textbox', { name: 'Name of the new data set' }).fill(name); await button(p, box, 'New data set'); }]),
      ['in German, the home', (p) => say(p, 'de')], ['in English, the home', (p) => say(p, 'en')],
      ['a save opened', (p, box) => button(p, box, 'Edit', 1)],
      ['the home again', (p, box) => button(p, box, '← Squad Hub')],
      ['a new data set', async (p, box) => { await p.locator(box).getByRole('textbox', { name: 'Name of the new data set' }).fill('Mine'); await button(p, box, 'New data set'); }],
      ['the home with a data set', (p, box) => button(p, box, '← Squad Hub')],
      ['its name again', async (p, box) => { await p.locator(box).getByRole('textbox', { name: 'Name of the new data set' }).fill('mine'); await button(p, box, 'New data set'); }],
      ['the data set opened', (p, box) => p.locator(box).getByRole('button', { name: 'Edit', exact: true }).last().click()],
      ['Create club', (p, box) => tab(p, box, 'Create club')],
      ['another nation', (p, box) => list(p, box, 'Nation').selectOption({ index: 0 })],
      ['another league', (p, box) => list(p, box, 'League').selectOption({ index: 0 })],
      ['Italy', (p, box) => list(p, box, 'Nation').selectOption('Italy')],
      ['its Serie A', (p, box) => list(p, box, 'League').selectOption('Italian Serie A')],
      ['its Serie B', (p, box) => list(p, box, 'League').selectOption('Italian Serie B')],
      ['a club', (p, box) => p.locator(box).getByRole('button', { name: /^AC Milan/ }).click()],
      ['back to the clubs', async (p, box, phone) => { if (phone) { await button(p, box, '← Clubs'); } }],
      ['the club again', async (p, box, phone) => { if (phone) await p.locator(box).getByRole('button', { name: /^AC Milan/ }).click(); }],
      ['the style', (p, box) => button(p, box, 'Next: the style')],
      ['semi-professional', (p, box) => p.locator(box).getByRole('radio', { name: /^Semi-professional/ }).check()],
      ['too few players', (p, box) => typed(field(p, box, 'spinbutton', 'Players in the squad'), '3')],
      ['18 players', (p, box) => typed(field(p, box, 'spinbutton', 'Players in the squad'), '18')],
      ['the details', (p, box) => button(p, box, 'Next: the details')],
      ['made with no names', (p, box) => button(p, box, 'Make the squad')],
      ...fill([['text:Name', 'Harbour Rovers'], ['text:Ground', 'The Quay'], ['Reputation', '0'], ['Reputation', '100'], ['text:Cash', '5000000'], ['list:Home shirt', 1], ['list:Professional status', 'Amateur']]),
      ['made with too much cash', (p, box) => button(p, box, 'Make the squad')],
      ...fill([['Reputation', '3000'], ['text:Cash', '4000000'], ['Capacity', '300000']]),
      ['made with too large a ground', (p, box) => button(p, box, 'Make the squad')],
      ...fill([['Capacity', '20000'], ['text:Name', 'Juventus']]),
      ['made with a name the game looks for', (p, box) => button(p, box, 'Make the squad')],
      ...fill([['text:Name', 'Harbour Rovers']]),
      ['in German, the details', (p) => say(p, 'de')], ['in English, the details', (p) => say(p, 'en')],
      ['Players, and the details again', async (p, box, phone) => { if (!phone) { await tab(p, box, 'Players'); await tab(p, box, 'Create club'); } }],
      ['back to the style, and the details', async (p, box) => { await p.locator('#editor-form').getByRole('button', { name: '2 Style', exact: true }).click(); await button(p, box, 'Next: the details'); }],
      ['the squad made', (p, box) => button(p, box, 'Make the squad')],
      ['one again', (p, box) => button(p, box, 'Make him again', 2)],
      ['a made player', (p, box) => p.locator('#editor-ownclub .oc-squad-row button').first().click()],
      ['he again', (p) => p.locator('#editor-form').getByRole('button', { name: 'Make him again', exact: true }).click()],
      ['his ability', (p, box) => typed(field(p, box, 'spinbutton', 'Current ability'), '123')],
      ['back to the squad', async (p, box, phone) => { if (phone) await button(p, box, '← Squad'); }],
      ['Players, and the squad again', async (p, box) => { await tab(p, box, 'Players'); await tab(p, box, 'Create club'); }],
      ['in German, the squad', (p) => say(p, 'de')], ['in English, the squad', (p) => say(p, 'en')],
      ['the whole squad again', (p, box) => button(p, box, 'Make the whole squad again')],
      ['the club from the squad', (p, box) => p.locator(box).getByRole('button', { name: '1 Club', exact: true }).locator('visible=true').click()],
      ['the details from there', (p, box) => p.locator('#editor-form').getByRole('button', { name: '3 Details', exact: true }).click()],
      ...fill([['text:Cash', '3000000']]),
      ['the details applied', (p, box) => button(p, box, 'Apply the details')],
      ['Create player', (p, box) => tab(p, box, 'Create player')],
      ...fill([['text:First name', 'Sam'], ['text:Surname', 'Taylor'], ['Current ability', '60'], ['Potential ability', '200']]),
      ['his club', (p) => typed(field(p, '#editor-form', 'combobox', 'Club'), 'Harbour Rovers (Italy)')],
      ['in German, a new one', (p) => say(p, 'de')], ['in English, a new one', (p) => say(p, 'en')],
      ['made', (p, box) => button(p, box, 'Create the player')],
      ['back to those made', async (p, box, phone) => { if (phone) await button(p, box, '← Create player'); }],
      ['one more', (p, box) => button(p, box, 'A new player')],
      ['back to them again', async (p, box, phone) => { if (phone) await button(p, box, '← Create player'); }],
      ['the one made', (p, box) => p.locator(box).getByRole('button', { name: /^Sam Taylor/ }).first().click()],
      ['his potential', (p, box) => typed(field(p, box, 'spinbutton', 'Potential ability'), '199')],
      ['back once more', async (p, box, phone) => { if (phone) await button(p, box, '← Create player'); }],
      ['Create club, he in the squad\'s club', (p, box) => tab(p, box, 'Create club')],
      ['saved', async (p) => { await p.click('#editor-save'); await p.waitForSelector('#editor-save[hidden]', { state: 'attached' }); return written(p, '/user/Databases/Mine'); }],
      ['Create club from its start', (p, box) => tab(p, box, 'Create club')],
      ['Create player from its start', (p, box) => tab(p, box, 'Create player')],
    ],
  },
  hub: {
    box: '#editor', keys: ['shortlist', 'scout-request', 'nationality', 'league-club', 'manager-attributes', 'club-finances', 'own-club', 'player-details', 'attribute-colours', 'season-review',
      'value-for-money', 'scout-export', 'squad-planner', 'injuries-bans'],
    saves: async () => ({ 'Hub 2001-07-29.sav': await withPlayerManager(await fakeSaveGame(['Alessandro', 'Gianluigi', 'Pavel', 'Filippo'].map((first, i) =>
      ({ first, second: ['Del Piero', 'Buffon', 'Nedved', 'Inzaghi'][i], ca: 150 + i, pa: 190 - i, gk: i === 1 ? 20 : 1, born: [1975 + i, 1, 1], club: 0, fill: 10 + i })),
    { managers: [{ first: 'Klaus', second: 'Kastelmann' }, { first: 'Anna', second: 'Testa' }], contracts: true, prefs: true,
      finance: { balance: 59516431, wageBill: 889495, topWage: 65497, thisYear: { 0x08: 19491130, 0x20: 33094379 }, lastYear: { 0x20: 51520409 } } }), 1, 1) }),
    steps: [
      ['opened from Saved games', (p) => fromSaves(p, 'Hub 2001-07-29.sav', 'edit')],
      ['a player', (p, box) => p.locator(box).getByRole('button', { name: /^Gianluigi Buffon/ }).first().click()],                     // on loan in the stand-in save: all six tabs
      ...['Attributes', 'Personality', 'Contract', 'Unhappiness', 'Loan'].map((name) => [`his tab ${name}`, (p, box) => tab(p, box, name)]),
      ['back to the list', async (p, box, phone) => { if (phone) await button(p, box, '← Players'); }],
      ['Scout', (p, box) => tab(p, box, 'Scout')],
      ['Scout, Wonderkids', (p, box) => button(p, box, 'Wonderkids')],
      ['its filters emptied', async (p, box) => { await choice(p, box, 'Age to').fill(''); await choice(p, box, 'Lowest potential ability').fill(''); }],
      ['an attribute of at least 12', async (p, box) => { await choice(p, box, 'An attribute').selectOption('Finishing'); await choice(p, box, 'Lowest value').fill('12'); }],
      ['no attribute, goalkeepers', async (p, box) => { await choice(p, box, 'An attribute').selectOption(''); await choice(p, box, 'Lowest value').fill(''); await choice(p, box, 'Position').selectOption('Goalkeeper'); }],
      ['any position', (p, box) => choice(p, box, 'Position').selectOption('')],
      ['a nationality', (p, box) => choice(p, box, 'Nationality').selectOption({ index: 1 })],
      ['any nationality', (p, box) => choice(p, box, 'Nationality').selectOption('')],
      ['by value for money', (p, box) => choice(p, box, 'Sort by').selectOption({ label: 'Value for money' })],
      ['a value up to', (p, box) => typed(choice(p, box, 'Value up to'), '4000001')],
      ['by potential', (p, box) => choice(p, box, 'Sort by').selectOption({ label: 'Potential' })],
      ['a star', (p, box) => button(p, box, 'Add to the shortlist')],
      ['the scouts asked', (p, box) => button(p, box, 'Ask the scouts to watch him')],
      ['the other manager', (p, box) => choice(p, box, 'Manager').selectOption({ label: 'Anna Testa' })],
      ['a player found', (p, box) => p.locator(box).getByRole('button', { name: /^Alessandro Del Piero/ }).first().click()],
      ['on the shortlist from his form', (p, box) => button(p, box, '+ Shortlist')],
      ['for the first manager', (p, box) => p.locator(box).getByRole('combobox', { name: 'For', exact: true }).selectOption({ label: 'Klaus Kastelmann' })],
      ['his ability changed', async (p, box) => { await typed(p.locator(box).getByRole('spinbutton', { name: 'Current ability', exact: true }), '171'); }],
      ['the player open, in German', (p) => p.evaluate(async () => (await import('/i18n.js')).setLanguage('de', { keep: false }))],
      ['the player open, in English', (p) => p.evaluate(async () => (await import('/i18n.js')).setLanguage('en', { keep: false }))],
      ['back to the Scout', async (p, box, phone) => { if (phone) await button(p, box, '← Players'); }],
      ['the Scout in German', (p) => p.evaluate(async () => (await import('/i18n.js')).setLanguage('de', { keep: false }))],
      ['the Scout in English', (p) => p.evaluate(async () => (await import('/i18n.js')).setLanguage('en', { keep: false }))],
      ['Players, and the Scout again', async (p, box) => { await tab(p, box, 'Players'); await tab(p, box, 'Scout'); }],
      ['Staff', (p, box) => tab(p, box, 'Staff')],
      ['a manager', (p, box) => p.locator(box).getByRole('button', { name: /^Klaus Kastelmann/ }).first().click()],
      ['his new surname', (p, box) => typed(p.locator(box).getByRole('textbox', { name: 'Surname', exact: true }), 'Example')],
      ['no first name', (p, box) => typed(p.locator(box).getByRole('textbox', { name: 'First name', exact: true }), ' ')],
      ...[['Motivating', '7'], ['Motivating', '25'], ['Current ability', '120'], ['Business', '18'], ['World reputation', '4321']].map(([name, value]) =>
        [`${name} ${value}`, (p, box) => typed(p.locator(box).getByRole('spinbutton', { name, exact: true }), value)]),
      ['a formation', (p, box) => list(p, box, 'Preferred formation').selectOption('4-4-2')],
      ['red for the best', (p, box) => list(p, box, 'Colours').selectOption({ label: 'Red for the best' })],
      ...['Details', 'Personality'].map((name) => [`the manager's tab ${name}`, (p, box) => tab(p, box, name)]),
      ['back to the staff', async (p, box, phone) => { if (phone) await button(p, box, '← Staff'); }],
      ['a job', (p, box) => list(p, box, 'Job').selectOption('Player/Manager')],
      ['nobody', (p, box) => p.locator(box).getByRole('searchbox', { name: 'Search staff by name or club' }).fill('zzz')],
      ['a player/manager', async (p, box) => { await p.locator(box).getByRole('searchbox', { name: 'Search staff by name or club' }).fill('juv buff'); await p.locator(box).getByRole('button', { name: /^Gianluigi Buffon/ }).first().click(); }],
      ['his details', (p, box) => tab(p, box, 'Details')],
      ['his nationality', (p, box) => list(p, box, 'Nationality').selectOption('France')],
      ['his caps', (p, box) => typed(p.locator(box).getByRole('spinbutton', { name: 'Caps', exact: true }), '77')],
      ['his value', (p, box) => typed(p.locator(box).getByRole('textbox', { name: 'Transfer value', exact: true }), '1234567')],
      ['not in the first team', (p, box) => p.locator(box).getByRole('checkbox', { name: 'Club first team squad', exact: true }).click()],
      ['his personality', (p, box) => tab(p, box, 'Personality')],
      ['his ambition', (p, box) => typed(p.locator(box).getByRole('spinbutton', { name: 'Ambition', exact: true }), '3')],
      ['a disliked club that is none', (p, box) => typed(p.locator(box).getByPlaceholder('None').last(), 'zzz')],
      ['his contract', (p, box) => tab(p, box, 'Contract')],
      ['his wage', (p, box) => typed(p.locator(box).getByRole('textbox', { name: 'Wage a week', exact: true }), '12345')],
      ['its end', (p, box) => p.locator(box).getByLabel('Contract ends', { exact: true }).fill('2005-06-30')],
      ['his squad status', (p, box) => list(p, box, 'Squad status').selectOption('Backup')],
      ['a clause', (p, box) => p.locator(box).getByRole('checkbox', { name: 'Relegation release clause', exact: true }).click()],
      ['what he is unhappy about', (p, box) => tab(p, box, 'Unhappiness')],
      ['one more', (p, box) => p.locator(box).getByRole('checkbox', { name: 'Is homesick', exact: true }).click()],
      ['in German, he is open', (p) => p.evaluate(async () => (await import('/i18n.js')).setLanguage('de', { keep: false }))],
      ['in English, he is open', (p) => p.evaluate(async () => (await import('/i18n.js')).setLanguage('en', { keep: false }))],
      ['back to the staff again', async (p, box, phone) => { if (phone) await button(p, box, '← Staff'); }],
      ['any job', async (p, box) => { await list(p, box, 'Job').selectOption(''); }],
      ['Players, and Staff again', async (p, box) => { await tab(p, box, 'Players'); await tab(p, box, 'Staff'); }],
      ['Clubs', (p, box) => tab(p, box, 'Clubs')],
      ['Clubs, a search', (p, box) => p.locator(box).getByRole('searchbox', { name: 'Search a club' }).fill('Juv')],
      ['a club', (p, box) => p.locator(box).getByRole('button', { name: /Juventus/ }).first().click()],
      ['a value of the club', (p, box) => typed(p.locator(box).getByRole('spinbutton', { name: 'Reputation', exact: true }), '4321')],
      ['a value over its highest', (p, box) => typed(p.locator(box).getByRole('spinbutton', { name: 'Training facilities', exact: true }), '25')],
      ['money', (p, box) => typed(p.locator(box).getByRole('textbox', { name: 'Bank balance', exact: true }), '-1234567')],
      ['a tick', (p, box) => p.locator(box).getByRole('checkbox', { name: 'Public limited company', exact: true }).click()],
      ['a choice', (p, box) => p.locator(box).getByRole('combobox', { name: 'Bankrupt', exact: true }).selectOption('Receivers in')],
      ['a rival that is no club', (p, box) => typed(p.locator(box).getByPlaceholder('None').last(), 'zzz')],
      ['in German, the club open', (p) => p.evaluate(async () => (await import('/i18n.js')).setLanguage('de', { keep: false }))],
      ['in English again', (p) => p.evaluate(async () => (await import('/i18n.js')).setLanguage('en', { keep: false }))],
      ['back to the clubs', async (p, box, phone) => { if (phone) await button(p, box, '← Clubs'); }],
      ['a club that is not there', (p, box) => p.locator(box).getByRole('searchbox', { name: 'Search a club' }).fill('zzz')],
      ['Players, and the clubs again', async (p, box) => { await tab(p, box, 'Players'); await tab(p, box, 'Clubs'); }],
    ],
  },
};

// In the page: the dialog's visible controls and text in their order. Text is joined per line of the layout's own blocks, a
// control has its role, name, value and state; nothing of ids, classes or the elements around it.
const dump = (box) => {
  const out = [], root = document.querySelector(box);
  if (!root?.open) return ['(closed)'];
  const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden' && Number(getComputedStyle(el).opacity) > 0;
  const tidy = (s) => String(s ?? '').replace(/[\u2060\u200b]/g, '').replace(/\s+/g, ' ').trim();
  let line = [];
  const flush = () => { const s = tidy(line.join('')); if (s) out.push(s); line = []; };
  const label = (el) => { const l = el.labels?.[0]?.cloneNode(true); l?.querySelectorAll('select, input, textarea').forEach((x) => x.remove()); return l?.textContent; };
  const named = (el) => tidy(el.getAttribute('aria-label') ?? (document.getElementById(el.getAttribute('aria-labelledby') ?? '')?.textContent || label(el) || (el.tagName === 'SELECT' ? '' : el.innerText) || el.title || el.placeholder));
  const control = (el) => {
    const role = el.getAttribute('role') ?? { A: 'link', BUTTON: 'button', SELECT: 'choice', TEXTAREA: 'field', CANVAS: 'picture', IMG: 'picture' }[el.tagName] ?? `field ${el.type}`;
    const state = [el.disabled || el.getAttribute('aria-disabled') === 'true' ? 'off' : '', el.checked ? 'checked' : '', ...['selected', 'pressed', 'expanded'].map((s) => (el.getAttribute(`aria-${s}`) === 'true' ? s : ''))].filter(Boolean).join(' ');
    const value = el.tagName === 'SELECT' ? ` = ${tidy(el.selectedOptions[0]?.text)} of [${[...el.options].map((o) => tidy(o.text)).join(' | ')}]` : /^(INPUT|TEXTAREA)$/.test(el.tagName) && !/^(checkbox|radio)$/.test(el.type) ? ` = ${el.value}${el.min || el.max ? ` (${el.min} to ${el.max})` : ''}` : '';
    out.push(`[${role}] ${named(el) || tidy(el.alt)}${value}${state ? ` (${state})` : ''}${el.dataset.tip || el.title ? ` {${tidy(el.dataset.tip || el.title)}}` : ''}`);
  };
  const walk = (el) => {
    for (const n of el.childNodes) {
      if (n.nodeType === 3) { line.push(n.data); continue; }
      if (n.nodeType !== 1 || !shown(n) && getComputedStyle(n).display !== 'contents' || n.getAttribute('aria-hidden') === 'true') continue;
      if (n.matches('button, a[href], input, select, textarea, canvas, img[alt]:not([alt=""]), [role="button"], [role="tab"], [role="menuitem"], [role="img"]')) { flush(); control(n); continue; }
      const block = !/^inline|^contents/.test(getComputedStyle(n).display);
      if (n.tagName === 'BR') { flush(); continue; }
      if (block && n.tagName !== 'TD' && n.tagName !== 'TH') flush(); else line.push(' ');
      walk(n);
      if (block && n.tagName !== 'TD' && n.tagName !== 'TH') flush(); else line.push(' ');
    }
  };
  walk(root);
  flush();
  return out;
};

const w = WINDOWS[window_];
if (!w || !file) { console.error(`usage: screen-dump.mjs <${Object.keys(WINDOWS).join('|')}> <file> [--against] [--only=<state>]`); process.exit(2); }
const site = await startDemoSite({ appDir: join(dirname(fileURLToPath(import.meta.url)), '../app/dist-check'), features: FEATURES.filter((f) => w.keys.includes(f.key)) });
const browser = await chromium.launch(), saves = await w.saves(), LATER = '2099-01-15';
const user = (level) => (level === 'out' ? null : { id: 'acc-1', name: 'Tom', email: 'player@example.com', level, cloud: level !== 'free', since: '2026-12-01T08:00:00.000Z', shown: { tour: true, news: '9999' } });
const OFFER = { price: '$5 a month', free: false, coffee: true, url: 'https://example.com/coffee' };
const states = ['out', 'free', 'squad', 'legend'].flatMap((who) => ['early', 'open'].flatMap((day) => ['laptop', 'phone'].flatMap((device) => ['no game', 'a game'].map((game) => ({ who, day, device, game })))))
  .map((s) => ({ ...s, name: `${s.who}, ${s.day}, ${s.device}, ${s.game}` })).filter((s) => s.name.includes(only));

async function one({ who, day, device, game, name }) {
  const lines = [], phone = device === 'phone', ctx = await browser.newContext(phone ? devices['iPhone 15'] : { viewport: { width: 1280, height: 800 } });
  ctx.setDefaultTimeout(30000);
  const me = { auth: true, offer: OFFER, user: user(who), early: { hidden: [], legend: who === 'legend', features: day === 'early' ? Object.fromEntries(w.keys.map((k) => [k, LATER])) : {} } };
  await ctx.route('**/api/me', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify(me) }));
  await ctx.route('**/api/saves**', (r) => r.fulfill({ contentType: 'application/json', body: '{"saves":[],"used":0}' }));
  if (w.still) await ctx.addInitScript(() => { Math.random = () => 0.5; });
  await ctx.addInitScript((g) => {
    window.__inGame = g;
    try { for (const [k, v] of [['cm0102-tour-seen', '1'], ['cm0102-news-seen', '9999'], ['cm0102-draw-seen', '1']]) localStorage.setItem(k, v); } catch { /* none */ }
  }, game === 'a game');
  try {
    const p = await ctx.newPage();
    p.on('pageerror', (e) => lines.push(`!! ${name}: an error on the page: ${e.message}`));
    p.on('dialog', (d) => { lines.push(`   (asked: ${d.message()})`); d.accept(); });
    await p.goto(site.BASE);
    await p.waitForFunction(() => document.getElementById('go')?.offsetParent || window.__fake);
    if (await p.locator('#go').isVisible().catch(() => false)) await p.click('#go');
    await p.waitForFunction(() => window.__fake && !document.querySelector('.box')?.offsetParent);
    await p.evaluate((all) => { for (const [i, [f, b]] of Object.entries(all).entries()) { window.Module.FS.writeFile(`/user/${f}`, new Uint8Array(b)); window.Module.FS.utime(`/user/${f}`, Date.UTC(2026, 11, 1 + i), Date.UTC(2026, 11, 1 + i)); } }, Object.fromEntries(Object.entries(saves).map(([f, b]) => [f, [...b]])));
    if (w.game) await p.evaluate((all) => { for (const [f, b] of all) window.Module.FS.writeFile(`/game/${f}`, Uint8Array.from(atob(b), (c) => c.charCodeAt(0))); }, Object.entries(w.game()).map(([f, b]) => [f, Buffer.from(b).toString('base64')]));
    let last = '';
    for (const [step, act] of w.steps) {
      p.setDefaultTimeout(lines.length ? 1500 : 30000);
      lines.push(`== ${name}: ${step}`);
      // Found but not pressed in the time is a busy machine, not a control that is missing.
      let more;
      try { more = await act(p, w.box, phone).catch((e) => { if (!/resolved to/.test(e.message)) throw e; p.setDefaultTimeout(20000); return act(p, w.box, phone); }); } catch { lines.push('(not there)'); continue; }
      // Written once it stands still: a save is read, a screen fetched, a picture drawn.
      let now = '', same = 0;
      for (let i = 0; i < 100 && same < 5; i++) {
        await p.waitForTimeout(100);
        const next = (await p.evaluate(dump, w.box)).join('\n');
        same = next === now && !/Reading the/.test(next) && !(await p.locator(`${w.box} [aria-busy]`).count()) ? same + 1 : 0;
        now = next;
      }
      if (typeof more === 'string') lines.push(more);
      lines.push(now === last ? '(as before)' : now);
      last = now;
    }
  } catch (e) { lines.push(`!! ${name}: ${e.message.split('\n')[0]}`); }
  await ctx.close();
  return lines.join('\n');
}

const done = new Array(states.length), queue = states.map((s, i) => [s, i]);
await Promise.all(Array.from({ length: 4 }, async () => { for (let x; (x = queue.shift());) done[x[1]] = await one(x[0]); }));
await browser.close();
await site.close();
const text = `${done.join('\n')}\n`, broken = text.split('\n').filter((l) => l.startsWith('!!'));
for (const l of broken) console.log(l);
if (!against) {
  writeFileSync(file, text);
  console.log(`${states.length} states, ${text.split('\n').length} lines in ${file}`);
  process.exit(broken.length ? 1 : 0);
}
// Compared state by state and step by step: a line more or less does not shift the rest.
const parts = (s) => new Map(s.split(/^(?=== )/m).map((x) => [x.slice(0, x.indexOf('\n')), x.split('\n').slice(1).filter(Boolean)]));
const was = parts(readFileSync(file, 'utf8')), is = parts(text);
let differ = 0;
for (const [step, now] of is) {
  const before = was.get(step) ?? [], gone = [...before], more = [];
  for (const l of now) { const i = gone.indexOf(l); if (i >= 0) gone.splice(i, 1); else more.push(l); }
  const moved = !gone.length && !more.length && before.join('\n') !== now.join('\n');
  if (!gone.length && !more.length && !moved) continue;
  differ++;
  console.log([step, ...gone.map((l) => `  gone: ${l}`), ...more.map((l) => `  new:  ${l}`), ...(moved ? ['  the same lines in another order'] : [])].join('\n'));
}
console.log(differ ? `${differ} of ${is.size} steps differ` : `the same in all ${is.size} steps`);
process.exit(differ || broken.length ? 1 : 0);
