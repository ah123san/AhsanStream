import source from 'hls.js/dist/hls.min.js?raw';
export function GET(){return new Response(source,{headers:{'Content-Type':'text/javascript; charset=utf-8','Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}});}
