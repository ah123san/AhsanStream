# Operating Ahsan Stream

## Owner A–Z handbook

Open **Studio → A–Z operating guide** or **Launch & handover → Open A–Z
operating guide**. Twenty-three Roman Urdu topics use the current button names,
ordered actions and explicit result checks. They cover sign-in, uploads/resume,
movies/series, profiles/settings, staff/support, manual monthly/yearly billing,
announcements, complete backup sets, offline/catalog/hosted recovery, rollback,
errors, costs and buyer cutover. Viewer help remains separate.

**Download A–Z guide** includes the same content, role reference and blank
acceptance/Owner-walkthrough worksheet. Both route and download require Owner;
the Markdown contains no actual user records or runtime keys. Framework builds
generate `docs/OWNER-GUIDE.md` from the exact served source. Blank/Pending
checklists do not close the four fixed milestones.

The 5 October current-record rehearsal uses complete native read-only pages,
projected with current full-export fields, rather than an actual HTTP export.
Fourteen datasets and six records match in temporary local SQLite. Overall
Partial: media/hosted destination/provider/identity are not exercised and the
current own catalog/media are empty. The native table pages are not a single
cross-table transaction. `docs/verification/current-native-record-rehearsal.json`
keeps only redacted scope/counts/results; raw private local inputs are removed.

## Daily use

**Settings** confirms each section separately. Appearance applies after confirmed
save without F5. Different sections merge against the exact current document;
valid unknown fields and independent profile name/avatar changes survive. If
the document keeps changing, three guarded attempts return a clear conflict;
review the retained choices and explicitly retry that section. Malformed or
non-object legacy documents are repaired on explicit valid save; unreadable
other preferences use their defaults, while profile metadata stays.

Turning **Save watch history** off also denies progress that was pending before
the final write. Existing history is retained until explicitly cleared. Clearing
history alone leaves future recording enabled; turn history off separately when
that is intended. Progress compares its exact current preference snapshot and
never overwrites settings. Suspension denies pending profile/settings/list/
history writes at commit; the supported suspended own-data deletion and Support
paths remain. These are locally verified application behaviors, not proof of
actual hosted sessions or already buffered video cancellation.

**My List** can search a title name, filter Movies/Series and sort Recently saved,
A–Z or Release year. Select Apply to start at the first matching page. Clear
filters keeps every saved item. Removal returns to the current search/type/sort/
page; if its final page empties, the remaining page is shown. The screen renders
24 available titles per page; unavailable titles remain in own-ID/account exports.

**My requests** in Support now covers all own requests, including those older
than the previous latest-50 view. Search subject, the initial message, category
or request ID; combine Open/In progress/Resolved and use 25-summary pages.
Later conversation replies are not searched. Back from a conversation or reply
page retains the list filters. Confirmed new/reply sends retain safe context,
including a validated playback report's title/episode. Search/paging does not
save the new-request form's draft text; send it before navigating away.

Both lists use literal SQLite substring matching: percent/underscore are ordinary
characters. Saved A–Z uses NOCASE rather than the main catalog's localeCompare.
Neither list claims fuzzy matching or complete Unicode case folding. Count and
window selection share a D1 transaction; separately loaded catalog cards can
change during catalog edits. History counts/positions now also share one batch.

| Viewer read API | Response/bound | Compatibility |
| --- | --- | --- |
| GET /api/library | Complete own IDs below 10,000 rows/5 MiB | Existing items-only format; 413 above conservative admission |
| GET /api/library?page=1 | 100 own IDs with total/page/pages/pageSize | Includes unavailable saved IDs; can read beyond the complete-response cap |
| GET /api/support | Latest 50 full own requests | Existing recent-response format retained |
| GET /api/support?page=1 (optional q/status) | 25 display summaries with exact matching counts | New summaries omit full messages and account IDs |

Read refusals preserve data. Limits bound returned payloads, not SQLite CPU,
production latency or total isolate memory. Pagination/filter inputs do not
choose the account; the verified Site-scoped identity does. Support remains
available for suspended accounts, while list writes/API retain suspension rules.
Only validated relative viewer return paths are accepted; they grant no access.

