# Release 46 measured verification — 9 October 2026

One immutable run (14:03:10.152Z–14:08:24.635Z) passes nonincremental TypeScript and all 33 suites / 12,081 recorded local assertions. Release 45's 12,036/32 remains a historical run; +45 comes solely from the Android package suite. No old suite was removed and focused reruns, signature inspection, current-record rehearsal or historical runs are not added to the total. Full report: verification/local-checks-release46.json.

The actual Android preview compiled, then apksigner verified its sole development signer. APK inspection verified identity/version, min/target SDK, four compiled architectures and embedded JavaScript. Final merged permissions exclude storage, overlay, camera, microphone and media-library requests. Owner-release packaging without Owner inputs was actually refused before Gradle. This is internal preview packaging, not phone installation/playback or public release acceptance. Initial SDK-output parsing failed after a successful compile; corrected supported output parsing and permission restrictions were rebuilt and verified. Android/iOS exports and iOS prebuild are source/export evidence, not an IPA. Unchanged Windows 0.44.1 evidence and unchanged-dependency dated audit remain separate.

The current 8 live records were rehearsed in isolated temporary SQLite using all 11 migrations and the 14-dataset v3 projection: exact rows, integrity and relations passed. Overall status remains Partial because only records were checked. Native row captures are read-only, complete bounded pages, not a transactional/provider-internal backup. Publication/data/access receipts are included in the handover. Existing hosted/device/load/accessibility acceptance stays open.

Earlier verification entries follow as historical evidence.

# Release 45 measured verification — 9 October 2026

All 32 suites pass 12,036 recorded local assertions on one unchanged build/source (09:09:48.800Z–09:14:11.427Z). The desktop account response guard, 0.44.1 typecheck/build/portable packaging and nine matching embedded files are recorded in verification/native-delivery-release45.json. Full run hashes and counts are in verification/local-checks-release45.json. The total equals Release 44; focused runs and package comparisons are not added. No installed-device, native ingress, accessibility/capacity or merchant acceptance is inferred. Earlier verification records follow as historical evidence.

# Release 44 measured verification — 9 October 2026

The latest completed immutable run passes 12,036 recorded assertions across all 32 local suites, including 66 new native client behavioral/privacy/transport/boundary checks. Count the native suite once; repeated focused checks and previous runs are separate evidence, not extra totals. Source/build hashes are in latest-local-checks.json. Native types/exports/build and matching Windows portable files are separate artifacts. None of these closes actual native ingress, Windows launch, Android APK/iOS binary, device/accessibility/performance or payment acceptance. Dependency findings remain recorded without suppression.

Historical verification documentation follows unchanged.

# Latest verification — 8 October 2026, Release 43

The recovered Release 42 project continues with the shared viewer API, Connected
apps screen, revocable PKCE sessions and shared TypeScript SDK. One unchanged
production build passed nonincremental TypeScript and **all 31 local suites /
11,969 recorded checks**. No old suite was removed. The measured counter change
from 11,851 is +118: client API +90, recovery kit +29, and one fewer conditional
assertion in the unchanged editor suite. Counts are not files or a completion
percentage; focused runs are not added again.

- Start: 2026-10-08T12:51:29.115Z
- Complete: 2026-10-08T12:56:56.246Z
- Source fingerprint: `03a224b086a24289542511fc6545722a2adc19991a4e25e68a4fece6a66adf45`
- Build fingerprint: `e1987ba5ea2696a5a127449985d345c047c0f51227dd4df3abdf445b8d640e8c`

The 90 built-Worker client checks cover disabled-by-default native access,
verified account reuse, PKCE theft/replay, hash-only storage, exact desktop CORS,
shared list/settings/history/123-second resume, privacy-off recording, expiry,
suspension and revocation during a pending write. Native Owner keys stay viewers;
staff routes, draft preview and Owner downloads remain denied. Authorized R2
range delivery retains private caching and session checks. Account-data deletion
revokes own connections. SDK checks cover configured HTTPS origin, cookie
omission, redirect refusal and credential separation from external media.

The complete downloaded recovery kit initially refused the appended session
schema. The exact schema allowlist now includes its empty excluded credential
table while the portable export remains fourteen datasets. The passing 2,202
recovery checks exercise all eleven migrations, exact restored rows, credential
exclusion/refusal/rollback and existing malformed input, relations, file hashes,
privacy and bounded I/O cases. No old migration is rewritten.

Fresh audit evidence is `verification/dependency-audit-release43.json`.
Next/eslint-config-next 16.3.8 remove six reported Next findings; production
selection reports zero. The full tree still has one unpatched high `braces`
build/lint advisory, with nothing suppressed.

These are local fixtures, not Android/iOS/Windows package builds or actual
device/hosted-authentication/accessibility/load/recovery acceptance. The recovered
durable source does not contain the lost unpublished native client projects.
Native connections remain closed on the current owner-private Site. Payments
remain inactive/deferred. See PLATFORM-DELIVERY.md for finite remaining work.

# Previous wrap-up verification — 7 October 2026, release 42

One unchanged final build and source passed nonincremental TypeScript and all
30 existing local suites: **11,851 recorded checks**. The increase from Release
41 is exactly 36 (Owner probes +24; launch rendering/role privacy +12). No
existing suite is removed. Installation/audit/smoke/native comparisons are
separate evidence, not added counters. The complete machine report records:

- Start: 2026-10-07T16:33:09.704Z
- Complete: 2026-10-07T16:36:25.766Z
- Source fingerprint: `272d39f61db68e93cae6bc22d2704a4611e8b1bdc91b6763980a0100fd874d0d`
- Build fingerprint: `737ae5a38a0847373d11cbdac661f1f011522ecc4f6b7e8d06b48db78665cbb4`

Owner probe tests execute the actual helper with a controlled clock: connected,
synchronous/async failures, indefinitely pending reads, late success/rejection,
expired-before-timer settlement and timer cleanup. Rendered Worker checks verify
the free operating sequence, draft/hosting copy, accessible structure and denial
for Member/Editor/Support/Admin/suspended accounts. Existing streaming, account,
catalog, support, payment, recovery and permission flows still pass.

Fresh before/after audits, exact versions and installed-poster decode/resize
are recorded in `verification/dependency-audit-release42.json`. Production
selection is zero after patching; the full tree retains the unpatched high
braces build/lint advisory. No audit finding is suppressed. No actual browser/
device, hosted second-account, merchant, production capacity or full hosted
restore acceptance is inferred. All four paid-release acceptance milestones
remain open; the Owner explicitly retained paid launch on 7 October.

# Verification record — 2–7 October 2026

## Release 41 — bounded media preparation; unchanged result rechecked 7 October

Continued published Release 40 at `e98878418782a93cb2b79d11890682417cd3c466`.
The opening source helpers reproduced an aborted request still returning 200
after two storage calls and never-settling metadata/body/cancellation waits.
All reproductions were isolated, with no hosted data or merchant input.

Metadata and body use one shared 30-second preparation allowance. Tests cover
pre-abort, abort during both phases, stalled operations, delayed timer/value races,
remaining shared budget, late object/rejection cleanup, stalled/rejected stream
cancellation, no escaped bytes/private keys, timer/listener cleanup, ordinary
storage failures and a returned stream consumed after the preparation deadline.
Production deadlines are not shortened for the tests. Actual built-Worker
conditional/range/HEAD/caption and permission/preservation checks are retained.
Player tests confirm status/code agreement and explicit recovery actions.

Production build, nonincremental TypeScript and all **30 suites / 11,815 recorded
checks** passed once from `2026-10-05T19:07:13.715Z` to
`2026-10-05T19:10:26.697Z`. On 7 October both fingerprints still matched:

- Build: `e7e62a5e399284e19f774df4608955d72b7b0e8682ec4d3c2516155088c22f2c`
- Source: `221b277c66505a22baee9eeb570ec223a2223f782209002854baa40dc812d575`

Only two recorded suite counters changed from Release 40: media delivery
719→873 (+154), player 281→295 (+14). Total increase: 168. All other suites/cases
remain; no repeated focused checks, reproductions, builds or native row counts
are added. The exact immutable-run report is `verification/latest-local-checks.json`.

Hosting/migration/dependency files compare unchanged. Owner billing and the
matching 23-topic operating manual clarify the current Sites transaction limit;
no keys or payments are enabled. Real browser/device, native sign-in/audience,
merchant events, measured delivery/cost and actual-data isolated hosted recovery
are not claimed. All four fixed milestones remain open; tests are not files or
a measured project-completion percentage. No fresh dependency audit is claimed.

## 5 October — Current viewer writes, privacy and customer checkout, release 40

Continued published version 39, source `8f77eaa7a5c4abff85ddf2c9559fe3f1c1b851d1`. Fresh loopback
built-Worker requests reproduced four ordinary account writes returning 200
after the actual fixture Owner suspended their account before the body finished.
Malformed stored preferences also made a valid save return 503. A controlled
hook at the actual progress INSERT reproduced a write using an obsolete
history-enabled snapshot. The existing synthetic provider fixture reproduced
customer checkout start succeeding after suspension during its form body.
These reproductions changed no hosted data, audience or merchant configuration.

A separate account-write helper now applies current stable-ID viewer permission
in the actual profile/preferences/list/progress D1 batch. Only recognized active
roles or the stable Owner exception can write. Idempotent list retries still
need current access. The existing explicit suspended own-data/support paths
remain. No new role, public grant, account identity mechanism or schema is added.

Preferences compare document presence and exact raw content at commit, merge
only the validated selected section into the latest parsed object, and preserve
valid unknown fields and concurrent profile metadata. A changed document can
retry at most three times; continual changes return 409 instead of overwriting
newer preferences. Explicit valid saves repair malformed/non-object legacy
documents without resetting profile metadata; unreadable prior settings cannot
be recovered and other sections use defaults. Progress uses the same strict
parser/duplicate-key semantics as the UI and the same exact-document guard.
Turning history off before commit refuses the pending position and reports
disabled; unrelated display changes can retry safely.

Customer start/resume/check rechecks current permission after input and before
provider I/O. New and repeated invoice requests select a fixed internal viewer
scope, while the Owner sandbox selects Owner scope. The actual invoice INSERT
also has the bound permission predicate; an unauthorized reservation creates no
invoice. Already authorized invoices remain available for a later authorized
retry. Issued provider calls cannot be recalled. Trusted verified payment/refund
facts can still be recorded after suspension without allowing suspended viewing
or creating an automatic refund.

The new viewer-write suite has **217 checks** using fresh D1/R2, actual built
HTTP routes and controlled hooks immediately before real helper transactions.
It covers delayed body suspension, final-write permission loss, known/invalid
roles/statuses, cross-account separation, malformed repair, concurrent selected
sections/profile metadata, privacy off/duplicate keys, bounded conflicts,
movie/episode retries and scoped invoice reservation/retry. The provider suite
has **411 checks**, including six delayed customer actions across old annual PKR
and both USD durations, no additional intercepted provider request, and preserved
financial state. Its two dual-plan delayed cases run outside the pre-existing
invalid-form preservation snapshot, so legitimate fixture Owner control audits
are not mistaken for invalid-form writes. All fixtures are synthetic local data;
no real charge or merchant acceptance is claimed.

Production build, nonincremental TypeScript and the complete
**30-suite / 11,647 recorded-check** run pass on one unchanged source/build.
The run was 2026-10-05T16:54:53.012Z to 2026-10-05T16:57:54.090Z UTC.
The increase over release 39's 11,396 is 251: 217 new viewer checks, 32 added
provider checks, and two branch-dependent assertions in the unchanged
publication/editor race scripts (381/255, previously 380/254). No old suite or
case was removed. Failed reproductions, focused repeats, builds and native row
comparisons are not added; counters are not files or a completion percentage.

| Suite | Recorded checks |
| --- | ---: |
| streaming | 765 |
| design-navigation | 1132 |
| billing-owner | 236 |
| payment-provider | 411 |
| billing-ledger | 358 |
| request-security | 508 |
| write-access | 307 |
| owner-access | 250 |
| viewer-writes | 217 |
| media-delivery | 719 |
| media-integrity | 210 |
| collections | 461 |
| series | 202 |
| restore | 151 |
| recovery-kit | 2173 |
| support-threads | 150 |
| support-writes | 139 |
| settings | 66 |
| saved-list | 255 |
| viewer-support | 206 |
| publication | 381 |
| editors | 255 |
| staff-lists | 158 |
| media-picker | 278 |
| media-picker-client | 56 |
| player | 281 |
| uploads | 44 |
| account-export | 50 |
| backup-export | 74 |
| media-concurrency | 1154 |

Build SHA-256: `8a0971e6ce37f3b8179679d3aa101a8e029f3a4126afb7d1ffac21709bcbaf96`.
Source SHA-256: `1c0830088c93999ecae4c9384d86bcd3491e7ec2c740ea53ca1c3a4fb653eb95`.
`docs/verification/latest-local-checks.json` is the complete machine record.

