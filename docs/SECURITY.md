## Shared viewer connections and current patch review — 8 October 2026

New app credentials authenticate only the viewer client API and published media. Website-verified PKCE confirmation, unpredictable one-use codes and 30-day hash-only bearer records preserve the original stable account. Native keys cannot bootstrap an identity or inherit Owner/staff permissions. Own revocation and profile-data deletion invalidate access; viewer SQL checks current account and session at mutation. Responses are private/no-store; exact desktop CORS and configured-origin media headers avoid credential delivery to external films.

The current private Site still requires its platform dispatch authentication. App connection is therefore disabled by default and remains unset in production. Never distribute a platform service credential or enable this flag as an authentication workaround. Rehosting requires a verified identity adapter, not trust in caller-supplied platform headers. See PLATFORM-DELIVERY.md.

The fresh registry audit identified six Next.js findings on 16.3.6. The maintainer security release https://github.com/vercel/next.js/releases/tag/v16.3.8 and SSRF advisory https://github.com/vercel/next.js/security/advisories/GHSA-cjq9-62q9-8jv4 were reviewed. Next and eslint-config-next are aligned at 16.3.8; the existing seven-day dependency policy and its two earlier exact exceptions remain. Final production-selection audit reports zero findings; the full tree retains the earlier one high unpatched braces build/lint finding. Raw before/after metadata is in verification/dependency-audit-release43.json. This is not proof of exploitability for every reported path, a vulnerability-free system or hosted/device acceptance.

# Latest security wrap-up — 7 October 2026, release 42

The dated full and production-selection audits are in
`verification/dependency-audit-release42.json`. Opening counts were three high
full-tree findings and two high production-selection findings, with zero
critical findings. Targeted reviewed patches update sharp 0.35.4 → 0.35.5 and
source-map-js 1.2.1 → 1.2.2, including required sharp prebuilt/libvips packages.
Direct dependency declarations, framework versions and unrelated lock metadata/
resolutions stay unchanged. Frozen installation succeeds and its marker matches
the final lockfile.

After patching the production selection reports zero findings; the full tree
has one high braces build/lint finding, GHSA-vfj7-8cjw-p6xm. The primary GitHub
record checked today still lists no patched version. Keep it visible, restrict
build/lint inputs to trusted source and do not call this a clean full-tree audit
or independent security certificate. The seven-day dependency age policy stays
active; only the two exact reviewed patch versions are exempted. Build-script
allowlisting and lockfile distrust stay enabled.

Primary patch records checked 7 October:
- https://github.com/advisories/GHSA-68fv-2mgg-jv7q
- https://github.com/advisories/GHSA-wq5f-xc86-pv6w
- https://github.com/advisories/GHSA-vfj7-8cjw-p6xm

Owner backup/launch storage checks have a five-second probe deadline and safe
connection states. Provider failure details/object keys are not exposed. Late
success or rejection cannot turn an expired probe into a success; timers are
cleared. Issued provider work cannot be recalled. Actual account/device/load,
merchant and isolated hosted recovery evidence remain separate launch checks.

# Security review — release 41, source/build rechecked 7 October 2026 (UTC)

## Release 41 bounded media preparation

On the opening Release 40 helper, isolated requests reproduced ignored aborts
(200 after two storage reads), never-settling head/get responses and a metadata
mismatch whose body cancellation prevented the 503 from returning. No hosted
storage fault or real account was used.

`media-preparation.ts` bounds metadata and body preparation by one 30-second
deadline. It refuses an already aborted request before provider work, listens
only while a read is pending, and clears listeners/timers on every resolution,
rejection, deadline or abort. It cannot cancel an already issued R2 operation;
late body results are discarded without buffering or awaiting cancellation.
Cleanup failures and late storage rejections are consumed. A mismatched object
still fails closed before bytes, even when its cancellation itself stalls.

503/storage-timeout replies include private no-store guidance and a short retry;
408/request-aborted replies disclose no representation metadata. HEAD remains
bodyless. Existing route visibility, entitlement, pause, download permissions,
ETag preconditions, byte-range/version checks and ordinary storage error boundary
are preserved. Returned movie streams have no imposed 30-second duration limit.
The player trusts only matching same-origin HEAD status/diagnosis pairs and
retains immediate native recovery guidance, explicit retry and lifecycle guards.

Controlled-clock tests invoke the actual source helpers without changing their
production limit; the immutable local Worker separately verifies normal
streaming, range/validator and permission precedence. They do not establish real
device rendering/codec playback or hosted request-signal/provider behavior.
Exact complete-run evidence is in VERIFICATION.md and the machine report.

