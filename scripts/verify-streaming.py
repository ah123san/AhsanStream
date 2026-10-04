"""Exercise the built Worker locally, including D1/R2. Never use this against a live Site.
Starts and stops its own local Worker in the same network namespace.
"""
import json, os, pathlib, socket, subprocess, tempfile, time, urllib.request, urllib.error, urllib.parse
from html.parser import HTMLParser
ROOT=pathlib.Path(__file__).resolve().parents[1]
# Ask the OS for a free loopback port instead of sharing a fixed dev-server port.
with socket.socket() as port_reservation:
 port_reservation.bind(('127.0.0.1',0));PORT=port_reservation.getsockname()[1]
BASE=f'http://127.0.0.1:{PORT}'
# Only these verification subprocesses use loopback and local D1/R2. Keep their
# transport independent of ambient external-fetch proxies; the Site is unchanged.
LOCAL_ENV=os.environ.copy()
for name in ('HTTP_PROXY','HTTPS_PROXY','ALL_PROXY','http_proxy','https_proxy','all_proxy'):
 LOCAL_ENV.pop(name,None)
class NoRedirect(urllib.request.HTTPRedirectHandler):
 def redirect_request(self,*args,**kwargs):return None
HTTP=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
OWNER={'oai-authenticated-user-id':'stream-test-owner','oai-authenticated-user-email':'ahsanhameed451@gmail.com'}
VIEWER={'oai-authenticated-user-id':'stream-test-viewer','oai-authenticated-user-email':'viewer@example.test'}
OTHER={'oai-authenticated-user-id':'stream-test-other','oai-authenticated-user-email':'other@example.test'}
checks=0;titles=[];assets=[];backup_ids=[];cleanup_deadline=None
def local_sql(sql):
 subprocess.run(['node','--import','./scripts/sites-env.mjs','./node_modules/wrangler/bin/wrangler.js','d1','execute','DB','--local','--config','dist/server/wrangler.json','--persist-to','.wrangler/state','--command',sql],cwd=ROOT,env=LOCAL_ENV,check=True,stdout=subprocess.DEVNULL,stderr=subprocess.PIPE)
def request(path,method='GET',body=None,user=None,headers=None,timeout=15,retry_transport=True):
 if cleanup_deadline is not None:
  remaining=cleanup_deadline-time.monotonic()
  if remaining<=0:raise TimeoutError('Local fixture cleanup budget exhausted')
  timeout=min(timeout,2,remaining);retry_transport=False
 h={'Accept':'application/json',**(user or {}),**(headers or {})}
 if method not in ('GET','HEAD'):h.setdefault('Origin',BASE)
 if isinstance(body,dict):body=json.dumps(body).encode();h.setdefault('Content-Type','application/json')
 req=urllib.request.Request(BASE+path,data=body,headers=h,method=method)
 def read_response():
  try:response=HTTP.open(req,timeout=timeout)
  except urllib.error.HTTPError as e:response=e
  with response:return response.status,response.headers,response.read()
 started=time.monotonic()
 try:
  result=read_response()
  if retry_transport and result[0]==503 and result[2].startswith(b'Your worker restarted mid-request'):
   print('Retrying a local Worker transport restart.',flush=True);time.sleep(.5)
   result=read_response()
  return result
 except OSError as error:
  if checks and cleanup_deadline is None:
   print(f'Local request failed: {method} {path}, after {checks} checks, {time.monotonic()-started:.2f}s ({type(error).__name__}).',flush=True)
  raise
def expect(result,status,contains=None):
 global checks
 code,headers,body=result
 body=body.replace(b'<!-- -->',b'')
 assert code==status,f'Expected {status}, got {code}: {body[:500]!r}'
 if contains is not None:assert contains.encode() in body,f'Missing {contains!r}: {body[:350]!r}'
 checks+=1;return headers,body
class MemberInputs(HTMLParser):
 def __init__(self):super().__init__();self.values={}
 def handle_starttag(self,tag,attrs):
  attrs=dict(attrs)
  if tag=='input' and attrs.get('name') in ('expected_role','expected_status'):self.values[attrs['name']]=attrs.get('value','')
class CatalogView(HTMLParser):
 def __init__(self):super().__init__();self.related=[];self.genres={}
 def handle_starttag(self,tag,attrs):
  attrs=dict(attrs);classes=attrs.get('class','').split()
  if tag=='a' and 'film-card' in classes and 'wide-card' in classes:self.related.append(attrs['href'].removeprefix('/title/'))
  if tag=='input' and attrs.get('name')=='favoriteGenres':self.genres[attrs['value']]='checked' in attrs
def catalog_view(body):
 view=CatalogView();view.feed(body.decode());return view
def member_snapshot(ident):
 _,_,body=request('/admin/users?q='+urllib.parse.quote(ident,safe=''),user=OWNER)
 inputs=MemberInputs();inputs.feed(body.decode());return inputs.values
def form(path,data,user=OWNER,native=False):
 if path=='/api/admin/members' and 'expected_role' not in data and 'expected_status' not in data:data={**data,**member_snapshot(data.get('user_id',''))}
 return request(path,'POST',urllib.parse.urlencode(data).encode(),user,{'Content-Type':'application/x-www-form-urlencoded','Accept':'text/html' if native else 'application/json'})
