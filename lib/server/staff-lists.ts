import { database } from './storage';
import type { StaffListState } from '@/lib/staff-lists';
import type { Ticket } from './support';
export type AuditRow={id:string;actor_id:string;actor_email:string;action:string;target_id:string;details:string;created_at:number};
export type StaffTicket=Ticket&{email:string|null};
type WindowResult<T>={items:T[];total:number;page:number;pages:number};
async function listWindow<T>(source:string,where:string,values:string[],order:string,size:number,requested:number):Promise<WindowResult<T>> {
 const db=database(),filtered='SELECT * FROM '+source+(where?' WHERE '+where:''),result=await db.batch([
  db.prepare('SELECT COUNT(*) AS n FROM ('+filtered+')').bind(...values),
  db.prepare('WITH matched AS ('+filtered+') SELECT * FROM matched ORDER BY '+order+' LIMIT '+size+' OFFSET min(?,max(0,CAST(((SELECT COUNT(*) FROM matched)-1)/'+size+' AS INTEGER)))*'+size).bind(...values,requested-1)
 ]);
 const total=(result[0].results[0] as {n:number}).n,pages=Math.max(1,Math.ceil(total/size));
 return {items:result[1].results as T[],total,page:Math.min(requested,pages),pages};
}
export async function activityList(state:StaffListState) {
 // Literal substring search; JSON extraction accepts old invalid/scalar details.
 const json="CASE WHEN json_valid(details) THEN details ELSE '{}' END";
 const where=state.q?"instr(lower(COALESCE(actor_email,'')||char(10)||COALESCE(action,'')||char(10)||COALESCE(target_id,'')||char(10)||COALESCE(json_extract("+json+",'$.title'),'')||char(10)||COALESCE(json_extract("+json+",'$.name'),'')||char(10)||COALESCE(json_extract("+json+",'$.email'),'')),lower(?))>0":'';
 return listWindow<AuditRow>('audit_events',where,state.q?[state.q]:[],'created_at DESC,id DESC',30,state.page);
}
export async function supportList(state:StaffListState) {
 const clauses:string[]=[],values:string[]=[];
 if(state.status){clauses.push('status=?');values.push(state.status);}
 if(state.q){clauses.push("instr(lower(COALESCE(subject,'')||char(10)||COALESCE(message,'')||char(10)||COALESCE(email,'')||char(10)||COALESCE(category,'')||char(10)||id),lower(?))>0");values.push(state.q);}
 return listWindow<StaffTicket>('(SELECT t.*,m.email FROM support_tickets t LEFT JOIN members m ON m.user_id=t.user_id)',clauses.join(' AND '),values,'updated_at DESC,id DESC',25,state.page);
}