Owner billing and the guide now explain the official Sites financial-transaction
restriction. Runtime remains empty/free; no provider key, paid activation or
audience change is made. See CURRENT-PLATFORM-LIMITS.md. Dependencies are unchanged;
this release does not claim a fresh full audit or resolve the documented build/lint
advisory. All four practical acceptance milestones remain open.

## Release 40 current viewer writes and privacy snapshots

Continued published version 39, source
`8f77eaa7a5c4abff85ddf2c9559fe3f1c1b851d1`. Fresh loopback requests entered as
an active Member; the actual Owner permission endpoint suspended that fixture
account before the body finished. The opening Worker still returned 200 for
profile, preferences, list addition and watch progress. Separately, a malformed
stored preference document made a valid settings save return 503, and the
actual progress route accepted an old history-enabled snapshot after a controlled
fixture hook turned history off immediately before its INSERT. No hosted data,
identity, audience or provider was modified by these reproductions.
An approved local gateway fixture also reproduced a customer start succeeding
after the actual fixture Owner suspended that account before its form finished.
This used synthetic keys and intercepted protocol responses, not real payments.

The existing write-permission predicate now has an internal viewer scope:
recognized Member/Editor/Support/Admin roles with explicit active status, or
the existing stable verified Owner exception. Request fields/current email
never confer it. Profile/preferences/list/progress mutations carry that bound
predicate and a permission check in the same D1 batch. An unauthorized mutation
writes no business data or success event. Already-added/removed list retries
still require current access. Existing explicit suspended own-data deletion
and Support paths remain supported; no additional role is granted.

Account writes are separated into a server helper. Preference and progress
snapshots read current permission plus the exact stored raw document without
React request caching. Conditional saves compare document presence and value
in the same mutation. Changed snapshots can retry at most three times; continued
changes return a conflict, preserving the newer document and unsaved input.
Settings merge parsed current objects with the validated selected section,
retaining valid unknown fields and JavaScript last-key JSON semantics. Explicit
saves repair malformed/non-object legacy documents from an empty preference
object; unreadable prior settings cannot be recovered, and remaining sections
use defaults. No automatic/background repair or profile-metadata reset occurs.

Progress uses the same strict preference parser as the UI, including duplicate
JSON keys and nonboolean history values. History changed to off before commit
cannot save the pending position; the response reports disabled and the existing
player stops its future progress requests. Unrelated preference changes can
retry without overwriting them. Clearing existing history alone does not disable
future recording, and profile/data deletion is not a ban on future authorized
account use. A committed write and already buffered media cannot be recalled.

Customer checkout rechecks current viewer permission after receiving its form
and immediately before provider preparation/resumption/reconciliation. Invoice
creation selects an explicit internal viewer scope; the Owner sandbox selects
Owner scope. The same permission predicate guards the invoice INSERT, and saved
request retries require the current scoped permission. Invalid scope values
refuse. Already authorized reservations remain if access changes afterward;
denied preparation starts no provider I/O and a later authorized retry reuses
the original invoice. Once a provider request is issued it cannot be recalled.
Verified provider payment/refund facts remain recordable after suspension,
without bypassing suspended viewing or automatically issuing a refund.

The focused verification uses built-Worker delayed requests, supported Owner
suspension/reauthorization, concurrent actual forms, private-account separation,
malformed document repair and valid movie/episode retries. Actual source helpers
also exercise controlled permission/privacy changes at the final real D1 batch,
including a built privacy save inside that boundary. All data is fresh loopback
fixture storage with external networking blocked.
The existing provider suite also delays new/repeated starts, resume and check,
including both USD durations, and compares financial records and intercepted
provider calls. A source-helper hook checks suspension at the actual invoice
INSERT; valid retry identity and verified financial facts remain preserved.
These are local protocol fixtures, not merchant acceptance. Exact complete-run counters,
fingerprints and limits are recorded in VERIFICATION.md. No browser/device,
actual hosted account, production load or payment acceptance is inferred.

Dependency/lock inputs are unchanged. The release-39 pinned-tree audit and its
one documented build/lint finding remain applicable; this continuation does not
claim a fresh full audit or a suppressed/patched finding. The primary advisory
was spot-checked again on 5 October and still lists no patched version:
<https://github.com/advisories/GHSA-vfj7-8cjw-p6xm>. Practical security acceptance
remains open alongside the existing hosted/device/merchant/recovery checks.

## Release 39 current Owner permission and invalid-account recovery

Continued published version 38, source
`c9ffb0c6c00b7e5a8d0d8cb601d007ad73d2c4fa`. Fresh loopback fixtures reproduced
two opening failures: an Editor record with invalid/empty status still opened
the catalog page, and a staff-role POST admitted before a controlled Owner ID
change returned success and recorded an Admin grant afterward. The change was
made directly in isolated fixture storage; this is not evidence of a live
unprivileged ownership-transfer path or an attack against the hosted Site.