Native read-only prepublication comparison found all 15 table/column lists and
six original rows equal to the opening release, with unchanged native identity,
owner-private audience and empty revision-0 runtime configuration. Postpublication
preservation is checked separately. All ten migration SQL/snapshot/journal
entries, schema, dependencies/lock, runtime settings and source hosting manifest
are unchanged. The 23-topic Owner guide and operational/architecture instructions
describe the corrected behavior. The current README lists the complete 30 suites
and all ten initialization migrations, rather than historical subsets.

The pinned-tree dependency audit from release 39 still has one documented high
build/lint advisory; this continuation does not claim a new full audit or a
patched finding. The primary advisory was spot-checked on 5 October and still
lists no patch. All four practical acceptance milestones remain open: actual
merchant/events, hosted accounts/audience, real devices/accessibility and
measured delivery/cost, and actual launch-media isolated hosted recovery plus
Owner walkthrough. Viewing remains free with $1 monthly / $10 yearly USD drafts.
No actual browser/device/capacity proof, real charge, security certificate,
stage closure or invented completion percentage is claimed.

## 5 October — Current Owner permission and safe saved-copy cleanup, release 39

Continued published version 38, source `c9ffb0c6c00b7e5a8d0d8cb601d007ad73d2c4fa`. Two failures were
reproduced in fresh loopback fixtures: unknown/blank staff status still opened
private catalog reads, and an Owner form admitted before a controlled ownership
change could grant staff access afterward. The ownership change was made in
isolated fixture storage, not through a discovered public transfer endpoint.

Only recognized roles with explicit active status get ordinary viewer/staff
access. The verified stable Owner exception and explicitly allowed suspended
own-data/support paths remain. Users & permissions labels malformed records
Needs review; the Owner must explicitly repair each field against its exact
stored snapshot. Verified target ID/email, current ownership, allowed new
values, stale-form comparison and duplicate-field rejection protect appointment.
No malformed account is silently activated or rewritten.

Owner samples/settings/operations, staff changes, recovery stage/discard/apply,
operator payment review and sandbox invoice reservation check current access
after receiving input and at the actual mutation/reservation. Audit plus
mutation commits together; a refused final write creates no success event.
Private full/saved-copy downloads recheck current Owner before returning data.
Saved-copy ready publication is permission guarded, and removal reserves a
visible deleting state before issuing storage cleanup. A failed deletion offers
Finish removal; an authorized retry removes metadata with one success audit.
Already issued provider I/O cannot be recalled; an authorized destructive
reservation may finish its consistent cleanup after a later permission change.

The new 250-check suite uses the actual built Worker for delayed form requests
and actual source helpers with controlled hooks immediately before real D1
statements/batches or inside R2 calls. It covers invalid access/Owner repair,
revocation before receiving or committing actions, second-write transaction
rollback, private export/read denial, cleanup failure/retry, and allowed
recovery/invoice retries. All identities, records and objects are fresh local
fixtures; outbound requests are blocked. Existing ordinary routes remain
covered by the full regression. Native forms remain server rendered, labelled
and keyed by stable IDs; no new browser dependency or hydration code is added.

Production build, nonincremental TypeScript and the complete
**29-suite / 11,396 recorded-check** run pass on one unchanged
source/build. The run was 2026-10-05T15:00:14.092Z to 2026-10-05T15:06:51.840Z UTC.
Compared with release 38's 11,148, the new suite contributes 250 checks while
the unchanged publication and editor race scripts recorded 380 and 254
(previously 381 and 255). Those scripts assert different allowed competing
outcomes according to the winner; their branch counters can vary. No suite or
case was removed. Failed runs, focused repetitions, builds and native row
comparisons are not added. The old streaming test now expects 409 for blank old
fields that do not match an active account, while real blank legacy fields can
be repaired; its assertion count stays 765.

| Suite | Recorded checks |
| --- | ---: |
| streaming | 765 |
| design-navigation | 1132 |
| billing-owner | 236 |
| payment-provider | 379 |
| billing-ledger | 358 |
| request-security | 508 |
| write-access | 307 |
| owner-access | 250 |
| media-delivery | 719 |
| media-integrity | 210 |
| collections | 461 |
| series | 202 |
| restore | 151 |
| recovery-kit | 2173 |
| support-threads | 150 |
| support-writes | 139 |
| settings | 66 |
| saved-list | 255 |
| viewer-support | 206 |
| publication | 380 |
| editors | 254 |
| staff-lists | 158 |
| media-picker | 278 |
| media-picker-client | 56 |
| player | 281 |
| uploads | 44 |
| account-export | 50 |
| backup-export | 74 |
| media-concurrency | 1154 |

Build SHA-256: `79e79b589d5f8ef4bf5f31676b451fba3c613428979de6954bea85445b323c58`.
Source SHA-256: `613e48590eebbba3ddcd1dffb0bf6533f161fb3b8ceba3ed068a49a53ef30ac2`.
`docs/verification/latest-local-checks.json` is the full machine record.

Native read-only prepublication comparison found all 15 tables/column lists and six
existing rows equal to the opening version; native identity, owner-private
audience and the empty revision-0 runtime set also matched. Postpublication
preservation is checked separately. No schema, migration, dependency/lock,
runtime setting, actual invoice, audience grant or real account change is added.
The current pinned dependency review has one documented high build/lint advisory
and zero reported findings in the production selection; see SECURITY.md.

This completes the application corrections within the existing access and
recovery milestones. All four practical launch acceptance milestones remain
open: actual merchant/events, hosted accounts/audience, real devices/accessibility
and measured delivery/cost, and actual launch-media isolated recovery plus Owner
walkthrough. The prices stay $1 USD monthly / $10 USD yearly drafts, viewing
stays free, and no real payment, browser/device/capacity proof, full security
certificate or completion percentage is claimed.

## 5 October — Monthly/yearly USD membership flow, release 38

Continued published version 37, source `227992a48149f06bfca750f8c05fb51a9cd4491a`.
The owner explicitly added monthly pricing to the earlier annual scope and
requested $1 USD monthly / $10 USD yearly. The four practical milestones remain
the same; this scope amendment is recorded in `RELEASE-SCOPE.md`.

Both exact starting drafts appear in native English/Roman Urdu pricing cards,
with manual renewal, a truthful comparison against twelve monthly purchases,
responsive grid rules and purchase consent when checkout is approved. Free-mode
preview creates no invoice/setting and has no purchase form. Owner billing saves
both prices/currency atomically with stale-form and current-Owner guards.

Every order snapshots its amount, USD/PKR currency and one- or twelve-month
calendar duration before provider preparation. Server confirmation uses this
snapshot after price changes; request IDs cannot switch durations. Mixed
renewals append against the guarded paid tail, refunds preserve real coverage
gaps, and delayed success cannot revive a refunded period. The owner sandbox
now also explicitly resumes interrupted unbound orders without a second invoice.
History, own receipts/account exports and Owner order review show duration.
Version-3 full backups preserve it. Earlier nine SQL files/snapshots/journal
entries are unchanged; the generated tenth migration adds a constant twelve-month
default. Exact older version-1/2 exports restore with that known default, while
current records require their duration. Original media-integrity rules remain.

Focused checks use fresh storage and synthetic gateway responses with external
network blocked. The final full run includes built-Worker native-form USD
purchases for both durations, leap-year/month boundaries, signed currency and
metadata mismatches, legacy annual PKR coexistence, receipts/export/refunds,
plan/price conflicts, ownership changing immediately before save, sandbox
recovery and explicit legacy/current offline restore. Rendered semantics checks
cover the pricing/Owner pages; browser layout/decoding/accessibility acceptance
has not been performed. Condensed React review retains server rendering,
authorization before private reads, parallel independent reads, native labelled
forms, stable plan IDs/keys and scoped responsive/forced-color styling; no new
browser dependency or billing client state is added.

Production build, nonincremental TypeScript and the complete
**28-suite / 11,148 recorded-check** run pass on one unchanged source/build.
The run was 2026-10-05T12:43:11.363Z to 2026-10-05T12:46:12.630Z UTC.
The change from release 37 is 78 provider checks, 62 billing-ledger checks,
99 recovery-kit checks and two request-security checks. Failed pre-final runs,
focused repetitions and repeated builds are not added to the counter. One old
streaming rejection expected backup version 3 to be unsupported; it now checks
future version 4, while current version 3 remains accepted.

| Suite | Recorded checks |
| --- | ---: |
| streaming | 765 |
| design-navigation | 1132 |
| billing-owner | 236 |
| payment-provider | 379 |
| billing-ledger | 358 |
| request-security | 508 |
| write-access | 307 |
| media-delivery | 719 |
| media-integrity | 210 |
| collections | 461 |
| series | 202 |
| restore | 151 |
| recovery-kit | 2173 |
| support-threads | 150 |
| support-writes | 139 |
| settings | 66 |
| saved-list | 255 |
| viewer-support | 206 |
| publication | 381 |
| editors | 255 |
| staff-lists | 158 |
| media-picker | 278 |
| media-picker-client | 56 |
| player | 281 |
| uploads | 44 |
| account-export | 50 |
| backup-export | 74 |
| media-concurrency | 1154 |

Build SHA-256: `ea6e812d4f46c3c104ddff3f482b684a6259d46cd92eecb18774dcbd4b04acf3`.
Source SHA-256: `7491c18aa81595be90b247edc02774a56d6ab530f5935e612571aad577e11b21`.
`docs/verification/latest-local-checks.json` is the full machine record.

Native records/schema, identity/audience and protected runtime are compared
separately after publication. The draft amounts are owner-requested prices,
not proven merchant acceptance or profit after fees. Real account setup,
actual sandbox payments/refunds, callback reachability on this owner-private
hosting and deliberate protected live activation remain required. No automatic
recurring debit, real charge, bank settlement, practical-stage closure or fresh
dependency audit is claimed.

## 5 October — Owner handbook and current-record rehearsal, release 37

Continued published version 36, source `bd14e6efd02786b2368532625e7b36cc5e246bd9`. Accepted viewer
appearance, catalog/media/accounts, native identity/private audience, free mode,
dependencies, schema and immutable migrations are preserved.

The fourth fixed milestone's operating-guide deliverable is complete: 23 Roman
Urdu topics with current button names, ordered actions, result checks, five-role
reference, supported login/manual-renewal limits, backup/recovery/cutover/rollback
instructions and a blank acceptance/Owner-walkthrough worksheet. The native
Owner page and Markdown API authorize first; they contain static instructions,
no private records or runtime keys. Studio, Handover and recovery-check links
reach the guide. The matching source document is generated from the served
handbook during each build, with no browser dependency/hydration code added.

The existing design suite now renders the actual guide, inspects landmarks,
labels/IDs/fragments and exercises its exact download/headers. Member, Editor,
Support, Admin and suspended accounts cannot view/download it; anonymous
downloads require sign-in. The full generated Markdown equals the served
download and has no fixture account IDs, email or private request records.
Existing mobile/desktop sidebar simulation includes the new exact guide route.
These are rendered local semantics/controller checks, not real browser layout
or screen-reader acceptance. Condensed React review retains authorization-first
reads, static content, stable keys, native anchors and scoped responsive styles.

Separately, all 15 complete current native table pages were read without writes.
Their rows were projected through the actual current full-export field lists:
14 export datasets and six records passed exact-row, foreign-key and SQLite
integrity rehearsal using the existing offline checker and new temporary SQLite.
Overall result is **Partial / exit 2** because only records were rehearsed;
current own catalog/media are empty. Raw private input/export/report files were
removed. The redacted counts/scope are recorded in
`docs/verification/current-native-record-rehearsal.json`. A native-page projection
is neither an actual HTTP export nor an atomic cross-table snapshot. No actual
D1/R2 destination, codec, new-account/provider mapping, file recovery or cutover
was tested. These six actual records are not added to local assertion counters.

Production build, nonincremental TypeScript and the complete
**28-suite / 10,907 recorded-check** run pass on one unchanged source/build.
The run was 2026-10-05T11:34:17.625Z to 2026-10-05T11:37:22.813Z UTC.
The increase from release 36's 10,860 is 47 design/navigation checks
(1,085 to 1,132). Repeated builds/typechecks are not added; no new suite or
readiness percentage is inferred.

| Suite | Recorded checks |
| --- | ---: |
| streaming | 765 |
| design-navigation | 1132 |
| billing-owner | 236 |
| payment-provider | 301 |
| billing-ledger | 296 |
| request-security | 506 |
| write-access | 307 |
| media-delivery | 719 |
| media-integrity | 210 |
| collections | 461 |
| series | 202 |
| restore | 151 |
| recovery-kit | 2074 |
| support-threads | 150 |
| support-writes | 139 |
| settings | 66 |
| saved-list | 255 |
| viewer-support | 206 |
| publication | 381 |
| editors | 255 |
| staff-lists | 158 |
| media-picker | 278 |
| media-picker-client | 56 |
| player | 281 |
| uploads | 44 |
| account-export | 50 |
| backup-export | 74 |
| media-concurrency | 1154 |

Build SHA-256: `654cca5708333ba85a21d2bbdb9a05b8df656b09f6e44d3aae6771b46e1b0143`.
Source SHA-256: `ae370cf5ae75e8f625f922b9ecddcf540610d4027df8c61a7ca06f9cea422a0d`.
`docs/verification/latest-local-checks.json` is the full machine record.

