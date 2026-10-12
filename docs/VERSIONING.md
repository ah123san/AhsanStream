# Ahsan Stream version policy

Effective 9 October 2026. Current canonical source version: **v0.48.0**. The migration baseline remains v0.46.1. Numeric values in package/configuration files omit the `v`; display labels and Git tags include it.

## Evidence and migration decision

All 46 saved Sites versions were matched to their exact Git source commits. The checkout contains 48 commits: 46 published-source records and two additional source checkpoints. Commit subjects are generic; source diffs, PROGRESS, README and dated verification reports supply the feature/fix evidence. There were no SemVer Git tags. `docs/releases/legacy-history.json` records every old release, unchanged saved ID, commit, review extract and changed-file list; the readable companion is `legacy-history.md`.

Release 46 is heterogeneous: the website starter package declares 0.1.0, mobile source is 0.46.0, its actual Android preview is 0.46.0-preview / code 46, generated iOS is 0.46.0 / build 1, and the actual Windows portable is 0.44.1. These are preserved in `legacy-release46.json`. The highest already used core, **0.46.0**, is the compatibility baseline. The metadata-only correction advances it by one patch to **0.46.1**. We did not derive 46 from feature counts, declare 46% completion, assign 46 minor feature releases retrospectively, or rewrite Release 46 as a unified binary release.

SemVer cannot mathematically recover a unique minor number from feature history without an earlier version policy. This is an explicit, evidence-based migration policy retaining the existing platform baseline, rather than an invented readiness score. No synthetic SemVer labels are assigned to Releases 1–45.

## Public compatibility contract

The contract includes existing viewer API request/reply shapes and authorization, native connection/progress/settings behavior, saved account/catalog/media identity, supported restore/export formats, existing database migrations and installed application identities. Source SemVer is separate from the viewer API path/version, backup format version, migration names, database schema metadata, Expo runtime, protocol schemes, signing identity, and provider saved-version/deployment IDs. Changing the product version must not rename any of those.

Until 1.0.0 the app is under development. Native ingress is closed on the current private Site; no compiled iOS IPA, physical-device/cross-device acceptance or signed public native distribution is certified. The actual Android preview and unsigned Windows artifact are useful build evidence, not production acceptance. Payment setup remains inactive/deferred. Full original-device history and every historical binary are not available; source history coverage does not imply those tests passed.

## Increment rules

| Change | Next from 0.46.1 | Rule |
| --- | --- | --- |
| Compatible bug/security fix or metadata correction | 0.46.2 | Increment PATCH; preserve API/data compatibility |
| Compatible feature addition | 0.47.0 | Increment MINOR; reset PATCH to zero |
| Breaking change while MAJOR is zero | 0.47.0 | Increment MINOR, document migration/rollback and old-client compatibility |
| First accepted stable nonpayment platform | 1.0.0 | Explicit acceptance decision, not a release-count milestone |
| Breaking change after 1.0.0 | e.g. 1.2.3 → 2.0.0 | Increment MAJOR; reset MINOR/PATCH |
| Compatible feature after 1.0.0 | e.g. 1.2.3 → 1.3.0 | Increment MINOR |

An incompatible fix must not be released as a patch. A minor can include compatible fixes. Optional `-alpha.1`, `-beta.1` or `-rc.1` qualifiers sort before the final version; `+build.N` does not change SemVer precedence and must not be used to hide a changed published source. iOS and Windows numeric metadata use the three-number core; preview channels and monotonically increasing build counters distinguish candidate builds. Preview Android retains its separate `.preview` application ID and `-preview` versionName suffix.

## Single source and commands

`release.json` owns source SemVer, channel, stable application identities and platform counters. `docs/releases/version-history.json` is an append-only source version ledger. Derived copies are root/mobile/desktop package versions, Expo app version and counters, Windows buildVersion and `public/version.json`. Builds check consistency before proceeding. No package dependencies or lockfiles are resolved by the version commands.

