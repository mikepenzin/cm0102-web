// The site's emails (drawmail.js): what each one says, in English (the tables carry the rest).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { signupMail, welcomeMail, cloudEndMail, winnerMail, reminderMail } from '../drawmail.js';

const t = (en, v) => en.replace(/\{(\w+)\}/g, (m, k) => (v && k in v ? String(v[k]) : m));
const tn = (n, f, v = {}) => t(n === 1 ? f.one : f.other, { ...v, n });
const site = 'https://cm0102.app', joinUrl = 'https://buymeacoffee.com/x/membership', contact = 'hello@cm0102.app';

test('the welcome on a first sign-in: the name, free play, the draw, what Membership adds and where to join', () => {
  const m = signupMail(t, { name: 'Mike Penzin', email: 'mike@example.com', site, joinUrl, contact });
  assert.equal(m.subject, 'Welcome to CM 01/02 Web, Mike!');
  for (const s of ['The game is free', 'monthly draw', 'Cloud Saves', 'The full Scout', 'Early access', 'mike@example.com', joinUrl, contact]) {
    assert.ok(m.text.includes(s), `the text: ${s}`);
    assert.ok(m.html.includes(s.replace(/&/g, '&amp;')), `the HTML: ${s}`);
  }
  assert.equal(signupMail(t, { name: '', email: 'x@example.com', site, joinUrl }).subject, 'Welcome to CM 01/02 Web!');
  // Two buttons side by side: the game, and Membership.
  assert.match(m.html, /<a href="https:\/\/cm0102\.app"[^>]*>Open CM 01\/02<\/a><\/td><td[^>]*><\/td><td[^>]*>\s*<a href="https:\/\/buymeacoffee\.com\/x\/membership"[^>]*>Become a member<\/a>/);
});

test('the thank-you to a new member: by level; a Supporter is thanked with no perks', () => {
  const legend = welcomeMail(t, { email: 'm@example.com', level: 'legend', site, contact });
  assert.equal(legend.subject, 'Thank you for becoming a Club Legend');
  assert.match(legend.html, /Early access/);
  const squad = welcomeMail(t, { email: 'm@example.com', level: 'squad', site, contact });
  assert.equal(squad.subject, 'Thank you for becoming a Squad Player');
  assert.doesNotMatch(squad.html, /Early access/, 'Squad Player: Cloud Saves and the Scout, not early access');
  assert.match(squad.html, /Cloud Saves/);
  const supporter = welcomeMail(t, { email: 'm@example.com', level: 'supporter', site });
  assert.equal(supporter.subject, 'Thank you for your support');
  assert.doesNotMatch(supporter.html, /What your level gives/);
});

test('every email: HTML and text, the site\'s name, no placeholder left', () => {
  const all = [
    signupMail(t, { name: 'A B', email: 'a@example.com', site, joinUrl, contact }),
    welcomeMail(t, { email: 'a@example.com', level: 'legend', site, contact }),
    cloudEndMail(t, tn, { email: 'a@example.com', saves: 2, on: '12 January 2027', site, contact, joinUrl }),
    winnerMail(t, { name: 'A', month: 'November 2026', from: '1 December 2026', until: '31 December 2026', site }),
    reminderMail(t, { until: '31 December 2026', keepUntil: '14 January 2027', email: 'a@example.com', joinUrl, site }),
  ];
  for (const m of all) {
    assert.ok(m.subject && m.text && m.html.startsWith('<!doctype html>'), m.subject);
    assert.doesNotMatch(`${m.subject}${m.text}${m.html}`, /\{[a-z]+\}/i, `${m.subject}: a placeholder left`);
    assert.match(m.html, /CM 01\/02 <span/);
  }
});
