import { contentActions } from './admin-content.mjs';
import { REPORT_STATES, MAX_ANSWER } from './stats.mjs';
import { z } from 'zod';

export const accountId=z.string().regex(/^g:[\w-]{1,64}$/);
function found(value){
  if(!value)throw Object.assign(Error('missing target'),{status:404});
  return value;
}
export function actions(api,upload){
  const reportKey=z.string().regex(/^reports\/\d{4}-\d{2}-\d{2}\/\d+-[a-z0-9]+\.json$/);
  const reports=async keys=>{const rows=(await api("errors")).reports;return keys.map(k=>found(rows.find(r=>r.key===k)));};
  async function account(a){
    const p=found((await api('stats')).people.find(p=>p.id===a.id));
    return {id:p.id,email:p.email,plan:p.plan};
  }
  return {
    ...contentActions(api,upload),
    gift:{
      schema:{id:accountId,level:z.enum(['squad','legend']).nullable()},
      effect:'Set or revoke a gifted level. Paid membership remains in effect.',
      current:account, apply:a=>api('cloud','POST',a)
    },
    link_member:{
      schema:{id:accountId,member:z.string().regex(/^[0-9a-f]{64}$/).nullable()},
      effect:'Link a paid membership by key or unlink with null. The billing record is unchanged.',
      current:async a=>{const rows=(await api('members')).members;return {account:await account(a),
        existing:rows.find(m=>m.linkedTo===a.id)??null,requested:a.member?found(rows.find(m=>m.key===a.member)):null};},
      apply:a=>api('member-link','POST',a)
    },
    restore:{
      schema:{sub:z.string().regex(/^[\w-]{1,40}$/),at:z.string().regex(/^\d{4}-\d\d-\d\dT\d\d-\d\d-\d\d-\d{3}Z$/)},
      effect:'Restore this backup. Existing files stay untouched. Successfully restored files leave the backup.',
      current:async a=>found((await api('backups?sub='+a.sub)).backups.find(b=>b.at===a.at)),
      apply:a=>api('backups','POST',a)
    },
    set_states:{
      schema:{keys:z.array(reportKey).min(1).max(100),state:z.enum(REPORT_STATES)},
      effect:'Change the listed reports only. Review saved and failed keys before retrying.',
      current:a=>reports([...new Set(a.keys)]),
      apply:a=>api('errors','PUT',{keys:[...new Set(a.keys)],state:a.state})
    },
    answer:{
      schema:{key:reportKey,text:z.string().max(MAX_ANSWER)},
      effect:'Send or edit a player-visible answer. Empty text removes it.',
      current:async a=>(await reports([a.key]))[0],apply:a=>api('report-answer','PUT',a)
    },
  };
}