Live tables/schema, native identity/audience and runtime are compared separately
after publication. The four practical acceptance milestones remain open:
real merchant/events, hosted accounts/audience, devices/accessibility and
measured delivery/cost/security, and isolated actual launch-data recovery.
Final walkthrough remains part of actual Owner acceptance. No fresh dependency
audit, live payment, added audience or completed hosted recovery is claimed.

## 5 October — Current staff permission at write time, release 36

Continued published version 35, source `a2c2d08974e1055b8a005714b8661575a0c64495`. Accepted appearance,
catalog/media/accounts, original fingerprints, native identity/private audience,
free mode, dependencies, schema and all nine migration files are preserved.

An actual delayed loopback multipart request entered as Editor; the Owner's
real member endpoint revoked that role before the remaining body arrived.
The opening built Worker returned 200 and accepted the part. The corrected
Worker returns 403 without saving a part/fingerprint. Fresh read-only stable-ID
checks run after receiving relevant forms/bodies, while bound SQL predicates
check current access in the same transaction as the audit and mutation.

The new suite covers delayed title/episode create/edit/delete, upload
start/part/completion/removal, staff response/status and completed retries.
Owner/member/editor/support/admin, active/suspended/unknown statuses and unknown
identity/role checks use the actual current-permission SQL; forged Owner email
cannot grant access. Revocation immediately before publication/support batches
and deletion reservation leaves records/audits intact and starts no deletion.

Controlled wrappers also revoke through the actual Owner endpoint during real
local multipart creation, part upload and assembly. Uncommitted sessions abort;
late parts receive no accepted metadata; assembled but refused ready transitions
remain frozen and unpublished. Reauthorization lets the original uploader retry
the same bytes/snapshot, with one completion audit and exact original bytes.
Already-issued provider I/O cannot be undone; an authorized deletion reservation
may finish its cleanup after a later revocation. Independent stale-record
conflicts and ordinary valid Owner/staff/viewer flows remain operational.

Production build, nonincremental TypeScript and the complete
**28-suite / 10,860 recorded-check** run pass on one unchanged source/build.
The run was 2026-10-05T10:56:33.686Z to 2026-10-05T10:59:30.939Z UTC.
The increase from release 35's 10,553 is the new 307-check write-access suite.
The initial old-build reproduction failed as expected; focused repetitions and
earlier 262-check development runs are not added. Counters are assertions, not
files, features or a readiness percentage.

| Suite | Recorded checks |
| --- | ---: |
| streaming | 765 |
| design-navigation | 1085 |
| billing-owner | 236 |
| payment-provider | 301 |
| billing-ledger | 296 |
| request-security | 506 |
| write-access | 307 |
| media-delivery | 719 |
| media-integrity | 210 |
| collections | 461 |
| series | 202 |
| restore | 151 |
| recovery-kit | 2074 |
| support-threads | 150 |
| support-writes | 139 |
| settings | 66 |
| saved-list | 255 |
| viewer-support | 206 |
| publication | 381 |
| editors | 255 |
| staff-lists | 158 |
| media-picker | 278 |
| media-picker-client | 56 |
| player | 281 |
| uploads | 44 |
| account-export | 50 |
| backup-export | 74 |
| media-concurrency | 1154 |

Build SHA-256: `3baabbf37c483bca710a0ad6748774e512c9dd9316511fc829a594c8a7d90707`.
Source SHA-256: `bf8bcf88b9862a34320d9f93fdcd7ebcacbe44089ea83bb3584dabf7d78945ea`.
`docs/verification/latest-local-checks.json` is the complete machine record.

Live records/schema, native sign-in/audience and merchant runtime are compared
separately after publication. No new dependency audit, real hosted sign-in or
merchant dispatch, device/accessibility acceptance, measured launch capacity/cost
or isolated actual-data recovery is claimed. The four fixed practical release
milestones remain open; no paid activation or completion percentage is inferred.

## 5 October — Reliable bounded writes, release 35

Continued published version 34, source `90b668a5cdf5e943d6c39d7b2599a311e67e00f7`. Accepted viewer
appearance, catalog/media/accounts, original fingerprints, roles, native
identity/private audience and free mode are preserved. No dependency, schema,
migration or merchant-runtime configuration changes were made.

The opening part reader accepted an invalid declared length, exposed a raw
transport error to the storage-503 handler and waited for cancellation to finish
before returning an oversized refusal. Controlled inputs reproduced all three.
Parts now share the ordinary reader's strict consumed-byte bounds and safe
errors. One whole-read deadline and request-abort cleanup apply to existing
write bodies, with 60 seconds for text/JSON/provider bodies and five minutes for
media/explicit backup-file forms. Cancellation is not awaited; every normal
success/failure clears the deadline/listener and releases the reader. These
allowances do not measure later database/storage processing or total memory.

Controlled-clock checks exercise timeout, pre/during-read abort, independent
concurrent reads, still-open oversized streams whose cancellation never settles,
safe transport errors and timer/reader cleanup. Exact byte boundaries include
8 MiB. The actual built local Worker exercises early declared and unknown-length
overflow, short/signature refusals, first-party/original-uploader/role guards,
unchanged accepted state and a valid same-session retry. Completion stores the
exact original bytes and server hash. Earlier fixture records compare exact
after only the newly created test records/files are removed.

Production build, nonincremental TypeScript and the complete
**27-suite / 10,553 recorded-check** run pass on one unchanged source/build.
The run was 2026-10-05T10:11:19.173Z to 2026-10-05T10:14:25.191Z UTC.
The increase from release 34's 10,462 is 91 request/security checks (415 to 506).
Focused repeats and an initial still-open-stream fixture expectation correction
are not added. Counters represent assertions, not files/features/readiness.

| Suite | Recorded checks |
| --- | ---: |
| streaming | 765 |
| design-navigation | 1085 |
| billing-owner | 236 |
| payment-provider | 301 |
| billing-ledger | 296 |
| request-security | 506 |
| media-delivery | 719 |
| media-integrity | 210 |
| collections | 461 |
| series | 202 |
| restore | 151 |
| recovery-kit | 2074 |
| support-threads | 150 |
| support-writes | 139 |
| settings | 66 |
| saved-list | 255 |
| viewer-support | 206 |
| publication | 381 |
| editors | 255 |
| staff-lists | 158 |
| media-picker | 278 |
| media-picker-client | 56 |
| player | 281 |
| uploads | 44 |
| account-export | 50 |
| backup-export | 74 |
| media-concurrency | 1154 |

Build SHA-256: `dc37a25eea96c7940a6c191a427af70e05584f92f54d69bc6fb9fee7ae703b70`.
Source SHA-256: `71b68aa27cb04d345f5adcfcf1ca08a5c2e7399d3983f36fe567f0d4ebc38732`.
`docs/verification/latest-local-checks.json` is the complete machine record.

Current GitHub Reviewed braces advisory was spot-checked on 5 October and still
lists no patch; dependency selections remain unchanged and no new complete-tree
audit is claimed. All live tables, native auth/audience and runtime settings
are compared separately after publication. Hosted disconnect behavior, real
provider/sign-in/audience/device/accessibility and measured launch capacity/cost,
plus actual-data isolated recovery remain under the four fixed open milestones.
No browser/device acceptance, security certificate or completion percentage is
inferred from this local run.

## 5 October (UTC/Pakistan) — Original-upload and backup integrity, release 34

Continued published version 33, source `5c2444b9e648df48669c35d844260c5ff1974821`. The accepted
viewer design, catalog/media/accounts, app roles, native identity/private audience,
free viewing and dependencies are preserved. Migration 0008 appends only a
constant-default `assets.integrity` column; all sixteen prior SQL/snapshot files
and the original eight journal entries remain byte-identical. No backfill of
invented original hashes, paid activation or new audience access is introduced.

The opening source already computed server SHA-256 per upload part, but discarded
it on completion and excluded it from exports. The prior offline kit allowed a
same-sized altered media copy to pass its size/new-local-hash check. Completed
uploads now retain exact original ordered chunk hashes, size and algorithm in a
separate credential-free record. A conditional completion snapshot prevents late
part saves changing the proof; a guarded ready/audit transaction and shared
snapshot preserve concurrent/lost-response retries. The refreshed client retries
frozen completion without replacement bytes and still checks available hashes.

Version-2 database/media manifests preserve this metadata. The exact earlier
version-1 asset field set remains explicitly supported using the migration's
unknown-integrity default; no other missing field is silently discarded. The
updated source-only kit compares all original chunks during bounded one-MiB
reads. Same-size corruption, boundary/final-byte changes and reordered hashes
fail. Older/no-hash files are counted, warned and Partial even when sizes match.
Owner file details, complete backup list and recovery-result instructions show
the difference between recorded fingerprints, unknown files and actual checks.
The file-list row/byte budget is decided in D1 before returning hash payloads.

The final **27-suite / 10,462 recorded checks** pass on
one unchanged production build/source. The run was 2026-10-05T09:32:30.948Z to
2026-10-05T09:35:36.329Z UTC. Compared with release 33's 10,021, the increase is
441: 210 new original-upload checks, 224 additional offline recovery checks and
seven upload-controller checks. Focused repeats and initial obsolete format/field
expectation failures are not added. Unsupported version-3 and exact version-2
field refusal checks remain. Counts are assertions, not files/features/readiness.

| Suite | Recorded checks |
| --- | ---: |
| streaming | 765 |
| design-navigation | 1085 |
| billing-owner | 236 |
| payment-provider | 301 |
| billing-ledger | 296 |
| request-security | 415 |
| media-delivery | 719 |
| media-integrity | 210 |
| collections | 461 |
| series | 202 |
| restore | 151 |
| recovery-kit | 2074 |
| support-threads | 150 |
| support-writes | 139 |
| settings | 66 |
| saved-list | 255 |
| viewer-support | 206 |
| publication | 381 |
| editors | 255 |
| staff-lists | 158 |
| media-picker | 278 |
| media-picker-client | 56 |
| player | 281 |
| uploads | 44 |
| account-export | 50 |
| backup-export | 74 |
| media-concurrency | 1154 |

Build SHA-256: `22c70da94b28f0f12a29ce4b0b94f141188700b5497426a23eed82024a3606ce`.
Source SHA-256: `afbd7efeb99269dfbf88bb7e5c71799e3e790ff759b2d3e42c1d0458b3c16d70`. The runner now includes `db/` among
its executable/schema fingerprints. `docs/verification/latest-local-checks.json`
is the machine record.

The new fixture suite performs actual multipart video/poster/Unicode-caption
uploads against a fresh local Worker/D1/R2, ignores forged browser hashes,
checks concurrent and interrupted completions, cleared temporary credentials,
legacy/invalid hashes, frozen-part refusals, full exports and role privacy.
A 3,000-record large-hash inventory is rejected before any record payload returns;
records/audits remain unchanged. The portable kit exercises exact version-1
records, version-2 full/copy exports, malformed metadata, damaged bytes, bounded
reads, safe paths, privacy, cleanup and transaction rollback. This is not a real
hosted backup exercise or a trace of corruption in the owner's deployed files.

Condensed React review: permission checks precede data reads, the Owner list keeps
25-row windows/stable keys, native labeled links/forms/table headings and current
responsive styles remain, and no new hydration SDK/dependency is added. Four
TSX changes are presentation/asset-version changes; the viewer design is kept.
Native live data/auth/audience/configuration are compared separately from fixture
checks after publication. Source hashes are not signed certificates, codec tests,
proof of rights or a substitute for protected backups. Actual merchant/events,
hosted account/audience journeys, real-device/accessibility and measured launch
load/cost, and isolated actual-data recovery remain the four open milestones.
No fresh dependency audit or new completion percentage is claimed.


## 4 October (UTC) / 5 October (Pakistan) — Reliable uploaded playback and recovery guidance, release 33

Continued published version 32 at `06faa0215010032af443ebbe9d1bbd49fc3e5dcb`.
The accepted visual system, native authentication/audience, free viewing,
dependencies, schema and all eight migrations remain. No merchant activation,
new audience grant, catalog/media replacement or additional launch milestone is
introduced. This continuation corrects delivery/security behavior in the fixed
web release.

The opening source reproduction confirmed weak validators returned 200, matching
cache validators with Range returned partial bytes instead of 304, stale If-Match
was ignored and HEAD returned a partial response. A mismatched-size object was
served, and an intervening storage change could send 20 body bytes with the old
16-byte metadata/validator. The new modules keep authorization, HTTP parsing and
unbuffered storage delivery separate.

Delivery now validates recorded kind/type/size, checks cache/download preconditions
before GET Range, binds R2 GET to the checked raw ETag and checks returned
version/size/interval. Missing/moved/inconsistent objects fail without stale file
headers; inconsistent streams are cancelled. Single seeking/suffix/open intervals
remain exact, decimal input is bounded before overflow-safe arithmetic, HEAD
ignores Range, and unsupported units/multipart intervals use complete responses.
Videos/captions are no-store even in free mode; published posters retain a short
private cache. Storage versions/byte sizes do not establish original file integrity
or decoding. Already buffered/downloaded bytes and earlier five-minute caches
cannot be revoked by these response changes.