Sign in through the platform and open **Manage website**. Editors manage catalog/media, Support staff manage conversations, Admins also see activity figures, and only the owner manages access, website operations and backups.

Publish only after checking a title's metadata, poster, video, captions and episode ordering. Store source/permission details in the private notes. Age ratings are descriptive; there is no parental-control enforcement. Keep viewing free until an explicit paid-access release.

Upload compatible files. Pause and resume on the upload page. Completion freezes the accepted part/hash snapshot before assembling the R2 file; later part writes are refused. An interrupted completion reuses that frozen snapshot on retry, including after refresh. Saved fingerprints are server-computed, not browser-supplied; older uploads with missing hashes remain unknown. Transient part/completion failures retry at most three times; offline uploads resume on reconnect while manually paused uploads remain paused. Progress counts confirmed bytes; any remaining-time estimate is approximate. A part has a five-minute timeout. New-upload creation and cancellation are not automatically repeated. If creation confirmation is lost, refresh and check incomplete uploads before creating another. If an upload is interrupted, choose it under incomplete uploads, reselect the original file and resume. The client verifies saved parts before reusing them. Only its original uploader can continue/cancel an incomplete upload. Staff can use completed catalog media. Files attached to titles/episodes cannot be deleted as unused.

Server body reads also have finite allowances: one minute for ordinary text/JSON
and signed provider bodies, five minutes for media parts and explicit backup-file
forms. A stalled read returns retryable 408; a broken/aborted stream has safe
connection guidance. Malformed declared lengths and consumed-size overflow are
refused before recording a part. Underlying cancellation cannot hold the refusal
open. Reselect/resume the original upload after a failure; a valid part can still
complete the same session. These deadlines cover receiving bytes, not the later
database/storage work or the entire operation. A completed write can still have
a lost confirmation: check its saved state before creating a replacement.

Support is read inside the website, without email notifications. Check the inbox regularly, reply and choose the appropriate status. Member records require a successful platform sign-in; app staff roles do not grant access through the private hosting audience.

Current support forms retain a retry ID. If Send is unconfirmed, copy the text and check the conversation; the same form can confirm an already saved message without appending it twice. Changed text with a completed ID requires a fresh form. Staff forms compare the conversation they displayed: copy edits, refresh and review if a newer message/status causes a conflict. Full conversations retain their earlier replies and offer a new-request link; staff can still change the status. A sent/saved banner confirms the normal redirect flow.

When the owner suspends viewing, the watch page redirects before preparing its episode/preferences/history data. Uploaded playback and list/progress writes remain blocked. The person can still contact support, export their own data and use the confirmed data-removal flow. After access is restored, an old Account restricted bookmark opens Profile; a signed-out visitor is sent to native sign-in instead of being told their account is suspended.

## Monitoring and incidents

**Activity overview** shows saved activity, registered members and ready storage. Do not report these as full audience, playback or revenue figures. **Admin activity** records new privileged actions; it does not invent historical events.

In **Website & backups**, check database/storage status and use an announcement when needed. A confirmed pause stops new viewer playback through the Site while staff can investigate. Already buffered video may continue, and external public video URLs remain accessible independently.

For a playback problem, note the title, episode, file/link, device/browser and exact failure. Test MP4 compatibility, media availability and seeking. For external HLS, check manifest/segment/key availability, CORS and the supplied quality/audio tracks. Uploading an MP4 does not create adaptive HLS. A retry is bounded; persistent failures need investigation rather than repeated automatic recovery.

Uploaded playback now refuses a stored file whose size differs from the ready
asset record. Check **Catalog checks → Uploaded files** and the selected media
before replacing it; a 503 mismatch must not be treated as proof of a playable
file. A file changed between the metadata and stream reads returns a temporary
503 with a one-second retry indication, instead of mixing old headers and new
bytes. The application does not silently rewrite the saved catalog or file.

Every newly requested uploaded video/caption is no-store in free and paid mode,
so requests recheck visibility, suspension, pause and membership. Already
buffered/downloaded bytes cannot be retracted. Previously cached free-viewing
responses can still live for their earlier five-minute lifetime. Published
posters retain their short private cache; public samples and external links
retain their separate delivery paths.

