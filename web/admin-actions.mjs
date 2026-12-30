import { contentActions } from './admin-content.mjs';
import { REPORT_STATES, MAX_ANSWER } from './stats.mjs';
import { z } from 'zod';

export const accountId = z.string().regex(/^g:[\w-]{1,64}$/);
function found(value) {
  if (!value) throw Object.assign(Error('missing target'), { status: 404 });
  return value;
}
// target: what an approval of the action changes, held while it runs (admin-mcp.mjs hold). Two actions that write the
// same record name the same target.
export function actions(api, upload, progress, now) {
  const reportKey = z.string().regex(/^reports\/\d{4}-\d{2}-\d{2}\/\d+-[a-z0-9]+\.json$/);
  const reports = async (keys) => {
    const rows = (await api('errors')).reports;
    return keys.map((k) => found(rows.find((r) => r.key === k)));
  };
  async function account(a) {
    const p = found((await api('stats')).people.find((p) => p.id === a.id));
    return { id: p.id, email: p.email, plan: p.plan };
  }
  return {
    ...contentActions(api, upload, progress, now),
    gift: {
      target: (a) => ['account ' + a.id],
      schema: { id: accountId, level: z.enum(['squad', 'legend']).nullable() },
      effect: 'Set or revoke a gifted level. Paid membership remains in effect.',
      current: account,
      apply: (a) => api('cloud', 'POST', a),
    },
    link_member: {
      target: (a) => ['account ' + a.id, ...(a.member ? ['member ' + a.member] : [])],
      schema: {
        id: accountId,
        member: z
          .string()
          .regex(/^[0-9a-f]{64}$/)
          .nullable(),
      },
      effect: 'Link a paid membership by key or unlink with null. The billing record is unchanged.',
      current: async (a) => {
        const rows = (await api('members')).members;
        return {
          account: await account(a),
          existing: rows.find((m) => m.linkedTo === a.id) ?? null,
          requested: a.member ? found(rows.find((m) => m.key === a.member)) : null,
        };
      },
      apply: (a) => api('member-link', 'POST', a),
    },
    restore: {
      target: (a) => ['account g:' + a.sub],
      schema: {
        sub: z.string().regex(/^[\w-]{1,40}$/),
        at: z.string().regex(/^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z$/),
      },
      effect: 'Restore this backup. Existing files stay untouched; a replaced save comes back beside the later one, as "… (other device)". Successfully restored files leave the backup.',
      current: async (a) => {
        const { replaced, ...b } = found((await api('backups?sub=' + a.sub)).backups.find((x) => x.at === a.at));
        return { ...b, ...(replaced ? { untrusted: { replaced } } : {}) };           // players write the names (C225)
      },
      apply: (a) => api('backups', 'POST', a),
    },
    set_states: {
      target: () => ['reports'],
      schema: {
        keys: z.array(reportKey).min(1).max(100).optional(),
        cause: z.string().regex(/^[0-9a-f]{16}$/).optional(),
        state: z.enum(REPORT_STATES),
        fixedIn: z.string().regex(/^(live|preview|next|[0-9a-z]{6,12})$/).optional(),
      },
      effect:
        'With keys: change the listed reports only; review saved and failed keys before retrying. With cause (an id of investigate causes, known true): change all its reports and those that come later. fixedIn, with cause and fixed: live or preview (the version that site runs now), next (the next version of the live site), or a release or engine version of investigate versions; a report from a version with the fix then opens the cause again.',
      async current(a) {
        if (Boolean(a.keys) === Boolean(a.cause) || (a.fixedIn && (!a.cause || a.state !== 'fixed')))
          throw Object.assign(Error('keys or cause; fixedIn with a fixed cause only'), { status: 400 });
        if (a.keys) return reports([...new Set(a.keys)]);
        // No counts: a new report between the preview and the approval is no reason to refuse it.
        const { id, kind, known, label, state, history } = found((await api('errors?causes=1')).causes.find((c) => c.id === a.cause));
        if (!known) throw Object.assign(Error('no cause known'), { status: 400 });
        // The label and an engine's name can hold a sender's words (C225).
        return { id, kind, state, history: history.map(({ state, at, by, auto }) => ({ state, at, by, auto })), untrusted: { label } };
      },
      apply: (a) =>
        api('errors', 'PUT', a.keys ? { keys: [...new Set(a.keys)], state: a.state } : { cause: a.cause, state: a.state, ...(a.fixedIn ? { fixedIn: a.fixedIn } : {}) }),
    },
    answer: {
      target: () => ['reports'],
      schema: { key: reportKey, text: z.string().max(MAX_ANSWER) },
      effect: 'Send or edit a player-visible answer. Empty text removes it.',
      current: async (a) => (await reports([a.key]))[0],
      apply: (a) => api('report-answer', 'PUT', a),
    },
    draw_action: {
      target: () => ['draw'],
      schema: {
        action: z.enum(['pause', 'resume', 'skip', 'unskip', 'draw']),
        month: z
          .string()
          .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
          .optional(),
      },
      effect:
        'Change automatic draw scheduling or run the pending draw once. Drawing may award 30 days of Club Legend and email the winner.',
      async current({ action, month }) {
        const d = await api('draw');
        const previous = new Date(Date.parse(d.month + '-01T00:00:00Z') - 86400000).toISOString().slice(0, 7);
        const ok =
          action === 'draw'
            ? month === previous &&
              month >= d.first &&
              !d.skip.includes(month) &&
              !d.draws.some((x) => x.month === month)
            : action.endsWith('skip')
              ? month === d.month && d.skip.includes(month) === (action === 'unskip')
              : month === undefined;
        if (!ok) throw Object.assign(Error('ineligible month'), { status: 409 });
        return {
          month: d.month,
          paused: d.paused,
          skip: d.skip,
          mailOn: d.mailOn,
          participants: action === 'draw' ? d.entries.map((e) => e.sub).sort() : undefined,
        };
      },
      apply: (a) => api('draw', 'POST', a),
    },
  };
}