A failed protected upload shows its normal native error immediately and can make
one same-origin, no-store, manual-redirect HEAD check with a four-second deadline.
Recognized codes/status pairs provide English/Roman Urdu guidance for sign-in,
membership, suspension, pause, unavailable media and files needing review. Fixed
native recovery links retain movie/episode sign-in return context. Retry, success,
source reset, offline and departure cancel an old probe; late replies cannot
replace newer state. External hosts/samples are never probed. There is no automatic
navigation/purchase/playback, and a fatal failure cancels next-episode navigation.

TypeScript and production build pass. All 26 suites pass once against the same
unchanged source/build. The final run was 2026-10-04T19:57:42.398Z to 2026-10-04T20:00:20.301Z UTC, with
**10,021 recorded checks**. The increase from 9,179 is exactly 842: 719 new
media-delivery checks, 108 player checks, eight payment-diagnosis, four request/
transport, one rendered-player hook and two complete multipart-fallback byte
checks. Focused repeats and failed attempts are not added. These are assertion
counts, not files, features or a completion percentage.

| Suite | Recorded checks |
| --- | ---: |
| streaming | 765 |
| design-navigation | 1085 |
| billing-owner | 236 |
| payment-provider | 301 |
| billing-ledger | 296 |
| request-security | 415 |
| media-delivery | 719 |
| collections | 461 |
| series | 202 |
| restore | 151 |
| recovery-kit | 1850 |
| support-threads | 150 |
| support-writes | 139 |
| settings | 66 |
| saved-list | 255 |
| viewer-support | 206 |
| publication | 381 |
| editors | 255 |
| staff-lists | 158 |
| media-picker | 278 |
| media-picker-client | 56 |
| player | 281 |
| uploads | 37 |
| account-export | 50 |
| backup-export | 74 |
| media-concurrency | 1154 |

Build SHA-256: `133ac3f942acaf5bbbfca7c8a5ac720629064749986151a247482d83dcf839c6`. Source SHA-256: `e01035838b568baf3697daa07856a0c9c6cc465d6905c3c5d81bd71f4bb7e602`.
The machine record is `docs/verification/latest-local-checks.json`.

The new delivery suite uses actual compiled helpers for deterministic storage
races and a fresh immutable Worker/D1/R2 for media bytes, captions, HTTP validators,
HEAD, permission precedence, pause/revocation and exact preservation of all fifteen
fixture datasets before deliberately changing local pause/role controls. It is
not a production corruption trace. The controller suite uses simulated media/
DOM/fetch/timers and cannot verify browser decoding, layout, accessibility or native
hosting login.

During verification an old multipart test still expected 416; it now checks the
complete 200 fallback with exact bytes and no partial-range header. Miniflare's
closing HTTP/1 connection also reset a client still sending an already-rejected
large body, or a reused socket following an early payment refusal. The security
fixture now reads the declared-size refusal before sending the body, separately
checks real unknown-length oversized backup bytes, and payment/security exchanges
own their closing connections. There are no catch-and-retry shortcuts, weakened
size limits or removed permission/data-preservation assertions.

Twenty-one hosting/schema/dependency/migration files compare byte-for-byte with
the opening source. Native database and audience/runtime before/after deployment
are reviewed separately. Real hosted accounts, device/accessibility journeys,
merchant/event delivery, measured launch traffic/cost and actual-data isolated
recovery remain open under `RELEASE-SCOPE.md`. Dependencies are unchanged; this
continuation does not claim a fresh complete-tree audit or resolve the recorded
unpatched build/lint advisory.

## 4 October — Offline recovery verification kit, release 32

Continued published version 31 at 2c26144096c445c94bc5e810ae1d81bb0102ad1b.
The accepted visual design remains. Owner recovery instructions/downloads now
prepare the actual-data recovery milestone: a deterministic source-only ZIP
contains the portable Python checker, current migrations and operating guide.
No live database importer, background backup schedule, new account role or paid
activation is added. Schema, eight migrations/journal, dependencies, native
sign-in/audience and free viewing are preserved.

The production build passes. The full command checks nonincremental TypeScript
and all 25 suites once against the same unchanged source/build. The passing run
was 2026-10-04T18:41:00.820Z to 2026-10-04T18:44:01.373Z UTC, with **9,179 recorded
checks**. That is the previous 7,315 plus 14 rendered-route checks and 1,850
new recovery-kit checks, not an addition of focused repeat runs. Counts are
assertions, not files/features or a completion percentage.

| Suite | Recorded checks |
| --- | ---: |
| streaming | 763 |
| design-navigation | 1084 |
| billing-owner | 236 |
| payment-provider | 293 |
| billing-ledger | 296 |
| request-security | 411 |
| collections | 461 |
| series | 202 |
| restore | 151 |
| recovery-kit | 1850 |
| support-threads | 150 |
| support-writes | 139 |
| settings | 66 |
| saved-list | 255 |
| viewer-support | 206 |
| publication | 381 |
| editors | 255 |
| staff-lists | 158 |
| media-picker | 278 |
| media-picker-client | 56 |
| player | 173 |
| uploads | 37 |
| account-export | 50 |
| backup-export | 74 |
| media-concurrency | 1154 |

The machine record is docs/verification/latest-local-checks.json. This run's
build SHA-256 is 0fb58c3a3f81f2a8f6956d05179b70e20b1b28035cb9eb2a34cf7bef625a374a and
source SHA-256 is ec8a027d6f6388896c5b78cb3712e630088bb66904b540548a987f01855be774.
The base commit is the resumed release; the fingerprint covers the modified
source, including new files, before the helper's final source commit.

The new suite downloads the actual kit from the built isolated Worker, verifies
ZIP CRCs/file hashes and exact source, exercises GET/HEAD and all nonowner/staff/
suspended/anonymous boundaries, and exports fourteen nonempty fixture datasets
with three media files and a ready catalog copy. The extracted kit runs from a
different working directory with no installed Python packages or external service.
It rehearses every row in fresh temporary SQLite, checks declared relations/
integrity/exact values/temporary-state exclusion, and checks all required files.
Same-second support insertion order survives; failed imports roll back every
record. The source Worker records and media remain unchanged afterwards.

Regression cases cover duplicate JSON fields, malformed UTF-8/JSON/numbers,
25-MiB and 10,000-row limits, missing datasets/columns, wrong scalar types,
unique/FK collisions, wrong file kinds, inconsistent owner/payment state,
corrupt/missing/short media and saved copies, mismatched copy counts, explicit
renaming, traversal/symlinks/FIFOs, toolkit modification and refusal to overwrite
an existing report. Private reports exclude identities/content/paths. A 150-file
failure records every count with at most 100 details. Whole-file hashing uses
bounded one-MiB reads. Normal/failure temporary database cleanup is checked.

The same-sized media-corruption case passes file-size checking and produces a
different local hash; the original media hash is absent from the export. That
limit is stated in the product, report and guide. Saved catalog copies do match
their recorded SHA-256. Catalog-only/records-only exercises deliberately return
partial/exit 2. These results do not establish D1/R2/native-auth/real-provider
recovery, original-media authenticity or real-device playback.

The condensed React review keeps the new page server-rendered, authorization
before content, native links and labeled keyboard-scrollable instructions/results.
The accepted responsive Studio/token system is retained; the sidebar script has
a fresh versioned URL and correctly selects Website & backups for the new route.
The design suite now covers 60 rendered routes. No new hydration SDK or runtime
package is installed. Archive/source publication and live database/auth/audience
preservation are checked separately after the local run.

Actual hosted identity/provider journeys, rendered device/accessibility/playback,
measured delivery/load/cost and a real-data isolated hosting exercise still need
the evidence fixed in RELEASE-SCOPE.md. Browser UI is unavailable here; no such
acceptance or fresh dependency audit is claimed. The offline kit advances the
recovery workflow without closing any of the four launch milestones.

## 4 October — Whole-site cinematic redesign, release 31

Continued published version 30 at 9b3d504daeb3be2d43dc7ff9f31f719efd2a794a.
All viewer, account, support, membership, policy and Studio page families now
share the new ink/ivory/lime design. Home/title/player composition, the wordmark,
poster cards, footer, sign-in, account workspaces, settings controls, editor
sections and responsive staff navigation were redesigned. Every existing form,
filter, route, permission gate and native authentication flow is retained.
Full movie text stays on title pages; long uploaded names adapt their type size.

The production build and nonincremental TypeScript pass. The full runner then
ran all 24 suites against one unchanged build/source from 2026-10-04T17:25:36.201Z to 2026-10-04T17:28:07.170Z UTC.
The result is 7,315 recorded checks: the previous full run's 6,245 plus 1,070
new design/navigation checks. Focused runs are not counted again. This is a
check count, not files, features or a completion percentage.

Design verification covers 59 rendered routes, all staff permission sets,
suspended/nonstaff 404s, recovery states, English/Roman Urdu preferences, native
settings saves, long Unicode titles/full descriptions, one main/primary heading,
unique IDs, image alt attributes, field/action labels and resolved in-page links
and ARIA references. It settles literal React server-stream payloads, rather
than counting temporary loading and content copies twice. It checks the actual
Studio navigation script for narrow/wide screens, resize and nested-section
selection. Color-token text targets and input/focus boundaries pass in dark and
light themes. No page script is executed by the HTML inspector.

The route audit found that a not-found boundary on the guarded Studio layout
could retry that layout and fall through to a plain 404. The item boundary now
belongs to the title segment, while access rejection uses the branded root
fallback. HTTP authorization/status and private navigation remain protected.

The condensed React review keeps public layout components pure/server-rendered,
private queries after authorization, stable mapped keys, native anchor/form
fallbacks, linked labels and existing controller hooks. The shared Brand used
by client error boundaries has no server dependency. Retry props were checked
against the installed framework. No new runtime package or client account SDK
was added; all eight migration files and journal remain unchanged.

Details and color ratios are in DESIGN.md. Browser UI is unavailable in this
managed environment; rendered screen/device geometry, screen-reader operation,
video decoding, latency/load and actual-account launch acceptance are not
claimed. Runtime billing configuration and current native audience remain
unchanged. No new full dependency audit was performed. RELEASE-SCOPE.md and
SECURITY.md still describe the practical launch/security work.

## 4 October — Owner payment review, checkout recovery and full check, release 30

Resumed published version 29 at 9f9eac145d79b9836c44bd5aca909f3189b1717f.
Owner controls now browse all accounts' orders and deduplicated event pages,
search literal contact/order/reference values, separate live and sandbox records,
and acknowledge review events without changing payment or access. Interrupted
customer checkout can prepare its original unbound order with fresh consent and
an approved offer matching the saved price. Existing data/auth/audience, free
viewing, dependency selections, schema and all eight migrations are preserved.

The production build passes. The full runner then checks nonincremental
TypeScript and runs every suite once against the same unchanged build/source:

| Suite | Recorded checks |
| --- | ---: |
| verify-streaming.py | 763 |
| verify-billing-admin.mjs | 236 |
| verify-payment-provider.mjs | 293 |
| verify-billing.mjs | 296 |
| verify-request-security.mjs | 411 |
| verify-collections.mjs | 461 |
| verify-series.mjs | 202 |
| verify-restore.mjs | 151 |
| verify-support-threads.mjs | 150 |
| verify-support-writes.mjs | 139 |
| verify-settings.mjs | 66 |
| verify-saved-list.mjs | 255 |
| verify-viewer-support.mjs | 206 |
| verify-publication.mjs | 381 |
| verify-editors.mjs | 255 |
| verify-staff-lists.mjs | 158 |
| verify-media-picker.mjs | 278 |
| verify-media-picker-client.mjs | 56 |
| verify-player.mjs | 173 |
| verify-uploads.mjs | 37 |
| verify-account-export.mjs | 50 |
| verify-backup-export.mjs | 74 |
| verify-media-concurrency.mjs | 1,154 |
| **All 23 suites run here** | **6,245** |

The machine result is `docs/verification/latest-local-checks.json`, from
2026-10-04 16:04:22.485 to 16:07:17.835 UTC. It records each script, count,
duration, terminal success, source/base commit and source/build SHA-256.
The focused owner/provider runs are not added again. Failed/incomplete runs have
no success total; the runner bounds output and each process to five minutes,
rejects concurrent full runs and terminates its owned groups on timeout/interrupt.
Streaming runs exclusively; other independent fixtures run at most two at once.
All database fixtures now initialize only fresh disposable stores, including
streaming's eight-migration startup. Development state and hosted data are not
fixture targets.

The new owner suite tests all staff/viewer/anonymous/suspended gates before
body parsing; bounded literal/Unicode/wildcard search; all status/environment
pages with tied timestamps; 56-event paging; validated native returns; consent,
stale fingerprints, non-review/foreign events, identical/conflicting concurrent
notes and an event changed after reading. A deliberate audit-insert failure
returns a generic 503 without an acknowledgement. Successful, rejected and
replayed notes preserve all financial amounts/states/periods and settings.
HTML escapes note content; complete backup/profile clearing preserve notes.
The injected local audit failure produces the expected server diagnostic; it
is a fixture, not a production incident.