MP4 seeking and Owner partial downloads return exact single intervals. HEAD
returns full metadata/no body and ignores Range. Weak/list/wildcard cache
validators are handled before seeking; a matching validator returns 304 without
fetching a body. Downloads using If-Match fail with 412 when stale. Malformed or
oversized ETag lists receive 400; unsatisfiable GET byte intervals receive 416.
Unsupported units/multipart ranges and weak/date/stale If-Range values fall back
to the complete file. These are HTTP compatibility rules, not a new download
manager. Owner attachment names and download permissions are preserved.

When an uploaded video fails, the player shows its normal error immediately and
can make one same-origin HEAD check per failed load, with a four-second deadline.
Verified error headers distinguish sign-in, membership, suspension, deliberate
pause, missing media and a file needing review. English/Roman Urdu guidance
offers the relevant sign-in (with a return to this movie/episode), Membership,
Profile or pause-message link, while keeping Retry and report/edit links.
Unsupported/unconfirmed replies retain the normal browser guidance.

Retry, successful loading, source reset, departure or going offline cancels a
pending diagnosis; a late response cannot overwrite the newer player state.
No diagnostic probes run against external hosts or public samples. Diagnosis
does not start playback, navigate, purchase anything or change the catalog.
A fatal playback error also stops an existing next-episode countdown. Actual
device and native hosted sign-in acceptance remain separate checks.

The Play/Pause button below the video stays synchronized with native playback controls. While the HLS player is preparing, Play or Resume keeps the requested action; Pause cancels it. HLS Retry retains the current position and waits for Play. Returning to a cached video page with the browser Back button rebuilds the released HLS player and retains its position, without automatically restarting playback. Leaving the page cancels its next-episode countdown and resets its page-local sleep timer. Browser autoplay restrictions can still require an explicit Play action.

For settings issues, inspect the confirmed response and save feedback. A timeout does not prove the server write was rolled back. Retrying a section preserves unrelated preferences. Appearance saves apply without manual F5; language changes reload translated text.

## Backups

1. In **Website & backups → Manage saved catalog copies**, the owner can save up to 10 catalog copies, 5 MiB each. Dated copies show title/episode counts, stay until explicitly removed, and verify SHA-256/size before download or recovery preview. Pending/failed copies are visible; a stuck creating copy can be removed after 15 minutes. Copies share the Site storage, so also download them to an independent location. No backup schedule is active.
2. The owner downloads a catalog backup, or confirms a full backup containing private account data and ready saved catalog-copy records. The full export has fourteen datasets, including billing orders/events and private annual-plan settings. Runtime merchant keys are not database records. The full export includes each ready copy's ID, owner/object mapping, size and SHA-256, not its JSON file contents. Open **Manage saved catalog copies** and download each listed ready copy separately. Interrupted copies and temporary recovery previews are excluded.
3. Open **Website & backups → Open complete backup list**. Search by filename, choose a type and page through ready uploaded files, 25 per page. **Download full file list** exports the entire ready-media collection regardless of the page's filters, up to 10,000 records/25 MiB; exceeding either limit fails instead of truncating the list. Incomplete uploads and samples are excluded. Download each media file separately and keep its asset ID/object mapping with the export. The list contains metadata and Owner-protected relative download paths, not video bytes, evidence of completed downloads or a check of current object availability.
4. Keep source history and the database migrations with the backup. Store copies independently of the live website and restrict full-backup access.
5. Record when the backup was made and check its table/file counts. Exports refuse tables over 10,000 rows or JSON over 25 MiB; use provider-level database backups for larger datasets.

JSON exports contain records and ready-media metadata, not video/poster/subtitle bytes or incomplete-upload credentials. An export request in the audit log records the request, not proof that the operator saved the download. There is no automated schedule or full-account import. Catalog recovery is available; it is not a production disaster-recovery guarantee.