Only a recognized role with explicit `active` status now gets ordinary viewing
or staff permission. The stable verified Owner exception remains. Malformed
records are not rewritten automatically. Owner Users & permissions shows Needs
review and required explicit role/status selections. Repair compares the exact
old account state, verified email and ID; new values remain restricted to valid
choices. Repairing one field cannot silently activate an invalid other field.
Old/stale/concurrent forms and ambiguous repeated fields refuse the change.
Suspended users retain the existing explicitly allowed own-data/support paths.

Owner settings, sample controls and staff appointment use current ownership
after receiving the form and within the audit-plus-mutation D1 transaction.
Recovery staging/discard/apply, operator review notes, sandbox invoice
reservation and draft-price controls use the same stable-ID permission
predicate. A refused final mutation produces no false success audit. Complete
backup downloads also recheck current Owner before returning private records;
saved-copy downloads check again after reading/verifying their bytes.

Saved-copy slot reservation and ready publication now check current Owner.
Permission loss during R2 put cannot publish a ready copy or success audit;
the authorized incomplete reservation remains failed and copied bytes receive
cleanup. Removal first reserves `deleting` with current Owner permission,
then issues R2 deletion. Storage failure keeps a visible Finish removal retry.
Metadata removal and its audit share a transaction; completed retries avoid a
second successful removal record. Already issued storage I/O cannot be recalled;
an authorized destructive reservation may finish consistent cleanup afterward.
This is explicit operation behavior, not instantaneous cancellation of remote I/O.

The focused suite exercises actual built-Worker delayed forms and separate
source-helper hooks immediately before real D1 statements/batches or inside R2
calls. It includes malformed account records, safe Owner repair, final-commit
denials, a failed second settings write with full transaction rollback, private
export/read denial, storage failure/retry, and allowed recovery/invoice retries.
All fixture identities and data stay in fresh local stores; external requests
are blocked. The complete immutable-build result is recorded in VERIFICATION.md.
No real hosted sign-in, payment acceptance, device playback or security
certification is inferred from these local results.

Dependency audit rechecked 5 October 2026: complete pinned tree has zero
critical, one high, zero moderate/low findings; production selection has zero
reported findings. The sole finding remains braces 3.0.3,
GHSA-vfj7-8cjw-p6xm, through the two previously documented build/lint paths.
The primary GitHub advisory still lists no patched version. This is unchanged,
documented exposure rather than a suppressed finding or fabricated upgrade.
Pinned dependency inputs remain unchanged for that review; production-only
selection still cannot substitute for reviewing development tools that build
the emitted Worker. Reference:
<https://github.com/advisories/GHSA-vfj7-8cjw-p6xm>.

## Release 37 handbook and private record rehearsal

The new native Owner guide and Markdown download authorize before serving
static handbook content. No runtime configuration, recorded account information,
exported rows or media keys are embedded. Nonowners/anonymous users cannot read
the download. Native anchors and the existing Studio shell require no new
client code. No mutation, new dependency, schema or audience access is added.

The actual native record rehearsal is read-only at hosting: complete table pages
are projected using current export columns and restored only into temporary
local SQLite. It is not an atomic live snapshot, HTTP export, hosted import,
permission certificate or completed media recovery. The current catalog/media
are empty. Raw local identities/records and the private report are removed after
processing; the committed summary contains only counts/scope/results. Existing
local regression and new guide-denial checks are separate from native sign-in,
device/provider/hosted recovery acceptance. The four launch milestones stay open.

## Release 36 current staff access during delayed writes

Continued published version 35, source
`a2c2d08974e1055b8a005714b8661575a0c64495`. A real loopback request entered
with Editor permission, then received its remaining bytes after the Owner's
actual permission endpoint changed that account to Member. The opening built
Worker returned 200 and recorded the part using its request-entry access
snapshot. The corrected Worker returns 403 and preserves accepted upload state.
This is a controlled local reproduction, not an attack against the live Site.

`write-access.ts` supplies an uncached, read-only permission check and a bound
SQL predicate. The current stable Site-scoped Owner ID and active member role
determine permission; submitted/current email, name or role fields cannot grant
it. Unknown accounts/statuses/roles fail closed. The existing Owner exception
remains. No account/bootstrap/last-seen writes occur during this late check.

Catalog/movie/episode writes recheck after receiving the form and guard their
audit-plus-mutation transaction with current catalog permission. Upload starts,
completion snapshots and part metadata have their own current-access predicates;
ready publication uses the same guarded audit transaction. Staff replies/status
changes recheck current support permission, including completed retries, and
guard their entire reply/audit/status transaction. Revocation and suspension
return safe 403 guidance; independent stale-record conflicts remain 409.

