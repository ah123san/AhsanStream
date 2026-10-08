## Current scope amendment — 8 October 2026

Real Android, iPhone/iPad and Windows applications are required by the Owner. Earlier optional-native wording below is historical and superseded. The shared viewer API/SDK is implemented; app delivery and real hosted/device acceptance remain. See [Platform delivery](PLATFORM-DELIVERY.md). Payments remain deferred.

# Ahsan Stream architecture

The existing Site remains a modular React/TypeScript application using App Router
conventions on Vinext and the Cloudflare Worker runtime. D1 holds relational
records; private R2 holds uploaded media and manual catalog copies. Source is
Git-backed. The deployed identity, native sign-in and audience remain separate
from app roles and business configuration.

| Boundary | Responsibility |
| --- | --- |
| `app/` | Server-rendered viewer/admin pages, protected APIs, asset delivery |
| `components/` | Shared viewer/account/staff presentation and native forms |
| `lib/server/access.ts`, `authorization.ts` | Trusted Site identity, stable account roles, suspension, request origin and permission checks |
| `lib/server/write-access.ts` | Uncached current viewer/staff/Owner access and bound SQL permission predicates at account/catalog/upload/support/operations commit or destructive reservation; no email-based grants |
| `lib/server/account-writes.ts` | Atomic own-profile/list writes, exact raw preference snapshots, bounded section-merge retries and current history privacy at progress commit |
| `lib/server/request-body.ts`, `upload.ts` | Shared consumed-byte bounds, safe stream errors, request-abort cleanup and one whole-read deadline, with separate small-body/file allowances |
| `lib/server/catalog-*`, `episode-*`, `publication.ts` | Bounded catalog/series reads, record-version guards and publication checks |
| `lib/server/upload*`, `media-*` | Multipart state/hashes, media choices/usage, protected downloads and guarded removal |
| `lib/server/media-integrity.ts`, `scripts/recovery_check/integrity.py` | Credential-free original upload fingerprints and bounded offline comparisons, with explicit legacy unknown states |
| `lib/server/media-delivery.ts`, `media-http.ts`, `ranges.ts` | Unbuffered, version-conditional R2 streams, bounded HTTP validators and single-byte intervals after authorization |
| `lib/server/account*`, `viewer.ts`, `saved-list.ts`, `support-*` | Own-account preferences, list/history, complete support browsing and atomic writes |
| `lib/server/backup-export.ts`, recovery helpers, `handover.ts` | Bounded complete exports, draft catalog recovery and private launch review |
| `lib/owner-guide.ts`, Owner guide page/API, `scripts/prepare-owner-guide.mjs` | One static handbook source for permission-protected native reading, Markdown download and build-generated handover document; no user records or live writes |
| `lib/billing.ts` | Pure amount/currency and calendar-month/year formatting and validation |
| `lib/server/billing-plan.ts` | Owner price versions, concurrent draft saves and audit |
| `lib/server/billing-ledger.ts` | Immutable account/amount/currency/duration binding, scoped invoice reservation, retry/quota rules and transactional event/period updates |
| `lib/billing-admin.ts`, `lib/server/billing-orders.ts` | Literal owner filters/return context, bounded all-account orders/events and exact-event audit acknowledgements |
| `lib/server/billing-config.ts`, `billing-offer.ts` | Protected runtime configuration and approval of the exact monthly/yearly offers |
| `lib/server/safepay.ts` | Provider transport, exact signatures, tracker validation and reconciliation |
| `lib/server/membership.ts`, `viewing-access.ts` | Own payment windows/records and protected playback entitlement |
| `db/schema.ts`, `drizzle/` | Schema plus append-only migration history |
| `public/*.js` | Progressive enhancements for settings, forms, media selection, uploads and playback |
| `scripts/verify-release.mjs`, `docs/verification/latest-local-checks.json` | Complete local suite orchestration and one recorded unchanged-build result; never a production readiness score |
| `scripts/verify-recovery.py`, `scripts/recovery_check/` | Portable offline parser, temporary SQLite rehearsal, safe file checks and private reports; no network or live import destination |
| `scripts/prepare-recovery-kit.mjs`, `lib/server/recovery-kit.generated.ts` | Deterministic source-only ZIP generated before builds; Owner-protected download with exact package hash/byte metadata |

Provider-specific code does not determine account identity or accept a browser's
price/status as confirmation. Ledger transactions handle retries and concurrent
changes; presentation never substitutes for server authorization. Runtime keys
stay outside source, client bundles and database exports.