Catalog/full export counts and estimated JSON sizes are checked in the same transaction as conditional record reads. An oversized dataset returns metadata without table payloads, rather than loading records before rejecting them. Admission reserves space for escaping/formatting and may refuse a download before its exact maximum. Stored copies apply their 5 MiB budget before creating a slot/object. Version-2 database and media manifests include original upload fingerprints. The exact earlier version-1 export remains supported for catalog recovery/offline records, with explicit unknown integrity. Media-list byte/row budgets also preflight in D1 without returning partial records; conservative escaping/formatting reserves may reject earlier. Provider-level backup is necessary for larger databases. Download errors explain the next step and link back to the relevant owner page.

Settings → Download my data includes the viewer's profile/preferences, saved title IDs, history, their own support conversations including staff replies, and live payment records. Ordinary profile deletion retains financial/security records and does not cancel a provider payment. Its combined record limit is 10,000 rows/5 MiB. A refused export preserves the data and asks the person to contact Support. It is not a database/media backup and does not include other users, account security records or private storage details.

Owner media downloads use `asset-ID-original-name.ext`, bounded to 180 ASCII characters while keeping the extension. A stored filename without an extension uses the recorded MP4/image/VTT file type to supply one. This distinguishes separate assets with the same original filename and maps copies to the exported manifest. Stored filenames and media bytes are unchanged. Copy each file once per backup folder; downloading the same asset again may create another local copy depending on the browser.

## Catalog recovery

Before relying on a downloaded package, open **Website & backups → Check
downloaded backups**. The Owner can download a small, source-only offline kit
with the current immutable SQL migrations and full instructions. Supply the full
database export and separately downloaded media/saved copies. It checks complete
datasets/columns, transaction-safe temporary SQLite recovery, exact rows,
declared relations, basic catalog/access/payment consistency, file sizes, recorded upload chunk
fingerprints and saved-copy SHA-256. Files are hashed in 1 MiB reads, without uploading or copying
large videos. No existing or live database destination is accepted.

The report separates passed, partial and failed; catalog-only or deliberate
records-only results remain partial. Media without recorded original fingerprints
also makes the result Partial, even when sizes match. Output is a new private file and never
overwrites an existing file. Row numbers refer to the exported arrays; reports
omit identities, private text, object keys and local paths. Read
[RECOVERY-CHECK.md](RECOVERY-CHECK.md) for commands, safe renamed-file maps,
exit codes and cleanup. Preserve source and downloads separately as before.

New uploads preserve SHA-256 for every accepted upload chunk. Version-2 exports
include these original fingerprints without multipart IDs/etags; the checker
compares all downloaded bytes and catches same-size corruption. Legacy version-1
exports and empty integrity records stay unverified/Partial: a later local hash
cannot prove their original bytes. Saved copies retain their whole-file SHA-256. The kit does not import live accounts, copy into R2, check provider/native
auth or demonstrate real-device playback. It prepares an operator's recovery
exercise; the actual isolated hosted dataset acceptance remains open.

A ready stored copy has **Preview recovery**. For downloaded files, open **Website & backups → Recover catalog from backup**. Choose an Ahsan Stream JSON backup, review the preview and confirm. Up to 5 MiB, 100 titles and 500 episodes are accepted; normalized catalog data is bounded to 1 MiB. The preview expires after 30 minutes and the latest three are kept. Unknown account/settings fields from a full export are not persisted or applied.

Existing title IDs and their current content/visibility are kept. Missing titles and their episodes recover with their original IDs as drafts, including private source notes and informational ratings. Missing episodes can also be recovered into an **existing draft series**, without overwriting its title or current episode records. An occupied season/episode number is skipped with a warning. An episode ID belonging to another series blocks the preview. A published series receives no recovered episodes: explicitly set it to Draft in the catalog, then preview the backup again, review recovered episodes and publish when ready.

Completed uploads are linked only when the manifest and current metadata match, including the file type. Missing files are detached and reported; upload/select those files again. No media bytes are contained in the JSON. Recovery uses a single database transaction and an idempotent apply token. The transaction checks that existing destination series are still drafts. Preview payload is cleared on success; the audit log records the operation. A concurrent catalog change can require a fresh preview.

Open a draft's **Preview draft** action to test its movie/episode. Only catalog staff can access draft playback and its uploaded assets, and preview activity is not added to watch history. Review **Catalog checks** and **Uploaded files** before publishing. File checks inspect up to 20 objects per page for presence and matching size; they do not establish playable codecs, external URL availability or service capacity.