def recovery_file(data,user=OWNER,native=False,name='backup.json',headers=None):
 boundary='ahsan-stream-local-recovery-fixture'
 payload=data if isinstance(data,bytes) else json.dumps(data).encode()
 body=(f'--{boundary}\r\nContent-Disposition: form-data; name="action"\r\n\r\npreview\r\n--{boundary}\r\nContent-Disposition: form-data; name="backup"; filename="{name}"\r\nContent-Type: application/json\r\n\r\n'.encode()+payload+f'\r\n--{boundary}--\r\n'.encode())
 return request('/api/admin/recovery','POST',body,user,{'Content-Type':'multipart/form-data; boundary='+boundary,'Accept':'text/html' if native else 'application/json',**(headers or {})})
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
worker=subprocess.Popen(['node','scripts/verify-worker.mjs',str(PORT)],cwd=ROOT,env=LOCAL_ENV,stdout=log,stderr=subprocess.STDOUT)
worker_ready=False
try:
 ready_deadline=time.monotonic()+30
 while time.monotonic()<ready_deadline:
  if worker.poll() is not None:raise RuntimeError(f'Local Worker exited before startup (exit {worker.returncode})')
  try:
   if request('/',timeout=min(1,ready_deadline-time.monotonic()),retry_transport=False)[0]==200:
    worker_ready=True;break
  except OSError:pass
  time.sleep(.2)
 else:raise AssertionError('Local Worker did not become ready within 30 seconds')
 print('Checking local catalog, uploads and streaming.',flush=True)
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
 _,watch_html=expect(request('/watch/'+ident,user=OWNER),200,'kind="subtitles"')
 assert b'id="player-play"' in watch_html and b'aria-label="Play video"' in watch_html;checks+=1
 assert b'/player.js?v=playback-history-3' in watch_html;checks+=1
 assert b'id="video-error-heading"' in watch_html and b'id="video-error-message"' in watch_html and b'aria-labelledby="video-error-heading"' in watch_html and b'aria-describedby="video-error-message"' in watch_html;checks+=1
 _,player_source=expect(request('/player.js?v=playback-history-3'),200)
 assert player_source==(ROOT/'public/player.js').read_bytes();checks+=1
 assert b'/site.js?v=support-forms-3' in watch_html;checks+=1
 _,form_source=expect(request('/site.js?v=support-forms-3'),200)
 assert form_source==(ROOT/'public/site.js').read_bytes();checks+=1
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
 print('Checking local profiles and repeated settings saves.',flush=True)
 # Account/profile/auth screens use actual supported native sign-in links.
 expect(request('/signin'),200,'Continue with ChatGPT')
 expect(request('/signup'),200,'Continue with Google')
 _,b=expect(request('/signin?return_to=https%3A%2F%2Foutside.example'),200);assert b'/signin-with-chatgpt?return_to=%2Fprofile' in b;assert b'target="_top"' in b;checks+=2
 expect(request('/profile'),200,'Continue with ChatGPT')
 expect(request('/settings'),200,'Continue with ChatGPT')
 expect(request('/help'),200,'How do I watch')
 expect(request('/api/account/preferences'),401)
 expect(request('/api/account/export'),401)
 expect(form('/api/account/profile',{'display_name':'Spoof','avatar_color':'blue','avatar_style':'star'},None),401)
 expect(request('/api/account/preferences','POST',b'section=privacy',VIEWER,{'Content-Type':'application/x-www-form-urlencoded','Origin':'https://outside.example'}),403)
 expect(form('/api/account/manage',{'action':'clear-history'},VIEWER),400,'Confirm')
 expect(form('/api/account/profile',{'display_name':'','avatar_color':'blue','avatar_style':'star'},VIEWER),400)
 expect(form('/api/account/profile',{'display_name':'Viewer','avatar_color':'url(evil)','avatar_style':'star'},VIEWER),400)
 expect(form('/api/account/profile',{'display_name':'Viewer Updated','avatar_color':'blue','avatar_style':'star','user_id':OTHER['oai-authenticated-user-id']},VIEWER),200)
 expect(request('/profile',user=VIEWER),200,'Viewer Updated')
 _,b=expect(request('/profile',user=OTHER),200);assert b'Viewer Updated' not in b;checks+=1
 display={'section':'display','language':'ur-Latn','theme':'light','textSize':'large','contrast':'high','cardSize':'compact','reduceMotion':'yes'}
 h,b=expect(form('/api/account/preferences',display,VIEWER),200);reply=json.loads(b)
 assert reply['saved'] is True and reply['section']=='display' and reply['preferences']['theme']=='light' and 'no-store' in h['Cache-Control'];checks+=4
 # Consecutive appearance saves persist immediately, even from the same settings URL.
 _,b=expect(form('/api/account/preferences',{**display,'theme':'dark'},VIEWER),200);assert json.loads(b)['preferences']['theme']=='dark';checks+=1
 _,b=expect(request('/api/account/preferences',user=VIEWER),200);assert json.loads(b)['preferences']['theme']=='dark';checks+=1
 h,_=expect(form('/api/account/preferences',display,VIEWER,True),303);assert h['Location']=='/settings?notice=saved#display';checks+=1

 _,b=expect(request('/',user=VIEWER),200,'Collection dekhein');html=b.decode();assert all(v in html for v in ['lang="ur-Latn"','data-theme="light"','data-text-size="large"','data-contrast="high"','data-card-size="compact"','data-reduce-motion="yes"']);checks+=6
 _,b=expect(request('/',user=OTHER),200,'Explore the collection');assert b'data-theme="dark"' in b;checks+=1
 playback={'section':'playback','playbackSpeed':'1.5','volume':'35','subtitleSize':'large','subtitles':'yes','dataSaver':'yes','startMuted':'yes','autoNext':'yes','keyboardShortcuts':'yes','autoplay':'yes'}
 expect(form('/api/account/preferences',playback,VIEWER),200)
 _,b=expect(request('/api/account/preferences',user=VIEWER),200);prefs=json.loads(b)['preferences'];assert prefs['theme']=='light' and prefs['language']=='ur-Latn' and prefs['playbackSpeed']==1.5 and prefs['volume']==35 and prefs['dataSaver'];checks+=5
 expect(request('/profile',user=VIEWER),200,'Viewer Updated')
 _,b=expect(request('/watch/'+ident,user=VIEWER),200);html=b.decode();assert all(v in html for v in ['preload="none"','data-speed="1.5"','data-volume="35"','data-save-progress="yes"','data-autoplay="no"','data-shortcuts="yes"','data-subtitles="yes"','data-subtitle-size="large"']);checks+=8
 assert 'default=""' in html or '<track' in html and ' default' in html;checks+=1
 expect(form('/api/account/preferences',{**playback,'volume':'101'},VIEWER),400)
 expect(form('/api/account/preferences',{**playback,'playbackSpeed':'3'},VIEWER),400)
 expect(form('/api/account/preferences',{**display,'theme':'unknown'},VIEWER),400)
 expect(form('/api/account/preferences',{'section':'unknown'},VIEWER),400)
 expect(form('/api/account/preferences',{'section':'genres','favoriteGenres':'Drama'},VIEWER),200)
 expect(request('/',user=VIEWER),200,'Aap ke pasandeeda genres')
 expect(request('/settings',user=VIEWER),200,'Playback aur subtitles')
 # Off stops future persistence without deleting existing history.
 expect(form('/api/account/preferences',{'section':'privacy','rememberProgress':'yes'},VIEWER),200)
 expect(request('/api/progress','POST',{'titleId':ident,'position':29,'duration':52},VIEWER),200,'"disabled":true')
 expect(request('/watch/'+ident,user=VIEWER),200,'data-save-progress="no"')
 expect(request('/watch/'+ident,user=VIEWER),200,'data-resume-at="0"')
 _,b=expect(request('/api/account/export',user=VIEWER),200);export=json.loads(b);assert export['watchHistory'][0]['position']==18;checks+=1
 expect(request('/profile/history',user=VIEWER),200,'0:18')
 expect(form('/api/account/preferences',{'section':'privacy','historyEnabled':'yes'},VIEWER),200)
 expect(request('/watch/'+ident,user=VIEWER),200,'data-resume-at="0"')
 expect(form('/api/account/preferences',{'section':'privacy','historyEnabled':'yes','rememberProgress':'yes'},VIEWER),200)
 expect(request('/watch/'+ident,user=VIEWER),200,'data-resume-at="18"')
 # Native form submission still works if enhancements cannot load.
 expect(form('/api/account/profile',{'display_name':'Viewer Updated','avatar_color':'blue','avatar_style':'star'},VIEWER,True),303)
 expect(form('/api/library',{'title_id':ident,'action':'add'},OTHER),200)
 expect(request('/api/progress','POST',{'titleId':ident,'position':11,'duration':52},OTHER),200)
 expect(form('/api/account/profile',{'display_name':'Other Private','avatar_color':'violet','avatar_style':'film'},OTHER),200)
 h,b=expect(request('/api/account/export',user=VIEWER),200);export=json.loads(b);assert 'no-store' in h['Cache-Control'];assert h['Content-Disposition'].startswith('attachment');assert export['profile']['userId']==VIEWER['oai-authenticated-user-id'];assert 'Other Private' not in b.decode();assert export['savedTitles'][0]['title_id']==ident;checks+=5
 expect(request('/settings/manage?action=clear-history',user=VIEWER),200,'clear')
 expect(request('/settings/manage?action=bad',user=VIEWER),404)
 # Reset preferences preserves profile, lists, catalog and media.
 expect(form('/api/account/manage',{'action':'reset-settings','confirm':'yes'},VIEWER),200)
 _,b=expect(request('/api/account/export',user=VIEWER),200);export=json.loads(b);assert export['profile']['name']=='Viewer Updated' and export['profile']['preferences']['theme']=='dark' and len(export['savedTitles'])==1 and export['watchHistory'][0]['position']==18;checks+=4
 expect(form('/api/account/manage',{'action':'clear-history','confirm':'yes','user_id':OTHER['oai-authenticated-user-id']},VIEWER),200)
 _,b=expect(request('/api/account/export',user=VIEWER),200);assert not json.loads(b)['watchHistory'];checks+=1
 _,b=expect(request('/api/account/export',user=OTHER),200);assert json.loads(b)['watchHistory'][0]['position']==11;checks+=1
 expect(request('/api/progress','POST',{'titleId':ident,'position':18,'duration':52},VIEWER),200)
 expect(form('/api/account/manage',{'action':'remove-progress','confirm':'yes','title_id':ident,'episode_id':''},VIEWER),200)
 _,b=expect(request('/api/account/export',user=VIEWER),200);assert not json.loads(b)['watchHistory'];checks+=1
 expect(request('/api/progress','POST',{'titleId':ident,'position':18,'duration':52},VIEWER),200)
 expect(form('/api/account/manage',{'action':'clear-list','confirm':'yes'},VIEWER),200)
 _,b=expect(request('/api/library',user=VIEWER),200);assert ident not in b.decode();checks+=1
 expect(request('/api/library',user=OTHER),200,ident)
 expect(form('/api/library',{'title_id':ident,'action':'add'},VIEWER),200)
 expect(form('/api/account/manage',{'action':'delete-data','confirm':'yes'},VIEWER),200)
 _,b=expect(request('/api/account/export',user=VIEWER),200);export=json.loads(b);assert export['profile']['createdAt'] is None and not export['savedTitles'] and not export['watchHistory'];checks+=3
 _,b=expect(request('/api/account/export',user=OTHER),200);export=json.loads(b);assert export['profile']['name']=='Other Private' and len(export['savedTitles'])==1 and export['watchHistory'][0]['position']==11;checks+=3
 expect(request('/title/'+ident),200,'Integration Movie')
 expect(request('/assets/'+vid,headers={'Range':'bytes=0-31'}),206)
 expect(request('/admin/'+ident,user=OWNER),200,'Integration Movie')
 expect(request('/api/progress','POST',{'titleId':ident,'position':18,'duration':52},VIEWER),200)
 expect(request('/site.js'),200,'data-api-form')
 expect(request('/site.js?v=support-forms-3'),200,'Settings saved.')
 expect(request('/settings',user=VIEWER),200,'/site.js?v=support-forms-3')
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
 _,b=expect(request('/watch/'+sid+'?episode='+episode_ids[0]),200);assert b'Next episode:' in b or b'Season 2' in b;checks+=1
 expect(request('/watch/'+sid+'?episode=wrong'),404)
 expect(request('/api/progress','POST',{'titleId':sid,'episodeId':episode_ids[0],'position':10,'duration':52},VIEWER),200)
 expect(request('/api/progress','POST',{'titleId':sid,'episodeId':'wrong','position':10,'duration':52},VIEWER),404)
 print('Checking targeted title, history and genre reads.',flush=True)
 _,b=expect(request('/api/admin/backup',user=OWNER),200)
 selected_episode=next(episode['title'] for episode in json.loads(b)['tables']['episodes'] if episode['id']==episode_ids[0])
 recommendation={'type':'movie','year':2026,'description':'Local targeted catalog fixture.','language':'English','duration':'52 sec','status':'published','video_url':'/media/sintel-trailer.mp4'}
 first=save_title({**recommendation,'title':'Targeted recommendation A','genres':'Archive & <Genre>, Drama'})
 second=save_title({**recommendation,'title':'Targeted recommendation B','genres':'ArchiveOther'})
 hidden=save_title({**recommendation,'title':'Hidden recommendation draft','genres':'HiddenOnly','status':'draft'})
 # Deliberately distinct dates verify the existing latest-title order.
 timestamp=int(time.time())+100
 local_sql(f"UPDATE titles SET updated_at=CASE id WHEN '{first}' THEN {timestamp+3} WHEN '{second}' THEN {timestamp+2} WHEN '{sid}' THEN {timestamp+1} ELSE {timestamp+4} END WHERE id IN ('{first}','{second}','{sid}','{hidden}')")
 _,b=expect(request('/title/sintel'),200)
 view=catalog_view(b);assert view.related==[first,second,sid];checks+=1
 assert b'2 episodes' in b and hidden not in view.related;checks+=2
 _,b=expect(request('/title/'+first),200)
 assert catalog_view(b).related==[second,sid,'sintel'];checks+=1
 expect(request('/title/'+hidden),404)
 expect(form('/api/account/preferences',{'section':'genres','favoriteGenres':'Legacy only'},VIEWER),200)
 _,b=expect(request('/settings',user=VIEWER),200)
 genres=catalog_view(b).genres
 assert set(genres)=={'Archive & <Genre>','ArchiveOther','Drama','Legacy only','Fantasy','Adventure','Animation','Comedy','Sci-Fi','Action','Anthology'};checks+=1
 assert genres['Legacy only'] and not genres['Drama'] and 'HiddenOnly' not in genres and 'Romance' not in genres;checks+=4
 _,b=expect(request('/settings',user=OTHER),200);assert 'Legacy only' not in catalog_view(b).genres;checks+=1
 expect(request('/profile/history'),200,'Continue with ChatGPT')
 expect(request('/api/progress','POST',{'titleId':'open-cinema','episodeId':'ep-2','position':5,'duration':52},VIEWER),200)
 _,b=expect(request('/profile/history',user=VIEWER),200,'Integration Series')
 assert selected_episode.encode() in b, 'History must show the saved episode title.';checks+=1
 assert b'0:10' in b, 'History must keep the saved series position.';checks+=1
 assert b'Open Cinema' in b, 'Enabled samples must remain available in history.';checks+=1
 assert b'Big Buck Bunny' in b, 'Sample history must show the saved episode.';checks+=1
 assert ('/watch/'+sid+'?episode='+episode_ids[0]).encode() in b and b'/watch/open-cinema?episode=ep-2' in b;checks+=2
 assert b'Integration Movie' not in b and ('/watch/'+ident).encode() not in b and b'No longer available' in b;checks+=3
 _,b=expect(request('/profile/history',user=OTHER),200)
 assert b'Integration Series' not in b and b'Open Cinema' not in b and b'0:11' in b;checks+=3
 expect(form('/api/admin/settings',{}),200)
 expect(request('/title/sintel'),404)
 _,b=expect(request('/title/'+sid),200)
 assert catalog_view(b).related==[first,second];checks+=1
 _,b=expect(request('/settings',user=VIEWER),200)
 genres=catalog_view(b).genres;assert set(genres)=={'Archive & <Genre>','ArchiveOther','Drama','Legacy only'} and genres['Legacy only'];checks+=2
 _,b=expect(request('/profile/history',user=VIEWER),200,'Integration Series')
 assert b'Open Cinema' not in b and b'/watch/open-cinema?episode=ep-2' not in b and b'0:05' in b;checks+=3
 expect(form('/api/admin/settings',{'show_samples':'yes'}),200)
 _,b=expect(request('/profile/history',user=VIEWER),200,'Open Cinema');assert b'Big Buck Bunny' in b;checks+=1
 expect(form('/api/account/manage',{'action':'remove-progress','confirm':'yes','title_id':'open-cinema','episode_id':'ep-2'},VIEWER),200)
 expect(form('/api/account/preferences',{'section':'genres'},VIEWER),200)
 for title_id in [first,second,hidden]:
  expect(form('/api/admin/catalog',{'id':title_id,'action':'delete','confirm':'yes'}),200)
  titles.remove(title_id)
 _,b=expect(request('/title/'+sid),200)
 assert catalog_view(b).related==['sintel','big-buck-bunny','tears-of-steel'];checks+=1
 expect(form('/api/admin/episodes',{'title_id':sid,'id':episode_ids[0],'action':'delete','confirm':'yes'}),200)
 expect(form('/api/admin/episodes',{'title_id':sid,'id':episode_ids[1],'action':'delete','confirm':'yes'}),400,'last episode')
 expect(form('/api/admin/settings',{}),200)
 _,b=expect(request('/'),200);assert b'SINTEL' not in b and b'Integration Series' in b;checks+=1
 expect(form('/api/admin/settings',{'show_samples':'yes'}),200)
 expect(request('/admin/media',user=OWNER),200,'local-trailer.mp4')
 expect(request('/player.js'),200,'/api/progress')
 expect(request('/admin.js'),200,'Retry')
 print('Checking local staff appointment, revocation and conflict protection.',flush=True)
 # Stable owner identity and server-enforced delegated roles.
 expect(request('/admin/users',user=OWNER),200,'Users &amp; permissions')
 expect(request('/admin/users?q=%25&page=1.5',user=OWNER),200,'No matching account')
 expect(request('/admin/users',user=VIEWER),404)
 expect(form('/api/admin/members',{'action':'role','user_id':VIEWER['oai-authenticated-user-id'],'email':VIEWER['oai-authenticated-user-email'],'role':'admin','confirm':'yes'},VIEWER),403)
 expect(form('/api/admin/members',{'action':'role','user_id':'missing-user','email':'missing@example.test','role':'admin','confirm':'yes'}),409)
 expect(form('/api/admin/members',{'action':'role','user_id':OWNER['oai-authenticated-user-id'],'email':OWNER['oai-authenticated-user-email'],'role':'member','confirm':'yes'}),403)
 expect(form('/api/admin/members',{'action':'status','user_id':OWNER['oai-authenticated-user-id'],'email':OWNER['oai-authenticated-user-email'],'status':'suspended','confirm':'yes'}),403)
 expect(form('/api/admin/members',{'action':'role','user_id':VIEWER['oai-authenticated-user-id'],'email':'wrong@example.test','role':'admin','confirm':'yes'}),409)
 expect(form('/api/admin/members',{'action':'role','user_id':VIEWER['oai-authenticated-user-id'],'email':VIEWER['oai-authenticated-user-email'],'role':'owner','confirm':'yes'}),400)
 clone_owner={**OWNER,'oai-authenticated-user-id':'stream-test-owner-clone'}
 expect(request('/admin',user=clone_owner),404)
 expect(request('/admin/users',user={**OWNER,'oai-authenticated-user-email':'owner-changed@example.test'}),200)
 expect(request('/admin/users',user=OWNER),200)
 def role(user,value):return form('/api/admin/members',{'action':'role','user_id':user['oai-authenticated-user-id'],'email':user['oai-authenticated-user-email'],'role':value,'confirm':'yes'})
 # The person shares their own verified ID; only the owner can change access.
 _,b=expect(request('/profile',user=VIEWER),200,'Account ID');assert VIEWER['oai-authenticated-user-id'].encode() in b and OTHER['oai-authenticated-user-id'].encode() not in b;checks+=2
 expect(request('/admin/users',user=OWNER),200,'How to give someone staff access')
 target={'action':'role','user_id':VIEWER['oai-authenticated-user-id'],'email':VIEWER['oai-authenticated-user-email'],'role':'admin','confirm':'yes'}
 expect(form('/api/admin/members',{**target,'expected_role':'','expected_status':''}),400,'Refresh')
 expect(form('/api/admin/members',{**target,'confirm':''}),400,'Confirm')
 h,_=expect(form('/api/admin/members',{**target,'expected_role':'','expected_status':''},native=True),400);assert h['Content-Type'].startswith('text/html');checks+=1
 data={**target,**member_snapshot(target['user_id'])}
 expect(request('/api/admin/members','POST',urllib.parse.urlencode(data).encode(),OWNER,{'Content-Type':'application/x-www-form-urlencoded','Origin':'https://outside.example'}),403)
 # A stale page cannot undo a newer role or write a success audit.
 stale={**target,**member_snapshot(target['user_id'])}
 expect(role(VIEWER,'editor'),200)
 _,b=expect(request('/api/admin/backup?scope=full&confirm=yes',user=OWNER),200);before=[e for e in json.loads(b)['tables']['audit_events'] if e['action'].startswith('member.')]
 expect(form('/api/admin/members',stale),409,'permissions changed')
 expect(request('/admin',user=VIEWER),200)
 _,b=expect(request('/api/admin/backup?scope=full&confirm=yes',user=OWNER),200);after=[e for e in json.loads(b)['tables']['audit_events'] if e['action'].startswith('member.')];assert len(after)==len(before);checks+=1
 expect(role(VIEWER,'member'),200)
 # Simultaneous decisions from the same page make exactly one change.
 from concurrent.futures import ThreadPoolExecutor
 snapshot={**target,**member_snapshot(target['user_id'])}
 _,b=expect(request('/api/admin/backup?scope=full&confirm=yes',user=OWNER),200);before=[e for e in json.loads(b)['tables']['audit_events'] if e['action'].startswith('member.')]
 with ThreadPoolExecutor(max_workers=2) as pool:decisions=list(pool.map(lambda value:form('/api/admin/members',{**snapshot,'role':value}),['editor','support']))
 assert sorted(result[0] for result in decisions)==[200,409];checks+=1
 _,b=expect(request('/api/admin/backup?scope=full&confirm=yes',user=OWNER),200);after=[e for e in json.loads(b)['tables']['audit_events'] if e['action'].startswith('member.')];assert len(after)==len(before)+1;checks+=1
 expect(role(VIEWER,'member'),200)
 # Native forms work too; repeating a selection does not invent another change.
 h,_=expect(form('/api/admin/members',target,native=True),303);assert h['Location'].endswith('notice=saved');checks+=1
 expect(request('/admin/dashboard',user=VIEWER),200)
 same_email={**VIEWER,'oai-authenticated-user-id':'stream-test-viewer-clone'}
 expect(request('/profile',user=same_email),200,'Website role')
 expect(request('/admin',user=same_email),404)
 _,b=expect(request('/api/admin/backup?scope=full&confirm=yes',user=OWNER),200);before=[e for e in json.loads(b)['tables']['audit_events'] if e['action'].startswith('member.')]
 _,b=expect(role(VIEWER,'admin'),200);assert json.loads(b)['redirect'].endswith('notice=unchanged');checks+=1
 _,b=expect(request('/api/admin/backup?scope=full&confirm=yes',user=OWNER),200);after=[e for e in json.loads(b)['tables']['audit_events'] if e['action'].startswith('member.')];assert len(after)==len(before);checks+=1
 expect(role(VIEWER,'member'),200)
 expect(role(VIEWER,'editor'),200)
 expect(request('/admin',user=VIEWER),200,'Add movie')
 expect(request('/admin/media',user=VIEWER),200,'local-trailer.mp4')
 expect(request('/assets/'+poster,user=VIEWER),200)
 expect(request('/admin/users',user=VIEWER),404)
 expect(request('/admin/dashboard',user=VIEWER),404)
 expect(form('/api/admin/settings',{},VIEWER),403)
 expect(form('/api/admin/operations',{},VIEWER),403)
 expect(form('/api/admin/members',{'action':'role','user_id':OTHER['oai-authenticated-user-id'],'email':OTHER['oai-authenticated-user-email'],'role':'admin','confirm':'yes'},VIEWER),403)
 hls_movie={'title':'Integration HLS Movie','type':'movie','year':2026,'description':'HLS test without a real browser request.','genres':'Drama','language':'English','status':'published','video_url':'https://video.example.test/master.m3u8?fixture=1','age_rating':'13+','rights_notes':'PRIVATE RIGHTS RECORD'}
 _,b=expect(form('/api/admin/catalog',hls_movie,VIEWER),200);hid=json.loads(b)['redirect'].split('/')[2].split('?')[0];titles.append(hid)
 _,b=expect(request('/title/'+hid),200,'13+');assert b'PRIVATE RIGHTS RECORD' not in b;checks+=1
 expect(request('/admin/'+hid,user=VIEWER),200,'PRIVATE RIGHTS RECORD')
 _,b=expect(request('/watch/'+hid,user=VIEWER),200,'data-stream-type="hls"');assert b'application/vnd.apple.mpegurl' in b and b'player-quality' in b and b'player-audio' in b and b'Report a video problem' in b;checks+=4
 expect(form('/api/admin/catalog',{**hls_movie,'id':hid,'age_rating':'invalid'},VIEWER),400)
 expect(role(VIEWER,'member'),200)
 expect(request('/admin',user=VIEWER),404)
 expect(form('/api/admin/catalog',hls_movie,VIEWER),403)

 # Resume metadata contains verified chunk hashes but never R2 credentials.
 staged=start_upload(video,'resume-fixture.mp4','video','video/mp4')
 _,b=expect(request(f"/api/admin/upload?id={staged['id']}&part=1",'PUT',video,OWNER,{'Content-Type':'application/octet-stream'}),200)
 import hashlib
 assert json.loads(b)['sha256']==hashlib.sha256(video).hexdigest();checks+=1
 _,b=expect(request('/api/admin/upload?id='+staged['id'],user=OWNER),200);state=json.loads(b)
 assert state['uploadedParts'][0]['sha256']==hashlib.sha256(video).hexdigest() and state['size']==len(video) and 'uploadId' not in state and 'etag' not in b.decode();checks+=4
 expect(request('/api/admin/upload?id='+staged['id'],user=VIEWER),403)
 expect(role(VIEWER,'editor'),200)
 expect(request('/api/admin/upload?id='+staged['id'],user=VIEWER),404)
 expect(request('/api/admin/upload','POST',{'action':'complete','id':staged['id']},VIEWER),404)
 expect(request('/api/admin/upload','POST',{'action':'complete','id':staged['id']},OWNER),200)
 expect(role(VIEWER,'member'),200)

 # Support requests are isolated, idempotent and moderated through real permissions.
 expect(request('/support',user=VIEWER),200,'Contact support')
 expect(request('/support?title=sintel',user=VIEWER),200,'Sintel: playback issue')
 expect(request('/api/support'),401)
 expect(form('/api/support',{'category':'other','subject':'Need help','message':'Please help with playback.'},None),401)
 expect(form('/api/support',{'category':'invalid','subject':'Need help','message':'Please help with playback.'},VIEWER),400)
 expect(form('/api/support',{'category':'other','subject':'Need help','message':'x'},VIEWER),400)
 ticket_data={'category':'playback','subject':'Integration video issue','message':'Video freezes on my test device.','title_id':'sintel','request_id':'def00000-0000-4000-8000-000000000001','user_id':OTHER['oai-authenticated-user-id']}
 _,b=expect(form('/api/support',ticket_data,VIEWER),200);tid=json.loads(b)['redirect'].split('/')[2].split('?')[0]
 _,b=expect(form('/api/support',ticket_data,VIEWER),200);assert tid in json.loads(b)['redirect'];checks+=1
 expect(request('/support/'+tid,user=VIEWER),200,'Video freezes on my test device.')
 expect(request('/support/'+tid,user=OTHER),404)
 _,b=expect(request('/api/support',user=OTHER),200);assert tid not in b.decode();checks+=1
 expect(form('/api/support',{'action':'reply','ticket_id':tid,'message':'I am a different account.'},OTHER),404)
 expect(form('/api/admin/support',{'ticket_id':tid,'status':'resolved','message':'Try again now.'},VIEWER),403)
 expect(role(OTHER,'support'),200)
 expect(request('/admin/support',user=OTHER),200,'Integration video issue')
 expect(request('/admin/support/'+tid,user=OTHER),200,'Video freezes on my test device.')
 expect(request('/admin',user=OTHER),404)
 expect(request('/admin/media',user=OTHER),404)
 expect(request('/admin/users',user=OTHER),404)
 expect(form('/api/admin/support',{'ticket_id':tid,'status':'resolved','message':'Please reload and try the video again.'},OTHER),200)
 expect(request('/support/'+tid,user=VIEWER),200,'Please reload and try the video again.')
 expect(form('/api/support',{'action':'reply','ticket_id':tid,'message':'It works now, thank you.'},VIEWER),200)
 _,b=expect(request('/api/support',user=VIEWER),200);assert json.loads(b)['tickets'][0]['status']=='open';checks+=1
 expect(request('/api/admin/backup',user=OTHER),403)
 expect(role(OTHER,'admin'),200)
 expect(request('/admin/dashboard',user=OTHER),200,'Registered accounts')
 expect(request('/admin',user=OTHER),200,'Add movie')
 expect(request('/admin/operations',user=OTHER),404)
 expect(request('/admin/activity',user=OTHER),404)
 expect(request('/admin/handover',user=OTHER),404)
 expect(request('/api/admin/handover',user=OTHER),403)
 expect(request('/api/admin/backup',user=OTHER),403)
 expect(form('/api/admin/members',{'action':'role','user_id':VIEWER['oai-authenticated-user-id'],'email':VIEWER['oai-authenticated-user-email'],'role':'admin','confirm':'yes'},OTHER),403)
 expect(role(OTHER,'member'),200)
 _,b=expect(request('/api/account/export',user=VIEWER),200);export=json.loads(b);assert len(export['supportRequests'])==1 and len(export['supportReplies'])==2;checks+=2

 # Suspension protects new playback and writes; support and own-data export remain available.
 expect(form('/api/admin/members',{'action':'status','user_id':VIEWER['oai-authenticated-user-id'],'email':VIEWER['oai-authenticated-user-email'],'status':'suspended','confirm':'yes'}),200)
 h,_=expect(request('/watch/'+sid,user=VIEWER),307);assert h['Location']=='/account-restricted';checks+=1
 for path in ('/watch/'+sid+'?episode=wrong','/watch/missing-restricted-fixture'):
  h,_=expect(request(path,user=VIEWER),307)
  assert h['Location']=='/account-restricted';checks+=1
 expect(request('/assets/'+vid,user=VIEWER),403)
 expect(request('/api/progress','POST',{'titleId':sid,'episodeId':episode_ids[1],'position':5,'duration':52},VIEWER),403)
 expect(form('/api/library',{'title_id':hid,'action':'add'},VIEWER),403)
 expect(request('/account-restricted',user=VIEWER),200,'access is suspended')
 expect(request('/api/account/export',user=VIEWER),200)
 expect(form('/api/support',{'action':'reply','ticket_id':tid,'message':'Please review my account access.'},VIEWER),200)
 expect(form('/api/admin/members',{'action':'status','user_id':VIEWER['oai-authenticated-user-id'],'email':VIEWER['oai-authenticated-user-email'],'status':'active','confirm':'yes'}),200)
 expect(request('/watch/'+sid,user=VIEWER),200)
 # A stale restriction URL must use current server access, never show a false suspension.
 for user in (VIEWER,OWNER):
  h,_=expect(request('/account-restricted',user=user),307)
  assert h['Location']=='/profile';checks+=1
 h,_=expect(request('/account-restricted'),307)
 assert h['Location']=='/signin-with-chatgpt?return_to=%2Fprofile';checks+=1

 # Quota survives profile/history deletion, and never consumes a retry of the same request.
 for n in range(4):expect(form('/api/support',{'category':'other','subject':f'Quota fixture {n}','message':'A complete test support request.'},VIEWER),200)
 expect(form('/api/support',{'category':'other','subject':'Too many','message':'This request should be limited.'},VIEWER),429)
 expect(form('/api/account/manage',{'action':'delete-data','confirm':'yes'},VIEWER),200)
 expect(request('/support/'+tid,user=VIEWER),404)
 expect(form('/api/support',{'category':'other','subject':'Still limited','message':'Deleting data must not reset the quota.'},VIEWER),429)

 print('Checking local handover review, privacy and website controls.',flush=True)
 # Owner backups, site controls and browser-safe response headers.
 expect(request('/admin/operations',user=OWNER),200,'Download catalog backup')
 expect(request('/admin/activity',user=OWNER),200,'member · role')
 expect(request('/admin/handover',user=OWNER),200,'Launch &amp; handover')
 expect(request('/api/admin/handover'),401)
 expect(request('/api/admin/handover',user=VIEWER),403)
 local_link=save_title({'title':'Local linked media review','type':'movie','year':2026,'description':'Local media links must not count as external hosting.','genres':'Drama','language':'English','duration':'52 sec','status':'draft','video_url':'/media/sintel-trailer.mp4'})
 h,b=expect(request('/api/admin/handover',user=OWNER),200);review=json.loads(b)
 assert review['format']=='ahsan-stream-handover-review' and review['version']==1;checks+=1
 assert h['Content-Disposition'].startswith('attachment;') and 'no-store' in h['Cache-Control'];checks+=2
 _,b=expect(request('/api/admin/backup',user=OWNER),200);catalog_copy=json.loads(b)['tables']
 assert review['catalog']['titles']==len(catalog_copy['titles']) and review['catalog']['episodes']==len(catalog_copy['episodes']);checks+=2
 assert review['media']['readyFiles']==len(catalog_copy['assets']) and review['media']['readyBytes']==sum(a['size'] for a in catalog_copy['assets']);checks+=2
 assert review['catalog']['missingRightsNotes']==sum(not t['rights_notes'].strip() for t in catalog_copy['titles']);checks+=1
 assert review['media']['externalVideos']==sum(t['type']=='movie' and (t['video_url'] or '').startswith('https://') for t in catalog_copy['titles'])+sum((e['video_url'] or '').startswith('https://') for e in catalog_copy['episodes']);checks+=1
 assert review['catalog']['sampleTitlesIncluded'] is False and review['backups']['automatic'] is False and review['backups']['mediaIncluded'] is False;checks+=3
 assert review['storage']=={'database':'connected','media':'connected'} and review['viewing']['access']=='free';checks+=2
 assert len(review['requirements'])==7 and review['financialHistory']=='not_verified_by_this_report';checks+=2
 assert any(item['title']=='Security and release maintenance' and 'hosted sign-in' in item['detail'] for item in review['requirements']);checks+=1
 private_report=json.dumps(review);assert all(value not in private_report for value in [OWNER['oai-authenticated-user-email'],VIEWER['oai-authenticated-user-id'],'PRIVATE RIGHTS RECORD','stream-test-owner']);checks+=4
 expect(request('/api/admin/backup'),401)
 expect(request('/api/admin/backup',user=VIEWER),403)
 h,b=expect(request('/api/admin/backup',user=OWNER),200);backup=json.loads(b)
 assert backup['format']=='ahsan-stream-backup' and backup['version']==1 and backup['mediaIncluded'] is False and 'members' not in backup['tables'] and all(key in backup['tables'] for key in ['titles','episodes','assets','settings']);checks+=5
 assert h['Cache-Control']=='private, no-store' and 'attachment' in h['Content-Disposition'];checks+=2
 expect(request('/api/admin/backup?scope=full',user=OWNER),400)
 _,b=expect(request('/api/admin/backup?scope=full&confirm=yes',user=OWNER),200);assert all(key in json.loads(b)['tables'] for key in ['members','profiles','watch_progress','support_tickets','audit_events']);checks+=1
 h,_=expect(request('/assets/'+vid+'?download=1',user=OWNER),200);assert 'attachment' in h['Content-Disposition'];checks+=1
 expect(request('/assets/'+vid+'?download=1',user=VIEWER),403)
 expect(form('/api/admin/operations',{'site_notice':'Maintenance fixture','playback_paused':'yes'}),400)
 expect(form('/api/admin/operations',{'site_notice':'Maintenance fixture','playback_paused':'yes','confirm_pause':'yes'}),200)
 expect(request('/'),200,'Maintenance fixture')
 h,_=expect(request('/watch/'+sid,user=VIEWER),307);assert h['Location']=='/playback-paused';checks+=1
 expect(request('/assets/'+vid,user=VIEWER),503)
 expect(request('/watch/'+sid,user=OWNER),200)
 expect(request('/assets/'+vid,user=OWNER),200)
 expect(form('/api/admin/operations',{}),200)
 expect(request('/watch/'+sid,user=VIEWER),200)
 h,_=expect(request('/privacy'),200,'Privacy &amp; your data');assert h['X-Content-Type-Options']=='nosniff' and h['Referrer-Policy']=='strict-origin-when-cross-origin' and "object-src 'none'" in h['Content-Security-Policy'];checks+=3
 expect(request('/terms'),200,'Viewing is currently free')
 h,b=expect(request('/vendor/hls.js?v=1.7.3'),200);assert 'javascript' in h['Content-Type'] and len(b)>100000;checks+=2
 expect(request('/admin?status=published&q=Integration&type=movie',user=OWNER),200,'Integration HLS Movie')
 expect(request('/admin?q=%25',user=OWNER),200,'No matching titles')
 # Recovery is owner-only, previewed, bounded and additive. Use actual exported records.
 expect(request('/admin/recovery',user=OWNER),200,'Preview backup')
 expect(request('/admin/recovery',user=VIEWER),404)
 expect(recovery_file(backup,user=None),401)
 expect(recovery_file(backup,user=VIEWER),403)
 expect(recovery_file(backup,headers={'Origin':'https://outside.example'}),403)
 expect(recovery_file(b'not json'),400,'valid Ahsan Stream')
 expect(recovery_file(backup,name='backup.txt'),400,'.json')
 expect(recovery_file({'format':'something-else','version':1,'tables':{}}),400,'supported')
 expect(recovery_file({**backup,'version':2}),400,'supported')
 expect(recovery_file(b'x'*(5*1024*1024+1)),413)
 _,body=expect(recovery_file(backup),200);preview=json.loads(body);existing_job=preview['redirect'].split('/')[-1]
 assert preview['preview']['titles']==0 and preview['preview']['kept']==len(backup['tables']['titles']);checks+=2
 expect(form('/api/admin/recovery',{'action':'apply','id':existing_job,'confirm':'yes'}),400,'no missing')
 expect(form('/api/admin/recovery',{'action':'discard','id':existing_job}),200)
 expect(request('/admin/recovery/'+existing_job,user=OWNER),404)
 base_movie=next(t for t in backup['tables']['titles'] if t['id']==ident)
 base_series=next(t for t in backup['tables']['titles'] if t['id']==sid)
 base_episode=next(e for e in backup['tables']['episodes'] if e['title_id']==sid)
 restored_movie='stream-test-restored-movie';restored_series='stream-test-restored-series';missing_movie='stream-test-missing-media'
 fixture={**backup,'tables':{'titles':[{**base_movie,'title':'DO NOT OVERWRITE THE CURRENT MOVIE'}, {**base_movie,'id':restored_movie,'title':'Recovered movie','status':'published'}, {**base_series,'id':restored_series,'title':'Recovered series','status':'published'}, {**base_movie,'id':missing_movie,'title':'Recovered missing video','video_asset':'unavailable-backup-file','video_url':None}], 'episodes':[{**base_episode,'id':'stream-test-restored-episode','title_id':restored_series}], 'assets':backup['tables']['assets'], 'settings':[{'key':'owner_user_id','value':VIEWER['oai-authenticated-user-id']},{'key':'playback_paused','value':'1'}], 'members':[{'user_id':VIEWER['oai-authenticated-user-id'],'role':'owner'}]}}
 invalid=json.loads(json.dumps(fixture));invalid['tables']['episodes'][0]['title_id']='missing-parent'
 expect(recovery_file(invalid),400,'belong')
 invalid=json.loads(json.dumps(fixture));invalid['tables']['titles'][1]['video_url']='javascript:alert(1)'
 expect(recovery_file(invalid),400,'HTTPS')
 invalid=json.loads(json.dumps(fixture));invalid['tables']['episodes'].append(invalid['tables']['episodes'][0])
 expect(recovery_file(invalid),400,'Duplicate episodes')
 invalid=json.loads(json.dumps(fixture));invalid['tables']['titles']=invalid['tables']['titles']*26
 expect(recovery_file(invalid),413,'100 titles')
 _,body=expect(recovery_file(fixture),200);preview=json.loads(body);job=preview['redirect'].split('/')[-1]
 assert preview['preview']['titles']==3 and preview['preview']['episodes']==1 and preview['preview']['kept']==1 and missing_movie in preview['preview']['warnings'];checks+=4
 expect(request('/admin/recovery/'+job,user=OWNER),200,'Recovered movie')
 expect(request('/admin/recovery/'+job,user=VIEWER),404)
 expect(form('/api/admin/recovery',{'action':'apply','id':job,'confirm':'yes'},VIEWER),403)
 expect(form('/api/admin/recovery',{'action':'apply','id':job}),400,'Confirm')
 expect(request('/admin?q=Recovered',user=OWNER),200,'No matching titles')
 _,body=expect(form('/api/admin/recovery',{'action':'apply','id':job,'confirm':'yes'}),200);result=json.loads(body)
 assert result['recovered']=={'titles':3,'episodes':1,'kept':1,'existingSeries':0,'keptEpisodes':0,'skippedEpisodes':0};checks+=1
 titles.extend([restored_movie,restored_series,missing_movie])
 expect(form('/api/admin/recovery',{'action':'apply','id':job,'confirm':'yes'}),200)
 expect(request('/admin/recovery/'+job,user=OWNER),200,'Recovery complete')
 expect(request('/title/'+restored_movie),404)
 expect(request('/title/'+restored_series),404)
 expect(request('/watch/'+restored_movie,user=OWNER),200,'data-stream-type="mp4"')
 _,body=expect(request('/watch/'+restored_movie,user=OWNER),200,'Draft preview');assert b'data-save-progress="no"' in body and b'data-resume-at="0"' in body;checks+=2
 expect(request('/watch/'+restored_movie,user=VIEWER),404)
 expect(request('/watch/'+restored_series,user=VIEWER),404)
 expect(request('/watch/'+restored_series,user=OWNER),200,'Draft preview')
 expect(request('/admin/'+restored_movie,user=OWNER),200,'Preview draft')
 expect(role(VIEWER,'editor'),200)
 expect(request('/watch/'+restored_series,user=VIEWER),200,'Draft preview')
 expect(role(VIEWER,'support'),200)
 expect(request('/watch/'+restored_series,user=VIEWER),404)
 expect(role(VIEWER,'member'),200)
 expect(request('/admin/'+ident,user=OWNER),200,'Integration Movie')
 expect(request('/admin/users',user=OWNER),200,'Users &amp; permissions')
 expect(request('/admin',user=VIEWER),404)
 expect(request('/watch/'+sid,user=VIEWER),200)
 _,body=expect(request('/api/admin/backup?scope=full&confirm=yes',user=OWNER),200);recovered=json.loads(body)
 recovered_rows={t['id']:t for t in recovered['tables']['titles']}
 assert recovered_rows[restored_movie]['status']=='draft' and recovered_rows[restored_movie]['video_asset']==vid and recovered_rows[ident]['title']=='Integration Movie' and recovered_rows[missing_movie]['video_asset'] is None;checks+=4
 assert len([e for e in recovered['tables']['episodes'] if e['title_id']==restored_series])==1;checks+=1
 assert len([e for e in recovered['tables']['audit_events'] if e['action']=='catalog.recover' and e['target_id']==job])==1;checks+=1
 # Recover a real deleted title, with the same ID and byte-range playback afterwards.
 round_id=save_title({**movie,'id':'','title':'Recovery round trip','status':'draft'})
 _,body=expect(request('/api/admin/backup',user=OWNER),200);round_backup=json.loads(body)
 round_backup['tables']['titles']=[t for t in round_backup['tables']['titles'] if t['id']==round_id];round_backup['tables']['episodes']=[]
 expect(form('/api/admin/catalog',{'id':round_id,'action':'delete','confirm':'yes'}),200)
 expect(request('/admin/'+round_id,user=OWNER),404)
 _,body=expect(recovery_file(round_backup,native=True),303);assert not body;checks+=1
 # Obtain another preview for a concurrent retry. Both attempts must describe one import.
 _,body=expect(recovery_file(round_backup),200);round_job=json.loads(body)['redirect'].split('/')[-1]
 from concurrent.futures import ThreadPoolExecutor
 with ThreadPoolExecutor(max_workers=2) as pool:
  results=list(pool.map(lambda _:form('/api/admin/recovery',{'action':'apply','id':round_job,'confirm':'yes'}),range(2)))
 for value in results:expect(value,200)
 expect(request('/admin/'+round_id,user=OWNER),200,'Recovery round trip')
 h,body=expect(request('/assets/'+vid,user=OWNER,headers={'Range':'bytes=0-31'}),206);assert body==video[:32];checks+=1
 print('Checking missing-episode recovery without changing existing records.',flush=True)
 # Back up a real series, then delete one episode and change current metadata.
 partial={**series,'id':'','title':'Partial episode recovery','status':'draft','rights_notes':'CURRENT SOURCE NOTES'}
 partial_id=save_title(partial);partial['id']=partial_id
 for number in (1,2):expect(form('/api/admin/episodes',{'title_id':partial_id,'title':f'Original episode {number}','season':1,'number':number,'video_asset':vid}),200)
 _,body=expect(request('/api/admin/backup',user=OWNER),200);partial_backup=json.loads(body)
 partial_backup['tables']['titles']=[t for t in partial_backup['tables']['titles'] if t['id']==partial_id]
 partial_backup['tables']['episodes']=[e for e in partial_backup['tables']['episodes'] if e['title_id']==partial_id]
 kept_episode,lost_episode=sorted(partial_backup['tables']['episodes'],key=lambda e:e['number'])
 partial['title']='Keep current series name';partial['description']='Keep current series description';save_title(partial)
 expect(form('/api/admin/episodes',{**{k:v for k,v in kept_episode.items() if v is not None},'title':'Keep current episode name'}),200)
 expect(form('/api/admin/episodes',{'title_id':partial_id,'id':lost_episode['id'],'action':'delete','confirm':'yes'}),200)
 _,body=expect(recovery_file(partial_backup),200);partial_preview=json.loads(body);partial_job=partial_preview['redirect'].split('/')[-1]
 assert {key:partial_preview['preview'][key] for key in ('titles','episodes','kept','existingSeries','keptEpisodes','skippedEpisodes')}=={'titles':0,'episodes':1,'kept':1,'existingSeries':1,'keptEpisodes':1,'skippedEpisodes':0};checks+=1
 expect(request('/admin/recovery/'+partial_job,user=OWNER),200,'Existing draft series')
 expect(request('/admin/recovery/'+partial_job,user=OWNER),200,'Recover missing records')
 # Publishing after preview must block confirmation and must not add the lost episode.
 partial['status']='published';save_title(partial)
 expect(form('/api/admin/recovery',{'action':'apply','id':partial_job,'confirm':'yes'}),400,'no missing')
 _,body=expect(request('/admin/recovery/'+partial_job,user=OWNER),200,'Set this series to Draft');assert b'Recover missing records' not in body;checks+=1
 _,body=expect(recovery_file(partial_backup),200);blocked=json.loads(body)['preview'];assert blocked['episodes']==0 and blocked['skippedEpisodes']==1 and blocked['existingSeries']==0;checks+=1
 _,body=expect(request('/api/admin/backup',user=OWNER),200);blocked_catalog=json.loads(body)['tables'];assert next(t for t in blocked_catalog['titles'] if t['id']==partial_id)['status']=='published' and not any(e['id']==lost_episode['id'] for e in blocked_catalog['episodes']);checks+=2
 # Deliberate Draft selection enables episodes-only recovery, including concurrent retries.
 partial['status']='draft';save_title(partial)
 _,body=expect(recovery_file(partial_backup),200);partial_job=json.loads(body)['redirect'].split('/')[-1]
 _,body=expect(request('/api/admin/backup?scope=full&confirm=yes',user=OWNER),200);before_partial=json.loads(body)['tables']
 with ThreadPoolExecutor(max_workers=2) as pool:
  episode_results=list(pool.map(lambda _:form('/api/admin/recovery',{'action':'apply','id':partial_job,'confirm':'yes'}),range(2)))
 for value in episode_results:
  _,body=expect(value,200);assert json.loads(body)['recovered']=={'titles':0,'episodes':1,'kept':1,'existingSeries':1,'keptEpisodes':1,'skippedEpisodes':0};checks+=1
 h,_=expect(form('/api/admin/recovery',{'action':'apply','id':partial_job,'confirm':'yes'},native=True),303);assert h['Location'].startswith('/admin/recovery/'+partial_job);checks+=1
 expect(request('/admin/recovery/'+partial_job,user=OWNER),200,'Recovery complete')
 _,body=expect(request('/api/admin/backup?scope=full&confirm=yes',user=OWNER),200);after_partial=json.loads(body)['tables']
 assert next(t for t in before_partial['titles'] if t['id']==partial_id)==next(t for t in after_partial['titles'] if t['id']==partial_id);checks+=1
 assert next(e for e in before_partial['episodes'] if e['id']==kept_episode['id'])==next(e for e in after_partial['episodes'] if e['id']==kept_episode['id']);checks+=1
 assert next(e for e in after_partial['episodes'] if e['id']==lost_episode['id'])==lost_episode;checks+=1
 for table in ('profiles','settings','library_items','watch_progress','support_tickets','support_messages'):
  assert before_partial[table]==after_partial[table],f'Recovery changed {table}';checks+=1
 assert [{k:v for k,v in m.items() if k!='last_seen_at'} for m in before_partial['members']]==[{k:v for k,v in m.items() if k!='last_seen_at'} for m in after_partial['members']];checks+=1
 assert len([event for event in after_partial['audit_events'] if event['action']=='catalog.recover' and event['target_id']==partial_job])==1;checks+=1
 _,body=expect(request('/watch/'+partial_id+'?episode='+lost_episode['id'],user=OWNER),200,'Draft preview');assert b'data-save-progress="no"' in body and b'data-resume-at="0"' in body;checks+=2
 expect(request('/watch/'+partial_id+'?episode='+lost_episode['id'],user=VIEWER),404)
 # A different current ID occupying the same season/number is preserved, not overwritten.
 expect(form('/api/admin/episodes',{'title_id':partial_id,'id':lost_episode['id'],'action':'delete','confirm':'yes'}),200)
 expect(form('/api/admin/episodes',{'title_id':partial_id,'title':'Keep replacement episode','season':1,'number':2,'video_asset':vid}),200)
 _,body=expect(recovery_file(partial_backup),200);slot_preview=json.loads(body);assert slot_preview['preview']['episodes']==0 and slot_preview['preview']['skippedEpisodes']==1 and 'another record' in str(slot_preview['preview']['warnings']);checks+=1
 expect(form('/api/admin/recovery',{'action':'apply','id':slot_preview['redirect'].split('/')[-1],'confirm':'yes'}),400,'no missing')
 cross_parent=json.loads(json.dumps(partial_backup));cross_parent['tables']['episodes']=[{**lost_episode,'id':base_episode['id']}]
 expect(recovery_file(cross_parent),409,'another title')
 wrong_parent=json.loads(json.dumps(partial_backup));wrong_parent['tables']['titles']=[{**wrong_parent['tables']['titles'][0],'id':ident}];wrong_parent['tables']['episodes']=[{**lost_episode,'id':'stream-test-wrong-parent-episode','title_id':ident}]
 _,body=expect(recovery_file(wrong_parent),200);wrong_preview=json.loads(body)['preview'];assert wrong_preview['episodes']==0 and wrong_preview['skippedEpisodes']==1 and 'not a series' in str(wrong_preview['warnings']);checks+=1
 # Missing bytes and an incorrect manifest media type never acquire a playable reference.
 missing_episode_backup=json.loads(json.dumps(partial_backup));missing_episode_backup['tables']['episodes']=[{**lost_episode,'id':'stream-test-missing-episode-media','number':3,'video_asset':'unavailable-backup-file','video_url':None},{**lost_episode,'id':'stream-test-wrong-kind-link','number':4,'video_asset':None,'video_url':'/assets/'+vid}]
 missing_episode_backup['tables']['assets']=[{**a,'kind':'poster'} if a['id']==vid else a for a in missing_episode_backup['tables']['assets']]
 _,body=expect(recovery_file(missing_episode_backup),200);missing_ep_preview=json.loads(body);assert missing_ep_preview['preview']['episodes']==2 and partial_id in missing_ep_preview['preview']['warnings'];checks+=1
 expect(form('/api/admin/recovery',{'action':'apply','id':missing_ep_preview['redirect'].split('/')[-1],'confirm':'yes'}),200)
 _,body=expect(request('/api/admin/backup',user=OWNER),200);missing_ep_catalog=json.loads(body)['tables']
 for episode_id in ('stream-test-missing-episode-media','stream-test-wrong-kind-link'):
  restored_episode=next(e for e in missing_ep_catalog['episodes'] if e['id']==episode_id);assert restored_episode['video_asset'] is None and restored_episode['video_url'] is None;checks+=1
 assert any(e['title']=='Keep replacement episode' for e in missing_ep_catalog['episodes']);checks+=1
 expect(form('/api/admin/catalog',{**partial,'status':'published'}),400,'episode with a video')
 expect(form('/api/admin/catalog',{'id':partial_id,'action':'delete','confirm':'yes'}),200)
 print('Checking complete private media lists, pagination and explicit size limits.',flush=True)
 expect(request('/admin/media-backup',user=OWNER),200,'Download full file list')
 expect(request('/admin/media-backup'),307)
 expect(request('/admin/media-backup',user=VIEWER),404)
 expect(request('/api/admin/media-backup'),401)
 expect(request('/api/admin/media-backup',user=VIEWER),403)
 for staff_role in ('editor','support','admin'):
  expect(role(VIEWER,staff_role),200)
  expect(request('/admin/media-backup',user=VIEWER),404)
  expect(request('/api/admin/media-backup',user=VIEWER),403)
 expect(role(VIEWER,'member'),200)
 incomplete=start_upload(b'WEBVTT\n','excluded-incomplete.vtt','subtitle','text/vtt')
 h,body=expect(request('/api/admin/media-backup',user=OWNER),200);manifest=json.loads(body)
 _,body=expect(request('/api/admin/backup',user=OWNER),200);ready_files=json.loads(body)['tables']['assets']
 assert manifest['format']=='ahsan-stream-media-manifest' and manifest['version']==1 and manifest['mediaIncluded'] is False and manifest['storageVerified'] is False;checks+=4
 assert 'attachment;' in h['Content-Disposition'] and 'no-store' in h['Cache-Control'] and h['X-Content-Type-Options']=='nosniff';checks+=3
 assert manifest['totalFiles']==len(ready_files) and manifest['totalBytes']==sum(a['size'] for a in ready_files);checks+=2
 assert {f['id'] for f in manifest['files']}=={f['id'] for f in ready_files} and incomplete['id'] not in {f['id'] for f in manifest['files']};checks+=2
 assert all(set(f)=={'id','object_key','name','kind','content_type','size','created_at','download_path'} for f in manifest['files']);checks+=1
 file=next(f for f in manifest['files'] if f['id']==vid)
 h,body=expect(request(file['download_path'],user=OWNER),200);assert body==video and 'attachment;' in h['Content-Disposition'];checks+=2
 expect(request(file['download_path'],user=VIEWER),403)
 expect(request('/admin/media-backup?q=excluded-incomplete',user=OWNER),200,'No matching ready files')
 expect(request('/admin/media-backup?q=%25',user=OWNER),200,'No matching ready files')
 _,body=expect(request('/admin/media-backup?q=local-trailer&kind=video',user=OWNER),200,'local-trailer.mp4');assert b'poster.png' not in body;checks+=1
 expect(request('/admin/media-backup?page=999999',user=OWNER),200,'Page 1')
 expect(request('/api/admin/upload','POST',{'action':'cancel','id':incomplete['id']},OWNER),200)
 # Local-only metadata fixtures test files beyond the old latest-100 list. No R2 bytes are invented.
 media_fixture_columns='id,owner_id,object_key,name,kind,content_type,size,status,upload_id,parts,created_at'
 def fixture_media(first,last):
  local_sql(f"WITH RECURSIVE numbers(n) AS (SELECT {first} UNION ALL SELECT n+1 FROM numbers WHERE n<{last}) INSERT INTO assets ({media_fixture_columns}) SELECT printf('stream-test-media-list-%05d',n),'stream-test-owner',printf('local-missing-fixture/%05d.vtt',n),printf('stream-test-media-list-%05d.vtt',n),'subtitle','text/vtt',1,'ready','local-only-upload-secret','local-only-part-secret',42 FROM numbers")
 fixture_media(0,100)
 _,body=expect(request('/api/admin/media-backup',user=OWNER),200);full_manifest=json.loads(body)
 assert full_manifest['totalFiles']==manifest['totalFiles']+101 and len([f for f in full_manifest['files'] if f['id'].startswith('stream-test-media-list-')])==101;checks+=2
 assert all(secret not in body.decode() for secret in ('local-only-upload-secret','local-only-part-secret',OWNER['oai-authenticated-user-email']));checks+=3
 _,body=expect(request('/admin/media-backup?q=stream-test-media-list&kind=subtitle&page=1',user=OWNER),200,'101 matching ready files');assert body.count(b'>Download file</a>')==25;checks+=1
 _,body=expect(request('/admin/media-backup?q=stream-test-media-list&page=5',user=OWNER),200,'stream-test-media-list-00000.vtt');assert body.count(b'>Download file</a>')==1 and b'>Next</a>' not in body;checks+=2
 expect(request('/admin/media-backup?q=stream-test-media-list&page=999999',user=OWNER),200,'Page 5')
 fixture_media(101,10000)
 expect(request('/api/admin/media-backup',user=OWNER),413,'10,000')
 local_sql("DELETE FROM assets WHERE id LIKE 'stream-test-media-list-%'")
 _,body=expect(request('/api/admin/media-backup',user=OWNER),200);assert json.loads(body)['totalFiles']==manifest['totalFiles'];checks+=1
 # Readiness checks distinguish metadata from actual object presence.
 expect(request('/admin/checks',user=OWNER),200,'Recovered missing video')
 expect(request('/admin/checks',user=VIEWER),404)
 expect(request('/admin/checks?mode=files',user=OWNER),200,'File present · size matches')
 expect(request('/admin/checks?page=999999',user=OWNER),200,'Page 1')
 expect(request('/admin/media?q=local-trailer&kind=video&status=ready',user=OWNER),200,'Download')
 _,body=expect(request('/admin/media?q=local-trailer&kind=video&status=ready',user=OWNER),200);assert b'poster.png' not in body and b'In use' in body;checks+=2
 expect(request('/admin/media?q=%25',user=OWNER),200,'No matching files')
 expect(request('/admin/media?q='+urllib.parse.quote('very-long-file-name-'*10),user=OWNER),200,'No matching files')
 expect(request('/admin?q='+urllib.parse.quote('very-long-title-name-'*10),user=OWNER),200,'No matching titles')
 expect(request('/admin/users?q='+urllib.parse.quote('very-long-account-name-'*10),user=OWNER),200,'No matching account')
 expect(request('/admin/media?page=99999',user=OWNER),200,'Page 1')
 # Private stored catalog copies: real R2 bytes, bounded capacity and additive recovery.
 import uuid,hashlib
 expect(request('/admin/backups',user=OWNER),200,'Saved backups')
 expect(request('/admin/backups',user=VIEWER),404)
 expect(request('/admin/backups'),307)
 expect(request('/api/admin/backups?id='+str(uuid.uuid4())),401)
 expect(form('/api/admin/backups',{'action':'create','request_id':'invalid'}),400)
 expect(form('/api/admin/backups',{'action':'create','request_id':str(uuid.uuid4())},VIEWER),403)
 expect(request('/api/admin/backups','POST',b'action=create',OWNER,{'Content-Type':'application/x-www-form-urlencoded','Origin':'https://outside.example'}),403)
 expect(form('/api/admin/members',{'action':'role','user_id':VIEWER['oai-authenticated-user-id'],'email':VIEWER['oai-authenticated-user-email'],'role':'admin','confirm':'yes'}),200)
 expect(request('/admin/backups',user=VIEWER),404)
 expect(form('/api/admin/backups',{'action':'create','request_id':str(uuid.uuid4())},VIEWER),403)
 expect(form('/api/admin/members',{'action':'role','user_id':VIEWER['oai-authenticated-user-id'],'email':VIEWER['oai-authenticated-user-email'],'role':'member','confirm':'yes'}),200)
 copy_title=save_title({**movie,'id':'','title':'Stored backup recovery','status':'draft'})
 copy_id=str(uuid.uuid4());backup_ids.append(copy_id)
 _,body=expect(form('/api/admin/backups',{'action':'create','request_id':copy_id}),200)
 assert json.loads(body)['backup']=={'id':copy_id,'status':'ready'};checks+=1
 headers,copy_bytes=expect(request('/api/admin/backups?id='+copy_id,user=OWNER),200)
 copied=json.loads(copy_bytes)
 assert copied['scope']=='catalog' and copied['mediaIncluded'] is False and 'members' not in copied['tables'] and 'profiles' not in copied['tables'];checks+=1
 assert copied['savedCatalogCopiesIncluded'] is False and 'catalog_backups' not in copied['tables'];checks+=1
 assert copy_title in [t['id'] for t in copied['tables']['titles']] and 'attachment' in headers['Content-Disposition'] and 'no-store' in headers['Cache-Control'];checks+=1
 _,full_copy_bytes=expect(request('/api/admin/backup?scope=full&confirm=yes',user=OWNER),200);full_copy=json.loads(full_copy_bytes)
 saved_copy=next(record for record in full_copy['tables']['catalog_backups'] if record['id']==copy_id)
 assert saved_copy['status']=='ready' and saved_copy['owner_id']==OWNER['oai-authenticated-user-id'] and saved_copy['size']==len(copy_bytes) and saved_copy['sha256']==hashlib.sha256(copy_bytes).hexdigest();checks+=1
 assert full_copy['savedCatalogCopiesIncluded'] is True and full_copy['incompleteCatalogCopiesIncluded'] is False and full_copy['temporaryRecoveryPreviewsIncluded'] is False and full_copy['mediaIncluded'] is False;checks+=1
 assert 'catalog_recoveries' not in full_copy['tables'] and all('upload_id' not in record and 'parts' not in record for record in full_copy['tables']['assets']);checks+=1
 expect(request('/api/admin/backups?id='+copy_id,user=VIEWER),403)
 expect(form('/api/admin/backups',{'action':'create','request_id':copy_id}),200)
 headers,_=expect(form('/api/admin/backups',{'action':'create','request_id':copy_id},native=True),303);assert headers['Location']=='/admin/backups?notice=saved';checks+=1
 expect(request('/admin/backups',user=OWNER),200,'1 of 10')
 # Corrupt metadata must block both downloads and recovery preview, without changing catalog.
 local_sql(f"UPDATE catalog_backups SET sha256='bad-hash' WHERE id='{copy_id}' AND owner_id='stream-test-owner'")
 expect(request('/api/admin/backups?id='+copy_id,user=OWNER),409,'integrity')
 expect(form('/api/admin/backups',{'action':'preview','id':copy_id}),409,'integrity')
 local_sql(f"UPDATE catalog_backups SET sha256='{hashlib.sha256(copy_bytes).hexdigest()}' WHERE id='{copy_id}' AND owner_id='stream-test-owner'")
 expect(form('/api/admin/catalog',{'id':copy_title,'action':'delete','confirm':'yes'}),200)
 _,body=expect(form('/api/admin/backups',{'action':'preview','id':copy_id}),200)
 saved_job=json.loads(body)['redirect'].split('/')[-1]
 expect(request('/admin/recovery/'+saved_job,user=OWNER),200,'Stored backup recovery')
 _,body=expect(form('/api/admin/recovery',{'action':'apply','id':saved_job,'confirm':'yes'}),200);assert json.loads(body)['recovered']['titles']==1;checks+=1
 expect(request('/admin/'+copy_title,user=OWNER),200,'Preview draft')
 expect(request('/title/'+copy_title,user=VIEWER),404)
 # Two simultaneous Save submissions must reserve a single object and audit event.
 concurrent_copy=str(uuid.uuid4());backup_ids.append(concurrent_copy)
 with ThreadPoolExecutor(max_workers=2) as pool:
  copies=list(pool.map(lambda _:form('/api/admin/backups',{'action':'create','request_id':concurrent_copy}),range(2)))
 assert all(copy[0] in (200,409) for copy in copies) and any(copy[0]==200 for copy in copies);checks+=1
 expect(request('/api/admin/backups?id='+concurrent_copy,user=OWNER),200)
 expect(request('/admin/backups',user=OWNER),200,'2 of 10')
 _,body=expect(request('/api/admin/backup?scope=full&confirm=yes',user=OWNER),200)
 assert len([event for event in json.loads(body)['tables']['audit_events'] if event['action']=='backup.save' and event['target_id']==concurrent_copy])==1;checks+=1
 while len(backup_ids)<10:
  next_copy=str(uuid.uuid4());backup_ids.append(next_copy)
  expect(form('/api/admin/backups',{'action':'create','request_id':next_copy}),200)
 expect(form('/api/admin/backups',{'action':'create','request_id':str(uuid.uuid4())}),409,'10')
 expect(request('/admin/backups',user=OWNER),200,'10 of 10')
 _,body=expect(request('/api/admin/backups?id='+copy_id,user=OWNER),200);assert body==copy_bytes;checks+=1
 expect(form('/api/admin/backups',{'action':'remove','id':copy_id}),400,'Confirm')
 expect(form('/api/admin/backups',{'action':'remove','id':copy_id,'confirm':'yes'},VIEWER),403)
 expect(form('/api/admin/backups',{'action':'remove','id':copy_id,'confirm':'yes'}),200)
 expect(request('/api/admin/backups?id='+copy_id,user=OWNER),404)
 expect(form('/api/admin/backups',{'action':'remove','id':copy_id,'confirm':'yes'}),200)
 expect(request('/admin/'+copy_title,user=OWNER),200,'Stored backup recovery')
 expect(request('/assets/'+vid,user=OWNER,headers={'Range':'bytes=0-31'}),206)
 expect(request('/admin/media',user=OWNER),200,'Pause upload')
 print(f'PASS: {checks} local integration checks covering streaming/accounts, roles, support, media, atomic catalog recovery, stored R2 backups, integrity, owner privacy, concurrent retries and bounded capacity.',flush=True)