Provider fixtures add setup-unavailable recovery, same-account ownership,
suspension/origin/consent/price guards, unchanged order/request/price/periods,
native and translated retry controls, old-price refusal, quota-preserving
concurrent recovery and verified owner confirmation of another customer's
order. Existing signature, grant, refund, paid-media and renewal cases remain.
These are synthetic protocol responses with external network blocked.

The condensed React review keeps permission checks before private reads,
parallel independent order/event reads, 25-row windows, stable keys, label-linked
controls, native form/anchor fallbacks, explicit consent, escaped notes and
long-ID wrapping/narrow-layout styles. The existing form enhancement is reused;
no gateway client SDK or additional hydration requirement is introduced.
This is a source review, not rendered browser or screen-reader acceptance.

**Count reconciliation:** version 27's latest twenty-suite history was 5,355.
Version 29's eight newly run suites were 2,036; fourteen retained prior records
were 3,905, so the reconciled latest twenty-two-suite history was 5,941. This
full current run is 6,245: 5,941 + 236 new owner checks + 50 provider additions +
18 request/privacy additions. The lower partial total was not a drop in the
earlier results. Counters measure neither files nor features nor a completion
percentage. Do not sum overlapping partial runs.

Native runtime configuration remains empty; no real merchant/price or paid
approval is added. Practical gateway/events, hosted sign-in/audience, real
devices/accessibility, launch delivery/cost/load and actual-data isolated
recovery are still open under RELEASE-SCOPE.md. The prior dependency audit was
not rerun; a fresh primary-advisory spot check still lists no braces patch,
recorded in SECURITY.md. Deployment success does not close these milestones.

## 4 October — Annual billing, checkout and protected delivery, release 29

Resumed published version 28 at 33e34c8c588883146287817b082abcdd0fb486f7.
Existing catalog/media/accounts, roles and native owner-private audience/auth are
retained. Append-only migration 0007 creates financial orders/events; seven
released SQL/snapshot pairs and the existing journal prefix are byte-identical.
Site identity/bindings, package/lock/workspace dependency inputs are unchanged.

Nonincremental TypeScript, the production build and whitespace checks pass.
Eight suite results from this continuation are recorded once:

| Suite | Successful assertions | Verified scope |
| --- | ---: | --- |
| verify-billing.mjs | 296 | Exact prices/year boundaries, stale drafts, immutable orders, overlapping retries/grants/renewals, refund gaps, atomic rollback, own records/export/delete privacy |
| verify-payment-provider.mjs | 243 | Fixed provider contracts, exact raw HMAC/rotation/bounds, sandbox/customer forms, consent, price approval, own checkout/records, returns, quotas, expiry/refunds/void/dispute review and paid ranges/validators |
| verify-request-security.mjs | 393 | Body/type bounds, roles/origins before parsing, no-store, private chunks including billing, internal paths and data preservation |
| verify-streaming.py | 763 | Existing free-mode streaming, account/settings, staff, support, upload/catalog/recovery and owner review flows |
| verify-account-export.mjs | 50 | Complete own records including live payments, other-account privacy and row/byte admission |
| verify-backup-export.mjs | 74 | Complete catalog/full format, all financial columns, excluded credentials and byte/row preflight |
| verify-restore.mjs | 151 | Fourteen datasets with nonempty orders/events and five separately copied R2 objects, integrity/relations/rollback and restored journeys |
| verify-settings.mjs | 66 | Existing native enhancement/controller feedback, settings saves, language, timeout/retry and safe redirects |
| **Total run here** | **2,036** | Repeated runs are excluded; unchanged historical suites were not all rerun |

The billing and provider fixtures use new isolated D1/R2 stores, apply all eight
journal migrations, simulate trusted identities only on loopback and clean up.
The provider fixture blocks outbound external network; all keys and responses
are synthetic. Its live-environment cases test application behavior without a
merchant or charge. The default streaming fixture received the new additive
migration before running; it does not replay historical migrations or touch
hosted data. Export/restore/controller scopes remained unchanged after their
passing run; the final build reran billing, provider, security and streaming.

An initial security fixture run during eight concurrent local test processes
ended with a connection reset. A separate rerun and the final four-suite batch
passed 393 checks. Its cause was not established; this is not evidence of a
production failure or a repaired runtime resource limit.

The React/TypeScript review retains server permission checks before private
reads, parallel independent reads, bounded record pages, stable keys, native
labels/consent/forms and ordinary download/checkout anchors. Membership styles
wrap long IDs/prices, and actions retain existing minimum-target/focus styles.
Merchant values remain server-only; generic form enhancements are reused with
no new client SDK or application hydration requirement. This source review is
not rendered visual, screen-reader or device verification.

Native runtime configuration had no entries. Free viewing and the existing
owner-private audience remain; no merchant keys, final price or paid approval
were set. The supported browser QA capability was unavailable, so no preview
server/browser path was substituted. Real sandbox checkout/events, native
hosted sign-in/audience and callback reachability, device playback/accessibility,
production delivery/cost/load and actual-data cross-host recovery remain open.
The unchanged dependency advisory from the prior review remains; no fresh audit
or security certificate is claimed. Read BILLING.md and RELEASE-SCOPE.md before
activating live payments. Deployment success does not close these milestones.

## 4 October — Fixed paid web scope and owner completion plan, release 28

Opened published version 27 at 53ab0bb2841a3d0630372db4074d6937ecc0ada8.
The owner-only handover screen and its existing private download gain the four
open paid-web acceptance milestones from `lib/release-plan.ts`. Version-1 review
format, the seven original requirements, stored counts and privacy exclusions
remain compatible. This is scope metadata, not a payment implementation.

Nonincremental TypeScript, production build and whitespace checks pass. The
unchanged full built-Worker integration suite passes **763 assertions**, including
owner/member/anonymous review access, no-store download headers, absence of
private identifiers/rights notes, count comparisons, free viewing and existing
settings/staff/support/media/recovery journeys. No additional tests that merely
mirror the static plan were introduced. Earlier suite records below retain their
original scope; they were not all rerun for this owner-review change.

There is no dependency, schema, migration, native audience or real catalog/data
change. The page uses server-rendered native details/summary controls and
existing focus/minimum-target styles without client JavaScript. The React review
keeps permission checks before data reads, one shared plan, stable keys and
existing independent database/settings reads. Supported browser QA remains
unavailable; rendered layout/accessibility, hosted sign-in, real provider sandbox
events, live charges, delivery capacity and actual-data recovery are unverified.
The researched provider links and effort estimate are recorded in
`docs/RELEASE-SCOPE.md`, not claimed as completed gateway setup or a deadline.

## 4 October — Complete own lists, support browsing and consistent history, release 27

Opened published version 26 at 88d1a13bb8ea1b1f237b110ca44ebb47e2b6c7df.
Existing catalog/media/account records, permissions, free viewing and native
hosting audience are retained. Dependencies, schema and all migrations have no
diff. TypeScript, production build and whitespace checks pass.

| Suite run in this continuation | Successful assertions | Scope |
| --- | ---: | --- |
| verify-streaming.py | 763 | Existing full streaming/account/staff/recovery flows |
| verify-collections.mjs | 461 | Existing catalog/list/history pages, counts and removal |
| verify-series.mjs | 202 | Bounded series, selected playback, lists/reports and privacy |
| verify-restore.mjs | 149 | Existing twelve-dataset/five-object local recovery format |
| verify-support-threads.mjs | 150 | Original member/staff reply windows and permissions |
| verify-support-writes.mjs | 139 | Atomic reply/retry/quota/state guards and rollback |
| verify-settings.mjs | 66 | Native enhancement/controller feedback, list timeout/retry |
| verify-request-security.mjs | 353 | Request/role/origin/cache guards and six private chunks |
| verify-saved-list.mjs | 255 | New filters, returns, bounded APIs and actual history race |
| verify-viewer-support.mjs | 206 | Complete own history, summary APIs and conversation returns |
| **Total run here** | **2,744** | Repeated runs are not added |

The ten other suites retain their preceding successful records below. Updating
the latest per-suite records gives 5,355 across twenty suites; this is a history
of successful results, not a claim that all twenty ran here or a readiness score.

The saved-list fixture creates 250 published titles, a draft, unavailable saved
IDs, bundled samples and another viewer's list. It verifies literal/Unicode
search text, all three sorts, type combinations, pages, totals, labeled native
controls, clear/no-match states, hidden samples, display preferences and native/
enhanced removal returns. Own API windows return 100 IDs; a 10,001-ID account
fails the complete response before payload reads but its final ID remains
available through paging. Legacy long-ID records exercise byte admission and
per-page refusal. Failed reads/removals preserve catalog/media/other accounts.

The opening history helper is run against real fresh D1 with a removal after its
count: it reproduces total 25/page 2/zero rows. The new helper returns consistent
count/page records in one batch even when a removal happens after the batch;
the following read clamps to total 24/page 1/24 rows. Filtered card reads return
one metadata row, 24 IDs and 24 card records, without full episode payloads.
These are payload/read-snapshot checks, not latency or database scan benchmarks.

The support fixture has 125 own requests, 75 other-account requests and a
suspended user's request. It reaches every older own page, searches initial
message/subject/category/ID, combines statuses and refuses identity forgery.
List reads return one count and at most 25 five-field summaries, without full
messages/account IDs. The legacy API's 50 full records remain compatible;
explicit API filters/pages return summaries and exact counts. Playback reporting
keeps its validated title/episode. Conversation/reply-page Back links and native/
enhanced new/reply confirmation retain safe list context. Identical retries keep
one reply/request; malformed/external/repeated targets cannot grant access or
escape the own viewer routes. Suspension retains private support access.

Initial test expectations used the old script cache URL and assumed lowercase
HTML form-method serialization; they were corrected while preserving source
equality, native controls and navigation assertions. A localization fixture's
direct UPDATE affected no profile row because opening Profile alone does not
create one. Saving through the actual preferences API corrected that fixture;
the final Roman Urdu flow passes. No retry/timeout relaxation hid these failures.

Supported browser QA remains unavailable. CSS/markup and controller simulations
do not establish rendered layouts, screen-reader announcements, real codecs or
phone/tablet/desktop playback. Native hosted sign-in, production delivery/load/
cost and real owner-data recovery on isolated hosting remain separate launch
work. No production fixture, migration, account or media mutation was performed.

## 4 October — Security, support writes and bounded exports

Opened published version 25 at 9a3a7403d260c3c98c8ba814e048193922d0dbf0.
The opening support route reproduced a race: two reads of a 99-message thread
could save 101 replies. The actual new helper is exercised with controlled
overlaps, identical retries, mixed viewer/staff sends, stale state and injected
update failures. Rejected sends preserve status/messages/audits. Concurrent
identical new-request retries consume one daily slot.

| Suite | Latest successful assertions | Scope |
| --- | ---: | --- |
| verify-streaming.py | 763 | Complete built-Worker integration and owner security-maintenance guide |
| verify-publication.mjs | 381 | Publication/media guards, storage failures and bounded reads |
| verify-editors.mjs | 255 | Stale metadata, concurrent edits/removal and failure preservation |
| verify-staff-lists.mjs | 158 | Complete staff search/pages, order, permissions and preservation |
| verify-support-threads.mjs | 150 | Complete reply windows, current history and private scope |
| verify-media-picker.mjs | 278 | Media choice/search/usage and older own upload resume |
| verify-series.mjs | 202 | Bounded 200-episode fixtures, selected/adjacent playback and access |
| verify-collections.mjs | 461 | Catalog/list/history pages, filters, counts and user isolation |
| verify-restore.mjs | 149 | Twelve fixture tables and five objects restored into fresh storage |
| verify-media-picker-client.mjs | 56 | Mocked search/pick races, timeout/error and form preservation |
| verify-player.mjs | 173 | Mocked playback/HLS lifecycle, progress queues and recovery |
| verify-settings.mjs | 52 | Mocked repeat saves, support sends/retries and pending/error feedback |
| verify-uploads.mjs | 37 | Mocked resume/hash checks, pause, offline recovery and retries |
| verify-support-writes.mjs | 139 | Actual write races, retries, quotas, rollback, full controls and Help |
| verify-request-security.mjs | 349 | Body bounds, role/origin checks, media caching and source-path denials |
| verify-account-export.mjs | 49 | Complete own records, oversize admission and suspended-account privacy |
| verify-backup-export.mjs | 70 | Schema/format, credential exclusion, preflight and native errors |
| verify-media-concurrency.mjs | 1,154 | Concurrent ranges, identity/cache policy, own saves and exports |
| **Total** | **4,876** | Latest successful inputs; repeated runs are not added |

TypeScript, the Sites production build, helper ESLint and Git whitespace checks
pass. A limited credential-pattern scan found no source matches; it is not an
exhaustive secret audit. Schema, hosting identity and migration files have no
diff. Targeted dependency installation/builds pass, and the Drizzle generator
reports no schema change.