Unused-file removal rechecks before an atomic, permission-guarded deletion
reservation. A refused reservation never starts provider deletion. Once an
authorized reservation/provider call has already started, revocation cannot undo
issued storage I/O; its reserved cleanup can finish consistently. Similarly,
received multipart bytes may already exist before a late metadata denial.
They receive no accepted part/fingerprint state. If R2 assembly already finished,
denied ready publication keeps the frozen upload unpublished; reauthorized
original uploaders can retry its same snapshot, or authorized staff can remove it.
These controls are not immediate cancellation/rollback of remote storage calls.

New checks exercise delayed real HTTP forms/parts and actual Owner role changes,
fresh stable-ID role/status predicates, SQL revocation after preflight, and
controlled revocation during real local multipart creation/part/assembly I/O.
They verify no false success audit, unchanged denied records/files, cleanup of an
uncommitted new session and exact-byte, single-audit retries after reauthorization.
Existing permission-first request checks, viewer own-data behavior, identity,
audience, fingerprints, free mode, schema and dependencies remain unchanged.
See VERIFICATION.md for the complete result. Native dispatch/audience changes,
real sign-in/devices/load/provider/actual-data recovery remain practical checks.
No fresh dependency audit or independent security certification is claimed.

## Release 35 bounded and interruptible write bodies

Continued published version 34, source
`90b668a5cdf5e943d6c39d7b2599a311e67e00f7`. The opening upload-part reader
accepted malformed declared lengths, passed raw read failures to the storage
503 handler and awaited underlying stream cancellation before an oversized
refusal. A controlled cancellation that never resolved reproduced a pending
response. These are application-reader findings, not a hosted attack or a claim
about dispatch isolation.

Media parts now use the same consumed-byte/declared-length validation and safe
read errors as ordinary bodies, with their existing exact part-size check.
Cancellation is issued without awaiting a possibly stalled cancellation hook;
the reader is released on success/failure. A single deadline bounds the entire
body read: 60 seconds for text/JSON/provider bodies, five minutes for uploaded
parts and explicit backup-file forms. Supplied request abort signals stop the
read with a safe client error; deadline expiry returns retryable 408. Every
deadline/listener is removed on completion. These bounds do not cover later D1,
R2 completion or signature/provider processing, and hosted disconnect signaling
still requires practical verification.

Invalid, oversized, short and signature-rejected parts cannot update saved
parts/fingerprints or complete a session. The original uploader can retry valid
bytes in that same session. Role/origin checks still run first, and existing
upload/controller retries, completion snapshots, catalog/media records, private
exports, free viewing, native sign-in/audience and all schema/dependencies remain.
The exact-size reader supplies the hash buffer directly without an extra 8 MiB
application copy; this is not a total Worker-memory/capacity measurement.

Controlled-clock checks cover timeout, stalled cancellation, abort, independent
concurrent reads and timer/reader cleanup without waiting five real minutes.
The actual built local Worker checks early/chunked refusal, unchanged multipart
and private records, role/origin denial and successful exact-byte retry and
completion. See VERIFICATION.md for the complete measured run. No browser/device,
real gateway, real-data hosted recovery or independent security certification is
claimed.

The primary GitHub Reviewed braces advisory was checked again on 5 October:
[GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm) still
lists <=3.0.3 affected and no patched version. The installed paths and prior
build/lint exposure assessment below remain; no dependency was changed or
suppressed and this spot check is not a new full-tree audit.

## Release 34 original-upload and recovery integrity

The fixed recovery milestone gains original byte comparison for newly completed
uploads. Server-received parts already have SHA-256; completion now preserves
only ordered chunk hashes, exact size and algorithm/chunk-version metadata in a
separate constant-default column. Browser-provided hash/integrity fields do not
supply this evidence. The one bounded migration adds a column; historical SQL,
snapshots/journal entries, dependencies and native identity/audience remain.

Before R2 completion, a conditional write freezes the exact accepted part state.
Late part updates cannot replace it; repeated/interrupted completion shares the
same snapshot. The audit and ready transition also guard exact parts/integrity.
The same original uploader retains completion/cancellation authority. Resume
checks available original hashes and retries an already frozen completion without
replacement body writes. Completed rows clear upload IDs/etags. Incomplete
snapshot state is never included in database/media backups.

The offline checker requires complete, bounded, correctly ordered fingerprints
and compares every chunk using at most one-MiB reads. Same-sized corruption,
changed first/boundary/final bytes and reordered hashes fail. Known-empty legacy
records and exact older version-1 exports remain unverified, counted and Partial;
malformed/new-version missing columns are refused. Private reports retain counts
and row-indexed issues without identities, keys or file names. Full-byte original
hashes are not invented from concatenated chunk hashes.