except BaseException:
 log.seek(0);print('Local Worker diagnostics:',log.read().decode(errors='replace')[-5000:],flush=True)
 raise
finally:
 # A failed startup must not send fixture mutations to another running server.
 cleanup_deadline=time.monotonic()+30
 if worker_ready and worker.poll() is None:
  for ident in backup_ids:
   try:form('/api/admin/backups',{'action':'remove','id':ident,'confirm':'yes'})
   except Exception:pass
  for user in [VIEWER,OTHER]:
   try:
    form('/api/admin/members',{'action':'status','user_id':user['oai-authenticated-user-id'],'email':user['oai-authenticated-user-email'],'status':'active','confirm':'yes'})
    form('/api/admin/members',{'action':'role','user_id':user['oai-authenticated-user-id'],'email':user['oai-authenticated-user-email'],'role':'member','confirm':'yes'})
   except Exception:pass
  for user in [VIEWER,OTHER,OWNER]:
   try:form('/api/account/manage',{'action':'delete-data','confirm':'yes'},user)
   except Exception:pass
  for ident in titles:
   try:form('/api/admin/catalog',{'id':ident,'action':'delete','confirm':'yes'})
   except Exception:pass
  for ident in assets:
   try:form('/api/admin/assets',{'id':ident,'confirm':'yes'})
   except Exception:pass
  try:form('/api/admin/settings',{'show_samples':'yes'})
  except Exception:pass
  try:form('/api/admin/operations',{})
  except Exception:pass
 worker.terminate()
 try:worker.wait(timeout=10)
 except subprocess.TimeoutExpired:worker.kill();worker.wait()
 # These statements are explicitly local and remove only the fixture identities.
 if worker_ready:
  for sql in ["DELETE FROM assets WHERE id LIKE 'stream-test-media-list-%'","DELETE FROM catalog_backups WHERE owner_id LIKE 'stream-test-%'","DELETE FROM catalog_recoveries WHERE owner_id LIKE 'stream-test-%'","DELETE FROM support_tickets WHERE user_id LIKE 'stream-test-%'","DELETE FROM audit_events WHERE actor_id LIKE 'stream-test-%'","DELETE FROM members WHERE user_id LIKE 'stream-test-%'","DELETE FROM settings WHERE key LIKE 'support_quota:stream-test-%' OR (key='owner_user_id' AND value LIKE 'stream-test-%')"]:
   subprocess.run(['node','--import','./scripts/sites-env.mjs','./node_modules/wrangler/bin/wrangler.js','d1','execute','DB','--local','--config','dist/server/wrangler.json','--persist-to','.wrangler/state','--command',sql],cwd=ROOT,env=LOCAL_ENV,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 log.close()