## Full recovery exercise

Create isolated storage and a separate staging deployment. Do not overwrite the production database. Apply the immutable migrations in order, restore complete records while preserving relations, upload the matching media and validate asset mappings. Reconcile owner/account IDs with the trusted authentication provider; IDs from another hosting system are not automatically interchangeable.

Check title and episode counts, draft privacy, file downloads/ranges, sign-in, staff permissions, saved preferences, support isolation and actual device playback. Keep the exercise isolated until the results and rollback path are reviewed. Full account/hosting recovery requires a separate migration/import process. The catalog recovery flow can add missing catalog records as drafts, but does not copy media, restore account data or remap authentication.

After building, run `node scripts/verify-restore.mjs` for a reproducible **local fixture exercise**. It creates two temporary D1/R2 stores, applies the journal's immutable migrations in order, exports private fixture records, downloads four media objects and one saved-copy JSON, and imports the exported records into the fresh destination. It checks all exported rows, foreign keys, media hashes, playback ranges/resume, captions, settings, staff/suspended access, private support, nonempty billing orders/events with preserved deduplication keys, and saved-copy download/preview. The exercise refuses missing/corrupt objects, unknown columns and a non-empty destination, and verifies transaction rollback on a broken reference. Both runtimes and temporary storage are removed on successful cleanup.

This script accepts no production URL, user backup or existing storage path. Its importer is confined to generated fixtures; it does not add a production full-account restore endpoint. It uses the same simulated identity IDs in both stores. Native sign-in, cross-host account remapping, provider rollback and restoration of the owner's actual dataset still require a separate staging exercise.

## Schema and release handling

After a successful current-source build, run `npm run verify:release` for the
complete local check. It runs TypeScript and all 28 fixed suites once, with a
five-minute bound per command and at most two independent fixture processes.
Streaming uses an exclusive slot and a fresh temporary D1/R2 store; no manual
development-state migration is required for this suite. All ten immutable
migrations initialize only new fixture stores.

Read `docs/verification/latest-local-checks.json` and `docs/VERIFICATION.md`.
A success record includes each suite's counter, timestamps, source/build
SHA-256 and the base source commit. The runner rejects changed build/source,
missing terminal success, timeout, interruption and incomplete/failed suites.
A failed run records no success total. The report captures the starting/base
commit; it does not pretend to know a later publication commit. Rebuild before
rerunning after source changes. Do not count partial-run totals as regressions
in the broader historical test record or infer release readiness from them.

Migrations 0000 and 0001 are existing releases. Migration 0002 adds membership, support and audit storage; 0003 adds age ratings/private notes; 0004 adds temporary owner-scoped catalog recovery previews; 0005 adds saved catalog-copy metadata/indexes; 0006 adds a status/type/creation-time asset index for ordered media choices. Migration 0006 contains one CREATE INDEX statement and changes no table columns or records. Migration 0007 adds billing_orders/billing_events with indexes and uniqueness rules, without rewriting existing records; financial rows have no profile-deletion cascade. Generate a new migration for each additional schema change. Do not rewrite or replay applied migrations.

Preserve the Site project ID and existing audience. Use the native Sites source/build/publish workflow and verify native deployment success. Local tests use loopback identity fixtures and local D1/R2 only. Never use those fixtures against the deployed Site.

## Before wider launch

Run actual browser/device checks and measure delivery capacity, concurrent playback and storage/bandwidth costs. Exercise recovery. Confirm the intended hosting audience and domain. Annual billing is now part of the defined next web release: see `docs/RELEASE-SCOPE.md` and the Owner's four open completion milestones in Launch & handover. Billing code, conditional customer/owner checkout, signed confirmation and paid uploaded-media guards are implemented, but no real merchant account/keys, final price or live approval are configured. Follow `docs/BILLING.md`; real provider and hosted-device acceptance remain. Automatic encoding, scheduled backups, native apps and a specific hosting transfer have later releases. A successful deployment alone does not complete any launch milestone.