Version-2 exports preserve the evidence, with original credential exclusions and
server Owner guards. Media-list row/byte admission is checked before returning
hash payloads to the Worker. Trusted source/export protection remains necessary:
somebody who changes both bytes and hashes can defeat the comparison. This is
not a signed certificate, codec check, malware scanning, DRM, real hosted restore
or dependency audit. Free viewing and all four practical acceptance milestones
remain as before.


## Release 32 offline recovery boundaries

The Owner-only recovery instructions and ZIP download use the existing server
permission checks; other members/staff and anonymous requests are refused.
GET/HEAD responses are private/no-store. The small deterministic ZIP contains
only the offline check source, immutable migrations and instructions. It has
no exported records, media, Site credential or merchant configuration. Build
preparation regenerates it from these fixed local source paths.

The portable tool has no network/library dependency or existing/live database
destination. It reads bounded UTF-8 JSON with duplicate-key/nonfinite-number
rejection and requires the complete current table/column scope. Fixed schema
names and bound values prevent submitted record text becoming SQL. All record
inserts share a transaction; declared foreign keys, exact rows, SQLite integrity,
temporary-state exclusions and basic semantic consistency are checked before
commit. The private temporary database is removed on normal completion/failure
or handled interruption. OS/process force termination can bypass cleanup.

File maps cannot leave the selected folder or follow symbolic links, including
intermediate directories. Directory-relative opens, regular-file checks,
streamed one-MiB reads and before/after metadata checks protect selected reads.
Changed/missing/wrong-size downloads fail; saved copies additionally need their
recorded SHA-256 and matching catalog scope/counts. Reports use a newly created
0600 file, preserve existing files and omit identities/private text/object keys
and local paths. Counts retain all failures with at most 100 detailed issues.

At release 32, uploaded media had no recorded original fingerprint in the export. A
same-size corrupted media copy can pass size checks while producing a different
local hash; this is exercised and reported explicitly. The kit does not prove
codec playback, content rights, original-byte authenticity, D1/R2/native identity
recovery or payment-provider acceptance. Catalog/records-only results remain
partial, and a local full pass does not close launch milestones. Existing native
identity/audience, free mode, schema and dependency choices are preserved. No
fresh dependency audit or independent security certification is claimed here.
Release 34 above adds original chunk comparison for new uploads and marks
unfingerprinted files Partial; the earlier paragraph records the old limitation.

## Release 30 payment operations and full local verification

Resumed release 29 at 9f9eac145d79b9836c44bd5aca909f3189b1717f. The owner can
read all-account payment orders/events and record review acknowledgements;
viewers, other staff roles, suspended accounts and anonymous requests cannot
open these controls. Owner/origin checks precede bounded form parsing. Searches
are literal parameterized queries; 25-row order/event pages retain private
no-store headers. Safe return paths cannot switch order or external origin.

Review notes require consent and the saved event fingerprint. Conditional
insert guards prevent acknowledgements of changed events; deterministic audit
IDs prevent duplicate or overwritten notes. An acknowledgement never updates
order amounts/status/periods, refunds money or grants access. Literal notes are
escaped in rendered HTML, retained in full audit backups and survive ordinary
profile-data clearing. No raw provider/card payload is added to the database.

Interrupted customer checkout can retry its own saved pending invoice without
a new-order slot. Trusted account, same-origin, current protected approval,
explicit consent and exact saved-price equality are checked before preparing
an unbound order. Bound retries expose only the saved tracker. Other accounts,
suspension, stale approval and browser-supplied amount/user fields are denied.
Provider-side creation still has the documented unused-tracker limitation.

Nonincremental TypeScript, production build and all **23 local suites / 6,245
recorded checks** pass. The machine report records individual counts and an
unchanged build/source fingerprint; partial historical results are separate.
Streaming now initializes eight migrations only in its own fresh temporary
store, with migration-ready startup and disposable-directory cleanup.
This is not real provider, hosted-auth, device/browser, penetration or capacity
acceptance. No dependency selection or migration changed; the prior advisory
below remains and no fresh dependency audit is claimed.

Primary advisory spot check on 4 October: the GitHub Reviewed record
[GHSA-vfj7-8cjw-p6xm](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm),
updated 2 October, still lists braces <=3.0.3 affected and no patched version.
The installed build/lint paths and exposure assessment below are retained.
This spot check is not a new full-tree audit or a fix.

## Release 29 billing boundaries

This continuation resumes version 28, source
33e34c8c588883146287817b082abcdd0fb486f7. Annual pricing, own payment records,
conditional customer checkout, owner sandbox tests, provider verification and
uploaded-media entitlement are implemented. Free viewing, existing records,
roles and native identity/audience remain. No real merchant keys or live/price
approval were configured; local protocol fixtures are not provider acceptance.

