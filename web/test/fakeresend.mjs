// Resend as its docs say it (resend.com/docs: rate-limit, errors, idempotency-keys), for the tests: no email goes out.
export function fakeResend({ now, day = 100, month = 3000, headers = true, keepsFailed = false } = {}) {
  const r = { taken: [], asked: 0, used: 0, monthUsed: 0, at: '', down: null, keys: new Map(), requests: [] };
  const answer = (status, body, h = {}) => ({ ok: status < 300, status, headers: new Headers(h), text: async () => JSON.stringify(body), json: async () => body });
  r.fetch = async (url, { headers: sent, body } = {}) => {
    await null;
    const today = new Date(now()).toISOString().slice(0, 10);
    if (r.at !== today) { if (r.at.slice(0, 7) !== today.slice(0, 7)) r.monthUsed = 0; r.at = today; r.used = 0; }
    r.asked++;
    const m = JSON.parse(body), key = sent['idempotency-key'];
    r.requests.push({ m, key });
    const figures = () => (headers ? { 'x-resend-daily-quota': String(r.used), 'x-resend-monthly-quota': String(r.monthUsed) } : {});
    if (r.down === 'before' || r.poison?.(m)) throw new Error('connection reset');
    const k = key && r.keys.get(key);
    if (k && now() - k.at < 86400000) return k.body === body ? answer(200, { id: k.id }, { ...figures(), 'idempotent-replayed': 'true' }) : answer(409, { name: 'invalid_idempotent_request' }, figures());
    // down 'error': a 500. keepsFailed: it uses up the key (the docs do not say whether it does).
    if (r.down === 'error') { if (key && keepsFailed) r.keys.set(key, { at: now(), body, id: null }); return answer(500, { name: 'application_error' }); }
    if (r.rate > 0) { r.rate--; return answer(429, { name: 'rate_limit_exceeded' }, { 'retry-after': '1' }); }
    if (r.used >= day) return answer(429, { name: 'daily_quota_exceeded' }, figures());
    if (r.monthUsed >= month) return answer(429, { name: 'monthly_quota_exceeded' }, figures());
    r.used++; r.monthUsed++;
    const id = `e${r.taken.length + 1}`;
    r.taken.push({ id, to: m.to, subject: m.subject, at: now() });
    if (key) r.keys.set(key, { at: now(), body, id });
    if (r.down === 'after') throw new Error('connection reset');
    return answer(200, { id }, figures());
  };
  return r;
}