Review docs/SECURITY.md before changing access or hosting. The previous complete dependency audit retains one unpatched build/lint advisory; the production-only selection is not a substitute for the full tree. Private previews/downloads and uploaded video/subtitle responses use no-store in both free and paid mode. Published posters retain private five-minute caching. Current access is checked before media conditions/ranges; already buffered bytes cannot be recalled.

After a build, verify-media-concurrency.mjs exercises bounded loopback bursts with exact media ranges and concurrent own-account saves/exports. It accepts no deployed URL or existing state. Its local timings and assertions do not determine public hosting capacity, browser decoding or delivery cost; use them as regression evidence alongside actual-device and hosted measurements.

## Reviewing staff and sale preparation

Use Users & permissions to compare the person's verified email and their Profile Account ID before a confirmed role/access change. Only the Owner can appoint staff. Keep the Owner role separate from native hosted ownership. If the page is stale, refresh before saving; current role/status and email are checked in the transaction. Unchanged selections do not log another permission change.

Catalog and staff-response saves also verify the person's current access after
receiving a slow form and inside the final write transaction. Removing a staff
role or suspending that account can refuse an already-open upload/save with a
clear access-changed message; refresh before continuing. Granting access again
allows the original uploader to retry its saved parts/frozen completion. A
completed support-response retry still requires current Support/Admin access.
Viewer ownership and the separate hosting audience continue to apply.

Already-issued storage calls cannot be recalled. A denied late part has no new
accepted metadata; resume/reselect the original file after reauthorization. An
assembled file whose final access check failed remains uploading/unpublished
with its accepted snapshot preserved. Its original uploader can finish after
reauthorization, or authorized catalog staff can clean it up. Removal authorized
and reserved before revocation may finish its already-started cleanup; refused
reservations do not start deleting files. These rules do not roll back completed
actions or change the native hosted audience.

Launch & handover reports actual stored catalog, media, recorded accounts and saved catalog copies. Download review exports those counts and the remaining launch/buyer review steps, without private account identities or media bytes. Store source, database backups and downloaded media separately for an actual handover. A registered-account count is not a traffic measurement, and this review does not verify revenue or sale value.

## Publication and media removal

Existing title/episode editors and removal confirmations compare the complete saved row. If staff change the record after the page opens, save/removal returns a conflict and logs no successful mutation. Enhanced errors keep inputs. Copy your edits, refresh, review the latest saved version and apply the intended changes; repeatedly resubmitting the same stale form cannot resolve it. Native errors explain recovery and allow browser Back; episode errors retain the safe season/page link.

These comparisons do not grant access or lock other staff out. Unchanged saved metadata can retain the same token. Every mutation also guards its just-read row in the transaction. Older API clients omitting the token remain compatible but cannot detect earlier changes. A title token covers its own row; publishing separately guards the complete episode source set. This is not whole-series/database versioning.

Open a title’s **Review before publishing** action. Movie video, poster and optional subtitles are shown separately; series episodes have season filters and 25 rows per page with **Edit episode** and **Preview episode** links. The summary counts missing/incomplete video records across all seasons; storage results apply to the displayed media, so review other pages too. Source/permissions notes stay private.

Saving a published title checks every movie/episode video. Completed uploads must have the correct type and be present in R2 with their recorded byte size. Shared uploads are checked once. Up to four object reads run concurrently and share a 12-second storage-read deadline, separate from database work. An unavailable check returns a retryable failure, without publishing. Hosted HTTPS MP4/HLS and packaged-media links still need a direct playback test. Optional poster/subtitle storage warnings do not block publication. These checks do not establish codec compatibility, external URL health or viewing rights.

The save transaction rechecks upload metadata, parent type/visibility and the series episode set. A concurrent change may require a refresh and a fresh review. Saving an episode in a published series also validates its uploaded video. Two simultaneous episode deletions cannot remove the last published episode; draft episodes remain removable. Staff list pages preserve season/page on native and enhanced saves/removals. An emptied last page clamps to the remaining entries.

A confirmed unused-file removal first reserves its **Removal pending** state, then aborts an incomplete multipart upload and deletes storage. Catalog, recovery and upload writers reject that reserved state. If cleanup cannot be confirmed, open **Media uploads**, filter **Removal pending** and choose **Finish removal**. Do not reattach a pending file. The successful deletion/cancellation is audited only after cleanup. Retrying does not create a second success audit. Deleting an in-use file stays blocked, including files referenced through legacy relative `/assets/…` URLs.

