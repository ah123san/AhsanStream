# Changelog

## [1.48.3] — 2026-10-20

- Add native Android/iOS and Windows recovery controls for fatal playback and fifteen-second loading stalls. Retry uses the normal authorized playback request and respects autoplay/data-saver preferences.
- Preserve valid retry positions in memory, scoped to account, connection generation, title/episode and source; clear them with viewing privacy preferences. Reject invalid-duration seeks and prevent fatal media resets from overwriting progress with zero.
- Cancel recovery timers and stale media callbacks on cleanup. Extend executed component fixtures with deterministic timeout, privacy, source/account isolation and retry cases. Document complete handover and interrupted-upload acceptance.
- Advance platform counters to 53; preserve original application identities, API compatibility, database records, audience and inactive payments. See docs/releases/v1.48.3.md.

## [1.48.2] — 2026-10-15

- Add permanent Android preview and Windows portable CI packaging from the exact successfully verified main commit, replacing one-off package delivery.
- Record clean Git commit/tree/source digest, reject source drift and emit actual binary/report checksums. Preserve explicit failure reports.
- Inspect independently extracted Windows portable contents, embedded version and every compiled file; check x64 payload and unsigned preview boundary. Add executed source/ASAR/PE failure cases to full verification.
- Advance native source counters to 52. Preserve accounts, data, IDs, current audience, API compatibility and inactive payments. Actual package/device receipts remain separate evidence; see docs/releases/v1.48.2.md and docs/NATIVE-PACKAGING.md.

## [1.48.1] — 2026-10-14

- Retain the last native/Windows playback position behind an already running progress write. Coalesce older samples, refuse new samples after finalization and continue enforcing privacy/account guards without automatic mutation retries.
- Abort caption transport on account switch/sign-out and reject stale or canceled results even when an adapter delivers a late response. Clear obsolete caption cues and suppress unmounted UI updates.
- Initialize resume/autoplay for an already-ready mobile player; preserve the current position during repeated ready/metadata events. Recreate effect-scoped progress queues after setup/cleanup replay.
- Add deterministic execution of actual mobile/Windows player components to full release verification. Advance source/platform counters to 51; retain original IDs, API v1/legacy routes, database records, audience and inactive payments. See docs/releases/v1.48.1.md.

## GitHub continuity — 2026-10-14

- Private ah123san/AhsanStream repository, original source/history import and v1.48.0 prerelease are complete. PR #1 fixes full-history CI checkout and serialized verification; main a1258e62cb877c0e6e7d67537360c5159153a61b passed both jobs and all 37 suites / 12,458 checks. Historical release notes remain unchanged.

## [1.48.0] — 2026-10-12

- Adopt stable viewer API v1 with identical guarded legacy aliases and machine-readable public contract.
- Add compatibility negotiation, successful-response validation, account-change cancellation and independent remote sign-out revocation to the shared mobile/desktop SDK.
- Add Connected apps compatibility status, correct history wire types, commit-pinned portable CI and a safe Owner-run private GitHub publishing bridge.
- Append one-time Owner-selected major-1 baseline, retain minor 48 and prelaunch channel, advance native counters to 50. No database or identity migration. Existing releases/binaries are preserved. See docs/releases/v1.48.0.md.

## [0.48.0] — 2026-10-12

- Add confirmed Owner viewing-data removal and member self-closure, with protected Owner identity and atomic stale-review/permission guards.
- Revoke pending/connected app credentials on account removal and access-only suspension. Preserve billing/security records, catalog, original IDs and existing data until an explicit confirmed action.
- Advance platform source counters to 49; retain actual old binaries and existing backup/migration formats. See docs/releases/v0.48.0.md.

Source releases use Semantic Versioning from v0.46.1 onward. Published source and artifacts are immutable. Version numbers do not express project completion.

## [0.47.0] — 2026-10-11

### Added

- Browser approval can return directly to the originating mobile or Windows app through a fixed, user-clicked app link. A random state and the original PKCE verifier bind the return to one pending connection; the original manual-code/API flow remains compatible.
- Shared connection coordinator with secure pending-state persistence, process-restart recovery, one-use consumption, expiry, duplicate-return suppression and cancellation/revocation of a newly issued key after sign-out.
- Mobile initial/live URL listeners and Windows single-instance/cold/warm protocol handling. Windows portable protocol registration targets the persistent executable. Renderer notifications carry only connection status.
- Behavioral acceptance of the actual adapters with isolated OS fixtures, plus built-Worker browser consent, strict response headers and multi-device shared-list/progress checks.

### Fixed

- Signed-out app connections retain their validated challenge and return context across the existing website sign-in.
- Worker security-header defaults preserve stricter response policies. The approval page remains private, uncached, script-free and uses no-referrer.
- Immutable verification also fingerprints the build adapter source.

### Compatibility and delivery

- Compatible feature increment from v0.46.1; Android/iOS/Windows configured counters advance to 48. Original application/storage identities, database schema, records, roles, protected playback, API/manual pairing and legacy artifacts remain intact.
- This is a prelaunch source milestone. Native ingress on the owner-private Site is still closed; physical-device acceptance, current Android compilation and Apple compilation remain separate. Payment setup stays deferred.

## [0.46.1] — 2026-10-11

### Fixed

- Inconsistent source version metadata: website 0.1.0, mobile 0.46.0, desktop 0.44.1 are aligned on 0.46.1 without changing application identities.
- Prevent future version drift and platform counter rollback with one canonical manifest, checked ledger and build guards.

### Added

- Version check/sync/bump commands, public version metadata, documented compatibility/rollback rules and exact source mappings for all 46 legacy saved releases.
- Explicit independent Android/iOS/Windows build counters, all configured as 47 for the new source.

### Preserved

- Legacy release IDs, commits, notes, artifacts/checksums and deployment references; data/auth/API/backup contracts; existing dependencies and migration history.
- Prelaunch status and inactive payment configuration. No native/device/production acceptance is implied by the version change.

## Legacy Releases 1–46

These releases keep their original labels. Read [the complete source history](docs/releases/legacy-history.md), [machine-readable mappings](docs/releases/legacy-history.json), [actual Release 46 platform versions](docs/releases/legacy-release46.json), PROGRESS.md and the original dated verification reports. No retrospective SemVer is invented for them.
