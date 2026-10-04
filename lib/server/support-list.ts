import { database } from './storage';
import { HttpError } from './authorization';
import { readSupportList, supportListPageSize, type SupportListState } from '@/lib/support-list';
import type { Ticket } from './support';

export type ViewerTicket = Pick<Ticket, 'id' | 'category' | 'subject' | 'status' | 'updated_at'>;

export function supportApiState(query: URLSearchParams): SupportListState | undefined {
 if (!['q','status','page'].some(key => query.has(key))) return;
 for (const key of ['q','status','page']) if (query.getAll(key).length > 1) throw new HttpError('Use each support filter once.');
 const q=query.get('q') || '', status=query.get('status') || '', page=query.get('page');
 if (q.length > 200 || !['','open','in_progress','resolved'].includes(status) || page !== null && (!/^[1-9]\d{0,4}$/.test(page) || Number(page) > 10000)) throw new HttpError('Use a valid request status, search up to 200 characters and page between 1 and 10000.');
 return readSupportList(Object.fromEntries(query));
}

export async function viewerSupportList(userId: string, state: SupportListState) {
 const db=database(), clauses: string[]=[], values: string[]=[];
 if (state.status) { clauses.push('status=?'); values.push(state.status); }
 if (state.q) { clauses.push("instr(lower(subject||char(10)||message||char(10)||category||char(10)||id),lower(?))>0"); values.push(state.q); }
 const prefix='WITH own AS (SELECT id,category,subject,message,status,updated_at FROM support_tickets WHERE user_id=?),matched AS (SELECT * FROM own WHERE '+(clauses.join(' AND ')||'1')+') ';
 const result=await db.batch([
  db.prepare(prefix+'SELECT COUNT(*) AS total,(SELECT COUNT(*) FROM own) AS own_total FROM matched').bind(userId,...values),
  db.prepare(prefix+'SELECT id,category,subject,status,updated_at FROM matched ORDER BY updated_at DESC,id DESC LIMIT '+supportListPageSize+' OFFSET (SELECT (MIN(?,MAX(1,(COUNT(*)+'+(supportListPageSize-1)+')/'+supportListPageSize+'))-1)*'+supportListPageSize+' FROM matched)').bind(userId,...values,state.page)
 ]);
 const counts=result[0].results[0] as {total:number;own_total:number},total=Number(counts.total),pages=Math.max(1,Math.ceil(total/supportListPageSize));
 return {items:result[1].results as ViewerTicket[],total,ownTotal:Number(counts.own_total),page:Math.min(state.page,pages),pages};
}