- Browser write routes require trusted sign-in and same-origin requests before
  bounded form parsing. Draft pricing and sandbox tests require Owner; live
  orders derive the account and price on the server. Own checkout/history/record
  downloads cannot expose another account's payment, including to staff through
  an own-account route. Suspension blocks new purchases and playback.
- Protected runtime approval is separate from owner draft saving. A second
  exact annual-plan hash prevents an unapproved price change from opening new
  checkout. Existing invoices/periods retain immutable values. Public external
  video sources close new checkout and paid delivery until reviewed.
- Provider requests use fixed HTTPS hosts, manual no-follow redirects, a
  fifteen-second timeout and 64 KiB response limit. Signed events enforce the
  same byte limit, including chunked input, exact HMAC-SHA512 verification and
  optional previous-key rotation. Merchant/environment/reference/amount/currency
  checks precede financial changes. Raw card payloads and merchant credentials
  are not stored in database records or exported reviews.
- Browser returns are informational. Verified server reconciliation and signed
  capture rules determine payment states. Semantic event uniqueness and guarded
  order/event/audit transactions prevent repeat grants and serialize renewals.
  Confirmed full refunds/reversals take priority over delayed success. Partial
  refunds, disputes and refund voids have documented operator-review limits;
  there is no complete chargeback or automatic refund-void restoration service.
- New live checkout admission is atomic: ten/account/rolling hour and thirty/
  rolling day, with existing-request retries preserved. These are account bounds,
  not a global gateway limiter. An overlapping provider-create request can leave
  an unused tracker, but only the saved bound reference is exposed.
- Paid asset authorization precedes R2 metadata/body reads and 304/range handling.
  Paid responses are private/no-store. This prevents authorization reuse in the
  tested requests; it does not implement DRM or revoke already buffered copies.
- Migration 0007 adds financial orders/events without rewriting the seven
  historical migrations/snapshots. Profile deletion keeps financial/security
  records and quotas. Own exports now have five datasets; full backups fourteen,
  with financial deduplication restored in isolated local fixtures. Runtime keys
  are separate and absent from backups.

Billing/provider suites pass 296/243 checks and request/privacy coverage 393;
TypeScript/build and the existing 763-check free-mode integration pass. See
VERIFICATION.md for all eight results and the initial local reset/rerun. Real
merchant sandbox events, private native callback dispatch, hosted sign-in,
intended audience, browser/device behavior and deployment/load/recovery remain
practical acceptance work. No fresh dependency audit was run; the prior advisory
below remains recorded. BILLING.md documents configuration and incident rollback.

## Previous security and data continuations

The version 26 security continuation opened published version 25 at source commit
9a3a7403d260c3c98c8ba814e048193922d0dbf0. It reviews selected application
boundaries, reproduces write races locally, patches reported dependencies and
adds regression checks. It is not a penetration-test certificate or a guarantee
of complete security. Existing data, immutable migrations, Site identity, free
viewing and the owner-private hosting audience are preserved.

The subsequent version 27 continuation opened version 26 at
88d1a13bb8ea1b1f237b110ca44ebb47e2b6c7df. Own-ID API reads now preflight
10,000-row/5 MiB complete responses and offer bounded 100-ID pages; refusal
returns metadata only, without truncation or deletion. Viewer request browsing
uses 25 display summaries with explicit own-account scope. Optional summary API
pages omit full messages/account IDs; the original recent-50 response remains.
Navigation context is separately validated and cannot authorize a conversation,
appoint staff or redirect outside allowed viewer routes. History counts and
positions share a transaction to close a reproduced split-read gap.

New saved-list/viewer-support checks pass 255/206 assertions; expanded request/
privacy coverage passes 353, including six emitted internal chunks. TypeScript
and the production build pass. Dependencies are unchanged; this continuation
does not claim a fresh dependency audit or resolve the remaining advisory below.

## Identity and permissions

Production trusts the authenticated identity supplied by Sites dispatch. The
stable Site-scoped account ID determines ownership after the verified initial
owner claim. Submitted email, display name, role or user ID cannot appoint staff.
The platform, rather than this application, manages passwords and Google sign-in.

Every protected page/API checks current server-side access. Owner operations,
catalog access and support access remain separate; suspension removes staff
access. A hidden menu alone is not the security boundary. Local fixtures test
these decisions using simulated identities only on loopback. Native provider
sign-in, dispatch-header protection and audience access need hosted verification.

## Repairs and evidence

- **Support writes:** the opening viewer route could save 101 replies at its
  existing 100-reply boundary when two requests both read the old count. A
  controlled reproduction ran that opening route against fresh SQLite storage.
  Reply admission and status changes now share a conditional D1 transaction.
  Current forms carry retry IDs; identical completed retries preserve later
  messages/statuses, while conflicting reuse rejects. Staff forms additionally
  compare the displayed conversation before saving. Reply/status/audit rollback,
  overlapping viewer/staff sends and the five-new-requests-per-day quota are
  exercised in verify-support-writes.mjs.
