# Ahsan Stream handover

## What can be handed over

Agree which source code, brand/domain, owned media, content permissions, database records and operating accounts are included. Record the current working features and remaining launch work from `PROGRESS.md`. Avoid valuing the website as having subscriptions, revenue or audience that has not been demonstrated.

The website has catalog management, profiles/preferences, MP4 and hosted HLS playback, uploaded media, app staff permissions, support, saved-activity reporting, manual exports, stored catalog copies, owner-previewed catalog recovery and bounded storage checks. It does not create adaptive video renditions, process payments or restore full account/media backups automatically.

## Permissions versus ownership

The owner can appoint an app Admin using a recorded, verified account. That provides management permissions within the website. It does not transfer the native hosted Site, billing, domain, source repository or platform identity.

Direct native Site ownership transfer is not confirmed by the available hosting capabilities. When it is unavailable, prepare a separate copy on the buyer's own hosting. Each party uses their own platform/service accounts; sharing a ChatGPT password is unnecessary.

## Migration sequence

1. Inventory the source commit, migrations, published/draft titles, episodes, ready files and external media URLs. Resolve content/source permissions for the transfer.
2. Export the appropriate database scope and ready-media manifest; save all included media separately. Protect full exports containing private data and omit data outside the agreed scope.
3. Configure the buyer's hosting, database, object storage, domain and authentication. The current identity is supplied by Sites/ChatGPT dispatch; other hosting needs verified server-side identity and an explicit user-ID mapping.
4. Apply migrations to the buyer's empty staging database in order. Use an explicit import process with relation/asset mapping. Catalog recovery can add missing titles/episodes as drafts from a compatible JSON backup. It preserves existing records, does not import account permissions and does not copy media. There is no ownership-transfer or full-account import tool.
5. Upload media, update storage/external references and deliberately initialize the buyer's owner identity. Do not copy the previous owner assignment blindly into unrelated authentication.
6. Verify catalog counts, drafts, episode ordering, actual playback/seeking, uploads, staff roles, support isolation, preferences and backup recovery. Measure expected viewer load and delivery cost.
7. Agree on cutover and rollback, then change the applicable domain/audience settings. Review old staff access and retain the agreed recovery copies.

Do not activate paid access merely because the website is being sold. A future annual plan requires a real payment provider, verified events, entitlement expiry/renewals and refund handling.

## Review record

Keep the agreed asset list, source commit, export date/counts, media manifest, destination account owners, authentication mapping, browser/load results and cutover/rollback procedure with the handover. A deployment or app Admin role alone does not establish transfer or launch readiness.
