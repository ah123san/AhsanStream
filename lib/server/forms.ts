import { HttpError, responseError } from './authorization';
export function formSuccess(request:Request,path:string,details:Record<string,unknown>={}){
 if(request.headers.get('accept')?.includes('application/json'))return Response.json({redirect:path,...details},{headers:{'Cache-Control':'no-store'}});
 return new Response(null,{status:303,headers:{Location:path}});
}
export function formError(request:Request,error:unknown,returnPath?:string,options:{heading?:string;guidance?:string}={}){
 const response=responseError(error);
 if(request.headers.get('accept')?.includes('application/json'))return response;
 const backPath=returnPath||(new URL(request.url).pathname==='/api/admin/members'?'/admin/users':new URL(request.url).pathname==='/api/admin/backups'?'/admin/backups':new URL(request.url).pathname==='/api/admin/recovery'?'/admin/recovery':new URL(request.url).pathname==='/api/admin/support'?'/admin/support':new URL(request.url).pathname.startsWith('/api/admin/')?'/admin':new URL(request.url).pathname==='/api/account/profile'?'/profile':new URL(request.url).pathname==='/api/support'?'/support':'/settings');
 const message=error instanceof HttpError?error.message:'Storage is temporarily unavailable. Please retry.';
 const escape=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!)),escaped=escape(message),heading=escape(options.heading||'Could not save'),guidance=escape(options.guidance||'Use your browser’s Back button to return to your form and correct it.');
 return new Response(`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/form-error.css"><title>${heading} · Ahsan Stream</title><main><h1>${heading}</h1><p>${escaped}</p><p>${guidance}</p><a href="${backPath.replace(/&/g,'&amp;').replace(/"/g,'&quot;')}">Return to website</a></main></html>`,{status:response.status,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});
}
