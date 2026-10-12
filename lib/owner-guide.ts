import { paidWebReleasePlan } from './release-plan';

export type GuideSection={id:string;title:string;summary:string;steps:string[];verify:string;notes?:string[];links:{label:string;href:string}[];command?:string};
export const ownerGuideEdition='Web operating guide · 12 October 2026';
export const ownerGuideRoles=[
 ['Member','Video dekhna aur apna profile, settings, list/history aur support manage karna.'],
 ['Editor','Movies, series, episodes aur media manage karna.'],
 ['Support','Support inbox aur staff replies/status manage karna.'],
 ['Admin','Catalog, media, support aur Analytics. Owner-only Activity audit, users, billing, backups aur ownership controls nahi.'],
 ['Owner','Staff permissions, website settings, billing, private backups aur launch/handover review. Hosting ownership alag hai.'],
] as const;
export const ownerGuideSections:GuideSection[]=[
 {id:'start',title:'1. Pehli dafa Owner ke taur par shuru karein',summary:'Website kholne se le kar Studio tak.',steps:[
  'Website kholein, Profile ya Sign in chunein aur Continue with ChatGPT se apne asal Owner account mein sign in karein.',
  'Profile mein website role Owner check karein. Manage website se Studio kholein. Sirf email ya display name milne se kisi account ko Owner access nahi milta.',
  'Studio mein Catalog, Media uploads, Users & permissions, Website & backups, Membership & payments aur Handover ke links dekhein.',
  'Website & backups mein Viewing aur storage status dekhein. Launch & handover mein apne stored titles aur files ki counts dekhein; sample films in counts mein shamil nahi.',
  'Launch & handover ke Run your free website steps follow karein: upload, draft, staff preview, publish, separate viewer check aur complete backup. Pehle apni aik movie ka poora flow karein; series ke liye episodes add karein.',
 ],verify:'Profile mein Owner aur Studio mein Owner controls nazar aayein. Apne asal catalog ki counts samajh aa jayein.',notes:['Current login ChatGPT / Sites manage karta hai. Direct website email/password ya app-owned Google signup available nahi.','Private hosting audience aur website roles alag hain. Public viewers ka access sirf publish karne se khud open nahi hota.'],links:[{label:'Profile',href:'/profile'},{label:'Connected apps',href:'/profile/devices'},{label:'Launch & handover',href:'/admin/handover'}]},
 {id:'login',title:'2. Viewer signup, Google aur sign out',summary:'Supported sign-in flow aur account ki pehchaan.',steps:[
  'Viewer pehle hosting ki allowed audience mein ho. Phir Sign up / Sign in se Continue with ChatGPT use kare.',
  'Google account use karne ke liye provider ki sign-in screen par Continue with Google chunein; pehle se bana account apne original sign-in method se kholein.',
  'Verified sign-in ke baad Profile mein display name, avatar, Account ID aur role check karein. Naya account Member hota hai.',
  'Sign out ka website link use karein. Actual hosted browser par dobara protected page khol kar sign-out behavior verify karein; website aur provider session ko aik jaisa assume na karein.',
 ],verify:'Asli naya viewer apna profile dekh sake; kisi doosray account ka data ya Owner Studio open na kar sake.',links:[{label:'Sign up',href:'/signup'},{label:'Sign in',href:'/signin'},{label:'Viewer help',href:'/help'}]},
 {id:'upload',title:'3. Video, poster aur subtitle upload karein',summary:'Upload pehle; title se attach baad mein.',steps:[
  'Studio → Media uploads kholein. Previous upload mein Start a new upload rakhein.',
  'File type chunein: MP4 video, Poster image ya WebVTT subtitles. Choose file se sahi file select karein.',
  'Video MP4 up to 1 GB, poster JPG/PNG/WebP up to 8 MB, subtitle .vtt up to 1 MB hai. Browser playback ke liye H.264 video/AAC audio ki actual device compatibility check karein.',
  'Upload file dabaein. Confirmed progress complete hone dein aur Media library mein Ready status check karein.',
  'Details & usage se file ka naam, size aur ID compare karein. Sirf upload karne se movie publish nahi hoti; movie/episode form mein file choose karke Save karna hota hai.',
 ],verify:'Sahi file Ready ho aur Open se play/image/caption file expected ho. Codec ya video quality ka faisla sirf Ready status se na karein.',notes:['Is version mein upload ke baad automatic video encoding ya multiple-quality copies nahi banti.','Larger videos ke liye apne supported host ka direct HTTPS MP4/HLS link use ho sakta hai; external availability aur browser CORS separately test karein.'],links:[{label:'Media uploads',href:'/admin/media'}]},
 {id:'resume',title:'4. Slow internet, pause aur resume',summary:'Wahi session aur asal file dobara use karein.',steps:[
  'Isi page par Pause upload / Resume upload controls use karein. Temporary network failures ke limited retries ka result dekhein.',
  'Refresh ya page dobara kholne ke baad Previous upload chunein; older session ke liye Media library → Incomplete → Details & usage / Resume use karein.',
  'Wahi original file dobara select karein. Saved chunk fingerprints confirmed bytes check karte hain; changed file ko replacement samajh kar force na karein.',
  'Agar access-changed error aaye to Owner se role/status check karwayein. Sirf original uploader current Catalog access ke saath session complete kar sakta hai.',
  'Completion pehle freeze ho chuki ho to original session ko resume karein. Cancel/remove sirf tab confirm karein jab session abandon karna ho.',
 ],verify:'Resume ke baad aik Ready file aur expected original bytes milen; title link sahi file par ho.',notes:['Already-issued storage work ko role revocation undo nahi karta. Refused part/ready metadata publish nahi hoti.','Repeated refresh ya naya duplicate upload start karne se pehle existing session ka status check karein.'],links:[{label:'Incomplete uploads',href:'/admin/media?status=uploading'}]},
 {id:'movie',title:'5. Apni movie add karein',summary:'Draft se verified published movie tak.',steps:[
  'Catalog → Add movie kholein. Type Movie aur Visibility Draft rakhein.',
  'Title, Release year, Duration, Audio language, Genres, Description aur Creator / studio fill karein. Genres commas se alag karein.',
  'Content rating informational label hai. Private Content source / permissions notes mein source aur apne documents ka reference rakhein.',
  'Artwork & playback mein uploaded poster/video/subtitle select karein. Search all files / Browse all uploads se older file dhoondein. Hosted link tab use hota hai jab uploaded file selected na ho.',
  'Save title dabaein. Review before publishing kholein, draft preview play karein aur optional poster/captions check karein.',
  'Sahi result ke baad title edit karke Visibility Published aur Save title karein. View website se title page dobara kholein.',
 ],verify:'Movie collection mein nazar aaye aur actual viewer account/device se Watch now, seek aur captions expected hon.',notes:['Private permission note viewing rights ka verification document nahi. Apne actual content permissions saath rakhein.','Published save missing/unfinished/wrong video ko refuse kar sakta hai; error ke baad title ko assume-published na karein.'],links:[{label:'Add movie',href:'/admin/new?type=movie'},{label:'Catalog',href:'/admin'}]},
 {id:'series',title:'6. Series, seasons aur episodes add karein',summary:'Pehle series draft; phir uske episodes.',steps:[
  'Catalog → Add series mein Type Series aur Visibility Draft chunein. Series details/poster fill karke Save title karein.',
  'Series editor ke Add episode form mein Episode title, Season, Episode number, Duration aur optional description fill karein.',
  'Har episode ka video aur optional subtitle alag choose karein. Add episode / Save episode dabaein. Season aur episode number ka pair unique rakhein.',
  'Season filters aur pages se poori list review karein. Preview episode aur Review before publishing se har relevant video test karein.',
  'Series ko Published save karein. Actual viewer se episode order, Previous/Next, captions aur resume verify karein.',
 ],verify:'Sahi season/number order mein episodes hon; published series ki har episode ka usable video ho.',notes:['Series title form ka movie video field episode videos replace nahi karta.','Published series ki last episode remove karne se pehle series Draft karein.'],links:[{label:'Add series',href:'/admin/new?type=series'},{label:'Catalog checks',href:'/admin/checks'}]},
 {id:'edit',title:'7. Edit, unpublish aur title remove karein',summary:'Saved changes aur stale-page conflicts samjhein.',steps:[
  'Catalog mein existing title kholein. Sirf intended fields badlein aur Save title karein. Episode ke liye usi episode ka Edit episode use karein.',
  'Viewer collection se title hide karne ke liye Visibility Draft save karein.',
  'Agar 409 changed-record message aaye to apni edits copy karein, page refresh karke latest saved version review karein aur intended edits dobara apply karein.',
  'Remove title/episode ki confirmation sirf permanent record removal ke liye karein. Pehle backup rakhein aur related saved-list/history impact review karein.',
 ],verify:'Page dobara kholne par saved values sahi hon; Draft title ordinary viewers ko available na ho.',notes:['Title removal uploaded media files ko automatically delete nahi karta. Unused media ko alag review karein.','Content rating parental-control lock nahi; missing parental protection ko is label se assume na karein.'],links:[{label:'Catalog',href:'/admin'},{label:'Backups',href:'/admin/backups'}]},
 {id:'media-cleanup',title:'8. Media reuse aur unused files remove karein',summary:'Shared file ko delete karne se pehle usage check.',steps:[
  'Media library mein filename/type/status filters use karein. Details & usage se linked titles/episodes ki tamam pages dekhein.',
  'Reuse ke liye movie/episode media picker mein wahi completed file choose karein aur form Save karein.',
  'Delete se pehle har title/episode reference remove ya replace karein. In use file ka removal blocked rahega.',
  'Unused file → Remove ki confirmation review karein. Removal pending aaye to us filter se Finish removal use karein; pending file ko reattach na karein.',
 ],verify:'Retained titles sahi videos use karein; confirmed unused removal ke baad file library se hat jaye.',notes:['Aik shared file kai titles use kar sakte hain. Filename ke bajaye full selected ID/usage compare karein.'],links:[{label:'Media library',href:'/admin/media'},{label:'Removal pending',href:'/admin/media?status=deleting'}]},
 {id:'viewers',title:'9. Profile, settings, lists aur history',summary:'Viewer apna experience manage karta hai.',steps:[
  'Profile se display name/avatar save karein; account ID aur role separately dikhte hain.',
  'Settings ke har section mein intended preferences choose karke Save settings dabaein. Roman Urdu, appearance, text size, contrast aur reduced motion display section mein hain.',
  'Title se Add to my list use karein. My list mein search, Movies/Series filter aur sort ke baad Apply karein.',
  'Watch history/resume enabled ho to unfinished videos continue karein. Auto-next opt-in ke baad countdown Cancel bhi ho sakta hai.',
  'Clear history/list/reset settings/delete website data ke confirmation screen ko pehle parhein. Website-data deletion ChatGPT account, uploaded catalog aur financial/security records ko automatically delete nahi karti.',
  'Member apna access bhi band karna chahe to Settings → Account access → Close my website account khole. Pehle Download my data first use kare, phir apna displayed email aur deletion confirmation de. Profile/list/history/support conversations delete, access suspend aur app keys revoke hoti hain.',
 ],verify:'Confirmed save par appearance F5 ke baghair apply ho; dobara kholne par preferences/list/history apne account ki hon aur doosray viewer ki information nazar na aaye.',notes:['History band karne se pending progress ki final save bhi refuse hoti hai; purani history separately clear karein. Clear history akelay future recording band nahi karta.','Settings changed while saving aaye to isi section ki intended choices retain karke dobara Save settings karein. Doosray section ki confirmed changes overwrite nahi hoti.','Purani preferences document kharab/non-object ho to explicit valid section save usay repair karta hai. Profile name/avatar/creation time preserve rehte hain; unreadable preferences ke baaqi sections defaults use karte hain.','Account pending request ke dauran suspend ho to profile/settings/list/history write refuse hoti hai. Authorized access restore honay par current choices review karke retry karein; own-data deletion aur Support ke supported suspended paths alag rehte hain.'],links:[{label:'Profile',href:'/profile'},{label:'Settings',href:'/settings'},{label:'My list',href:'/library'},{label:'Watch history',href:'/profile/history'}]},
 {id:'staff',title:'10. Kisi ko staff/admin banayein ya access hataein',summary:'Verified account ID aur email dono compare karein.',steps:[
  'Private hosting mein pehle us person ka viewing access separately arrange karein. Website role khud hosting invitation create nahi karta.',
  'Person ko website sign in karke Profile kholne dein. Unka Profile Account ID aur verified email lein; password/OTP nahi.',
  'Owner → Users & permissions mein email/ID search karein. Dono values compare karke Website role select karein.',
  'Account confirmation check karke Save role karein. Suspended person ko authorized karna ho to Active status ki separate confirmation aur Save access bhi karein.',
  'Person dobara Profile/Studio khole aur expected controls verify kare. Staff hataane ke liye Member; suspension ke liye Suspended choose karke correct confirmation save karein.',
  'Suspended + Apply this access change + Save access viewing data rakhta hai lekin pending/connected app keys revoke karta hai. Active restore karne ke baad apps dobara connect karni hoti hain.',
  'Viewing data bhi remove karna ho to correct account ka Delete viewing data & disable access kholein. Agla page parhne ke baad displayed email type karein aur confirmation check karke removal save karein. Deleted data Active restore se wapas nahi aata.',
 ],verify:'Naya role next load par sahi ho aur unauthorized page/API refused ho. Hosting access separately review ho.',notes:['Only Owner staff appoint kar sakta hai. Admin role hosting/domain/merchant ownership transfer nahi karta.','Role/status changed ho to open stale forms refresh karein; pending writes bhi current permission check karti hain.','Invalid restored role/status par viewing aur staff access restricted hain. Owner Account ID/email verify kare, phir Needs review card se valid role aur Active/Suspended status explicitly select/save kare. Dono fields repair honay tak access assume na kare.'],links:[{label:'Users & permissions',href:'/admin/users'},{label:'Permission activity',href:'/admin/activity'}]},
 {id:'support',title:'11. Viewer support aur staff replies',summary:'Issue ka context aur confirmation saath rakhein.',steps:[
  'Viewer Help/Support se category, subject aur message fill karke Send kare. Playback report relevant title/episode ka context retain kar sakta hai.',
  'Support staff/Owner → Support inbox mein subject, initial message, email/category/request ID aur status filters use kare.',
  'Conversation khol kar Older/Newer/Latest pages review karein. Reply aur Open/In progress/Resolved status save karein.',
  'Send confirmation missing ho to message copy karein aur conversation check karein. Existing same-form retry idempotent hai; already-visible reply ko naya message bana kar resend na karein.',
  'Stale conversation conflict aaye to latest replies/status review karke nayi intended response save karein.',
 ],verify:'Viewer sirf apni request/replies dekhe; staff reply aik dafa save ho aur correct status nazar aaye.',notes:['Current limits: viewer ke five new requests per day aur conversation mein 100 replies. Full conversation par nayi request ka supported link use karein.'],links:[{label:'Support inbox',href:'/admin/support'},{label:'Viewer support',href:'/support'}]},
 {id:'free-paid',title:'12. Free viewing aur monthly/yearly paid plans',summary:'Draft prices aur live activation alag steps hain.',steps:[
  'Filhaal Viewing Free rakhein. Starting drafts $1 USD aik mahina aur $10 USD aik saal hain. Membership & payments mein Currency, Monthly price aur Yearly price review karke draft confirmation aur Save both plan drafts use karein.',
  'Draft price charge nahi karta. Current ChatGPT Sites hosting financial transactions support nahi karti. Yahan viewing free aur checkout closed rakhein; provider sandbox/live tests ke liye pehle permitted hosting aur verified identity/data migration tayyar karein.',
  'Approved account/sandbox ke saath Test monthly checkout aur Test yearly checkout alag use karein. Real success/failure/cancellation, duplicate events, monthly/yearly expiry, plan switch, renewal/refund cases record karein.',
  'Gateway jab exact saved prices/currency accept kare, manual renewal policy, reachable verified payment events aur private uploaded-video access verify hon, tab protected runtime settings se live activation karein.',
  'Dono prices ka reviewed token approve hota hai. Aik bhi price/currency badalne par naya approval required hai; existing invoices apna saved price, currency aur duration retain karti hain. Customer ko monthly ya yearly choice, poori amount aur renewal terms checkout se pehle dikhni chahiyein.',
 ],verify:'Real provider test aur saved order/membership match hon; failed/duplicate/foreign events paid access na dein. Free mode bina unintended charge ke chale.',notes:['Merchant/webhook keys source, browser form, backup ya chat mein paste na karein; native protected hosting secrets use karein.','Current monthly/yearly purchases manual renewal hain; automatic recurring debits implemented nahi. Calendar month UTC mein count hota hai; January 31 ka next period February ke last valid din tak hota hai.','Customer suspend ho to pending start/retry/check provider request refuse hoti hai. Authorized saved invoice retain rehti hai aur reauthorization ke baad wahi request retry hoti hai; suspension khud charge cancel/refund nahi karti. Already verified financial outcome record hota hai, lekin suspended viewing allow nahi hoti.','Purane annual PKR records preserve rehte hain. Legacy draft ko upgrade karte waqt monthly amount aur currency explicitly review karein; existing invoices convert nahi hoti.','Private hosting payment callback ko block kar sakti hai. Verified reachability ke liye bypass token share ya audience silently change na karein.'],links:[{label:'Membership & payments',href:'/admin/billing'},{label:'Viewer membership',href:'/membership'}]},
 {id:'orders',title:'13. Payment orders, receipts aur review',summary:'Provider-confirmed state ko records se compare karein.',steps:[
  'Review all payment orders mein account/email/order/provider reference aur live/sandbox/status filters use karein.',
  'Order khol kar saved amount, currency, purchased duration, status, events aur review note dekhein. Valid provider status reconciliation supported control se check karein.',
  'Unbound pending customer checkout par Retry this checkout current approved offer ke saath wahi invoice reuse kar sakta hai.',
  'Review acknowledgment ke liye current event fingerprint aur consent zaroori hai. Is se payment status manually Paid nahi hota.',
  'Viewer apni receipt/history se amount, expiry aur confirmed status verify kare. Refund/reversal actual provider state aur recorded membership se compare karein.',
 ],verify:'Live aur sandbox records alag hon; browser success return se akelay paid access na mile.',notes:['Order counts verified income/bank settlement ka substitute nahi. No manual mark-paid control hai.'],links:[{label:'All payment orders',href:'/admin/billing/orders'},{label:'Membership',href:'/membership'}]},
 {id:'availability',title:'14. Announcement aur playback pause',summary:'Website ka message aur nayi playback control karein.',steps:[
  'Website & backups → Viewer announcement mein Message at the top of the website likhein; empty save karne se notice hide hota hai.',
  'Temporary outage/recovery ke liye Temporarily pause starting videos for viewers check karein aur pause confirmation ke saath Save website settings karein.',
  'Actual ordinary viewer se pause notice check karein. Authorized staff draft previews separately available reh sakte hain.',
  'Issue resolve/verify hone par pause uncheck karke Save website settings karein; viewer playback dobara verify karein.',
 ],verify:'Saved notice/pause intended state ho aur new viewer playback us ke mutabiq chale.',notes:['Already buffered/downloaded video pause ya revocation se recall nahi hoti.'],links:[{label:'Website & backups',href:'/admin/operations'}]},
 {id:'daily',title:'15. Rozana aur release ke waqt routine',summary:'Repeatable operating checks.',steps:[
  'Catalog/files checks mein missing videos, empty series aur unavailable storage review karein; relevant draft/published title ka actual playback test karein.',
  'Apna catalog ready ho to Owner → Catalog → Sample collection mein Show sample movies and series uncheck karke Save setting karein; samples hide hotay hain, apne titles delete nahi hotay.',
  'Support inbox aur authorized staff access review karein. Owner Activity mein successful recorded actions inspect karein.',
  'Payment mode active ho to uncertain orders/events aur real provider settlement separately reconcile karein.',
  'Apne agreed backup schedule par full export, media aur source copies save karein. Website automatic schedule claim nahi karti.',
  'Code release se pehle appropriate build/regression checks; publish ke baad native deployment, audience/runtime aur existing records compare karein.',
 ],verify:'Dated operating log mein issue, responsible person, result aur next action clear ho.',links:[{label:'Catalog checks',href:'/admin/checks'},{label:'Activity',href:'/admin/activity'},{label:'Analytics',href:'/admin/dashboard'}]},
 {id:'backup',title:'16. Complete backup set banayein',summary:'Source + database + files teen alag copies hain.',steps:[
  'Website & backups → Full account backup mein private-data confirmation karke Download full backup save karein.',
  'Open complete backup list se tamam ready media ki pages aur full manifest download karein; har video/poster/subtitle file separately save karein.',
  'Saved catalog copies mein har Ready saved copy ka JSON separately download karein. Catalog/full record export mein us copy ke bytes nahi hote.',
  'Copy removal incomplete ho to Saved backups mein Finish removal ki confirmation/save use karein. Ready copy download/preview karne se pehle current Owner permission aur integrity verify hoti hai.',
  'Source repository ki matching commit aur immutable migration files ka independent copy rakhein. Passwords/merchant keys backup guide mein store na karein.',
  'Date, source/schema revision aur expected table/file counts record karein; private copies live website se alag protected jagah rakhein.',
 ],verify:'Full JSON ke saath every ready media/copy file, matching source/migrations aur dated record ho.',notes:['Catalog-only JSON accounts/support/billing ka complete backup nahi. Incomplete uploads aur temporary recovery previews exports se excluded hain.','Browser full export per dataset 10,000 rows / JSON 25 MiB tak bounded hai. Larger data ke liye supported provider-level backup/recovery procedure chahiye.'],links:[{label:'Download database backups',href:'/admin/operations'},{label:'Complete media list',href:'/admin/media-backup'},{label:'Saved copies',href:'/admin/backups'}]},
 {id:'offline-check',title:'17. Downloaded backup ko offline verify karein',summary:'Temporary SQLite rehearsal; live website change nahi hoti.',steps:[
  'Check downloaded backups se Download recovery check kit save/extract karein. Matching source/schema ka kit use karein.',
  'Supported Linux/macOS computer par Python 3.10+ terminal kholein. Full JSON aur all downloaded files ke actual paths set karein.',
  'Neechay command run karein. Report ke liye har run mein naya filename use karein; existing file overwrite nahi hoti.',
  'Passed/exit 0 ka matlab included records/files match hue. Partial/exit 2 mein records-only/catalog-only ya unverified older media hai. Failed/exit 1 mein issue code/table/row review karke copy correct karein.',
  'Report backup ke saath private rakhein. Hosted D1/R2 restore, accounts, provider mapping aur actual playback ko separate test karein.',
 ],verify:'Dated report mein exact record rehearsal aur required original file fingerprints ka result ho; Partial ko complete recovery na likhein.',notes:['Windows browser website use kar sakta hai; native Windows Python recovery portability is release mein verified nahi. Kit ka supported Linux/macOS environment use karein.','New complete uploads original chunk SHA-256 preserve karti hain. Older uploads with unknown proof trusted originals se compare karni hongi.'],command:'python3 scripts/verify-recovery.py \\\n  --backup /path/to/ahsan-stream-full.json \\\n  --files-dir /path/to/downloaded-files \\\n  --report /path/to/new-recovery-report.json',links:[{label:'Check downloaded backups',href:'/admin/recovery-check'}]},
 {id:'catalog-recovery',title:'18. Missing catalog records recover karein',summary:'Preview aur additive drafts; full account restore nahi.',steps:[
  'Recover catalog from backup mein supported catalog/full JSON choose karke preview banayein.',
  'Missing titles/episodes, existing-record preservation aur ready/missing file mappings preview mein review karein.',
  'Current preview ki confirmation ke baad sirf missing titles drafts mein aur eligible missing episodes draft series mein add hoti hain; existing published series preserve rehti hai.',
  'Recovered draft kholein, missing video/poster/subtitle attach karein, permissions/source check karein aur preview/playback verify karein.',
  'Verified draft ko manually Publish save karein. Expired/changed preview par fresh preview banayein.',
 ],verify:'Existing records intact hon aur recovered records pehle drafts hon. Missing bytes ko JSON backup se restored assume na karein.',notes:['Yeh feature users, passwords, billing, provider configuration ya media bytes ko full destination par restore nahi karta.'],links:[{label:'Recover catalog',href:'/admin/recovery'},{label:'Catalog',href:'/admin'}]},
 {id:'hosted-recovery',title:'19. Proper isolated hosted recovery',summary:'Final recovery stage band karne ka evidence.',steps:[
  'Live Site ko overwrite kiye baghair separate destination agree karein. Source/migrations, complete export aur every required media/copy file ka backup set lock karein.',
  'Destination ki verified identity, protected D1/R2 bindings aur native audience configure karein; immutable migrations empty compatible database par apply karein.',
  'Qualified operator supported provider tools se records/files import kare aur new account IDs, Owner ID aur provider mappings deliberately review kare. Current catalog recovery full-account import nahi hai.',
  'Catalog/episode/file counts, original fingerprints, account access, profiles/settings/list/history, support aur billing deduplication exactly compare karein.',
  'Actual destination par sign-in, movie/episode play/seek/captions, staff changes, uploads, export aur real payment-event behavior test karein. Issues resolve aur dated acceptance evidence save karein.',
 ],verify:'Isolated hosted copy ke successful journeys, matching datasets/files aur confirmed Owner account record hon; empty/synthetic rehearsal ko full launch catalog recovery na likhein.',notes:['No full-account hosted import wizard, scheduled backup or one-click native ownership transfer is claimed.','Is stage ke liye real catalog/files, permitted separate hosting destination aur actual test accounts chahiyein.'],links:[{label:'Launch requirements',href:'/admin/handover'},{label:'Recovery kit',href:'/admin/recovery-check'}]},
 {id:'rollback',title:'20. Failed release / outage ka rollback',summary:'Code rollback aur data recovery ko alag review karein.',steps:[
  'Issue, time, affected users aur current saved source/version record karein. Zaroorat ho to new playback pause aur announcement save karein.',
  'Current source/database/files aur payment events preserve karein. Outage ke baad wali legitimate writes ko old backup se overwrite na karein.',
  'Hosting ke supported saved-version deployment procedure se previously passing compatible code deploy karein. Native success aur expected audience/runtime verify karein.',
  'Database schema compatible hona separately check karein. Code rollback applied migrations ko undo nahi karta; historical migration files edit/replay na karein.',
  'Records/files ka restore required ho to pehle isolated hosted exercise aur confirmed cutover procedure follow karein. Provider events/orders reconcile karein, then exact journeys pass hone par playback resume karein.',
 ],verify:'Restored service correct source/schema/data use kare; permission, playback, settings, exports aur provider state dated checks pass hon.',notes:['Rollback is a planned operator procedure, an automatic button is not implemented.'],links:[{label:'Pause/announcement',href:'/admin/operations'},{label:'Final review',href:'/admin/handover'}]},
 {id:'troubleshooting',title:'21. Error aaye to kya karein?',summary:'Error ke mutabiq safe next step.',steps:[
  '403/access changed: actual signed-in account, website role/status aur hosting access review karein. Role regrant ke baad original upload/form ko latest state ke saath retry karein.',
  '409/record changed: apni unsaved text copy karein, latest saved record/conversation refresh karke review karein. Same stale form repeatedly resend na karein.',
  '408/body timeout ya network interruption: connection check karein, response/status review karein aur supported same upload/session retry karein.',
  '413/size limit: displayed file/export limit check karein; incomplete or truncated backup ko complete na label karein.',
  '503/storage unavailable: storage connection aur relevant file check karein; destructive removal ya replacement se pehle issue preserve/report karein.',
  'Website & backups ya Launch & handover ka storage connection check five seconds ke baad Check timed out dikhaye to page refresh karke dobara check karein. Is status se files missing ya backup complete hone ka faisla nahi hota; current catalog data preserve rehta hai.',
  'Uploaded media ki storage preparation 30 seconds mein ready na ho to retryable timeout milta hai. Retry, phir Play karein. Ye limit chalti hui movie ki duration par nahi; cancelled request ki late file bytes serve nahi hoti.',
  'Video failed: displayed player guidance, Try again aur exact file check use karein; actual device codec/CORS/external host aur permissions separately review karein. Systematic issue mein playback pause/support context use karein.',
 ],verify:'Retry ke baad saved result check ho; duplicate invoice/reply/upload ya lost edits create na hon.',links:[{label:'Viewer help',href:'/help'},{label:'Catalog/file checks',href:'/admin/checks'},{label:'Support inbox',href:'/admin/support'}]},
 {id:'sale',title:'22. Hosting, domain, cost aur buyer handover',summary:'App Admin aur business ownership aik cheez nahi.',steps:[
  'Current live URL aur native hosting audience record karein. Domain/custom-domain capability ko selected hosting par confirm karein; website editor khud DNS/ownership transfer nahi karta.',
  'Actual storage bytes, viewer traffic/bandwidth, merchant fees aur supported hosting bill se operating cost record karein. Local test counts se production capacity/profit infer na karein.',
  'Sale par code, branding, domain, media/content permissions aur allowed account/payment data ka included set agree karein.',
  'Buyer ke apne hosting/domain/storage/provider accounts use karein; apna ChatGPT password ya bypass token hand over na karein.',
  'Separate verified copy, account mapping, cutover/rollback, operating guide aur agreed support ke baad old staff/hosting access review karein.',
 ],verify:'Buyer actual agreed assets aur verified hosting Owner access rakhe; sirf website Admin role ko transfer proof na banayein.',links:[{label:'Launch & handover',href:'/admin/handover'}]},
 {id:'acceptance',title:'23. Final acceptance aur A–Z walkthrough',summary:'Four fixed launch milestones aur final operating practice.',steps:[
  'Har milestone ke liye date, actual account/device/hosting, expected result, actual result aur evidence reference record karein.',
  'Pending, Passed, Failed ya Blocked clearly likhein. Blocker mein required input/person aur next action mention karein; local assertions ko hosted/device test na mark karein.',
  'Owner khud login, staff appointment/removal, movie/episode upload/publish, settings/support, backup check aur outage/rollback process guide se rehearse kare.',
  'Unresolved blocking issue close hone aur all four milestones ka passing acceptance record milne par defined web release complete mark karein.',
  'Owner ne Android/iPhone/iPad aur Windows apps ko core requirement confirm kiya hai. Shared viewer API/Connected apps stage tayyar hai; actual app delivery, hosted login aur device acceptance abhi baaqi hain. DRM/auto encoding aur extra gateways alag future scope hain.',
 ],verify:'Dated evidence, operating walkthrough aur rollback instructions ready hon; all four fixed acceptance milestones actually pass hon.',links:[{label:'Four completion milestones',href:'/admin/handover'}]},
];