No new migration is required: asset status was already a text field. Ready-only exports and upload pickers exclude pending removals. Recovery confirmation also checks that its planned media mappings are still ready inside the transaction. Storage and database are separate systems; these checks are not a provider rollback or a production disaster-recovery guarantee.


## Finding, reusing and resuming media

The movie and episode forms show the latest 20 usable completed files per type, plus the current selected file if it is older. Open **Search all videos/posters/subtitles**, enter part of a filename and use the 20-file pages. Percent and underscore characters are literal. File size and short ID distinguish similar names; the submitted selection uses the complete stable ID. Choosing a file changes the form only; save to apply it. Searching never uploads, attaches or deletes media.

New filename searches replace earlier pending reads. A ten-second read timeout keeps the current file and offers explicit retry; failed new searches discard stale result rows. Form submission and page departure cancel pending search reads. These controller checks are local simulations; actual browser keyboard and announcement behavior still needs device QA.

Without JavaScript, choose **Browse all uploads** under the selector. Save other edits before leaving the form. The native search page returns to the same title/selected episode, retains its season/page and earlier native pending choices, and requires a final Save. Return links are restricted to the catalog editors. An invalid, removed, reserved or wrong-type requested file retains the saved selection with an explanation.

Use **Details & usage** beside a media file to see its saved metadata and all linked titles/episodes, 25 records per page. Legacy relative upload links are included. Open the corresponding editor to change a reference. Shared files cannot be removed until every reference is cleared. Metadata is not a storage-presence, codec or rights verification; use Review before publishing and actual playback tests.

For an older incomplete upload, find it in Media library, choose **Resume** or open Details & usage → Resume upload. This adds only that selected own session to the latest-50 list and presets its type and accepted extension. Select the original file again and start; the existing saved hashes verify confirmed parts. Upload completion and part writes remain restricted to the original uploader, including when the current person has the Owner role. Finished sessions and pending removals cannot resume.


## Finding staff actions and support requests

Only the Owner can open **Admin activity**. Search by action, staff email, a recorded title/filename/account email or target ID. It shows recorded successful staff actions, not every viewer action or events never recorded. It keeps 30 rows per page and complete matching counts. Refresh keeps the search/page. Invalid historical details fall back safely without rewriting the audit.

Owner, Admin and Support can open **Support inbox**. Search subject, the original request message, viewer email, category or request ID alongside Open/In progress/Resolved. Later conversation replies are not searched. The list keeps 25 rows per page, complete counts and search/status on Previous/Next. Open the existing conversation to reply/update status; its Back link returns to the base inbox. Clear filters resets the view.

Both searches use literal substrings: percent/underscore are ordinary characters. ASCII case matching follows SQLite lower(); there is no fuzzy ranking or full Unicode case folding. Timestamp/ID ordering keeps same-time records distinct. Oversized/emptied pages clamp to the final matching page; no matches show Page 1 / 1. Count/page rows share one database batch. Searching never rewrites requests, replies, audits, permissions or catalog.

Viewer and staff conversations load 25 replies per page and open on the latest page by default. Older/Newer/Latest links expose the complete saved history; the initial request remains visible. Count and page rows share one database batch. Replies within the same second follow stored insertion order. New reply redirects open the latest page after any page boundary. English/Roman Urdu, own-ticket/staff privacy and the existing 100-reply limit remain.

## Bounded viewer series reads

Uploaded-series detail pages read their 20-episode list window; watch pages also read one current episode and at most its two adjacent episodes. Grouped season counts remain complete. A selected episode outside the visible page stays active, and Previous/Next cross seasons. Metadata, saved-list availability, progress and support no longer load the complete episode payload set. The packaged sample season retains its original small list and film-specific sources.

The local 200-episode exercise verifies actual returned query rows, parent restrictions, resume, automatic-next opt-in, hidden samples, draft previews and report/list behavior. It does not measure concurrent production delivery. Counts and rows can change during concurrent catalog editing; this does not introduce a global read transaction or a cross-device progress ordering guarantee.
