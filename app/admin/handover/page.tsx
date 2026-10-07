import { adminPage } from '@/lib/server/authorization';
import { handoverReview } from '@/lib/server/handover';

export default async function Handover(){
 const owner=await adminPage('/admin/handover','owner'),review=await handoverReview(owner.userId),catalog=review.catalog,media=review.media,backups=review.backups;
 const videoGaps=Number(catalog.moviesWithoutVideo)+Number(catalog.episodesWithoutVideo)+Number(catalog.seriesWithoutEpisodes);
 return <>
  <div className="admin-heading"><div><span className="section-kicker">OWNER REVIEW</span><h1>Launch & handover</h1><p>See what is stored now and what still needs a launch or buyer review.</p></div><div className="form-actions"><a className="button primary" href="/admin/guide">Open A–Z operating guide</a><a className="button secondary" href="/api/admin/handover">Download review</a></div></div>
  <div className="metrics-grid">
   <section className="admin-panel metric"><span>Your stored catalog</span><strong>{catalog.titles||0} titles</strong><p>{catalog.movies||0} movies · {catalog.series||0} series · {catalog.episodes||0} episodes</p><p>{catalog.published||0} published · {catalog.drafts||0} drafts</p></section>
   <section className="admin-panel metric"><span>Uploaded media</span><strong>{media.readyFiles||0} ready files</strong><p>{(Number(media.readyBytes)/1048576).toFixed(1)} MB · {media.incompleteUploads||0} incomplete uploads</p><p>Storage: {review.storage.media==='timed_out'?'check timed out':review.storage.media}</p>{review.storage.media==='timed_out'&&<p>Refresh to check again. The five-second connection check does not mean your files are missing.</p>}</section>
   <section className="admin-panel metric"><span>Saved catalog copies</span><strong>{backups.savedCatalogCopies||0} copies</strong><p>{backups.latestCatalogCopyAt?`Latest: ${new Date(Number(backups.latestCatalogCopyAt)*1000).toLocaleDateString('en-GB')}`:'No saved catalog copy yet.'}</p><p>Manual copies; media and account data are separate.</p></section>
  </div>
  <section className="admin-panel" aria-labelledby="free-launch-heading">
   <h2 id="free-launch-heading">Run your free website</h2>
   <p>{review.viewing.access==='free'?'Viewing is free. Start with your own movie and follow these steps.':'Review the current viewing configuration before inviting viewers.'}{review.viewing.playbackPaused?' New viewer playback is paused; review Website & backups before sharing.':''}</p>
   <ol className="guide-steps">
    <li><strong>Upload your file.</strong> <a className="text-button" href="/admin/media">Media uploads</a> accepts your video, poster and captions. Keep the original files and content permissions.</li>
    <li><strong>Add a draft.</strong> <a className="text-button" href="/admin/new">Add a movie or series</a>, choose the uploaded files and save. A series also needs its episodes.</li>
    <li><strong>Preview and publish.</strong> Use the title’s staff preview, check the selected file, then its publish review. {catalog.published||0} of your titles are currently published. <a className="text-button" href="/admin/checks">Check catalog and files</a> reports missing references.</li>
    <li><strong>Test as a viewer.</strong> Use a separate allowed account to check playback, settings and saved lists. Hosting audience must also allow that person; a website role does not open hosting access. <a className="text-button" href="/admin/guide#login">Read the sign-in steps</a>.</li>
    <li><strong>Keep a recovery copy.</strong> Save source, <a className="text-button" href="/admin/operations">full database backup</a> and <a className="text-button" href="/admin/media-backup">every media file</a> separately, then <a className="text-button" href="/admin/recovery-check">check downloaded backups</a>.</li>
    <li><strong>Invite the agreed audience after checks.</strong> Confirm actual phone/tablet/desktop playback, permissions and delivery costs, then change native hosting sharing only when intended. Your own catalog {Number(catalog.titles)===0?'still needs its first title.':'is counted above; samples are separate.'}</li>
   </ol>
   <p className="admin-hint">These steps use the existing free website. Paid launch remains in the four milestones below. Financial transactions are unsupported on this Sites hosting; actual payment acceptance needs permitted hosting and an approved merchant. Your $1 monthly / $10 yearly drafts remain saved without activating charges.</p>
  </section>
  <section className="admin-panel">
   <h2>Review your catalog first</h2>
   <p>{Number(catalog.titles)===0?'Your own catalog is empty. Add your movies or episodes before offering this as an operating streaming business.':`${videoGaps} missing video sources or empty series · ${catalog.missingRightsNotes||0} titles without source or permissions notes.`}</p>
   <p className="admin-hint">Open-film samples are excluded from these counts. {media.externalVideos||0} catalog video links use external hosts; this review does not check their availability. A ready file record does not prove device playback or a complete media backup.</p>
   <div className="form-actions"><a className="button primary" href="/admin">Open catalog</a><a className="button secondary" href="/admin/checks">Check catalog and files</a><a className="button secondary" href="/admin/backups">Saved catalog copies</a><a className="button secondary" href="/admin/media-backup">Media backup list</a><a className="button secondary" href="/admin/recovery-check">Check downloaded backups</a></div>
  </section>
  <section className="admin-panel">
   <h2>Account access</h2><p>{review.accounts.recordedAccounts||0} recorded accounts · {review.accounts.activeStaff||0} active staff besides the Owner · {review.accounts.suspended||0} suspended accounts.</p>
   <p>New accounts start as Members. The Owner grants roles to a verified account ID and email. The profile shows each person their current role; the server checks permissions on protected pages and actions.</p>
   <p className="admin-hint">These are registered account records, not measured visitors or paying customers. Website staff roles and hosting sharing are separate. An Admin role does not transfer the domain, billing or hosted Site.</p>
   <div className="form-actions"><a className="button secondary" href="/admin/users">Review staff access</a><a className="button secondary" href="/admin/activity">Review permission changes</a></div>
  </section>
  <section className="admin-panel">
   <h2>Finish the paid web release</h2>
   <p>{review.completionPlan.scope}. Four acceptance milestones remain. The working website already has the features listed below; these milestones define the remaining paid-launch work.</p>
   <p className="admin-hint">The $1 monthly / $10 yearly drafts, customer checkout, owner sandbox tests, signed confirmation, private payment records and uploaded-video access checks are implemented. Real provider and permitted-hosting acceptance remain; this review does not confirm merchant approval or activate charges.</p>
   <ol className="guide-steps">{review.completionPlan.milestones.map(item=><li key={item.id}>
    <strong>{item.title} — {item.status}.</strong> {item.detail}
    <details className="staff-onboarding"><summary>What closes this milestone?</summary><ul>{item.acceptance.map(check=><li key={check}>{check}</li>)}</ul><p><strong>Owner inputs:</strong> {item.ownerInputs.join('; ')}.</p></details>
   </li>)}</ol>
   <p>{review.completionPlan.completionRule}</p>
   <details className="staff-onboarding"><summary>Later releases</summary><ul>{review.completionPlan.laterReleases.map(item=><li key={item}>{item}</li>)}</ul></details>
  </section>
  <section className="admin-panel">
   <h2>Before launch or sale</h2><ol className="guide-steps">{review.requirements.map(item=><li key={item.title}><strong>{item.title}.</strong> {item.detail}</li>)}</ol>
   <p className="admin-hint">The downloadable review contains current counts and remaining review work. It excludes account identities, credentials and file contents. It is not a backup, valuation or confirmation that launch work is complete.</p>
  </section>
  <section className="admin-panel">
   <h2>Website features available</h2><p>Catalog editing, movies and episodes, uploads, MP4 and hosted HLS playback, saved lists, profiles, preferences, staff permissions, support, recorded activity, membership/payment records, conditional checkout, data exports, saved catalog copies, catalog recovery and storage checks.</p>
   <p>{review.viewing.access==='free'?'Viewing remains free':review.viewing.access==='paid'?'Viewing requires a current membership':'Viewing configuration needs review'}{review.viewing.playbackPaused?' and new viewer playback is currently paused':''}. Monthly/yearly memberships and payments belong to the defined web release. Their practical launch acceptance remains open in the milestones above.</p>
   <div className="form-actions"><a className="button primary" href="/admin/operations">Backups and website settings</a><a className="button secondary" href="/admin/dashboard">Recorded activity</a></div>
  </section>
  <section className="admin-panel">
   <h2>When moving to a buyer’s hosting</h2><ol className="guide-steps"><li><strong>Agree on the included assets and data.</strong> Identify code, branding, domain, media, content permissions and the data that may be transferred.</li><li><strong>Use the buyer’s own accounts.</strong> Prepare hosting, storage, domain and authentication. Keep your ChatGPT password private.</li><li><strong>Prepare and verify a separate copy.</strong> Keep source and migrations, export records and download media. Map file locations and authenticated accounts on the destination. Catalog recovery adds missing titles as drafts and missing episodes to existing draft series; published series are kept unchanged. Account import needs a separate migration.</li><li><strong>Switch only after verification.</strong> Check the buyer’s Owner account, playback, staff roles, edits, uploads, settings and recovery. Agree on cutover and rollback, then review previous staff and hosting access.</li></ol><p className="admin-hint">Direct native Site ownership transfer is not confirmed by the available hosting capabilities. Giving someone the website Admin role does not perform that transfer.</p>
  </section>
 </>;
}
