// The draw's emails (draw.mjs), in the player's language: t is that language's (draw.mjs, translator). Kept as a page
// file so the translation tables carry its texts (web/README.md, "Languages").
export function winnerMail(t, { name, month, until, site }) {
  return {
    subject: t('You won a month of Club Legend'),
    text: [t('Congratulations, {name}!', { name }),
      t('You won the draw of {month} on CM 01/02 Web: your account has Club Legend until {date}, with early access to new seasons and features, Cloud Saves and the full Scout.', { month, date: until }),
      t('Open {site} and sign in with this Google account to use it.', { site }),
      t('The CM 01/02 Web team')].join('\n\n'),
  };
}
export function reminderMail(t, { until, site }) {
  return {
    subject: t('Your month of Club Legend ends on {date}', { date: until }),
    text: [t('Your month of Club Legend, won in the draw, ends on {date}.', { date: until }),
      t('To keep early access, Cloud Saves and the full Scout, become a member at {site} (Account, Become a member).', { site }),
      t('The CM 01/02 Web team')].join('\n\n'),
  };
}
