// A test of the draw's emails on the running app (web/README.md, "The monthly draw"): the winner's email and the
// reminder, as a real draw sends them, with "[Test]" in the subject, to the address given. On Fly:
//   fly ssh console -C "node web/mailtest.mjs you@example.com [lang] [signup|welcome-squad|welcome-legend|welcome-supporter|goodbye|reminder|reminder-squad|reminder-legend|results|answer]"
// results: the news after a draw to those who asked for it (its stop link a sample that turns nothing off).
// goodbye: the email when a membership ends (cloudend.mjs). reminder-squad, reminder-legend: the reminder to a winner who is a Squad Player, a Club Legend.
import { ANSWER_FROM, createMailer } from './mail.mjs';
import { answerMail, winnerMail, reminderMail, cloudEndMail, welcomeMail, signupMail, resultsMail } from './drawmail.js';

const [to, lang = 'en'] = process.argv.slice(2);
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to ?? '')) { console.log('usage: node web/mailtest.mjs you@example.com [lang]'); process.exit(2); }
const table = lang === 'en' ? {} : (await import(`./i18n-${lang}.js`).catch(() => ({ default: {} }))).default;
const t = (en, vars) => { const s = table[en]; return (typeof s === 'string' && s ? s : en).replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? String(vars[k]) : m)); };
const locale = lang === 'en' ? 'en-GB' : lang;
const from = new Date().toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const until = new Date(Date.now() + 30 * 86400000).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const month = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() - 1, 1)).toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' });
const site = (process.env.CM_PUBLIC_URL ?? 'https://cm0102.app').replace(/\/+$/, '');
const mailer = createMailer({ apiKey: process.env.RESEND_API_KEY || null, from: process.env.CM_MAIL_FROM || 'CM 01/02 Web <draw@cm0102.app>', log: (l) => console.log(l) });
if (!mailer.on) { console.log('RESEND_API_KEY is not set on this machine: nothing sent'); process.exit(1); }
const keepUntil = new Date(Date.now() + 44 * 86400000).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const joinUrl = (process.env.BMC_MEMBERSHIP_URL ?? '').trim() || (process.env.CM_COFFEE_URL ? `${process.env.CM_COFFEE_URL.replace(/\/+$/, '')}/membership` : site);
const tn = (n, forms, vars = {}) => { const e = table[forms.one]; const cat = new Intl.PluralRules(lang).select(n);
  const s = e && typeof e === 'object' ? (e[cat] ?? e.other) : (n === 1 ? forms.one : forms.other); return t(s, { ...vars, n }); };
const contact = /@/.test(process.env.CM_CONTACT ?? '') ? process.env.CM_CONTACT.trim() : '';
const twoWeeks = new Date(Date.now() + 14 * 86400000).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const which = process.argv[4] === 'answer' ? answerMail(t, { on: from, sent: true, said: 'The game stopped after six seasons.', answer: 'It is fixed in the next version.\n\nYour save should go on from there.', helpUrl: `${site}/?help=answers`, stopUrl: `${site}/api/report/mail-off?t=test&l=${lang}`, site: site.replace(/^https?:\/\//, ''), contact })
  : process.argv[4] === 'signup' ? signupMail(t, { name: 'Test Player', email: to, site, joinUrl, contact })
  : /^welcome/.test(process.argv[4] ?? '') ? welcomeMail(t, { email: to, level: process.argv[4].split('-')[1] ?? 'legend', site, contact })
  : process.argv[4] === 'results' ? resultsMail(t, { name: 'Test', winner: 'Ana S.', month: new Date().toLocaleDateString(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }),
    next: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth() + 1, 1)).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }),
    email: to, joinUrl, site, stopUrl: `${site}/?news-off=test` })
  : process.argv[4] === 'goodbye' ? cloudEndMail(t, tn, { email: to, saves: 3, on: twoWeeks, site, contact, joinUrl })
  : process.argv[4] === 'reminder-squad' ? reminderMail(t, { until, keepUntil, own: 'squad', email: to, joinUrl, site })
  : process.argv[4] === 'reminder-legend' ? reminderMail(t, { until, keepUntil, own: 'legend', email: to, joinUrl, site })
  : process.argv[4] === 'reminder' ? reminderMail(t, { until, keepUntil, email: to, joinUrl, site }) : winnerMail(t, { name: 'Test', month, from, until, site });
const ok = await mailer.send({ ...(process.argv[4] === 'answer' ? { from: process.env.CM_ANSWER_FROM || ANSWER_FROM } : {}), to, subject: `[Test] ${which.subject}`, text: which.text, html: which.html, ...(contact ? { replyTo: contact } : {}) });
process.exit(ok ? 0 : 1);
