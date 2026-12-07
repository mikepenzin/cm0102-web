// The Club Legends preview on the page (web/deploy/README.md, "Preview"; the server's part is preview.mjs): a second
// site runs the next release of the Bosman Edition for Club Legends and admins before everyone gets it. features.js
// 'preview', the Club Legends' for good (early.js legendState): it never opens to everyone.
//
// - The main site, while a preview runs (/api/me preview: { url, game, since }): Settings, Account offers a Club Legend
//   Open the preview (with the Early access badge); everyone else sees the locked line in its place.
// - The preview site, for a player who is no Club Legend (files.json answers 403 { preview: true }): one box in place of
//   the game, with Sign in and the way back to the main site.
import { t } from './i18n.js';
import { badgeHtml, legendState } from './early.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const safeUrl = (u) => (/^https:\/\/[^\s"'<>]+$/.test(String(u ?? '')) ? u : null);

// The Account tab's part (#account-preview): '' while no preview runs.
export function previewOfferHtml(me) {
  const p = me?.preview, url = safeUrl(p?.url);
  if (!url || !p.game) return '';
  if (legendState(me) === 'early') {
    return `<div class="preview-offer" data-preview="early"><p class="small">${esc(t('Club Legends play the next update first: {release}, on the preview. Your saves made there come back here when everyone gets it.', { release: p.game }))} ${badgeHtml()}</p>
      <div class="row"><a class="button primary" id="preview-open" href="${esc(url)}" target="_blank" rel="noopener">${esc(t('Open the preview'))}</a></div></div>`;
  }
  const links = [me?.user ? '' : `<button class="small" data-early-signin>${esc(t('Sign in'))}</button>`,
    me?.offer?.url ? `<a class="early-join" href="${esc(me.offer.url)}" target="_blank" rel="noopener">${esc(t('Become a Club Legend'))}</a>` : ''].filter(Boolean).join(' ');
  return `<div class="early-locked small" data-preview="locked">${esc(t('Club Legends play the next update ({release}) first, on the preview.', { release: p.game }))}${links ? ` <span class="early-links">${links}</span>` : ''}</div>`;
}

// The preview site's box for a player it is not for (files.json's 403 answer: { for, signedIn, main }). for: 'admins'
// while the preview is the owner's beta (a preview of the main site's own release, preview.mjs audience).
export function previewGateHtml(answer) {
  const main = safeUrl(answer?.main) ?? 'https://cm0102.app';
  const admins = answer?.for === 'admins';
  const head = admins ? t('This is a test version of the site, for admins only.') : t('This is the preview of the next update, for Club Legends.');
  const line = admins
    ? (answer?.signedIn ? t('Your account is not an admin. Everyone gets these changes on the main site once they are ready.') : t('Sign in with an admin account.'))
    : (answer?.signedIn ? t('Your account is not a Club Legend. Everyone gets the update on the main site soon.')
      : t('Sign in with the Google account of your Club Legend membership.'));
  return `<div class="preview-gate" data-preview="gate"><p><b>${esc(head)}</b></p>
    <p class="small">${esc(line)}</p>
    <div class="row">${answer?.signedIn ? '' : `<button class="primary" id="preview-signin">${esc(t('Sign in'))}</button>`}
      <a class="button" id="preview-main" href="${esc(main)}">${esc(t('Back to the main site'))}</a></div></div>`;
}
