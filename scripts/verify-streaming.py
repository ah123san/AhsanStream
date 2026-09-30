"""Exercise the built Worker locally, including D1/R2. Never use this against a live Site.
Starts and stops its own local Worker in the same network namespace.
"""
import json, pathlib, subprocess, tempfile, time, urllib.request, urllib.error, urllib.parse
ROOT=pathlib.Path(__file__).resolve().parents[1]
BASE='http://127.0.0.1:8788'
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs):return None
HTTP=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
OWNER={'oai-authenticated-user-id':'stream-test-owner','oai-authenticated-user-email':'ahsanhameed451@gmail.com'}
VIEWER={'oai-authenticated-user-id':'stream-test-viewer','oai-authenticated-user-email':'viewer@example.test'}
OTHER={'oai-authenticated-user-id':'stream-test-other','oai-authenticated-user-email':'other@example.test'}
checks=0;titles=[];assets=[]
def request(path,method='GET',body=None,user=None,headers=None):
 h={'Accept':'application/json',**(user or {}),**(headers or {})}
 if method not in ('GET','HEAD'):h.setdefault('Origin',BASE)
 if isinstance(body,dict):body=json.dumps(body).encode();h.setdefault('Content-Type','application/json')
 req=urllib.request.Request(BASE+path,data=body,headers=h,method=method)
 try:response=HTTP.open(req,timeout=45)
 except urllib.error.HTTPError as e:response=e
 with response:
  result=response.status,response.headers,response.read()
 if result[0]==503 and result[2].startswith(b'Your worker restarted mid-request'):
  print('Retrying a local Worker transport restart.',flush=True);time.sleep(.5)
  try:response=HTTP.open(req,timeout=45)
  except urllib.error.HTTPError as e:response=e
  with response:result=response.status,response.headers,response.read()
 return result
def expect(result,status,contains=None):
 global checks
 code,headers,body=result
 body=body.replace(b'<!-- -->',b'')
 assert code==status,f'Expected {status}, got {code}: {body[:500]!r}'
 if contains is not None:assert contains.encode() in body,f'Missing {contains!r}: {body[:350]!r}'
 checks+=1;return headers,body
def form(path,data,user=OWNER,native=False):return request(path,'POST',urllib.parse.urlencode(data).encode(),user,{'Content-Type':'application/x-www-form-urlencoded','Accept':'text/html' if native else 'application/json'})
def save_title(data):
 _,body=expect(form('/api/admin/catalog',data),200);ident=json.loads(body)['redirect'].split('/')[2].split('?')[0]
 if ident not in titles:titles.append(ident)
 return ident
def start_upload(content,name,kind,content_type):
 _,body=expect(request('/api/admin/upload','POST',{'action':'start','name':name,'kind':kind,'size':len(content),'contentType':content_type},OWNER),201)
 data=json.loads(body);assets.append(data['id']);return data
def upload(content,name,kind,content_type):
 data=start_upload(content,name,kind,content_type);ident,chunk=data['id'],data['chunkSize']
 expect(request('/api/admin/upload','POST',{'action':'complete','id':ident},OWNER),400,'missing')
 for offset in range(0,len(content),chunk):
  part=offset//chunk+1;payload=content[offset:offset+chunk]
  expect(request(f'/api/admin/upload?id={ident}&part={part}','PUT',payload,OWNER,{'Content-Type':'application/octet-stream'}),200)
 expect(request('/api/admin/upload','POST',{'action':'complete','id':ident},OWNER),200)
 expect(request('/api/admin/upload','POST',{'action':'complete','id':ident},OWNER),200)
 return ident
