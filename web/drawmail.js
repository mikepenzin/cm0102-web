// The draw's emails (draw.mjs), in the player's language: t is that language's (draw.mjs, translator). Kept as a page
// file so the translation tables carry its texts (web/README.md, "Languages"). Each email is HTML (a card: the site's
// name, an emblem, a heading, the text, a button; tables and inline styles, as mail apps need them) with its plain
// text beside it, for the apps that show no HTML.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const C = { page: '#0b0d10', card: '#151a20', line: '#29313b', text: '#e8ebef', muted: '#97a2af', accent: '#35b673', gold: '#f2c14e' };
const FONT = 'font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Helvetica,Arial,sans-serif;';

// { emblem, title, lead, paras: [text], box: { title, text }, perks: [{ title, text }], button: { label, href }, note, sign, footer }
export function card({ emblem, title, lead, paras = [], box = null, perks = [], perksTitle = '', cta = '', button, note, sign, footer, preheader }) {
  const p = (s, style = '') => `<p style="margin:0 0 14px;${FONT}font-size:15px;line-height:1.6;color:${C.muted};${style}">${esc(s)}</p>`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark light"><title>${esc(title)}</title></head>
<body style="margin:0;padding:0;background:${C.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(preheader ?? lead ?? '')}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.page};"><tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
    <tr><td style="padding:0 4px 14px;${FONT}font-size:14px;font-weight:700;letter-spacing:.04em;color:${C.text};">CM 01/02 <span style="color:${C.accent};">Web</span></td></tr>
    <tr><td style="background:${C.card};border:1px solid ${C.line};border-radius:16px;padding:36px 32px 28px;">
      <div style="height:4px;width:56px;background:${C.accent};border-radius:2px;margin:0 0 24px;"></div>
      <div style="${FONT}font-size:44px;line-height:1;margin:0 0 16px;">${emblem}</div>
      <h1 style="margin:0 0 10px;${FONT}font-size:26px;line-height:1.25;font-weight:700;color:${C.text};">${esc(title)}</h1>
      ${lead ? `<p style="margin:0 0 18px;${FONT}font-size:17px;line-height:1.5;font-weight:600;color:${C.gold};">${esc(lead)}</p>` : ''}
      ${paras.map((s) => p(s)).join('')}
      ${box ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:4px 0 22px;"><tr><td style="background:#1b2a22;border:1px solid ${C.accent};border-radius:12px;padding:14px 16px;">
        <div style="${FONT}font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:${C.accent};margin:0 0 4px;">${esc(box.title)}</div>
        <div style="${FONT}font-size:16px;line-height:1.5;font-weight:600;color:${C.text};">${esc(box.text)}</div>
        ${box.sub ? `<div style="${FONT}font-size:13px;line-height:1.5;color:${C.muted};margin-top:4px;">${esc(box.sub)}</div>` : ''}</td></tr></table>` : ''}
      ${perks.length ? `${perksTitle ? `<div style="${FONT}font-size:12px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:${C.muted};margin:0 0 8px;">${esc(perksTitle)}</div>` : ''}
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 22px;">${perks.map((k) => `<tr><td valign="top" style="padding:6px 12px 6px 0;${FONT}font-size:16px;color:${C.accent};">✓</td>
        <td style="padding:6px 0;"><div style="${FONT}font-size:15px;font-weight:600;color:${C.text};">${esc(k.title)}</div><div style="${FONT}font-size:14px;line-height:1.5;color:${C.muted};">${esc(k.text)}</div></td></tr>`).join('')}</table>` : ''}
      ${cta ? p(cta, `color:${C.text};`) : ''}
      ${button ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:6px 0 22px;"><tr><td style="background:${C.accent};border-radius:10px;">
        <a href="${esc(button.href)}" style="display:inline-block;padding:13px 26px;${FONT}font-size:16px;font-weight:700;color:#06140c;text-decoration:none;border-radius:10px;">${esc(button.label)}</a></td></tr></table>` : ''}
      ${note ? p(note, 'font-size:13px;') : ''}
      ${sign ? `<p style="margin:18px 0 0;${FONT}font-size:15px;color:${C.text};">${esc(sign)}</p>` : ''}
    </td></tr>
    <tr><td style="padding:16px 8px 0;${FONT}font-size:12px;line-height:1.5;color:${C.muted};text-align:center;">${esc(footer)}</td></tr>
  </table>
</td></tr></table></body></html>`;
}

// What Club Legend gives, each with what it means for the player.
const perksOf = (t) => [
  { title: t('Early access'), text: t('New seasons, databases and features before everyone else.') },
  { title: t('Cloud Saves'), text: t('Your saved games on every device, backed up after each save.') },
  { title: t('The full Scout'), text: t('Search every player of your career by attributes, age and potential, with every match shown.') },
];
const perksText = (t) => perksOf(t).map((k) => `- ${k.title}: ${k.text}`).join('\n');

export function winnerMail(t, { name, month, from, until, site }) {
  const title = t('You won a month of Club Legend');
  const lead = t('Congratulations, {name}!', { name });
  const body = t('You won the draw of {month} on CM 01/02 Web: your account has Club Legend until {date}, with early access to new seasons and features, Cloud Saves and the full Scout.', { month, date: until });
  const box = { title: t('Your prize'), text: t('Club Legend from {from} to {date} (30 days)', { from, date: until }),
    sub: t('It is on your account already, and ends by itself: nothing to cancel, nothing to pay.') };
  const how = t('Open {site} and sign in with this Google account to use it.', { site });
  const sign = t('The CM 01/02 Web team'), footer = t('You get this email because you joined the monthly draw on {site}.', { site });
  return {
    subject: title,
    text: [lead, body, `${box.title}: ${box.text}. ${box.sub}`, `${t('What Club Legend gives')}:\n${perksText(t)}`, how, sign].join('\n\n'),
    html: card({ emblem: '🏆', title, lead, paras: [body], box, perks: perksOf(t), perksTitle: t('What Club Legend gives'),
      button: { label: t('Open CM 01/02'), href: site }, note: how, sign, footer, preheader: box.text }),
  };
}
// surely: the cloud saves are deleted on keepUntil (the draw's two weeks); else they may be (the terms' 12 months).
export function reminderMail(t, { until, keepUntil, surely = true, email, joinUrl, site }) {
  const title = t('Your month of Club Legend ends on {date}', { date: until });
  const body = t('Your month of Club Legend, won in the draw, ends on {date}.', { date: until });
  const box = { title: t('After {date}', { date: until }),
    text: surely ? t('Your cloud saves stay in the cloud until {date}; then they are deleted for good.', { date: keepUntil })
      : t('Your cloud saves stay in the cloud until {date}; after that they may be deleted for good.', { date: keepUntil }),
    sub: t('The saves in your browsers stay, and the Scout shows the first 3 players again.') };
  const keep = t('To keep it all, become a Club Legend on Buy Me a Coffee with this account\'s email, {email}: your level turns on by itself, and your cloud saves stay.', { email });
  const sign = t('The CM 01/02 Web team'), footer = t('You get this email because you joined the monthly draw on {site}.', { site });
  return {
    subject: title,
    text: [body, `${box.title}: ${box.text} ${box.sub}`, `${t('What Club Legend gives')}:\n${perksText(t)}`, `${keep}\n${joinUrl}`, sign].join('\n\n'),
    html: card({ emblem: '⏳', title, paras: [body], box, perks: perksOf(t), perksTitle: t('What Club Legend gives'), cta: keep,
      button: { label: t('Become a Club Legend'), href: joinUrl }, sign, footer, preheader: body }),
  };
}

// When Cloud Saves end (cloudend.mjs; the terms): the notice of the rule before it starts, and the email to an account
// whose Cloud Saves ended, with the day its cloud saves go. tn: the language's counts.
export function cloudNoticeMail(t, { from, site }) {
  const title = t('A change to Cloud Saves');
  const rule = t('From {date}, when Cloud Saves end on an account, its cloud saves are kept for two weeks, then deleted for good.', { date: from });
  const how = t('We email you when it happens, with the day they go. Joining again within the two weeks keeps them. The saves in your browsers are never touched.');
  const runs = t('Nothing changes while your membership runs.');
  const sign = t('The CM 01/02 Web team'), footer = t('You get this email because your account on {site} has cloud saves.', { site });
  return {
    subject: title,
    text: [rule, how, runs, `${t('Read the terms')}: ${site}/terms`, sign].join('\n\n'),
    html: card({ emblem: '☁️', title, paras: [rule, how, runs], button: { label: t('Read the terms'), href: `${site}/terms` }, sign, footer, preheader: rule }),
  };
}
export function cloudEndMail(t, tn, { email, saves, on, site, joinUrl }) {
  const title = t('Your cloud saves will be deleted on {date}', { date: on });
  const body = t('Cloud Saves have ended on your account, {email}.', { email });
  const box = { title: t('Deleted on {date}', { date: on }),
    text: tn(saves, { one: '{n} save in the cloud', other: '{n} saves in the cloud' }),
    sub: t('The saves in your browsers stay. Download any cloud save you want to keep in Saved games, or join again before then.') };
  const keep = t('Join on Buy Me a Coffee with this account\'s email, {email}: Cloud Saves turn on by themselves, and your cloud saves stay.', { email });
  const sign = t('The CM 01/02 Web team'), footer = t('You get this email because your account on {site} has cloud saves.', { site });
  return {
    subject: title,
    text: [body, `${box.title}: ${box.text}. ${box.sub}`, `${keep}\n${joinUrl}`, sign].join('\n\n'),
    html: card({ emblem: '☁️', title, paras: [body], box, cta: keep, button: { label: t('Join again'), href: joinUrl }, sign, footer, preheader: box.sub }),
  };
}