export function ownerGuideMarkdown(){
 const lines=['# Ahsan Stream — Owner A–Z operating guide','',ownerGuideEdition,'','Roman Urdu guide. Button names match the existing website. This guide does not activate payments, change hosting access or certify launch readiness.','',
  '## Contents','',...ownerGuideSections.map(s=>`- [${s.title}](#${s.id})`),'','## Role reference','','| Role | Access |','| --- | --- |',...ownerGuideRoles.map(([role,access])=>`| ${role} | ${access} |`),''];
 for(const section of ownerGuideSections){
  lines.push(`<a id="${section.id}"></a>`,`## ${section.title}`,'',section.summary,'',...section.steps.map((step,i)=>`${i+1}. ${step}`),'',`**Result check:** ${section.verify}`,'');
  if(section.notes)lines.push(...section.notes.map(note=>`- ${note}`),'');
  if(section.command)lines.push('```sh',section.command,'```','');
  lines.push('Open: '+section.links.map(link=>`${link.label}: ${link.href}`).join(' · '),'');
 }
 lines.push('## Final acceptance worksheet','','Fill this after actual tests. A blank/Pending result does not close a milestone. Keep sensitive account IDs, payment details, keys and raw backups out of a public report.','','| Milestone | Date and tester | Actual account / device / destination | Expected and actual result | Evidence reference | Pending / Passed / Failed / Blocked | Blocker / next action |','| --- | --- | --- | --- | --- | --- | --- |',...paidWebReleasePlan.milestones.map(m=>`| ${m.title} |  |  |  |  | Pending | ${m.ownerInputs.join('; ')} |`),'');
 for(const m of paidWebReleasePlan.milestones)lines.push(`### ${m.title}`,'',...m.acceptance.map(x=>`- [ ] ${x}`),'');
 lines.push('### Owner operating walkthrough','',...ownerGuideSections.map(s=>`- [ ] ${s.title} — record the actual result: ${s.verify}`),'',paidWebReleasePlan.completionRule,'');
 return lines.join('\n');
}