From the project root:

```sh
pnpm run version:check
pnpm run version:bump patch
# Or: pnpm run version:bump minor
# Or: pnpm run version:bump breaking
pnpm run version:check
```

The bump command increments the semantic level and all current platform counters and appends the ledger entry. It never invokes a build, database migration, deployment, payment or release tag. Rebuild and inspect every artifact that will be distributed; update the changelog, named release notes and verification evidence, then publish the exact saved source. `pnpm run version:sync` repairs configuration copies from the recorded canonical release; it refuses unrecorded manifest changes. Checks fail rather than package inconsistent metadata. An interrupted bump should be reviewed against the last ledger entry; no partially written release is publishable.

For first stable 1.0.0, document original hosted account/role acceptance, supported native ingress, all required compiled/signed packages, representative installation/playback/cross-device/accessibility tests, recovery rehearsal and known-risk decisions against the agreed nonpayment scope. Then intentionally append the reviewed 1.0.0 / production manifest to the ledger with increased counters, synchronize and verify. Setting `channel: production` alone is not acceptance evidence. Subsequent stable `version:bump major` is available; it is blocked on prelaunch source. Payment setup is not a requirement to close the explicitly agreed nonpayment version.

## Platform identifiers and build counters

| Platform | User/source version | New configured build identity | Preserved identity |
| --- | --- | --- | --- |
| Website | 0.46.1, `/version.json` | Exact Git commit and provider saved ID | Original Site ID, URL, audience, auth and bindings |
| Android | versionName 0.46.1; preview 0.46.1-preview | versionCode 47, follows 46 | com.ahsanstream.viewer / com.ahsanstream.viewer.preview; same signer per channel |
| iOS/iPadOS | CFBundleShortVersionString 0.46.1 | CFBundleVersion 47, follows generated 1 | com.ahsanstream.viewer; ahsanstream scheme |
| Windows | package/app version 0.46.1 | Configured buildVersion 0.46.1.47 | com.ahsanstream.desktop; ahsan-stream-desktop storage name; ahsan protocol |

Counters are positive and independent of SemVer: do not calculate a versionCode by concatenating minor/patch digits or reset counters at 1.0.0. The allocator increments from the existing counter, not the provider release number. Before an additional store submission, reserve a new source release/build counter; previously distributed packages stay immutable. Store-side counters not captured in this project would need reconciliation before submitting, rather than guessing a lower number.

Android checks the actual compiled version/ID/signature before reporting an APK. iOS generated source or Hermes export is not an IPA. Windows currently uses unsigned portable packaging with `signAndEditExecutable: false`; package/app SemVer and configured buildVersion do not certify that the Electron PE resource FileVersion has been rewritten. Owner-approved signed distribution and real Windows acceptance remain open. Preserve account-storage names, app IDs, signing keys and protocols to avoid losing installed users' settings/connections.

## Immutable history, publication and rollback

Do not alter original release notes, tags, binary contents, checksums or archive references. New source and rebuilt files have new names and exact hashes. Legacy Releases 1–46 remain readable and deployable through their original saved IDs. A provider may save this migration as internal sequence 47: that remains an opaque hosting-history counter, not the product name “Release 47”. Do not rename that provider record or recalculate IDs.

After publishing verified source, `v0.46.1` may be an annotated Git tag identifying the exact source commit, never a moving alias; if tags are unsupported by the provider, retain the exact commit in the publication receipt rather than pretending a remote tag exists. Native binary provenance separately identifies its actual source/version/counter/hash/signing status. A website rollback may deploy the original saved version. A phone-store rollback must use a higher build counter and a new release, not distribute a lower code. Rollbacks do not delete users or revert database migration files.

Primary rules: https://semver.org/; Android versioning https://developer.android.com/studio/publish/versioning; Apple CFBundleShortVersionString / CFBundleVersion documentation; installed Electron builder configuration. SemVer selection is this project's recorded policy, not a guarantee of production readiness.
