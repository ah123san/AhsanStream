# Changelog

Source releases use Semantic Versioning from v0.46.1 onward. Published source and artifacts are immutable. Version numbers do not express project completion.

## [0.46.1] — 2026-10-09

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
