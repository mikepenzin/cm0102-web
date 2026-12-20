import { z } from 'zod';

export const accountId=z.string().regex(/^g:[\w-]{1,64}$/);
function found(value){
  if(!value)throw Object.assign(Error('missing target'),{status:404});
  return value;
}
export function actions(api){
  async function account(a){
    const p=found((await api('stats')).people.find(p=>p.id===a.id));
    return {id:p.id,email:p.email,plan:p.plan};
  }
  return {
    gift:{
      schema:{id:accountId,level:z.enum(['squad','legend']).nullable()},
      effect:'Set or revoke a gifted level. Paid membership remains in effect.',
      current:account, apply:a=>api('cloud','POST',a)
    },
  };
}