Owner review notes are ordinary audit records bound to the original event and
fingerprint. They acknowledge inspection without updating a financial row.
Conditional insert guards and deterministic audit IDs prevent stale or
overwritten reviews. No new table or migration is needed. An unbound customer
checkout can be prepared again only through its trusted account binding and
an approved offer matching its immutable quote.

Account mutations do not rely on entry-time React-cached authorization. Their
actual D1 statements carry current role/status predicates. Preferences compare
the presence and exact raw document before merging only the validated selected
section, with at most three retries. Progress uses the same strict privacy
parser as the UI and compares that exact document in its INSERT. Explicit
valid saves can repair malformed legacy preferences without resetting profile
metadata; unreadable other preferences use defaults. Customer invoice creation
selects viewer scope, the Owner sandbox selects Owner scope, and actual provider
preparation/reconciliation rechecks current access. Already committed records or
issued I/O cannot be recalled; trusted financial facts remain independent of a
later account suspension.

Reads use bounded payload windows and transaction-scoped counts where required.
Same-request caches deduplicate membership/configuration-related reads; they do
not persist a viewer's authorization across requests. Media ranges check access
before object reads or cached validators. Existing public samples are separate
from the protected uploaded catalog.

Uploaded delivery compares the ready asset's byte size and allowed kind/type
with R2 metadata. GET binds its body read to that metadata's raw ETag, then
checks the returned size, object version and exact interval before exposing the
stream. Changed/missing objects fail without stale media headers. This prevents
metadata/body races; it does not compare every movie to an original full-file
hash, decode it or establish content authenticity. HEAD fetches no body and
describes the complete representation even when Range is supplied.

If-Match/If-Unmodified-Since are evaluated before If-None-Match/
If-Modified-Since, and all precede GET Range. Quoted lists and weak cache tags
are parsed within 4 KiB/64-tag bounds. Native seeking and resumed downloads use
one exact byte interval; unsupported units/multipart intervals use a complete
response. If-Range accepts a matching strong ETag. Dates/weak validators use a
complete response because upload dates alone do not prove a strong date
validator. Videos/captions are no-store in both free and paid viewing; published
posters retain their short private cache. No schema or dependency change is
needed.

Migration 0007 adds indexed billing orders/events without rewriting migrations
0000–0006 or deleting existing data. Financial records survive ordinary profile
deletion. Full recovery requires source, database, separate media/copy bytes,
runtime configuration and verified identity mapping; a JSON catalog copy alone
does not reproduce the complete service.

This structure supports continued development and API reuse. It does not prove
Netflix-scale capacity or constitute a native mobile/desktop app. Measure the
intended launch workload and delivery costs before scaling. Automatic encoding,
DRM, scheduled backups, additional gateways and native clients remain separate
releases under `RELEASE-SCOPE.md`.

The offline recovery modules keep format/schema validation, file handling,
reporting and command orchestration separate. Their temporary SQL importer uses
fixed table/column allowlists and bound values, an all-record transaction and
post-import exact-row/SQLite checks. This is a recovery rehearsal, not a new
production import endpoint. The Site serves only a bounded generated kit after
Owner authorization, with private/no-store responses; the kit has no exported
user data or runtime secrets. Full acceptance still needs actual hosted D1/R2,
identity mapping and media/provider journeys. No schema change is needed.

Migration 0008 appends one constant-default `assets.integrity` column without
rewriting migrations 0000–0007. Multipart completion freezes the accepted parts
and hash record before R2 completion. Late part writes are refused; retries
reuse the same snapshot, and a conditional audit/ready transaction preserves
its exact state. Completed rows clear upload IDs/etags and retain only original
server-computed chunk SHA-256 values. Missing legacy hashes stay `{}`. There is
no additional whole-video buffer, read or background checksum job.

Version-2 exports include integrity in the existing fourteen/four datasets.
The offline tool explicitly supports version-1's exact older asset field set,
restoring its known-empty integrity default; it refuses other missing columns.
Each recorded chunk is compared during bounded one-MiB reads. Same-size changes
fail, while files without original fingerprints make the full result Partial.
Export metadata must itself be trusted/protected. This proof does not certify
codec playback, current hosting recovery or the four launch milestones.

The complete media manifest preflights count and conservative escaped-byte
budgets in the same D1 batch as conditional reads. Large hash payloads return
no record rows on refusal. The release runner now fingerprints `db/` as well as
its previously covered executable/migration paths.

Migration 0009 appends only the constant twelve-month legacy default for invoice
duration, preserving migrations 0000–0008 and existing records. Version-3 exports
retain every order's one- or twelve-month snapshot. Exact version-1/2 recovery
uses the known annual default; other missing or invalid duration fields refuse.
The scoped account/invoice corrections in release 40 require no schema,
dependency or runtime configuration change.