- **Request bodies:** authorization/origin checks run before body parsing.
  Readers enforce actual consumed bytes even without an honest Content-Length.
  Wrong media types, malformed JSON/multipart, excessive fields and files in
  ordinary text forms receive safe client errors. Backup import has its own file
  allowance; media-part PUT keeps its existing independent reader.
- **Private media:** private previews and owner downloads are no-store, including
  conditional/range responses. Missing/denied file responses are not cached.
  Ordinary published-asset caching, seeking, HEAD and ETags are retained.
- **Account data:** the five current own-record datasets share one D1 budget/read
  transaction. Oversized accounts return metadata without record payloads and
  receive 413 rather than a silently truncated JSON download. Ordinary records,
  unavailable saved titles/history and staff replies in the viewer's own tickets
  remain complete. Suspended accounts retain their own export access.
- **Owner backups:** catalog/full exports now check per-table counts and estimated
  JSON bytes in the same transaction as guarded record reads. Oversized exports
  return size metadata and no table payloads. Stored copies apply their smaller
  budget before reserving a slot or writing a storage object. Full scope retains
  fourteen current datasets, including billing orders/events; incomplete uploads, multipart credentials, temporary recovery
  previews and interrupted saved copies remain excluded. A schema assertion
  catches omitted future columns. The initial UNION-based implementation hit a
  local D1 compound-query limit; VALUES/scalar aggregates corrected it before
  publishing. JSON sizing uses at most twenty arguments, below D1's documented
  32-argument function limit.
- **Output boundaries:** the built local Worker refuses tested source/config
  paths, including package/lock files, database source, hosting metadata, Git,
  environment files and Vite development endpoints. This is selected-path
  verification, not an exhaustive filesystem or penetration audit.

## Operational limits

| Operation | Current bound | When exceeded |
| --- | --- | --- |
| Ordinary form body | 128 KiB / 128 fields | Reject; preserve saved records |
| Signed provider event/response | 64 KiB | Reject; retain saved order for reconciliation |
| New live checkout | 10/account/hour; 30/account/day, rolling | Resume an existing request or wait; no new order |
| Own payment history | 20 records/page | Use native pages; full own export remains bounded |
| Metadata/progress JSON | 16 KiB, object only | Reject before action processing |
| Recovery upload transport | 6 MiB | Reject; the JSON file itself remains limited to 5 MiB |
| Uploaded media part | 8 MiB | Existing streamed part reader and hash checks |
| Support conversation | 100 replies | Existing messages remain readable; open a new request |
| New support requests | 5 per account per UTC day | Reply in an existing conversation |
| Own account record export | 10,000 combined rows / 5 MiB | Ask support about a complete export |
| Owner database export | 10,000 rows per table / 25 MiB | Use a provider-level database backup |
| Stored catalog copy | 5 MiB / 10 saved copies | Download a catalog export or deliberately remove an older copy |

Export admission reserves space for escaping, field names and formatting; it can
refuse a download before its exact serialized limit. It never deletes or silently
omits stored rows. These checks bound returned application record payloads; they
are not measurements of total Worker memory, SQLite CPU or production latency.
Larger datasets need provider-level export/recovery instead of raising limits
blindly. Current D1 query and platform limits apply separately.

## Dependency findings

The existing lockfile was audited before and after targeted updates. Audit counts
are the registry's reported entries, including separate affected dependency
paths/ranges; they are not independent proof of exploitability.

| Audit | Critical | High | Moderate | Low | Total |
| --- | ---: | ---: | ---: | ---: | ---: |
| Opening complete dependency tree | 0 | 27 | 19 | 7 | 53 |
| Updated complete dependency tree | 0 | 1 | 0 | 0 | 1 |
| Updated production dependency selection | 0 | 0 | 0 | 0 | 0 |

React, React DOM and the server-component package are aligned at 19.2.8; Vite is
8.0.16. Scoped overrides patch reported transitive versions of ws, undici,
esbuild, Babel, brace-expansion, js-yaml, browserslist, fflate,
baseline-browser-mapping, image-size and fast-uri. package.json,
pnpm-workspace.yaml and the lockfile agree. The seven-day release-age policy,
strict build allowlist and existing Miniflare/sharp override remain enabled.
Next 16.3.6 and Vinext 1.0.0-beta.5 are retained. At the version 26 dependency review, the Drizzle generator reported no
schema changes and no migration was added. Release 29 adds only 0007; no
applied migration is rewritten.

The remaining high finding is **GHSA-vfj7-8cjw-p6xm**, braces 3.0.3, with no
patched version listed on the review date. Its installed paths are:

