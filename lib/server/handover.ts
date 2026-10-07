import { database,bucket } from './storage';
import { siteSettings } from './site-settings';
import { paidWebReleasePlan } from '../release-plan';
import { viewingConfigurationSummary } from './billing-config';
import { mediaStorageHealth } from './storage-health';
type TitleCounts={titles:number;movies:number;series:number;published:number;drafts:number;missingRightsNotes:number;moviesWithoutVideo:number;seriesWithoutEpisodes:number;externalVideos:number};
type EpisodeCounts={episodes:number;episodesWithoutVideo:number;externalVideos:number};
type MediaCounts={readyFiles:number;videoFiles:number;posters:number;subtitles:number;readyBytes:number;incompleteUploads:number};
type AccountCounts={recordedAccounts:number;activeStaff:number;suspended:number};
type BackupCounts={savedCatalogCopies:number;latestCatalogCopyAt:number|null};

export const handoverRequirements=[
 {title:'Your catalog and content permissions',detail:'Add your movies and episodes. Keep the actual permission or license documents with the agreed assets; a source note alone does not verify those documents.'},
 {title:'Playback on actual devices',detail:'Test playback, seeking, captions, sign-in and saved settings on Android, iPhone, tablet and desktop. Request checks do not verify video decoding or browser interaction.'},
 {title:'Viewer access and delivery costs',detail:'Review hosting sharing separately from website roles. Measure the expected concurrent viewers, storage and bandwidth costs before opening access.'},
 {title:'A complete recovery exercise',detail:'Keep source, database exports and media files separately. Test recovery on isolated hosting. Saved catalog copies exclude media bytes and account data.'},
 {title:'Security and release maintenance',detail:'Review current dependency advisories and staff access. Keep private backups protected. Verify hosted sign-in and server-side permissions alongside browser and regression checks before launch or transfer.'},
 {title:'Evidence for a buyer',detail:'Keep verified audience, revenue, operating costs and content permissions. Website activity counts alone do not establish traffic, profit or a sale price.'},
 {title:'The buyer’s hosting and owner access',detail:'Agree which assets and data are included, configure the buyer’s own accounts, map authentication, verify their copy and agree on cutover and rollback. An app Admin role does not transfer hosting ownership.'}
];

export async function handoverReview(ownerId:string){
 const db=database();
 const [results,settings,mediaStorage]=await Promise.all([
  db.batch([
   db.prepare("SELECT COUNT(*) AS titles,COALESCE(SUM(type='movie'),0) AS movies,COALESCE(SUM(type='series'),0) AS series,COALESCE(SUM(status='published'),0) AS published,COALESCE(SUM(status='draft'),0) AS drafts,COALESCE(SUM(trim(rights_notes)=''),0) AS missingRightsNotes,COALESCE(SUM(type='movie' AND trim(COALESCE(video_url,''))='' AND NOT EXISTS (SELECT 1 FROM assets WHERE assets.id=titles.video_asset AND assets.status='ready' AND assets.kind='video')),0) AS moviesWithoutVideo,COALESCE(SUM(type='series' AND NOT EXISTS (SELECT 1 FROM episodes WHERE episodes.title_id=titles.id)),0) AS seriesWithoutEpisodes,COALESCE(SUM(type='movie' AND video_url LIKE 'https://%'),0) AS externalVideos FROM titles"),
   db.prepare("SELECT COUNT(*) AS episodes,COALESCE(SUM(trim(COALESCE(video_url,''))='' AND NOT EXISTS (SELECT 1 FROM assets WHERE assets.id=episodes.video_asset AND assets.status='ready' AND assets.kind='video')),0) AS episodesWithoutVideo,COALESCE(SUM(trim(COALESCE(video_url,''))<>''),0) AS externalVideos FROM episodes"),
   db.prepare("SELECT COALESCE(SUM(status='ready'),0) AS readyFiles,COALESCE(SUM(status='ready' AND kind='video'),0) AS videoFiles,COALESCE(SUM(status='ready' AND kind='poster'),0) AS posters,COALESCE(SUM(status='ready' AND kind='subtitle'),0) AS subtitles,COALESCE(SUM(CASE WHEN status='ready' THEN size ELSE 0 END),0) AS readyBytes,COALESCE(SUM(status='uploading'),0) AS incompleteUploads FROM assets"),
   db.prepare("SELECT COUNT(*) AS recordedAccounts,COALESCE(SUM(user_id<>? AND role IN ('editor','support','admin') AND status='active'),0) AS activeStaff,COALESCE(SUM(user_id<>? AND status='suspended'),0) AS suspended FROM members").bind(ownerId,ownerId),
   db.prepare("SELECT COUNT(*) AS savedCatalogCopies,MAX(created_at) AS latestCatalogCopyAt FROM catalog_backups WHERE owner_id=? AND status='ready'").bind(ownerId)
  ]),siteSettings(),mediaStorageHealth(()=>bucket().list({limit:1}))
 ]);
 const {externalVideos:titleExternal,...titles}=results[0].results[0] as TitleCounts,{externalVideos:episodeExternal,...episodes}=results[1].results[0] as EpisodeCounts;
 return {format:'ahsan-stream-handover-review',version:1,generatedAt:new Date().toISOString(),
  catalog:{...titles,...episodes,sampleTitlesIncluded:false},media:{...results[2].results[0] as MediaCounts,externalVideos:Number(titleExternal)+Number(episodeExternal)},accounts:results[3].results[0] as AccountCounts,
  backups:{...results[4].results[0] as BackupCounts,automatic:false,mediaIncluded:false,accountDataIncluded:false},storage:{database:'connected',media:mediaStorage},
  viewing:{access:viewingConfigurationSummary(),playbackPaused:settings.playbackPaused},
  authentication:{provider:'ChatGPT / Sites',appOwnedPasswordLogin:false,websiteAdminTransfersHosting:false},
  financialHistory:'not_verified_by_this_report',hostingAudience:'requires_separate_hosting_review',
  reviewScope:'Current database counts and a media-storage connection check with a five-second deadline. A timed-out check does not prove missing files. No account identities, credentials, file contents or private rights notes are included. This report is not a backup, valuation or launch certification.',
  requirements:handoverRequirements,completionPlan:paidWebReleasePlan};
}
