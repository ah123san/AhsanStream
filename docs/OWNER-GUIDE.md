# Ahsan Stream — Owner A–Z operating guide

Web operating guide · 12 October 2026

Roman Urdu guide. Button names match the existing website. This guide does not activate payments, change hosting access or certify launch readiness.

## Contents

- [1. Pehli dafa Owner ke taur par shuru karein](#start)
- [2. Viewer signup, Google aur sign out](#login)
- [3. Video, poster aur subtitle upload karein](#upload)
- [4. Slow internet, pause aur resume](#resume)
- [5. Apni movie add karein](#movie)
- [6. Series, seasons aur episodes add karein](#series)
- [7. Edit, unpublish aur title remove karein](#edit)
- [8. Media reuse aur unused files remove karein](#media-cleanup)
- [9. Profile, settings, lists aur history](#viewers)
- [10. Kisi ko staff/admin banayein ya access hataein](#staff)
- [11. Viewer support aur staff replies](#support)
- [12. Free viewing aur monthly/yearly paid plans](#free-paid)
- [13. Payment orders, receipts aur review](#orders)
- [14. Announcement aur playback pause](#availability)
- [15. Rozana aur release ke waqt routine](#daily)
- [16. Complete backup set banayein](#backup)
- [17. Downloaded backup ko offline verify karein](#offline-check)
- [18. Missing catalog records recover karein](#catalog-recovery)
- [19. Proper isolated hosted recovery](#hosted-recovery)
- [20. Failed release / outage ka rollback](#rollback)
- [21. Error aaye to kya karein?](#troubleshooting)
- [22. Hosting, domain, cost aur buyer handover](#sale)
- [23. Final acceptance aur A–Z walkthrough](#acceptance)

## Role reference

| Role | Access |
| --- | --- |
| Member | Video dekhna aur apna profile, settings, list/history aur support manage karna. |
| Editor | Movies, series, episodes aur media manage karna. |
| Support | Support inbox aur staff replies/status manage karna. |
| Admin | Catalog, media, support aur Analytics. Owner-only Activity audit, users, billing, backups aur ownership controls nahi. |
| Owner | Staff permissions, website settings, billing, private backups aur launch/handover review. Hosting ownership alag hai. |

<a id="start"></a>
## 1. Pehli dafa Owner ke taur par shuru karein

Website kholne se le kar Studio tak.

1. Website kholein, Profile ya Sign in chunein aur Continue with ChatGPT se apne asal Owner account mein sign in karein.
2. Profile mein website role Owner check karein. Manage website se Studio kholein. Sirf email ya display name milne se kisi account ko Owner access nahi milta.
3. Studio mein Catalog, Media uploads, Users & permissions, Website & backups, Membership & payments aur Handover ke links dekhein.
4. Website & backups mein Viewing aur storage status dekhein. Launch & handover mein apne stored titles aur files ki counts dekhein; sample films in counts mein shamil nahi.
5. Launch & handover ke Run your free website steps follow karein: upload, draft, staff preview, publish, separate viewer check aur complete backup. Pehle apni aik movie ka poora flow karein; series ke liye episodes add karein.

**Result check:** Profile mein Owner aur Studio mein Owner controls nazar aayein. Apne asal catalog ki counts samajh aa jayein.

- Current login ChatGPT / Sites manage karta hai. Direct website email/password ya app-owned Google signup available nahi.
- Private hosting audience aur website roles alag hain. Public viewers ka access sirf publish karne se khud open nahi hota.

Open: Profile: /profile · Connected apps: /profile/devices · Launch & handover: /admin/handover

<a id="login"></a>
## 2. Viewer signup, Google aur sign out

Supported sign-in flow aur account ki pehchaan.

1. Viewer pehle hosting ki allowed audience mein ho. Phir Sign up / Sign in se Continue with ChatGPT use kare.
2. Google account use karne ke liye provider ki sign-in screen par Continue with Google chunein; pehle se bana account apne original sign-in method se kholein.
3. Verified sign-in ke baad Profile mein display name, avatar, Account ID aur role check karein. Naya account Member hota hai.
4. Sign out ka website link use karein. Actual hosted browser par dobara protected page khol kar sign-out behavior verify karein; website aur provider session ko aik jaisa assume na karein.

**Result check:** Asli naya viewer apna profile dekh sake; kisi doosray account ka data ya Owner Studio open na kar sake.

Open: Sign up: /signup · Sign in: /signin · Viewer help: /help

<a id="upload"></a>
## 3. Video, poster aur subtitle upload karein

Upload pehle; title se attach baad mein.

1. Studio → Media uploads kholein. Previous upload mein Start a new upload rakhein.
2. File type chunein: MP4 video, Poster image ya WebVTT subtitles. Choose file se sahi file select karein.
3. Video MP4 up to 1 GB, poster JPG/PNG/WebP up to 8 MB, subtitle .vtt up to 1 MB hai. Browser playback ke liye H.264 video/AAC audio ki actual device compatibility check karein.
4. Upload file dabaein. Confirmed progress complete hone dein aur Media library mein Ready status check karein.
5. Details & usage se file ka naam, size aur ID compare karein. Sirf upload karne se movie publish nahi hoti; movie/episode form mein file choose karke Save karna hota hai.

**Result check:** Sahi file Ready ho aur Open se play/image/caption file expected ho. Codec ya video quality ka faisla sirf Ready status se na karein.

- Is version mein upload ke baad automatic video encoding ya multiple-quality copies nahi banti.
- Larger videos ke liye apne supported host ka direct HTTPS MP4/HLS link use ho sakta hai; external availability aur browser CORS separately test karein.

Open: Media uploads: /admin/media

<a id="resume"></a>
## 4. Slow internet, pause aur resume

Wahi session aur asal file dobara use karein.

1. Isi page par Pause upload / Resume upload controls use karein. Temporary network failures ke limited retries ka result dekhein.
2. Refresh ya page dobara kholne ke baad Previous upload chunein; older session ke liye Media library → Incomplete → Details & usage / Resume use karein.
3. Wahi original file dobara select karein. Saved chunk fingerprints confirmed bytes check karte hain; changed file ko replacement samajh kar force na karein.
4. Agar access-changed error aaye to Owner se role/status check karwayein. Sirf original uploader current Catalog access ke saath session complete kar sakta hai.
5. Completion pehle freeze ho chuki ho to original session ko resume karein. Cancel/remove sirf tab confirm karein jab session abandon karna ho.

**Result check:** Resume ke baad aik Ready file aur expected original bytes milen; title link sahi file par ho.

- Already-issued storage work ko role revocation undo nahi karta. Refused part/ready metadata publish nahi hoti.
- Repeated refresh ya naya duplicate upload start karne se pehle existing session ka status check karein.

Open: Incomplete uploads: /admin/media?status=uploading

<a id="movie"></a>
## 5. Apni movie add karein

Draft se verified published movie tak.

1. Catalog → Add movie kholein. Type Movie aur Visibility Draft rakhein.
2. Title, Release year, Duration, Audio language, Genres, Description aur Creator / studio fill karein. Genres commas se alag karein.
3. Content rating informational label hai. Private Content source / permissions notes mein source aur apne documents ka reference rakhein.
4. Artwork & playback mein uploaded poster/video/subtitle select karein. Search all files / Browse all uploads se older file dhoondein. Hosted link tab use hota hai jab uploaded file selected na ho.
5. Save title dabaein. Review before publishing kholein, draft preview play karein aur optional poster/captions check karein.
6. Sahi result ke baad title edit karke Visibility Published aur Save title karein. View website se title page dobara kholein.

**Result check:** Movie collection mein nazar aaye aur actual viewer account/device se Watch now, seek aur captions expected hon.

- Private permission note viewing rights ka verification document nahi. Apne actual content permissions saath rakhein.
- Published save missing/unfinished/wrong video ko refuse kar sakta hai; error ke baad title ko assume-published na karein.

Open: Add movie: /admin/new?type=movie · Catalog: /admin

<a id="series"></a>
## 6. Series, seasons aur episodes add karein

Pehle series draft; phir uske episodes.

1. Catalog → Add series mein Type Series aur Visibility Draft chunein. Series details/poster fill karke Save title karein.
2. Series editor ke Add episode form mein Episode title, Season, Episode number, Duration aur optional description fill karein.
3. Har episode ka video aur optional subtitle alag choose karein. Add episode / Save episode dabaein. Season aur episode number ka pair unique rakhein.
4. Season filters aur pages se poori list review karein. Preview episode aur Review before publishing se har relevant video test karein.
5. Series ko Published save karein. Actual viewer se episode order, Previous/Next, captions aur resume verify karein.

**Result check:** Sahi season/number order mein episodes hon; published series ki har episode ka usable video ho.

- Series title form ka movie video field episode videos replace nahi karta.
- Published series ki last episode remove karne se pehle series Draft karein.

Open: Add series: /admin/new?type=series · Catalog checks: /admin/checks

<a id="edit"></a>
## 7. Edit, unpublish aur title remove karein

Saved changes aur stale-page conflicts samjhein.

1. Catalog mein existing title kholein. Sirf intended fields badlein aur Save title karein. Episode ke liye usi episode ka Edit episode use karein.
2. Viewer collection se title hide karne ke liye Visibility Draft save karein.
3. Agar 409 changed-record message aaye to apni edits copy karein, page refresh karke latest saved version review karein aur intended edits dobara apply karein.
4. Remove title/episode ki confirmation sirf permanent record removal ke liye karein. Pehle backup rakhein aur related saved-list/history impact review karein.

**Result check:** Page dobara kholne par saved values sahi hon; Draft title ordinary viewers ko available na ho.

- Title removal uploaded media files ko automatically delete nahi karta. Unused media ko alag review karein.
- Content rating parental-control lock nahi; missing parental protection ko is label se assume na karein.

Open: Catalog: /admin · Backups: /admin/backups

<a id="media-cleanup"></a>
## 8. Media reuse aur unused files remove karein

Shared file ko delete karne se pehle usage check.

1. Media library mein filename/type/status filters use karein. Details & usage se linked titles/episodes ki tamam pages dekhein.
2. Reuse ke liye movie/episode media picker mein wahi completed file choose karein aur form Save karein.
3. Delete se pehle har title/episode reference remove ya replace karein. In use file ka removal blocked rahega.
4. Unused file → Remove ki confirmation review karein. Removal pending aaye to us filter se Finish removal use karein; pending file ko reattach na karein.

**Result check:** Retained titles sahi videos use karein; confirmed unused removal ke baad file library se hat jaye.

- Aik shared file kai titles use kar sakte hain. Filename ke bajaye full selected ID/usage compare karein.

Open: Media library: /admin/media · Removal pending: /admin/media?status=deleting

<a id="viewers"></a>
## 9. Profile, settings, lists aur history

Viewer apna experience manage karta hai.

1. Profile se display name/avatar save karein; account ID aur role separately dikhte hain.
2. Settings ke har section mein intended preferences choose karke Save settings dabaein. Roman Urdu, appearance, text size, contrast aur reduced motion display section mein hain.
3. Title se Add to my list use karein. My list mein search, Movies/Series filter aur sort ke baad Apply karein.
4. Watch history/resume enabled ho to unfinished videos continue karein. Auto-next opt-in ke baad countdown Cancel bhi ho sakta hai.
5. Clear history/list/reset settings/delete website data ke confirmation screen ko pehle parhein. Website-data deletion ChatGPT account, uploaded catalog aur financial/security records ko automatically delete nahi karti.
6. Member apna access bhi band karna chahe to Settings → Account access → Close my website account khole. Pehle Download my data first use kare, phir apna displayed email aur deletion confirmation de. Profile/list/history/support conversations delete, access suspend aur app keys revoke hoti hain.

**Result check:** Confirmed save par appearance F5 ke baghair apply ho; dobara kholne par preferences/list/history apne account ki hon aur doosray viewer ki information nazar na aaye.

- History band karne se pending progress ki final save bhi refuse hoti hai; purani history separately clear karein. Clear history akelay future recording band nahi karta.
- Settings changed while saving aaye to isi section ki intended choices retain karke dobara Save settings karein. Doosray section ki confirmed changes overwrite nahi hoti.
- Purani preferences document kharab/non-object ho to explicit valid section save usay repair karta hai. Profile name/avatar/creation time preserve rehte hain; unreadable preferences ke baaqi sections defaults use karte hain.
- Account pending request ke dauran suspend ho to profile/settings/list/history write refuse hoti hai. Authorized access restore honay par current choices review karke retry karein; own-data deletion aur Support ke supported suspended paths alag rehte hain.

Open: Profile: /profile · Settings: /settings · My list: /library · Watch history: /profile/history

<a id="staff"></a>
## 10. Kisi ko staff/admin banayein ya access hataein

Verified account ID aur email dono compare karein.

1. Private hosting mein pehle us person ka viewing access separately arrange karein. Website role khud hosting invitation create nahi karta.
2. Person ko website sign in karke Profile kholne dein. Unka Profile Account ID aur verified email lein; password/OTP nahi.
3. Owner → Users & permissions mein email/ID search karein. Dono values compare karke Website role select karein.
4. Account confirmation check karke Save role karein. Suspended person ko authorized karna ho to Active status ki separate confirmation aur Save access bhi karein.
5. Person dobara Profile/Studio khole aur expected controls verify kare. Staff hataane ke liye Member; suspension ke liye Suspended choose karke correct confirmation save karein.
6. Suspended + Apply this access change + Save access viewing data rakhta hai lekin pending/connected app keys revoke karta hai. Active restore karne ke baad apps dobara connect karni hoti hain.
7. Viewing data bhi remove karna ho to correct account ka Delete viewing data & disable access kholein. Agla page parhne ke baad displayed email type karein aur confirmation check karke removal save karein. Deleted data Active restore se wapas nahi aata.

**Result check:** Naya role next load par sahi ho aur unauthorized page/API refused ho. Hosting access separately review ho.

- Only Owner staff appoint kar sakta hai. Admin role hosting/domain/merchant ownership transfer nahi karta.
- Role/status changed ho to open stale forms refresh karein; pending writes bhi current permission check karti hain.
- Invalid restored role/status par viewing aur staff access restricted hain. Owner Account ID/email verify kare, phir Needs review card se valid role aur Active/Suspended status explicitly select/save kare. Dono fields repair honay tak access assume na kare.

Open: Users & permissions: /admin/users · Permission activity: /admin/activity

<a id="support"></a>
## 11. Viewer support aur staff replies

Issue ka context aur confirmation saath rakhein.

1. Viewer Help/Support se category, subject aur message fill karke Send kare. Playback report relevant title/episode ka context retain kar sakta hai.
2. Support staff/Owner → Support inbox mein subject, initial message, email/category/request ID aur status filters use kare.
3. Conversation khol kar Older/Newer/Latest pages review karein. Reply aur Open/In progress/Resolved status save karein.
4. Send confirmation missing ho to message copy karein aur conversation check karein. Existing same-form retry idempotent hai; already-visible reply ko naya message bana kar resend na karein.
5. Stale conversation conflict aaye to latest replies/status review karke nayi intended response save karein.

**Result check:** Viewer sirf apni request/replies dekhe; staff reply aik dafa save ho aur correct status nazar aaye.

- Current limits: viewer ke five new requests per day aur conversation mein 100 replies. Full conversation par nayi request ka supported link use karein.

Open: Support inbox: /admin/support · Viewer support: /support

<a id="free-paid"></a>
## 12. Free viewing aur monthly/yearly paid plans

Draft prices aur live activation alag steps hain.

1. Filhaal Viewing Free rakhein. Starting drafts $1 USD aik mahina aur $10 USD aik saal hain. Membership & payments mein Currency, Monthly price aur Yearly price review karke draft confirmation aur Save both plan drafts use karein.
2. Draft price charge nahi karta. Current ChatGPT Sites hosting financial transactions support nahi karti. Yahan viewing free aur checkout closed rakhein; provider sandbox/live tests ke liye pehle permitted hosting aur verified identity/data migration tayyar karein.
3. Approved account/sandbox ke saath Test monthly checkout aur Test yearly checkout alag use karein. Real success/failure/cancellation, duplicate events, monthly/yearly expiry, plan switch, renewal/refund cases record karein.
4. Gateway jab exact saved prices/currency accept kare, manual renewal policy, reachable verified payment events aur private uploaded-video access verify hon, tab protected runtime settings se live activation karein.
5. Dono prices ka reviewed token approve hota hai. Aik bhi price/currency badalne par naya approval required hai; existing invoices apna saved price, currency aur duration retain karti hain. Customer ko monthly ya yearly choice, poori amount aur renewal terms checkout se pehle dikhni chahiyein.

**Result check:** Real provider test aur saved order/membership match hon; failed/duplicate/foreign events paid access na dein. Free mode bina unintended charge ke chale.

- Merchant/webhook keys source, browser form, backup ya chat mein paste na karein; native protected hosting secrets use karein.
- Current monthly/yearly purchases manual renewal hain; automatic recurring debits implemented nahi. Calendar month UTC mein count hota hai; January 31 ka next period February ke last valid din tak hota hai.
- Customer suspend ho to pending start/retry/check provider request refuse hoti hai. Authorized saved invoice retain rehti hai aur reauthorization ke baad wahi request retry hoti hai; suspension khud charge cancel/refund nahi karti. Already verified financial outcome record hota hai, lekin suspended viewing allow nahi hoti.
- Purane annual PKR records preserve rehte hain. Legacy draft ko upgrade karte waqt monthly amount aur currency explicitly review karein; existing invoices convert nahi hoti.
- Private hosting payment callback ko block kar sakti hai. Verified reachability ke liye bypass token share ya audience silently change na karein.

Open: Membership & payments: /admin/billing · Viewer membership: /membership

<a id="orders"></a>
## 13. Payment orders, receipts aur review

Provider-confirmed state ko records se compare karein.

1. Review all payment orders mein account/email/order/provider reference aur live/sandbox/status filters use karein.
2. Order khol kar saved amount, currency, purchased duration, status, events aur review note dekhein. Valid provider status reconciliation supported control se check karein.
3. Unbound pending customer checkout par Retry this checkout current approved offer ke saath wahi invoice reuse kar sakta hai.
4. Review acknowledgment ke liye current event fingerprint aur consent zaroori hai. Is se payment status manually Paid nahi hota.
5. Viewer apni receipt/history se amount, expiry aur confirmed status verify kare. Refund/reversal actual provider state aur recorded membership se compare karein.

**Result check:** Live aur sandbox records alag hon; browser success return se akelay paid access na mile.

- Order counts verified income/bank settlement ka substitute nahi. No manual mark-paid control hai.

Open: All payment orders: /admin/billing/orders · Membership: /membership

<a id="availability"></a>
## 14. Announcement aur playback pause

Website ka message aur nayi playback control karein.

1. Website & backups → Viewer announcement mein Message at the top of the website likhein; empty save karne se notice hide hota hai.
2. Temporary outage/recovery ke liye Temporarily pause starting videos for viewers check karein aur pause confirmation ke saath Save website settings karein.
3. Actual ordinary viewer se pause notice check karein. Authorized staff draft previews separately available reh sakte hain.
4. Issue resolve/verify hone par pause uncheck karke Save website settings karein; viewer playback dobara verify karein.

**Result check:** Saved notice/pause intended state ho aur new viewer playback us ke mutabiq chale.

- Already buffered/downloaded video pause ya revocation se recall nahi hoti.

Open: Website & backups: /admin/operations

<a id="daily"></a>
## 15. Rozana aur release ke waqt routine

Repeatable operating checks.

1. Catalog/files checks mein missing videos, empty series aur unavailable storage review karein; relevant draft/published title ka actual playback test karein.
2. Apna catalog ready ho to Owner → Catalog → Sample collection mein Show sample movies and series uncheck karke Save setting karein; samples hide hotay hain, apne titles delete nahi hotay.
3. Support inbox aur authorized staff access review karein. Owner Activity mein successful recorded actions inspect karein.
4. Payment mode active ho to uncertain orders/events aur real provider settlement separately reconcile karein.
5. Apne agreed backup schedule par full export, media aur source copies save karein. Website automatic schedule claim nahi karti.
6. Code release se pehle appropriate build/regression checks; publish ke baad native deployment, audience/runtime aur existing records compare karein.

**Result check:** Dated operating log mein issue, responsible person, result aur next action clear ho.

Open: Catalog checks: /admin/checks · Activity: /admin/activity · Analytics: /admin/dashboard

<a id="backup"></a>
## 16. Complete backup set banayein

Source + database + files teen alag copies hain.

1. Website & backups → Full account backup mein private-data confirmation karke Download full backup save karein.
2. Open complete backup list se tamam ready media ki pages aur full manifest download karein; har video/poster/subtitle file separately save karein.
3. Saved catalog copies mein har Ready saved copy ka JSON separately download karein. Catalog/full record export mein us copy ke bytes nahi hote.
4. Copy removal incomplete ho to Saved backups mein Finish removal ki confirmation/save use karein. Ready copy download/preview karne se pehle current Owner permission aur integrity verify hoti hai.
5. Source repository ki matching commit aur immutable migration files ka independent copy rakhein. Passwords/merchant keys backup guide mein store na karein.
6. Date, source/schema revision aur expected table/file counts record karein; private copies live website se alag protected jagah rakhein.

**Result check:** Full JSON ke saath every ready media/copy file, matching source/migrations aur dated record ho.

- Catalog-only JSON accounts/support/billing ka complete backup nahi. Incomplete uploads aur temporary recovery previews exports se excluded hain.
- Browser full export per dataset 10,000 rows / JSON 25 MiB tak bounded hai. Larger data ke liye supported provider-level backup/recovery procedure chahiye.

Open: Download database backups: /admin/operations · Complete media list: /admin/media-backup · Saved copies: /admin/backups

<a id="offline-check"></a>
## 17. Downloaded backup ko offline verify karein

Temporary SQLite rehearsal; live website change nahi hoti.

1. Check downloaded backups se Download recovery check kit save/extract karein. Matching source/schema ka kit use karein.
2. Supported Linux/macOS computer par Python 3.10+ terminal kholein. Full JSON aur all downloaded files ke actual paths set karein.
3. Neechay command run karein. Report ke liye har run mein naya filename use karein; existing file overwrite nahi hoti.
4. Passed/exit 0 ka matlab included records/files match hue. Partial/exit 2 mein records-only/catalog-only ya unverified older media hai. Failed/exit 1 mein issue code/table/row review karke copy correct karein.
5. Report backup ke saath private rakhein. Hosted D1/R2 restore, accounts, provider mapping aur actual playback ko separate test karein.

**Result check:** Dated report mein exact record rehearsal aur required original file fingerprints ka result ho; Partial ko complete recovery na likhein.

- Windows browser website use kar sakta hai; native Windows Python recovery portability is release mein verified nahi. Kit ka supported Linux/macOS environment use karein.
- New complete uploads original chunk SHA-256 preserve karti hain. Older uploads with unknown proof trusted originals se compare karni hongi.

```sh
python3 scripts/verify-recovery.py \
  --backup /path/to/ahsan-stream-full.json \
  --files-dir /path/to/downloaded-files \
  --report /path/to/new-recovery-report.json
```

Open: Check downloaded backups: /admin/recovery-check

<a id="catalog-recovery"></a>
## 18. Missing catalog records recover karein

Preview aur additive drafts; full account restore nahi.

1. Recover catalog from backup mein supported catalog/full JSON choose karke preview banayein.
2. Missing titles/episodes, existing-record preservation aur ready/missing file mappings preview mein review karein.
3. Current preview ki confirmation ke baad sirf missing titles drafts mein aur eligible missing episodes draft series mein add hoti hain; existing published series preserve rehti hai.
4. Recovered draft kholein, missing video/poster/subtitle attach karein, permissions/source check karein aur preview/playback verify karein.
5. Verified draft ko manually Publish save karein. Expired/changed preview par fresh preview banayein.

**Result check:** Existing records intact hon aur recovered records pehle drafts hon. Missing bytes ko JSON backup se restored assume na karein.

- Yeh feature users, passwords, billing, provider configuration ya media bytes ko full destination par restore nahi karta.

Open: Recover catalog: /admin/recovery · Catalog: /admin

<a id="hosted-recovery"></a>
## 19. Proper isolated hosted recovery

Final recovery stage band karne ka evidence.

1. Live Site ko overwrite kiye baghair separate destination agree karein. Source/migrations, complete export aur every required media/copy file ka backup set lock karein.
2. Destination ki verified identity, protected D1/R2 bindings aur native audience configure karein; immutable migrations empty compatible database par apply karein.
3. Qualified operator supported provider tools se records/files import kare aur new account IDs, Owner ID aur provider mappings deliberately review kare. Current catalog recovery full-account import nahi hai.
4. Catalog/episode/file counts, original fingerprints, account access, profiles/settings/list/history, support aur billing deduplication exactly compare karein.
5. Actual destination par sign-in, movie/episode play/seek/captions, staff changes, uploads, export aur real payment-event behavior test karein. Issues resolve aur dated acceptance evidence save karein.

**Result check:** Isolated hosted copy ke successful journeys, matching datasets/files aur confirmed Owner account record hon; empty/synthetic rehearsal ko full launch catalog recovery na likhein.

- No full-account hosted import wizard, scheduled backup or one-click native ownership transfer is claimed.
- Is stage ke liye real catalog/files, permitted separate hosting destination aur actual test accounts chahiyein.

Open: Launch requirements: /admin/handover · Recovery kit: /admin/recovery-check

<a id="rollback"></a>
## 20. Failed release / outage ka rollback

Code rollback aur data recovery ko alag review karein.

1. Issue, time, affected users aur current saved source/version record karein. Zaroorat ho to new playback pause aur announcement save karein.
2. Current source/database/files aur payment events preserve karein. Outage ke baad wali legitimate writes ko old backup se overwrite na karein.
3. Hosting ke supported saved-version deployment procedure se previously passing compatible code deploy karein. Native success aur expected audience/runtime verify karein.
4. Database schema compatible hona separately check karein. Code rollback applied migrations ko undo nahi karta; historical migration files edit/replay na karein.
5. Records/files ka restore required ho to pehle isolated hosted exercise aur confirmed cutover procedure follow karein. Provider events/orders reconcile karein, then exact journeys pass hone par playback resume karein.

**Result check:** Restored service correct source/schema/data use kare; permission, playback, settings, exports aur provider state dated checks pass hon.

- Rollback is a planned operator procedure, an automatic button is not implemented.

Open: Pause/announcement: /admin/operations · Final review: /admin/handover

<a id="troubleshooting"></a>
## 21. Error aaye to kya karein?

Error ke mutabiq safe next step.

1. 403/access changed: actual signed-in account, website role/status aur hosting access review karein. Role regrant ke baad original upload/form ko latest state ke saath retry karein.
2. 409/record changed: apni unsaved text copy karein, latest saved record/conversation refresh karke review karein. Same stale form repeatedly resend na karein.
3. 408/body timeout ya network interruption: connection check karein, response/status review karein aur supported same upload/session retry karein.
4. 413/size limit: displayed file/export limit check karein; incomplete or truncated backup ko complete na label karein.
5. 503/storage unavailable: storage connection aur relevant file check karein; destructive removal ya replacement se pehle issue preserve/report karein.
6. Website & backups ya Launch & handover ka storage connection check five seconds ke baad Check timed out dikhaye to page refresh karke dobara check karein. Is status se files missing ya backup complete hone ka faisla nahi hota; current catalog data preserve rehta hai.
7. Uploaded media ki storage preparation 30 seconds mein ready na ho to retryable timeout milta hai. Retry, phir Play karein. Ye limit chalti hui movie ki duration par nahi; cancelled request ki late file bytes serve nahi hoti.
8. Video failed: displayed player guidance, Try again aur exact file check use karein; actual device codec/CORS/external host aur permissions separately review karein. Systematic issue mein playback pause/support context use karein.

**Result check:** Retry ke baad saved result check ho; duplicate invoice/reply/upload ya lost edits create na hon.

Open: Viewer help: /help · Catalog/file checks: /admin/checks · Support inbox: /admin/support

<a id="sale"></a>
## 22. Hosting, domain, cost aur buyer handover

App Admin aur business ownership aik cheez nahi.

1. Current live URL aur native hosting audience record karein. Domain/custom-domain capability ko selected hosting par confirm karein; website editor khud DNS/ownership transfer nahi karta.
2. Actual storage bytes, viewer traffic/bandwidth, merchant fees aur supported hosting bill se operating cost record karein. Local test counts se production capacity/profit infer na karein.
3. Sale par code, branding, domain, media/content permissions aur allowed account/payment data ka included set agree karein.
4. Buyer ke apne hosting/domain/storage/provider accounts use karein; apna ChatGPT password ya bypass token hand over na karein.
5. Separate verified copy, account mapping, cutover/rollback, operating guide aur agreed support ke baad old staff/hosting access review karein.

**Result check:** Buyer actual agreed assets aur verified hosting Owner access rakhe; sirf website Admin role ko transfer proof na banayein.

Open: Launch & handover: /admin/handover

<a id="acceptance"></a>
## 23. Final acceptance aur A–Z walkthrough

Four fixed launch milestones aur final operating practice.

1. Har milestone ke liye date, actual account/device/hosting, expected result, actual result aur evidence reference record karein.
2. Pending, Passed, Failed ya Blocked clearly likhein. Blocker mein required input/person aur next action mention karein; local assertions ko hosted/device test na mark karein.
3. Owner khud login, staff appointment/removal, movie/episode upload/publish, settings/support, backup check aur outage/rollback process guide se rehearse kare.
4. Unresolved blocking issue close hone aur all four milestones ka passing acceptance record milne par defined web release complete mark karein.
5. Owner ne Android/iPhone/iPad aur Windows apps ko core requirement confirm kiya hai. Shared viewer API/Connected apps stage tayyar hai; actual app delivery, hosted login aur device acceptance abhi baaqi hain. DRM/auto encoding aur extra gateways alag future scope hain.

**Result check:** Dated evidence, operating walkthrough aur rollback instructions ready hon; all four fixed acceptance milestones actually pass hon.

Open: Four completion milestones: /admin/handover

## Final acceptance worksheet

Fill this after actual tests. A blank/Pending result does not close a milestone. Keep sensitive account IDs, payment details, keys and raw backups out of a public report.

| Milestone | Date and tester | Actual account / device / destination | Expected and actual result | Evidence reference | Pending / Passed / Failed / Blocked | Blocker / next action |
| --- | --- | --- | --- | --- | --- | --- |
| Monthly/yearly membership and payments |  |  |  |  | Pending | Provider acceptance of the requested USD prices and manual renewal policy; Approved payment-provider account and sandbox access |
| Live sign-in and audience access |  |  |  |  | Pending | Intended launch audience/domain; Actual test accounts |
| Devices, delivery and security |  |  |  |  | Pending | Owned or licensed launch catalog; Expected first-launch audience and cost budget |
| Recovery and final acceptance |  |  |  |  | Pending | A real recovery dataset and separate destination; Final acceptance review |

### Monthly/yearly membership and payments

- [ ] Sandbox success, failure, cancellation and uncertain payment results are verified against the saved order; a browser return alone never grants access.
- [ ] Duplicate or reordered events cannot grant access twice. Test both durations, mixed renewals, calendar-month boundaries, wrong accounts/amounts/currencies, invalid signatures, expiry, refunds and reversals.
- [ ] Membership checks protect website playback and uploaded video delivery on the server; staff preview and owner backups retain their permissions.
- [ ] An approved merchant account accepts both reviewed prices/currency and manual renewal terms; runtime secrets and a reachable verified event endpoint are configured before live activation.

### Live sign-in and audience access

- [ ] A new viewer can sign in through the supported provider, use their own profile and settings, and cannot open staff pages or another account’s data.
- [ ] Verify owner appointment/revocation, suspension and sign-out with actual hosted accounts. Record the supported login flow clearly.
- [ ] Confirm the launch domain/audience and external payment-event delivery without sharing a platform password or bypass token.

### Devices, delivery and security

- [ ] Verify actual playback/seeking/captions/resume, mobile navigation, readable layouts, keyboard access, focus and screen-reader labels.
- [ ] Measure delivery for a recorded launch traffic target; record buffering/errors and storage/bandwidth costs rather than infer capacity from local checks.
- [ ] Review current dependency advisories, hosted permissions, private-media caching, checkout/event abuse and regressions with findings and decisions recorded.

### Recovery and final acceptance

- [ ] Keep source, database and media copies separately; verify catalog, files, account mapping and billing records on an isolated recovery copy.
- [ ] Record successful movie/episode, profile/settings, list/history, staff, support, backup and payment journeys, with no unresolved release-blocking failures.
- [ ] Keep operating instructions, remaining nonblocking findings and rollback steps. Then mark the defined web release complete.

### Owner operating walkthrough

- [ ] 1. Pehli dafa Owner ke taur par shuru karein — record the actual result: Profile mein Owner aur Studio mein Owner controls nazar aayein. Apne asal catalog ki counts samajh aa jayein.
- [ ] 2. Viewer signup, Google aur sign out — record the actual result: Asli naya viewer apna profile dekh sake; kisi doosray account ka data ya Owner Studio open na kar sake.
- [ ] 3. Video, poster aur subtitle upload karein — record the actual result: Sahi file Ready ho aur Open se play/image/caption file expected ho. Codec ya video quality ka faisla sirf Ready status se na karein.
- [ ] 4. Slow internet, pause aur resume — record the actual result: Resume ke baad aik Ready file aur expected original bytes milen; title link sahi file par ho.
- [ ] 5. Apni movie add karein — record the actual result: Movie collection mein nazar aaye aur actual viewer account/device se Watch now, seek aur captions expected hon.
- [ ] 6. Series, seasons aur episodes add karein — record the actual result: Sahi season/number order mein episodes hon; published series ki har episode ka usable video ho.
- [ ] 7. Edit, unpublish aur title remove karein — record the actual result: Page dobara kholne par saved values sahi hon; Draft title ordinary viewers ko available na ho.
- [ ] 8. Media reuse aur unused files remove karein — record the actual result: Retained titles sahi videos use karein; confirmed unused removal ke baad file library se hat jaye.
- [ ] 9. Profile, settings, lists aur history — record the actual result: Confirmed save par appearance F5 ke baghair apply ho; dobara kholne par preferences/list/history apne account ki hon aur doosray viewer ki information nazar na aaye.
- [ ] 10. Kisi ko staff/admin banayein ya access hataein — record the actual result: Naya role next load par sahi ho aur unauthorized page/API refused ho. Hosting access separately review ho.
- [ ] 11. Viewer support aur staff replies — record the actual result: Viewer sirf apni request/replies dekhe; staff reply aik dafa save ho aur correct status nazar aaye.
- [ ] 12. Free viewing aur monthly/yearly paid plans — record the actual result: Real provider test aur saved order/membership match hon; failed/duplicate/foreign events paid access na dein. Free mode bina unintended charge ke chale.
- [ ] 13. Payment orders, receipts aur review — record the actual result: Live aur sandbox records alag hon; browser success return se akelay paid access na mile.
- [ ] 14. Announcement aur playback pause — record the actual result: Saved notice/pause intended state ho aur new viewer playback us ke mutabiq chale.
- [ ] 15. Rozana aur release ke waqt routine — record the actual result: Dated operating log mein issue, responsible person, result aur next action clear ho.
- [ ] 16. Complete backup set banayein — record the actual result: Full JSON ke saath every ready media/copy file, matching source/migrations aur dated record ho.
- [ ] 17. Downloaded backup ko offline verify karein — record the actual result: Dated report mein exact record rehearsal aur required original file fingerprints ka result ho; Partial ko complete recovery na likhein.
- [ ] 18. Missing catalog records recover karein — record the actual result: Existing records intact hon aur recovered records pehle drafts hon. Missing bytes ko JSON backup se restored assume na karein.
- [ ] 19. Proper isolated hosted recovery — record the actual result: Isolated hosted copy ke successful journeys, matching datasets/files aur confirmed Owner account record hon; empty/synthetic rehearsal ko full launch catalog recovery na likhein.
- [ ] 20. Failed release / outage ka rollback — record the actual result: Restored service correct source/schema/data use kare; permission, playback, settings, exports aur provider state dated checks pass hon.
- [ ] 21. Error aaye to kya karein? — record the actual result: Retry ke baad saved result check ho; duplicate invoice/reply/upload ya lost edits create na hon.
- [ ] 22. Hosting, domain, cost aur buyer handover — record the actual result: Buyer actual agreed assets aur verified hosting Owner access rakhe; sirf website Admin role ko transfer proof na banayein.
- [ ] 23. Final acceptance aur A–Z walkthrough — record the actual result: Dated evidence, operating walkthrough aur rollback instructions ready hon; all four fixed acceptance milestones actually pass hon.

Complete this release only when every milestone has recorded passing acceptance evidence. New optional features belong to a later release.