- eslint-config-next → @next/eslint-plugin-next → fast-glob → micromatch → braces
- vinext → vite-plugin-commonjs → vite-plugin-dynamic-import → fast-glob → micromatch → braces

These paths process build/lint source patterns. The application does not accept
viewer-controlled brace patterns for these tools. That is a source-based exposure
assessment, not a fix or a proof of absence from every bundle. Do not feed
untrusted patterns/source into the build tools. Keep the advisory visible and
recheck upstream before future releases. It was not suppressed or assigned a
fabricated patched version. Production-only audit excludes development packages
that can contribute to the generated Worker, so it must not replace the complete
tree audit.

Reproduce the checks with the project's pinned pnpm:

    pnpm install --frozen-lockfile
    pnpm audit --json
    pnpm audit --prod --json

The complete audit currently exits nonzero for the remaining finding. Inspect the
advisory and dependency paths instead of treating that exit as an all-clear.
Raw registry reports are temporary diagnostics; this record and the pinned
dependency files preserve the reviewed outcome.

## Continuing review

### Uploaded delivery corrections — 4 October 2026 (UTC), release 33

The existing source could send a changed R2 body with the prior metadata's ETag,
length and range, and would serve a file whose stored size disagreed with its
ready asset record. Local reproductions also confirmed that a matching
If-None-Match combined with Range bypassed the not-modified response, weak/list
validators were not recognized, and stale If-Match was ignored.

Authorization still precedes storage and validator evaluation. Delivery now
validates recorded kind/type/size, pins GET to the checked raw R2 ETag, and
compares the returned version/size/interval before returning its unbuffered
stream. Inconsistent bodies are cancelled, with private/no-store errors and no
stale ETag/range. Metadata-only HEAD reads remain bodyless. Bounded entity-tag
lists, strong If-Match, valid modification dates and validator precedence are
implemented separately from the permission and storage boundary. GET supports
single intervals; HEAD ignores Range. Date/weak If-Range conservatively returns
the full representation rather than combining versions.

Uploaded videos/captions now use private/no-store even in free viewing; their
next request must recheck access. This does not revoke already buffered or
downloaded bytes, nor purge an earlier five-minute cache entry. Published
posters retain their short private cache. Owner downloads retain their naming
and permissions. No media is loaded into a movie-sized application buffer and
no live record, object, schema, native audience or secret configuration is
changed by the implementation. Storage ETags/version and byte sizes are not
proof of original full-file integrity, safe decoding or production capacity.

Safe media error codes are exposed only after the same route access checks.
Missing/unready/private assets share the generic unavailable response and do
not expose file metadata. The progressive player diagnoses only exact relative
`/assets/<id>` sources with one no-store, same-origin, manual-redirect HEAD per
failed load. Its four-second timeout, cancellation and response generation/source
checks prevent an old result replacing a newer playback state. Only recognized
codes with their expected HTTP status can select guidance; no server message is
inserted as HTML and all recovery links are fixed native Site routes. External
hosts/samples are not probed. There is no automatic navigation or checkout.

Protocol references reviewed for these corrections:

- <https://developers.cloudflare.com/r2/api/workers/workers-api-reference/>
- <https://www.rfc-editor.org/rfc/rfc9110.html#section-13.2.2>
- <https://www.rfc-editor.org/rfc/rfc9110.html#section-14.2>
- <https://developers.cloudflare.com/workers/runtime-apis/response/>

Keep server authorization, origin checks, scoped queries, transaction guards and
private exports when changing features. Review privileged staff appointments
against verified email and Site-scoped ID. Protect full database/media backups
and verify recovery on separate storage/hosting with deliberate identity mapping.

Actual browser decoding/layout/accessibility, hosted authentication, expected
viewer load and delivery costs remain launch work. The existing CSP covers
base-uri, objects and form targets; it is not a strict script policy. Body/record
limits and daily support quotas are not a platform-wide abuse limiter. Media
signature checks do not constitute malware scanning or DRM. Revisit those
boundaries with the chosen public hosting/delivery setup.

## Primary references

- [React server-function advisory and patched versions](https://github.com/react/react/security/advisories/GHSA-wx67-qw84-cm4g)
- [Vite development-server advisory](https://github.com/vitejs/vite/security/advisories/GHSA-fx2h-pf6j-xcff)
- [Remaining braces advisory](https://github.com/advisories/GHSA-vfj7-8cjw-p6xm)
- [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)
- [D1 batch transactions](https://developers.cloudflare.com/d1/worker-api/d1-database/#batch)

The current reproducible test results and their limits are recorded in
[VERIFICATION.md](VERIFICATION.md). Operational recovery and ownership steps are
in [OPERATIONS.md](OPERATIONS.md) and [HANDOVER.md](HANDOVER.md).