Complete-tree audit reports 53 opening finding entries and one after patches.
Production dependency selection reports zero. The remaining high braces
build/lint advisory has no listed patch and stays recorded in SECURITY.md.
Development dependencies can contribute to the Worker, so production-only
audit does not replace the full-tree review or certify runtime security.

### Request/export exercises

Tests consume exact-limit and chunked/under-declared bodies, malformed UTF-8,
JSON/multipart, wrong media types, excessive fields and unexpected files.
Sixteen actual write paths retain legitimate forms and reject unauthorized
metadata before parsing. Preview/download checks include HEAD, ranges, invalid
ranges and ETags; ordinary published caching remains. Eleven named source/
development paths and four emitted server-only authentication/request/support/
backup chunks return 404 without private source values. Native hosted
dispatch is not exercised by these fixtures.

Account export covers normal/unavailable saved items, own conversations with
staff replies, over 10,000 records in another account, a normal full thread and
oversized legacy replies. Actual helper tracing verifies that oversized budgets
return one metadata row and no record payloads. Native 413 errors explain support
and return to Settings. Refusal never removes or truncates saved data.

Owner backup checks the complete schema/twelve full datasets, existing scopes,
ready-only media/copies and credential exclusion. A 2,501-title fixture fits
ordinary export but fails the smaller stored-copy budget before a slot/audit.
Full-byte refusal with 8,000 requests and 5,000 individually bounded 2,000-character
replies returns twelve size rows and zero data rows. More than 10,000 private
settings similarly refuses full export while catalog scope remains available.
The restore exercise verifies the existing format and account/media mappings.

The first backup preflight exceeded a local D1 compound-SELECT limit. The final
VALUES/scalar formulation passes actual full exports/restoration and uses at most
twenty JSON arguments, within D1's documented 32-argument limit. It was corrected
before publication. A collection test initially expected the old script cache
URL; that expectation was updated while its removal/pending assertions remained.

### Bounded mixed-identity media bursts

The new burst script accepts no target URL, count or existing state. It creates
one fresh local Worker/D1/R2, published/private videos, eight viewers and separate
owner/editor/support/suspended identities. Three waves per concurrency run exact
4 KiB ranges alongside eight progress saves, eight profile saves and eight own
exports per wave. Authorized bodies match exact stored bytes; denied requests
contain no media range. Responses retain the correct cache/attachment policy,
and each export contains its trusted viewer's confirmed own profile/progress.
Final catalog/media metadata is unchanged.

| Media concurrency per wave | Media requests across three waves | Observed p50 | Observed p95 |
| --- | ---: | ---: | ---: |
| 1 | 3 | 9.0 ms | 16.4 ms |
| 4 | 12 | 44.7 ms | 58.3 ms |
| 8 | 24 | 60.7 ms | 73.0 ms |
| 16 | 48 | 61.6 ms | 93.4 ms |

These observations came from this workspace alongside other isolated tests and
include denials/small ranges. They vary with host load. They are not sustained
streaming, full-video decoding, production capacity/speed, hosted authentication
or delivery-cost measurements. The first test wrongly required Content-Length
on a streaming GET; the final check accepts chunked transport while retaining
exact byte equality and rejecting a misleading supplied length. A malformed SQL
genre fixture was corrected to the application's JSON-array format before the
successful progress exercise. No application change or timeout retry concealed
either test error.

All new fixtures are disposed/removed locally. No simulated identity, customer
backup or fixture is sent to the live Site. Supported browser QA is unavailable;
real mobile/tablet/desktop decoding/layout/accessibility, native sign-in,
actual-data cross-host recovery and production load/cost remain launch work.

## Historical evidence — 2–3 October

The 2 October continuation checked the cinema-design application runtime from source `c8139d8fc70fbd7ab4a79d37b8fd0c8674f9027a`; its changes were limited to the local integration-test runner and documentation. The first 3 October continuation opened source `7cf64735ef7ae56f804c98d548fa5727f86ded53` and improved the player. The next continuation opened player release `e4997e6fcfd2a8bc8370384673535402ec09aeb2` and updates account-status routing and local verification as recorded below. Movies, database migrations, trusted authentication, role assignment and production network configuration are preserved.

## 2 October results

| Check | Result | Scope |
| --- | --- | --- |
| TypeScript and production build | Passed | Existing application source used for these runs |
| Full suite on a fresh local port, inherited proxy variables removed | 682 checks passed | Built Worker, local D1 and R2 |
| Revised runner on an automatically chosen port, inherited proxy variables removed | 682 checks passed | Same assertions and normal request timeout |
| Updated default `python scripts/verify-streaming.py` command | 682 checks passed | Automatic port and subprocess-only environment isolation, without an external wrapper |
| Invalid Worker configuration | Failed startup detected in about one second, before any integration checks | Owned process stopped; no fixture requests sent |
| Full suite with inherited proxy variables | Timeout after 315 checks on `GET /admin/users?q=stream-test-other` | About 15 seconds waiting for the HTTP status line |
| Earlier fixed-port runs | Repeated timeout after 346 checks on `GET /account-restricted` | About 15 seconds waiting for the HTTP status line |
| Cold restricted-account flow on a fresh port | 6 checks passed | Suspension, protected-watch redirect, restricted page and owner account lookup |

Other diagnostic runs also timed out on Users searches. Removing proxy variables alone on the original fixed port did not remove the restricted-page timeout. A free port alone did not remove the Users timeout. These observations do **not** establish a port conflict, proxy fault, application bug or framework defect as the root cause. Temporary page/layout changes and console traces did not resolve it and were reverted.

The full suite covers uploads, streaming ranges and conditional requests, profile/settings persistence, viewer isolation, staff role/status checks, stale and concurrent permission changes, support privacy, media lists, stored catalog copies, integrity and missing-title/episode recovery. It does not weaken assertions or retry timeouts. The only normal retry remains the existing explicit 503 `Your worker restarted mid-request` response, once.

## 3 October — Player startup, resume and back navigation

The added regression fails against the opening source: after `pagehide` destroys the HLS instance, cached `pageshow` does not rebuild it. The updated player also handles early Play/Resume requests while its dependency/manifest is loading, cancellation, and retry position. This is a deterministic controller reproduction with mocked media/events, not an observed production browser trace.

- A visible Play/Pause control follows native play/pause events and permits cancelling queued playback.
- A single pending HLS-library request is shared; generation checks prevent an old retry or departed page from attaching a player.
- Resume starts HLS loading at its requested position without calling native `video.load()` on the HLS-managed media element.
- Cached Back navigation rebuilds the released HLS engine, retains its position and waits for Play. Page-local sleep/next timers are cleared when leaving.
- Retry preserves the current position. Native HLS/MP4, saved preferences, draft protection, viewer isolation and server APIs are retained.
- The served watch page uses the new control and updated player-script URL; two integration assertions verify that wiring.

| Check | Result | Scope |
| --- | --- | --- |
| TypeScript | Passed | Current TypeScript sources |
| Production build | Passed | Current player/control output |
| Player behavior | 81 checks passed | Mocked media, library events, cached navigation, retry, cancellation and native controls |
| Settings behavior | 27 checks passed | Immediate/repeated saves and pending/error recovery |
| Upload behavior | 37 checks passed | Resume, verification, pause, recovery and bounded retry |
| Targeted built-Worker checks on final source | 224 checks passed | Existing catalog/streaming/account sections, new watch-control/script wiring and byte-for-byte served player source |
| Two current full-suite attempts | Both timed out after 348 checks on `GET /account-restricted` | About 15 seconds waiting for the HTTP status line, with the controlled local runner |

The restricted-page timeout predates this player change. These attempts show that the port/proxy controls did not eliminate it. An additional experiment reading identity headers without React memoization also timed out after 348 checks; that auth-helper change was reverted. No request-timeout retry, extended normal timeout or skipped assertion was added to the full suite. A complete current full-suite pass was outstanding at the end of this player release; the next continuation's results are below.

After reverting that experiment, the final application was rebuilt. The targeted run executes the unchanged catalog/streaming and profile/settings sections of `verify-streaming.py` up to its staff-appointment stage, plus the served-player source equality check. It uses the same local startup and fixture teardown. Its 224-check result is explicitly a subset, not a full-suite pass. No production fixture or simulated identity request was used.

## 3 October — Current account status and immutable Worker verification

A cold, isolated DB-backed series/suspension flow passed 20 checks on the opening source, including repeated exact restricted URLs. A separate regression then failed: an anonymous restricted-page request returned 200 rather than the expected native sign-in redirect. The page unconditionally showed a suspension heading. The updated page checks trusted identity/current server access, sends active accounts to Profile and sends anonymous visitors to native sign-in with a safe Profile return path. Suspended viewers keep the existing support and data-management actions.

The watch page checks access before preparing its playback episode, preference and watch-history data; published metadata and root-layout preferences still resolve separately. Two added requests confirm that a suspended viewer's invalid episode or missing-title URL still receives the restriction redirect. Three further requests confirm reactivated Viewer, Owner and anonymous restriction-page routing. The existing suspended-asset/write blocking, support/export availability and restored watch flow remain in the full suite. These ten assertions increase it from 684 to 694 checks; the first suspended restricted-page assertion remains before the new active/anonymous page checks.

| Check | Result | Scope |
| --- | --- | --- |
| Anonymous restricted-page regression before the fix | Failed, expected 307 and received 200 | Cold local built Worker |
| TypeScript and production build after the account changes | Passed | Current application sources |
| Full diagnostic run on opening player release | 684 checks passed | Original assertions with additional failure-only diagnostics |
| Full diagnostic run after the account changes | 694 checks passed | Five explicit development Worker-restart retries occurred |
| Default development-server run after the account changes | Timed out after 352 checks on `GET /account-restricted` | Normal 15-second timeout |
| Development-server run with a separate runtime/registry directory | Same restricted-page timeout after 352 checks | Runtime-directory isolation did not resolve it |
| Corrected default immutable Worker launcher, full run | 694 checks passed | Current complete suite, local D1/R2/assets, no Worker-restart retries |

`scripts/verify-worker.mjs` now starts Miniflare directly from the generated Wrangler configuration, using the Miniflare version installed with the pinned Wrangler. It supplies the entrypoint and all built ES-module chunks explicitly because Vinext includes dynamic import specifiers. It serves the same generated assets, compatibility settings and existing local D1/R2 identifiers/state. It does not watch source or use Wrangler's development reload proxy, rejects remote D1/R2 and external-worker configuration, and disposes its runtime on termination. Production startup and bindings are unchanged.

An initial automatic-import-discovery attempt exited at startup with `ERR_MODULE_DYNAMIC_SPEC`, before any fixture requests; explicit built-module loading corrected that startup error. No assertion was removed, no normal timeout was extended and no timeout retry was introduced. The port/proxy controls and fixture teardown remain in place. Unchanged player/settings/upload behavior checks from the earlier continuation are reused; this account change does not alter those client modules.

The immutable default run establishes a complete current local pass. It does **not** explain every historical development-server timeout or prove that reloads caused them. The underlying intermittent cause remains open; no production browser trace or production incident is claimed.

## 3 October — Saved-copy metadata and isolated record/media restoration

This continuation opened source `69b35bf21abcd5760cfdfa8dbaedeb65bb5eca20`. The new restore regression reproduced an omission in its full account export: a saved catalog copy existed and downloaded correctly, but its metadata was absent from the exported records. Full exports now add ready `catalog_backups` records and explicit inclusion/exclusion flags; interrupted copies and temporary recovery-preview payload/tokens remain excluded. Catalog exports keep their existing privacy scope. The Owner backup screen explains separate saved-copy downloads. Format version 1, immutable migrations, authentication and production storage are preserved.

The new `node scripts/verify-restore.mjs` exercise creates two fresh temporary D1/R2 stores, independent of `.wrangler/state`, and applies the six immutable migrations from the journal to each. Actual local APIs create six simulated accounts with Owner/member/editor/support/suspended cases, profiles/preferences, three titles, one episode, list/progress data, support/replies, a website announcement, four ready media assets, an incomplete upload, a ready saved catalog copy and a temporary recovery preview. An additional pending-copy fixture checks export filtering.

The Owner's full export supplies 12 record tables. Owner downloads supply four media objects and the saved-copy JSON separately. The fixture importer validates destination emptiness, known schema columns and staged object hashes/sizes before one transactional database import. It compares every exported row, checks foreign keys and verifies restored objects by SHA-256. Restored HTTP flows check published/draft access, MP4 byte ranges, captions, movie/episode resume, display/playback settings, profiles, list isolation, Owner/editor/support permissions, same-email identity-clone rejection, suspension, support privacy/replies, announcements, audit history and saved-copy download/recovery preview. Destination activity is checked against unchanged source record counts.

| Check | Result | Scope |
| --- | --- | --- |
| Saved-copy inclusion regression on opening source | Failed: saved catalog-copy metadata was absent | Built local API export after creating/downloading a saved copy |
| TypeScript and production build | Passed | Current backup API and Owner screen |
| Full default integration suite | 699 checks passed | Current built Worker, local D1/R2/assets, no restart retries |
| Isolated restore exercise | 149 checks passed | 12 exported tables, 3 titles, 1 episode, 5 separate R2 objects |
| Missing object / same-size corrupt object | Rejected before record import | Fresh destination stayed empty |
| Broken foreign-key reference | Rejected with transaction rollback | No restored rows remained |
| Unknown column / non-empty destination | Rejected | Existing destination rows were not overwritten |

