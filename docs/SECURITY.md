# Security review — 4 October 2026 (UTC)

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
- **Account data:** the four own-record datasets share one D1 budget/read
  transaction. Oversized accounts return metadata without record payloads and
  receive 413 rather than a silently truncated JSON download. Ordinary records,
  unavailable saved titles/history and staff replies in the viewer's own tickets
  remain complete. Suspended accounts retain their own export access.
- **Owner backups:** catalog/full exports now check per-table counts and estimated
  JSON bytes in the same transaction as guarded record reads. Oversized exports
  return size metadata and no table payloads. Stored copies apply their smaller
  budget before reserving a slot or writing a storage object. Full scope retains
  twelve datasets; incomplete uploads, multipart credentials, temporary recovery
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
Next 16.3.6 and Vinext 1.0.0-beta.5 are retained. The Drizzle generator reports no
schema changes, and no migration was rewritten or added.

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
