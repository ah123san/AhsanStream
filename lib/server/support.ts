export const categories=['playback','account','suggestion','other'] as const;
export const SUPPORT_REPLY_LIMIT=100;
export type Ticket={id:string;user_id:string;category:string;subject:string;message:string;title_id:string|null;episode_id:string|null;status:string;created_at:number;updated_at:number};
export type SupportMessage={id:string;ticket_id:string;user_id:string;message:string;staff:number;created_at:number};
export const statusLabel=(status:string,ur=false)=>status==='resolved'?(ur?'Hal ho gaya':'Resolved'):status==='in_progress'?(ur?'Dekha ja raha hai':'In progress'):(ur?'Khula hua':'Open');
