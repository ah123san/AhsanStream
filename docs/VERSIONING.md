# Ahsan Stream version policy

Current source: **v1.48.0**, operational channel **prelaunch**, public Viewer API **v1**.

The Owner requested a real stable API stage and the exact label 1.48.0. This one-time baseline adopts major 1 and retains minor 48; it is not a normal major increment or a completion percentage. The former policy coupling major 1 to every platform launch gate is preserved in releases/version-policy-through-v0.48.0.md. Launch acceptance is now tracked independently from public API compatibility. Old releases, commits, binaries and provider IDs remain immutable.

## Compatibility commitment

`docs/api/viewer-v1.openapi.json` defines the stable viewer request/reply and error contract. Existing `/api/client/*` routes alias the same guarded handlers. Optional additive fields are allowed; required fields, identity, authority, existing migrations, backup formats and installed app identities cannot be silently broken. `/api/v1/client/contract` exposes fixed version/capability metadata without credentials or account data. Browser device approval and staff APIs retain their own authentication and permission checks.

The first baseline stays prelaunch because authenticated native ingress, iOS compilation/provisioning, physical-device and hosted operational acceptance remain pending. Payments stay deferred. A project version by itself never says all devices or production operations passed.

## Future increments

| Change from 1.48.0 | Next | Requirement |
| --- | --- | --- |
| Compatible bug/security fix | 1.48.1 | PATCH; exact matching verification and rollback |
| Compatible feature/API addition | 1.49.0 | MINOR; PATCH resets to zero |
| Incompatible public contract change | 2.0.0 | MAJOR; MINOR/PATCH reset, new API/migration strategy and old-client transition |

Do not reuse or modify a published version/tag/artifact. A verification-only rebuild of unchanged runtime may retain source SemVer while retaining the original artifact and recording the new binary checksum and provenance. API path version, backup schema, database migrations, Expo runtime, app IDs, signing identity and hosting version IDs are separate identifiers.

## Source of truth and guard

`release.json` owns SemVer/channel/compatibility declaration/platform counters. The append-only version-history ledger must end in exactly this metadata. Derived root/mobile/desktop packages, Expo metadata, Windows numeric buildVersion and public/version.json are synchronized. Native counters are now 50; increment independently on future source releases. Android preview retains its .preview ID and -preview suffix. iOS/Windows use numeric core plus their monotonic build counter. Never rename old binaries to imply a new compile.

Commands: `node scripts/release-version.mjs check`; `bump patch|minor|breaking|major`; `sync`. One-time reviewed adoption uses `adopt-api-baseline 1.48.0` and refuses a repeat, wrong major/minor, qualifier or missing public contract. Builds fail if copies/IDs/counters/history drift. Dependencies/lockfiles are not re-resolved by version updates.

Every meaningful stage: implement → frozen build → all appropriate local checks → record actual device/hosting limits → exact source commit → GitHub push/CI where available → matching Sites save/deploy → four-file source/history/build/private-backup handover → offline hash/restore verification. Never claim blocked GitHub creation, CI, signing, device tests or cloud ownership transfer completed.

Primary references: https://semver.org/ ; https://developer.android.com/studio/publish/versioning ; https://developer.apple.com/documentation/bundleresources/information-property-list/cfbundleversion .
