## Current scope amendment — 8 October 2026

Real Android, iPhone/iPad and Windows applications are required by the Owner. Earlier optional-native wording below is historical and superseded. The shared viewer API/SDK is implemented; app delivery and real hosted/device acceptance remain. See [Platform delivery](PLATFORM-DELIVERY.md). Payments remain deferred.

# Ahsan Stream handover

## What can be handed over

Agree which source code, brand/domain, owned media, content permissions, database records and operating accounts are included. Record the current working features and remaining launch work from `PROGRESS.md`. Avoid valuing the website as having subscriptions, revenue or audience that has not been demonstrated.

The website has catalog management, profiles/preferences, MP4 and hosted HLS playback, uploaded media, app staff permissions, support, saved-activity reporting, manual exports, stored catalog copies, owner-previewed catalog recovery and bounded storage checks. Annual pricing, own payment records, conditional customer checkout, owner sandbox tests, signed confirmation and uploaded-video membership checks are implemented. No live payment account is configured. It does not create adaptive video renditions or restore full account/media backups automatically.

Keep docs/SECURITY.md and docs/VERIFICATION.md with the source handover. They record current permission/request/privacy checks, targeted dependency patches and the remaining unpatched build/lint advisory. The Owner's review now includes security/release maintenance as a separate launch requirement. Local assertions and loopback bursts do not establish hosted authentication, browser decoding, production concurrency or independent security certification.

## Permissions versus ownership

The owner can appoint an app Admin using a recorded, verified account. That provides management permissions within the website. It does not transfer the native hosted Site, billing, domain, source repository or platform identity.

Direct native Site ownership transfer is not confirmed by the available hosting capabilities. When it is unavailable, prepare a separate copy on the buyer's own hosting. Each party uses their own platform/service accounts; sharing a ChatGPT password is unnecessary.

## Staff appointment and current review

Include complete My List and own-support browsing in buyer acceptance: verify
native search/status/type/sort pages, safe removal/reply Back links, older records,
suspended own-support access and the absence of other users' requests. Local
fixtures cover these boundaries; actual browser/device and hosted sign-in checks
still belong to the staging/hosting acceptance sequence below.

For a private Site, allow viewing in native hosting sharing before the person signs in. They open Profile and share the verified email and Site-scoped Account ID shown there. The Owner finds that recorded account in Users & permissions, compares both fields, chooses the needed role, confirms and saves. A suspended account also needs Active status. No password or OTP is collected. Switching the account to Member removes staff access; native hosting sharing is reviewed separately.

The server verifies the target account ID, current email and the role/status displayed when the form was opened. Permission changes use a conditional audit entry and matching mutation in one D1 transaction. A stale or simultaneous conflicting form receives a conflict instead of overwriting a newer state or logging a successful change. Repeating an unchanged selection does not create another mutation audit. Owner/self protection remains in place.

The Owner's Launch & handover page shows live stored-catalog/media/account/copy counts, missing source notes or video sources, and a bounded storage connection check. Its downloadable JSON review excludes account identities, credentials, private rights notes and file contents. Samples are not counted as the owner's catalog. It is an operational review, not a backup, independent rights verification, business valuation or launch certification. Actual device playback, hosting audience, complete recovery, traffic, financial history and delivery costs require separate evidence.

## Migration sequence

Use **Check downloaded backups** before the hosted migration sequence. The
Owner-protected portable kit can rehearse all fourteen exported datasets in
temporary SQLite and verify separate files without changing the Site. Keep its
dated private report, source/export hashes and counts with the handover. Missing,
changed or incompatible records fail; catalog/records-only exercises stay partial.
Version-2 media records preserve original server-computed upload chunk fingerprints;
the offline checker compares every downloaded byte. Older empty-integrity files
and exact version-1 exports remain explicitly unverified/Partial. Keep trusted
originals/hashes for those files and check actual playback. Saved catalog copies do verify
their recorded SHA-256. See [RECOVERY-CHECK.md](RECOVERY-CHECK.md).

This kit does not move hosted ownership, map identities, copy objects into R2 or
replace the actual isolated hosting recovery below. There is still no full-account
production importer in the website. Neither a kit download nor a passing local
report closes launch acceptance or confirms transfer to a buyer.

1. Inventory the source commit, migrations, published/draft titles, episodes, ready files and external media URLs. Resolve content/source permissions for the transfer.
2. Export the appropriate database scope and the complete ready-media file list from Website & backups. The Owner can search/page through files and download each separately; the full JSON manifest ignores page filters and excludes incomplete uploads. It is metadata, not a video archive or proof of object availability/completed downloads. Save all included media separately. Protect full exports containing private data and omit data outside the agreed scope.
3. Configure the buyer's hosting, database, object storage, domain and authentication. The current identity is supplied by Sites/ChatGPT dispatch; other hosting needs verified server-side identity and an explicit user-ID mapping.
4. Apply migrations to the buyer's empty staging database in order. Use an explicit import process with relation/asset mapping. Catalog recovery can add missing titles/episodes as drafts from a compatible JSON backup, including missing episodes in existing draft series. Current records/occupied episode numbers are preserved. Published series must deliberately be set to Draft first; recovery does not change their visibility. Recovery does not import account permissions or copy media. There is no ownership-transfer or full-account import tool.
5. Upload media, update storage/external references and deliberately initialize the buyer's owner identity. Do not copy the previous owner assignment blindly into unrelated authentication.
6. Verify catalog counts, drafts, episode ordering, actual playback/seeking, uploads, staff roles, support isolation, preferences and backup recovery. Measure expected viewer load and delivery cost.
7. Agree on cutover and rollback, then change the applicable domain/audience settings. Review old staff access and retain the agreed recovery copies.

Do not activate paid access merely because the website is being sold. The implemented annual plan still needs real merchant eligibility/configuration, sandbox acceptance, external signed-event delivery and price/renewal approval. The buyer must use their own merchant keys and verify old invoices before changing environments/accounts. See `BILLING.md`.

Annual billing is now included in the defined paid web release in
`docs/RELEASE-SCOPE.md`. The owner-only review includes its four open acceptance
milestones as additive `completionPlan` metadata; the original version-1 format,
seven requirements, catalog counts and privacy exclusions remain. The ledger/checkout/delivery controls are implemented and locally verified;
no real merchant connection or live approval is configured. Free viewing stays
active. Code and test counts do not certify launch readiness.
Close each milestone with recorded acceptance evidence before describing the
defined release as complete. A buyer-specific move remains a separate exercise.

## Review record

Include financial orders/events and annual settings only within the agreed private-data scope. Full exports now have fourteen datasets. Preserve financial references/event deduplication and explicitly map Site-scoped account IDs on the destination; ordinary profile deletion retains those financial rows. Runtime merchant keys do not appear in exports or the handover review.

Keep the agreed asset list, source commit, export date/counts, media manifest, destination account owners, authentication mapping, browser/load results and cutover/rollback procedure with the handover. A deployment or app Admin role alone does not establish transfer or launch readiness.

Exports refuse oversized data before returning table payloads and never silently truncate rows. Database exports retain their 10,000-row-per-table/25 MiB bounds; stored catalog copies are 5 MiB. Conservative formatting reserves can reject earlier. Use provider-level backups beyond these bounds, and verify that every separately downloaded file/copy is present. Retest private-media access, complete support conversations, stale/duplicate writes and own-data isolation after authentication/storage mapping on the buyer's staging host.
