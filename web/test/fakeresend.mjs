// Resend as its docs say it (resend.com/docs: rate-limit, errors, idempotency-keys, list-emails), for the tests: no email goes out.
export function fakeResend({ now, day = 100, month = 3000, headers = true, sendOnly = false } = {}) {
  const r = { taken: [], asked: 0, used: 0, monthUsed: 0, at: '', down: null, sendOnly, keys: new Map(), requests: [] };
  const answer = (status, body, h = {}) => ({ ok: status < 300, status, headers: new Headers(h), text: async () => JSON.stringify(body), json: async () => body });
  r.fetch = async (url, { method = 'GET', headers: sent, body } = {}) => {
    await null;
    const today = new Date(now()).toISOString().slice(0, 10);
    if (r.at !== today) { if (r.at.slice(0, 7) !== today.slice(0, 7)) r.monthUsed = 0; r.at = today; r.used = 0; }
    if (method === 'GET') {
      if (r.sendOnly) return answer(401, { statusCode: 401, name: 'restricted_api_key', message: 'This API key is restricted to only send emails' });
      const q = new URL(url).searchParams, all = [...r.taken].reverse(), from = q.get('after') ? all.findIndex((e) => e.id === q.get('after')) + 1 : 0, n = Number(q.get('limit') ?? 20);
      return answer(200, { object: 'list', has_more: from + n < all.length, data: all.slice(from, from + n).map((e) => ({ id: e.id, to: e.to, subject: e.subject, last_event: e.last ?? 'delivered',
        created_at: new Date(e.at).toISOString().replace('T', ' ').replace('Z', '000+00') })) });
    }
    r.asked++;
    const m = JSON.parse(body), key = sent['idempotency-key'];
    r.requests.push({ m, key });
    const figures = () => (headers ? { 'x-resend-daily-quota': String(r.used), 'x-resend-monthly-quota': String(r.monthUsed) } : {});
    if (r.down === 'before') throw new Error('connection reset');
    const k = key && r.keys.get(key);
    if (k && now() - k.at < 86400000) return k.body === body ? answer(200, { id: k.id }, { ...figures(), 'idempotent-replayed': 'true' }) : answer(409, { name: 'invalid_idempotent_request' }, figures());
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