The restore exercise disposes both runtimes, checks disposal outcomes and removes its temporary state before printing PASS. The shared immutable runtime setup moved into `scripts/verification-runtime.mjs`; the default streaming launcher retains its loopback port, local state and shutdown behavior. No live requests, production fixtures, source database overwrite, provider-level recovery or account remapping occurred.

The exercise's importer accepts only its in-memory fixture export and newly created runtime. It is not a production full-account import feature. Browser codec/device checks, restoration of the owner's actual data on separate hosting, native authentication/account mappings and provider rollback remain outstanding. Unchanged client-controller checks from the earlier continuation are reused.

## 3 October — Targeted detail, history and settings catalog reads

Previously, each of these pages called `loadCatalog`, returning every published title and episode to render three recommendation cards, at most 30 saved-history positions or genre choices. The new `catalog-views.ts` helper keeps those views separate:

- Recommendations query three published titles excluding the current ID, count their episodes and fill remaining slots with enabled samples. The existing newest-updated order and three-card presentation remain.
- History queries only the current viewer's requested title/episode IDs with prepared JSON-list bindings. It returns minimal title/poster/episode fields in a title-ID map. Empty history performs no catalog query; draft and hidden-sample positions remain unavailable while preserving their saved progress.
- Settings queries distinct genre names from published title JSON plus optional sample genres. The page still merges and sorts saved favorites, including a favorite no longer represented in the current catalog.

Each catalog view batches its database statements and the sample setting together. Independent preferences, saved-state and query reads run together in the changed server pages. Metadata continues using the existing pure public `getTitle` lookup. Home, Library, admin, authentication, media, migrations and client modules are unchanged.

| Check | Result | Scope |
| --- | --- | --- |
| TypeScript and production build | Passed | Current three pages and new server helper |
| Complete default integration suite | 756 checks passed | All prior 699 checks plus 57 recommendation, genre, episode-history and visibility/isolation checks; no Worker-restart retries |
| Isolated restore exercise | 149 checks passed | Current output with restored records/media/settings/permissions/support |
| React/server-page review | Completed | No new client boundary/state, public metadata preserved, parallel independent reads, existing links/forms/labels retained |

The new coverage checks recommendation order, current/draft exclusion, series episode counts and sample fallback; escaped/distinct genre choices, selected legacy favorites, draft-only exclusion and per-viewer settings; saved movie/series/sample history, actual selected episode titles/links, draft unavailable positions and sample visibility toggles. Temporary recommendation fixtures are removed before continuing the original suite. Existing assertions and the normal 15-second timeout remain intact.

The first new history assertion incorrectly expected Episode one from the first watch-page episode link. The existing watch markup places a next-episode link first, so that ID could identify Episode two. The corrected assertion resolves the saved ID against the exported episode record and then verifies its title and link in history. No application repair was needed for that test-authoring error.

This establishes bounded returned data and preserved behavior for these pages, not production latency, real browser rendering, codec playback or load capacity. Full-catalog Home/Library reads still need a separate pagination change. Historical development-server timeouts remain unexplained; actual device/load and actual-data hosted recovery verification are still launch work.

## 3 October — Home and saved-list pagination

`catalog-collections.ts` selects page IDs/counts in D1 for ordinary Featured/Newest browsing, type/genre filters and the viewer's saved list. Full card rows are selected only for the requested 24 titles and Home's independent feature/genre picks. Series cards read episode counts. Continue Watching uses the earlier minimal published title/requested-episode lookup, retaining the original 30-position eligibility checks and the Home limit of two.

Search and A–Z deliberately read a compact index of public IDs, titles, years and genres; search additionally reads descriptions. JavaScript filtering/locale sorting preserves Unicode and literal substring behavior, including matches across the original joined fields. This avoids returning every complete title and episode but still reads index metadata across the published catalog. Default/Newest and My List do not use that fallback. There are no new indexes, migrations, dependencies or background jobs; no production speed or capacity measurement is claimed.

Genre navigation sorts by name. Optional samples retain their original Featured order and Newest/A–Z placement. My List counts only available published/enabled samples, keeps saved-date order and adds page controls. Its removal forms retain the current page, including after the last page disappears. The API only accepts a bounded numeric library-page return, otherwise preserving the original title-route fallback. Native/enhanced forms, private server checks, history preferences and unpublished-title protection remain.

| Check | Result | Scope |
| --- | --- | --- |
| TypeScript and production build | Passed | Current Home/library/Continue Watching/server helpers and library return handler |
| Complete default integration suite | 756 checks passed | All existing streaming/account/staff/support/backup/recovery checks; no restart retries |
| Isolated restore exercise | 149 checks passed | Current built output on restored fixture records/media |
| Isolated collection exercise | 251 checks passed | 72 published titles, one private draft, nine episodes and separate simulated viewer identities |
| Server/React review | Completed | No new client state/boundary, bounded card payloads, independent reads together, existing forms/labels and visible focus styles retained |

The collection exercise starts empty: it checks samples and hidden-sample empty states before inserting fixtures into its own new temporary storage. HTTP checks compare rendered page IDs/totals against the existing JavaScript filtering/order semantics across Featured/Newest/A–Z, type/genre filters, Unicode and literal `%_` search, cross-field phrases, oversized/fractional/negative pages, sample-only final pages and series counts. It verifies out-of-page favorites and movie/episode/sample resume, viewer isolation, hidden/finished/missing progress, saved-list pages and counts, sample toggles, native/enhanced removals, last-page clamping, unsupported return targets, history preferences and unchanged title/episode records after list removal.

Its only target is a newly initialized local Worker/D1/R2 store; it accepts no live URL, user backup or existing state path. It uses the six immutable migrations and trusted loopback fixtures. The runtime is disposed and temporary storage removed before PASS is printed. The full integration suite continues to use its separate disposable `.wrangler/state`; the restore exercise uses its own two fresh stores. No production fixture, authentication change, actual browser decoding, concurrent-viewer measurement or hosting transfer occurred.

## 3 October — Playback failure guidance and slow preparation

This continuation opened source `225bdad078d940a7b8d58789b4957ae572d85148`. The new native-media guidance regression failed against that opening source after its 81 existing player checks: an observed native error exposed only the generic recovery panel. Specific English/Roman Urdu heading/description pairs now cover cancellation, connection, decoding, source/format, failed source and failed HLS dependency download. HLS 401/403 and 404/410 responses explain refused or missing streams; raw host response/error text and URLs are never copied into the viewer message.

The HLS preparation watchdog offers a nonfatal recovery notice after 15 seconds even while the native media element is paused. It does not cancel the stream or the user's queued Play; a late parsed manifest clears the notice and honors that request. Long buffering gets the same Retry option. Buffered offline playback retains connection guidance without a false failure; resumed playback clears an offline notice. Fatal engine/native failures remain visible through stale events, clear preparation timers and reset the Play action. HLS retains its existing single media-recovery attempt; incompatible codecs go directly to source/format guidance.

| Check | Result | Scope |
| --- | --- | --- |
| Native-media guidance regression on opening source | Failed as expected | The generic panel lacked actionable cause-specific copy |
| TypeScript and production build | Passed | Current player enhancement and watch/preview component |
| Player behavior | 163 checks passed | Mocked media/network/HLS events; includes the previous 81 controls/lifecycle checks |
| Complete default integration suite | 759 checks passed | Current built Worker/local D1/R2/assets; no restart retries |
| Settings/upload client checks | Earlier 27/37 results reused | Unchanged clients; their server flows remain in the full suite |
| Isolated restore/collection exercises | Earlier 149/251 results reused | No server/storage/catalog change; not rerun for this player-only application change |

The three added integration checks validate recovery labels/descriptions, retrieve the versioned player asset and compare it byte-for-byte with the checked source. The updated script URL ensures the current watch page requests the new enhancement. Existing controller assertions, integration requests and normal 15-second HTTP timeout remain; there is no timeout retry, skipped test or production fixture. The full suite stopped its owned Worker and cleaned its local fixtures. No database/dependency migration or audience/payment change occurred.

These results establish controller behavior and server/asset wiring. Actual browser alert announcements, mobile/tablet/desktop video decoding, cross-origin delivery, real network/device timing and concurrent streaming still need direct verification. A notice after 15 seconds is a recovery choice, not proof that the host has permanently failed. The Site remains owner-private.

## 3 October — Complete history pages and pending progress saves

This continuation opened `d97cdcc309523d117a4165ed54b9e799a093bd0c`. The new controller regression fails on that opening player: an in-flight position-10 save causes later Pause/End snapshots to be discarded; after acknowledgement no position-31 request appears. The player now captures the latest forced snapshot, keeps at most one pending snapshot and one in-flight request, drains it after acknowledgement/failure, coalesces a return to the in-flight position, and stops queued persistence when the server reports history disabled. A 12-second abort clears the save lock and permits later watch activity to retry. Requests use keepalive. A simulated departure checks that the queued body retains its position rather than reading reset media state.

The history page selects 24 nonzero positions with private counts and All/In progress/Finished filters, using the existing completion rule. Stable timestamp/title/episode ordering resolves ties. Filter/page parameters are bounded and arrays/unknown values use safe defaults. Zero-position resets are excluded before pagination. Only the selected page's title/episode metadata is read; drafts and disabled samples stay unavailable. Native and enhanced removals retain a canonical, whitelisted history return, including after the last page disappears. Confirmed clear-all, history-off retention, suspension/privacy rules and viewer isolation remain. Enhanced history forms use action-specific English/Roman Urdu progress/error copy; their form script and the player have updated cache URLs.

| Check | Result | Scope |
| --- | --- | --- |
| Pending Pause/End regression on opening player | Failed as expected | Older pending request caused the latest forced snapshot to be dropped |
| TypeScript and production build | Passed | Current history/server helpers, form feedback and player enhancements |
| Complete default integration suite | 762 checks passed | Existing flows plus exact served form-script source/link; no Worker-restart retries |
| Isolated collection/history exercise | 461 checks passed | Existing 251 catalog/list checks plus history/return/privacy checks |
| Isolated restore exercise | 149 checks passed | Current restored database/media/settings/history/permission/support flows |
| Player behavior | 173 checks passed | Existing 163 checks plus queued snapshot, timeout, privacy and departure behavior |
| Settings/form behavior | 32 checks passed | Existing 27 checks plus history-removal feedback/navigation/timeout/localization |
| Upload client | Earlier 37 checks reused | Unchanged controller; upload/storage endpoints stay in the full suite |

The new isolated history fixture has 70 watched positions and 35 newer zero positions, six selected series episodes, samples, a private draft, an unavailable title and separate viewer/tail accounts. It checks all filter/page counts and ordered IDs, invalid/duplicate parameters, older-page episode labels, literal unsafe return targets, explicit confirmation, native error links, forged account IDs, hidden sample metadata, history-off access, localization and final-page removal. It verifies the other account's progress and catalog/episode rows remain. The exercise accepts no external target and removes its temporary store after disposing the runtime. The full suite separately cleans its fixtures and stops its Worker; restoration uses its own two stores.

Early test-authoring mismatches were corrected: the history-off assertion now uses the existing translation, its language-change fixture submits all required display choices, and old script-link assertions use the intentionally updated URL. Existing server validation and assertions were retained. No request timeout was extended, no timeout retry introduced and no test skipped. No production data or simulated live identity was used; migrations, dependencies and the audience are unchanged.

These results establish local controller and built-Worker behavior. Keepalive/queued saves after actual browser termination are best effort; the client queue does not guarantee ordering between separate tabs/devices. Counts and page data can change during concurrent account activity. Actual device decoding/rendering/announcements, delivery/load measurements and hosted real-data recovery remain separate launch work.

## Running the checks

Build the current source and apply only outstanding immutable local migrations as described in the README, then run:

```bash
python scripts/verify-streaming.py
node scripts/verify-restore.mjs
node scripts/verify-collections.mjs
```

Each invocation chooses an available loopback port and launches the immutable built Worker, without a development auto-reload layer. Verification subprocesses omit inherited HTTP/HTTPS/all-proxy variables; the parent environment and deployed Site are untouched. Startup checks use short requests, check the child process and stop waiting after about 30 seconds. Failures retain their exception and report the method/path, elapsed time and completed checks. Startup failure skips fixture mutations. HTTP cleanup has a 30-second budget, after which the owned Worker is stopped and local fixture-record cleanup runs.

The runner still reuses `.wrangler/state` and fixed test identities. Run it sequentially with disposable local test state, separate from valuable preview data. Cleanup is best effort after a failure or interruption; check local fixture state before rerunning. No live Site requests or simulated production sign-ins are part of this verification.

The separate restore script initializes its own two temporary stores and requires no manual migration replay. It accepts no arguments. Its synthetic records/media are discarded after the exercise; source files and the existing local/production databases are preserved.

