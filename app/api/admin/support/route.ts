import { adminRequest,HttpError,textValue } from '@/lib/server/authorization';
import { database,row,now } from '@/lib/server/storage';
import { auditStatement } from '@/lib/server/audit';
import { formSuccess,formError } from '@/lib/server/forms';
import type { Ticket } from '@/lib/server/support';
import { required } from '@/lib/server/validation';
export async function POST(request:Request){try{
 const user=await adminRequest(request,'support'),form=await request.formData(),id=required(form,'ticket_id',80),status=textValue(form,'status'),message=textValue(form,'message',2000),ticket=await row<Ticket>('SELECT * FROM support_tickets WHERE id=?',id);
 if(!ticket)throw new HttpError('Support request not found.',404);
 if(!['open','in_progress','resolved'].includes(status))throw new HttpError('Choose a valid request status.');
 if(message&&message.length<5)throw new HttpError('Please write a complete reply.');
 const statements=[database().prepare('UPDATE support_tickets SET status=?,updated_at=? WHERE id=?').bind(status,now(),id),auditStatement(user,'support.update',id,{from:ticket.status,to:status,replied:!!message})];
 if(message){const count=await row<{n:number}>('SELECT COUNT(*) AS n FROM support_messages WHERE ticket_id=?',id);if((count?.n||0)>=100)throw new HttpError('This conversation has reached its reply limit.',429);statements.push(database().prepare('INSERT INTO support_messages (id,ticket_id,user_id,message,staff,created_at) VALUES (?,?,?,?,1,?)').bind(crypto.randomUUID(),id,user.userId,message,now()));}
 await database().batch(statements);return formSuccess(request,`/admin/support/${id}?notice=saved`);
}catch(error){return formError(request,error)}}