log=tempfile.TemporaryFile()
worker=subprocess.Popen(['node','--import','./scripts/sites-env.mjs','./node_modules/wrangler/bin/wrangler.js','dev','--config','dist/server/wrangler.json','--local','--persist-to','.wrangler/state','--ip','127.0.0.1','--port','8788','--inspector-port','0','--log-level','error'],cwd=ROOT,stdout=log,stderr=subprocess.STDOUT)
try:
 for _ in range(150):
  try:
   if request('/')[0]==200:break
  except urllib.error.URLError:pass
  time.sleep(.2)
 else:raise AssertionError('Local Worker did not become ready')
 expect(request('/'),200,'Explore the collection')
 expect(request('/?type=movie'),200,'Movies')
 expect(request('/?q=bunny'),200,'Big Buck Bunny')
 expect(request('/admin',user=OWNER),200,'Add movie')
 expect(request('/admin',user=VIEWER),404)
 expect(request('/admin'),307)
 expect(request('/api/admin/upload','POST',{'action':'start'}),401)
 expect(request('/api/admin/upload','POST',{'action':'start'},VIEWER),403)
 expect(request('/api/admin/upload','POST',{'action':'start'},OWNER,{'Origin':'https://outside.example'}),403)
 expect(request('/api/admin/upload','POST',{'action':'start','name':'x.mp4','kind':'video','size':1073741825,'contentType':'video/mp4'},OWNER),413)
 bad=start_upload(b'not a movie','bad.mp4','video','video/mp4')
 expect(request(f"/api/admin/upload?id={bad['id']}&part=1",'PUT',b'not a movie',OWNER),400,'MP4')
 expect(request('/api/admin/upload','POST',{'action':'cancel','id':bad['id']},OWNER),200)
 video=(ROOT/'public/media/sintel-trailer.mp4').read_bytes()
 vid=upload(video,'local-trailer.mp4','video','video/mp4')
 multi=upload(video+b'\0'*(9*1024*1024-len(video)),'multipart-fixture.mp4','video','video/mp4')
 poster=upload((ROOT/'public/images/sintel.jpg').read_bytes(),'poster.png','poster','image/png')
 subtitle=upload(b'WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nTest subtitle\n','sample.vtt','subtitle','text/vtt')
 movie={'title':'Integration Movie','type':'movie','year':2026,'description':'Local streaming integration fixture.','genres':'Drama, Romance','language':'Urdu','duration':'52 sec','creator':'Test studio','status':'draft','video_asset':vid,'poster_asset':poster,'subtitle_asset':subtitle,'subtitle_language':'ur'}
 ident=save_title(movie);movie['id']=ident
 expect(request('/title/'+ident),404)
 expect(request('/assets/'+vid),404)
 expect(request('/assets/'+vid,user=OWNER,headers={'Range':'bytes=0-31'}),206)
 expect(request('/assets/'+vid,user=VIEWER),404)
 expect(request('/admin/'+ident,user=OWNER),200,'Integration Movie')
 movie['status']='published';save_title(movie)
 expect(request('/?q=Integration&genre=Drama'),200,'Integration Movie')
 expect(request('/title/'+ident),200,'Sign in to save')
 expect(request('/watch/'+ident,user=OWNER),200,'kind="subtitles"')
 h,b=expect(request('/assets/'+vid,headers={'Range':'bytes=0-31'}),206);assert b==video[:32];assert h['Content-Range']==f'bytes 0-31/{len(video)}';checks+=2
 h,b=expect(request('/assets/'+vid,headers={'Range':'bytes=-25'}),206);assert b==video[-25:];checks+=1
 expect(request('/assets/'+vid,headers={'Range':f'bytes={len(video)}-'}),416)
 expect(request('/assets/'+vid,headers={'Range':'bytes=0-1,3-4'}),416)
 h,_=expect(request('/assets/'+vid,method='HEAD'),200);assert int(h['Content-Length'])==len(video);checks+=1
 expect(request('/assets/'+vid,headers={'If-None-Match':h['ETag']}),304)
 expect(request('/assets/'+vid,headers={'Range':'bytes=0-31','If-Range':'"stale-version"'}),200)
 expect(request('/assets/'+vid,headers={'Range':'bytes=0-31','If-Range':h['ETag']}),206)
 expect(request('/assets/'+subtitle),200,'WEBVTT')
 expect(form('/api/admin/assets',{'id':vid,'confirm':'yes'}),400,'used')
 expect(form('/api/library',{'title_id':ident,'action':'add'},VIEWER),200)
 expect(request('/api/library',user=VIEWER),200,ident)
 _,b=expect(request('/api/library',user=OTHER),200);assert ident not in b.decode();checks+=1
 expect(request('/api/progress','POST',{'titleId':ident,'position':18,'duration':52},VIEWER),200)
 expect(request('/api/progress','POST',{'titleId':ident,'position':-5,'duration':52},VIEWER),400)
 expect(request('/api/progress','POST',{'titleId':ident,'episodeId':'fake','position':2,'duration':52},VIEWER),404)
 expect(request('/library',user=VIEWER),200,'0:18 of 0:52')
 _,b=expect(request('/library',user=OTHER),200);assert b'0:18 of 0:52' not in b.replace(b'<!-- -->',b'');checks+=1
 expect(request('/watch/'+ident,user=VIEWER),200,'data-resume-at="18"')
 expect(form('/api/library',{'title_id':ident,'action':'remove','return_to':'/library'},VIEWER,True),303)
 movie['status']='draft';save_title(movie)
 expect(request('/assets/'+vid),404)
 _,b=expect(request('/library',user=VIEWER),200);assert b'Integration Movie' not in b;checks+=1
 series={'title':'Integration Series','type':'series','year':2026,'description':'A test series','genres':'Drama','language':'English','status':'draft'}
 sid=save_title(series);series['id']=sid
 series['status']='published';expect(form('/api/admin/catalog',series),400,'at least one episode')
 e={'title_id':sid,'title':'Episode one','season':1,'number':1,'duration':'52 sec','video_asset':vid}
 expect(form('/api/admin/episodes',e),200)
 expect(form('/api/admin/episodes',e),400,'already')
 e2={**e,'title':'Episode two','season':2}
 expect(form('/api/admin/episodes',e2),200)
 save_title(series)
 _,b=expect(request('/watch/'+sid),200,'Season 1');html=b.decode();import re
 episode_ids=list(dict.fromkeys(re.findall(r'episode=([0-9a-f-]+)',html)));assert len(episode_ids)==2;checks+=1
 _,b=expect(request('/watch/'+sid+'?episode='+episode_ids[0]),200);assert b'Next episode:' in b or b'SEASON 2' in b;checks+=1
 expect(request('/watch/'+sid+'?episode=wrong'),404)
 expect(request('/api/progress','POST',{'titleId':sid,'episodeId':episode_ids[0],'position':10,'duration':52},VIEWER),200)
 expect(request('/api/progress','POST',{'titleId':sid,'episodeId':'wrong','position':10,'duration':52},VIEWER),404)
 expect(form('/api/admin/episodes',{'title_id':sid,'id':episode_ids[0],'action':'delete','confirm':'yes'}),200)
 expect(form('/api/admin/episodes',{'title_id':sid,'id':episode_ids[1],'action':'delete','confirm':'yes'}),400,'last episode')
 expect(form('/api/admin/settings',{}),200)
 _,b=expect(request('/'),200);assert b'SINTEL' not in b and b'Integration Series' in b;checks+=1
 expect(form('/api/admin/settings',{'show_samples':'yes'}),200)
 expect(request('/admin/media',user=OWNER),200,'local-trailer.mp4')
 expect(request('/player.js'),200,'/api/progress')
 expect(request('/admin.js'),200,'Retry')
 print(f'PASS: {checks} checks covering auth, CSRF, metadata, multipart uploads, ranges, drafts, subtitles, series, library and watch progress.',flush=True)
finally:
 for ident in titles:
  try:form('/api/admin/catalog',{'id':ident,'action':'delete','confirm':'yes'})
  except Exception:pass
 for ident in assets:
  try:form('/api/admin/assets',{'id':ident,'confirm':'yes'})
  except Exception:pass
 try:form('/api/admin/settings',{'show_samples':'yes'})
 except Exception:pass
 worker.terminate()
 try:worker.wait(timeout=10)
 except subprocess.TimeoutExpired:worker.kill();worker.wait()
 if checks<20:
  log.seek(0);print(log.read().decode(errors='replace')[-4500:])
 log.close()
