// The card of the saves that the browser's storage did not take (loader.js drawNotKept; web/README.md, "The version before
// stays"): why, a Download for each, and whether the version before it, or the cloud, still has the save.

// Why a write failed: 'full' (the disk, or the browser's room for the site), 'refused' (the browser keeps no data for
// the site: a setting, some private windows) or 'other'. Firefox names a full disk QuotaExceededError too, Chromium that or
// (its connection closing on it) FILE_ERROR_NO_SPACE. Safari's error on a full disk names nothing ("Unable to store record in
// object store", "Error preparing Blob/File data …"), nor does Chromium's for a Blob ("Failed to write blobs (IOError)"):
// 'other'; for the cloud's download saves.js outOfRoom asks further.
export function whyNot(e) {
  let s = '';
  for (let x = e, i = 0; x && i < 5; x = x.cause, i++) s += `${x.name ?? ''} ${x.message ?? x} `;     // an error may be the cause of another
  if (/quota|disk is full|not enough space|NO_(DEVICE_)?SPACE/i.test(s)) return 'full';
  if (/denied|SecurityError|Unsupported environment|insecure|not allowed/i.test(s)) return 'refused';
  return 'other';
}

// The reason and a line with Download for each save. t: the page's translation; esc: escapes HTML.
const WHY = {
  full: { key: 'The disk, or the room the browser gives this site, is full.' },
  refused: { key: 'The browser refuses to keep data for this site: a setting that blocks it, or a private window.' },
  other: { key: 'The browser\'s storage did not take it.' },
};
export function keptHtml(rows, { t, esc }) {
  const why = ['refused', 'full', 'other'].find((w) => rows.some((r) => r.why === w)) ?? 'other';
  const lost = rows.some((r) => !r.cloud);
  return `<p><b>${esc(t('NOT saved in this browser'))}</b> ${esc(t(WHY[why].key))}${
    lost ? ` ${esc(t('Download the save now: it is only in this tab, and is lost when the tab closes or loads again.'))}` : ''}</p>
    <ul class="notkept-list">${rows.map((r) => `<li><span class="notkept-name"><span data-raw>${esc(r.name)}</span>${r.cloud === null ? ''
    : ` <span class="small">${esc(r.cloud ? t('In Cloud Saves: it comes back at the next start.') : t('Not in Cloud Saves yet.'))}</span>`}${
      r.older ? ` <span class="small">${esc(t('The version before it is still in this browser.'))}</span>` : ''}</span>
      <button${r.cloud ? '' : ' class="primary"'} data-notkept-download="${esc(r.name)}">${esc(t('Download'))}</button></li>`).join('')}</ul>`;
}
