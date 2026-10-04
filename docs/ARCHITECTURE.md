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
| `lib/server/catalog-*`, `episode-*`, `publication.ts` | Bounded catalog/series reads, record-version guards and publication checks |
| `lib/server/upload*`, `media-*` | Multipart state/hashes, media choices/usage, protected downloads and guarded removal |
| `lib/server/account*`, `viewer.ts`, `saved-list.ts`, `support-*` | Own-account preferences, list/history, complete support browsing and atomic writes |
| `lib/server/backup-export.ts`, recovery helpers, `handover.ts` | Bounded complete exports, draft catalog recovery and private launch review |
| `lib/billing.ts` | Pure amount/calendar-year formatting and validation |
| `lib/server/billing-plan.ts` | Owner price versions, concurrent draft saves and audit |
| `lib/server/billing-ledger.ts` | Immutable order binding, retry/quota rules and transactional event/period updates |
| `lib/billing-admin.ts`, `lib/server/billing-orders.ts` | Literal owner filters/return context, bounded all-account orders/events and exact-event audit acknowledgements |
| `lib/server/billing-config.ts`, `billing-offer.ts` | Protected runtime configuration and approval of the exact annual offer |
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

Reads use bounded payload windows and transaction-scoped counts where required.
Same-request caches deduplicate membership/configuration-related reads; they do
not persist a viewer's authorization across requests. Media ranges check access
before object reads or cached validators. Existing public samples are separate
from the protected uploaded catalog.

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