The collection script initializes one fresh temporary store with the same immutable runtime helper and migrations. Run it only against the built checkout; all fixture catalog/list/progress records are removed with its temporary storage.

## Remaining launch evidence

- Reproduce and explain the intermittent local Users/restricted-page timeouts if they recur under the controlled runner; keep failures visible.
- Verify actual sign-in, navigation, settings feedback and responsive layouts in supported browsers on Android, iPhone, tablet and desktop.
- Decode real uploaded MP4/HLS content, seek, change episodes, captions and available audio/quality tracks on those devices.
- Measure expected concurrent playback, delivery performance and storage/bandwidth cost.
- Restore a complete database/media copy on isolated hosting and verify its account/asset mappings and rollback procedure.
- Load the owner's actual content and confirm the intended hosting audience before wider launch.

A local test pass is not a claim of browser QA, load capacity, completed media recovery or launch certification. The existing Site remains owner-private.

## Publication, media lifetime and series navigation, 3 October continuation

- TypeScript and the production build pass. **762 full built-Worker checks**, **461 isolated catalog/history checks**, **149 isolated restore checks**, **173 player**, **32 settings/form** and **37 upload-controller** checks pass in this continuation. The final metadata/empty-review refinements were checked again with the full integration suite; unchanged collection, restore and controller inputs retain their passing runs.
- **381 publication/media/episode checks** pass using a new temporary D1/R2 store. The HTTP fixture includes 72 episodes across three seasons, wrong-kind/incomplete/missing/wrong-size/wrong-content uploads, private drafts, staff restrictions, native and enhanced list returns, final-page clamping, current-episode windows, cross-season navigation, Roman Urdu, legacy upload aliases, pending removals and repeated completion. Six rounds each check publication versus incomplete-episode creation, concurrent final-episode deletion and attachment versus file removal; three rounds check completion versus removal.
- Controlled faults execute the actual server functions against that fresh local D1/R2. Asset status/kind/content type/size/object key/upload-ID changes, episode insertion/source/number changes and parent type changes between review and transaction all block the mutation and its success audit. A media reservation between recovery planning and confirmation leaves recovery unapplied; a fresh valid plan still completes.
- Injected storage deletion, multipart abort and read failures return retryable errors, retain pending cleanup or refuse publication, and do not log success. A confirmed retry cleans up once. Generic abort errors cannot proceed to deletion; only the documented R2 NoSuchUpload case permits cleanup after an already absent multipart upload. Duplicate source references make one head request. A virtual clock verifies the four-read concurrency bound, shared 12-second storage deadline, timer cleanup, no new reads after expiry and no late result changing an unconfirmed report.
- All runtimes/fixture storage are disposed. Simulated identity headers are confined to loopback tests. No production fixture, real account change, timeout extension, concealed test retry, dependency upgrade or schema rewrite was added. The new test initially used a wrong-content-type ready upload to assert an unavailable-picker label; its precondition was corrected to an incomplete upload. No application fix was required for that assertion.
- Native media decoding, actual browser/device layout and accessibility announcements, delivery/cost/load, the owner’s actual backup recovery and cross-host sign-in mapping remain unverified. Viewer lists render 20 links per page but still load the current series’s complete episode metadata. Staff media dropdowns still read all ready uploads; a searchable bounded picker remains an appropriate next implementation step. Earlier dev-reload HTTP timeouts remain documented; these successful immutable-Worker runs do not establish their root cause.


## Bounded media and viewer-series continuation, 3 October 2026 (UTC)

Continued from version 22 source `593d1acd8a5c25a7b006bcb72bb11ea7b434134b`. The final build includes bounded media choices/search, complete file-usage pages, older own upload selection, targeted series/episode reads and migration 0006. The migration contains one status/type/creation-time asset index; existing SQL/snapshot hashes and the journal prefix are preserved. All final runs below passed without normal timeout retries or live fixtures.

| Check | Result | Scope |
| --- | --- | --- |
| TypeScript and production build | Passed | Final application/schema inputs |
| Complete built-Worker suite | 762 checks | Streaming, accounts, staff, support, backups and recovery |
| Isolated publication/media/episode suite | 380 checks | Complete guards/storage/race exercise; assertion count can vary with permitted concurrent outcomes |
| Isolated media selection/usage/resume | 278 checks | 110 valid ready records, invalid/pending records, 60 older own incomplete sessions, foreign session, native choices, shared references and real multipart completion |
| Media search controller | 56 checks | Mocked DOM/read races, preserving choices, bounded options, safe rendering, stale rows, timeout/retry and save/departure cancellation |
| Isolated viewer-series exercise | 202 checks | 200-episode series, other/draft/empty series, actual query-result bounds, selected/adjacent playback, reports/lists and record preservation |
| Isolated collections/history | 461 checks | Existing 72-title/nine-episode fixture |
| Isolated restore | 149 checks | Seven immutable migrations, 12 exported tables and five separate media/copy objects |
| Player / settings / upload controllers | 173 / 32 / 37 checks | Existing unchanged controllers, tested in this continuation |

The latest passing runs total **2,530 assertions**; repeated diagnostic runs are not added to that total. Runtimes and generated fixture stores were disposed. The full default runner cleaned its local records and stopped its Worker. No simulated identity was sent to the deployed Site.

Media verification confirms 20-file search pages, complete counts, literal percent/underscore and Urdu-name search, independent duplicate filenames, metadata-only responses, old selected values and invalid-choice retention. Catalog staff may search; Viewer, Support, suspended and anonymous requests cannot read private file metadata. Native choice URLs reject unsafe/unknown/repeated return parameters, retain title/episode/season context and earlier choices, and do not mutate until Save. Pending/removal reservations remain protected by existing write validation. File reference pages include every current title/episode and legacy alias, 25 records per page, with exact editor links; Owner download controls stay separate from editor access.

Older upload checks keep the initial list at 50 sessions and add only one selected own session. Type and extension filters are preset; foreign, completed, deleting, missing and invalid selections give a fallback. A real authenticated multipart fixture saves the original MP4 part and SHA-256, opens its session beyond the latest 50, verifies the unchanged part/hash, completes without uploading the part again and compares the resulting object bytes. Opening selection/search/usage/resume pages preserves all baseline asset records and credentials.

The series exercise transpiles the actual server reader against the same fresh D1 to count returned payload rows, then checks the built HTTP pages/APIs. Summary reads return no episode payloads; detail lists return at most 20; watch reads return at most 23 (current, queue and two neighbors); targeted episode validation returns at most one. Season counts remain complete. Non-contiguous episode numbers, off-page playback, first/final episodes, cross-season neighbors, invalid/repeated parameters, resume, automatic-next opt-in, draft privacy/staff preview, suspension, packaged/hidden samples, support parent checks, saved lists and English/Roman Urdu are retained. All title/episode source records are compared unchanged.

Initial tests reproduced two new implementation errors before publication: page-clamping SQL used a fractional offset for some oversized media pages, and search departure cleanup referenced an out-of-scope callback. Explicit integer page computation and callback invocation corrected them. Later review removed stale search rows after a failed new query. Test-authoring corrections scoped usage comparisons to rendered content (framework bootstrap records the requested page), guarded empty fixture batches, used the real existing player attributes/copy and explicitly opted into auto-next. Existing validation was not relaxed.

The new local ordered-media query plan uses `idx_assets_status_kind_created` without a temporary order sort. This verifies index use in that query, not production response speed, concurrency, delivery capacity or cost. Filename search still uses literal SQLite substring semantics; there is no fuzzy ranking or global full-text service.

Actual browser layout, keyboard/announcement behavior, Android/iPhone/tablet/desktop decoding, hosted sign-in, load/delivery costs and restoration of the owner's real dataset on separate hosting remain outstanding. The Site audience, authentication, payment behavior and existing data scope remain preserved. Earlier development-reload timeouts are not claimed resolved by these immutable-Worker passes.

## Stale editors and searchable staff queues, 3 October 2026 (UTC)

Continued from published version 23 source 00abf4410cf5480fef268043067f0915fac0cea2. Complete title/episode comparisons, atomic snapshots and private staff search/clamping preserve release 23's media/series code, seven migrations, pinned dependencies, Site identity and audience.

| Check | Latest result | Scope |
| --- | --- | --- |
| TypeScript and production build | Passed | Final application inputs |
| Complete built-Worker suite | 762 | Final staff-page build; streaming, accounts, staff/support, media, backups and recovery |
| Stale editors | 255 | Rendered tokens, fresh/stale/native forms, same-timestamp metadata, atomic faults and four rounds of different concurrent edits/removal |
| Staff lists | 158 | 125 same-time requests, 105 same-time audits, complete/clamped pages, literal/Unicode search, combined status filters, old invalid details, actual read bounds and privacy |
| Publication/media/episode | 381 | Existing complete guarded publication/deletion/storage/race exercise on final build |
| Isolated restore | 149 | Final build; seven migrations, 12 exported tables, five separate objects and restored staff/account/support flows |
| Media / series / collections | 278 / 202 / 461 | Passing exercises from this continuation; these application inputs are unchanged by this slice |
| Media / player / settings-form / upload controllers | 56 / 173 / 36 / 37 | Current controllers; four new assertions cover rejected catalog inputs/feedback/recovery |

The latest passing run of each suite totals **2,948 assertions**. Allowed race outcomes can vary publication/editor assertion counts. Repeated runs and failed test-authoring attempts are not added. All owned runtimes and synthetic stores were disposed. No live Site received simulated identities or fixture records.

Editor tests read comparison tokens from rendered forms. A second staff save, same-timestamp private metadata change, foreign token or malformed token cannot overwrite the newer record. Rejected forms preserve all compared catalog/media/member/profile/settings/list/history/support/backup/recovery/audit rows. Fresh saves still work. Native episode conflicts retain the canonical season/page return link. Enhanced errors retain edits/token, focus recovery copy, restore controls/timers and avoid automatic reload/navigation/retry.

The actual server guard is exercised against local D1 after each title metadata field and each editable episode field changes between preflight and batch. Both mutation and success audit are skipped. Different same-version concurrent payloads produce one complete winner. Losing deletion preserves viewer data; successful deletion clears it. Fresh series removal cascades episodes, clears lists/history and preserves original uploaded bytes.

An initial full run found a deletion-response defect: D1 changes included cascading episodes, so an exactly-one-row check returned conflict after successful removal. A positive deletion-count check fixes it; final full/editor exercises pass. Test-authoring corrections removed a nonexistent separate preferences table (preferences are in profiles), accepted the existing private/no-store response header and compared canonical first-page return URLs. Validation was not weakened.

Staff reads use one count/page batch and return at most 30 audit or 25 ticket payloads. Tests cover boundaries, same-time ID ordering, oversized/nonfinite/repeated parameters, empty/no-match states, literal percent/underscore, Urdu substrings, ASCII case matching, message/email/category/ID search, native URLs, old invalid/null/scalar JSON and escaped text. Owner-only audits and active Owner/Admin/Support inbox access remain; Viewer/Editor/suspended/anonymous callers cannot read private rows. Search preserves saved records/replies.

Comparison tokens are not authentication or one-use locks. Older clients omitting them receive atomic just-read protection but cannot detect earlier edits. A title token covers its own row; existing publication source-set guards remain. Staff searches cover original requests and selected audit labels, not later replies, fuzzy ranking or full Unicode case folding. Actual browser layout/keyboard/announcements, real codecs/devices, hosted sign-in, production delivery/cost/load and owner-data recovery remain launch evidence.

## Complete support reply history, final 3 October continuation (UTC)

Continued from published version 24 source fa2f298b96c2e4e21808b31eb081f05bcf6d8e66. TypeScript/build pass. The final build passes **150 isolated support-thread checks**, **762 complete integration checks** and **149 isolated restore checks**. The previous suites' application inputs are unchanged; the latest per-suite total is **3,098 assertions**, adding the new thread exercise once.

Thread fixtures cover 73 existing replies, another viewer, empty history and the unchanged 100-reply cap. Native viewer/staff pages verify every 25-row window, latest opening, oversized/negative/nonfinite/repeated parameters, complete counts, initial-request visibility and escaped reply text. Actual reader tracing confirms one count/page batch with at most 25 full reply records. Existing records are compared unchanged after all reads.

A same-second regression fails with random-ID ordering: reversed IDs display replies in the wrong send order. The final reader uses stored insertion order for timestamp ties and the regression passes. Real local reply APIs append viewer/staff replies, reopen a resolved request, follow native/enhanced redirects and open the latest fourth page at reply 76. English/Roman Urdu labels, own-ticket privacy and active support permissions remain; another member, wrong viewer role, suspended staff and anonymous caller cannot read private messages.

Original reply records, another viewer's conversation and request/audit records remain. Both viewer/staff rejection at the existing 100-reply cap preserves state; no limit, schema or dependency change was made. Full integration and restored staff/account/support flows pass on the final build. Fixtures/runtimes are disposed. The test is local, not hosted sign-in, real browser/accessibility/codec QA, delivery/load/cost evidence or recovery of the owner's actual dataset.
