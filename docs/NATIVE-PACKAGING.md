# Repeatable native delivery — v1.48.2

The permanent `Verified native packages` workflow builds the exact `head_sha` of a successful **main push** in `Verified source`. It does not build the latest mutable main in place of that verified SHA. A maintainer may also run the workflow manually; that run is package evidence, not proof of an independently passed source CI run. Permissions are read-only, checkout credentials are not retained, and no signing, merchant, database or hosting secret is supplied.

Android uses the pinned project dependencies, JDK 21, Android 36/build-tools 36.0.0, NDK 27.1.12297006, CMake 3.22.1 and checksum-pinned Gradle wrapper. `pnpm run android:preview` in `clients/mobile` compiles an actual embedded-bundle APK and verifies its development signer, original preview application ID, version/code, SDK levels, declared permissions and native architectures. It does not generate an Owner signing key. `android:release` continues requiring the Owner's existing external signing inputs.

Windows uses a Windows runner, frozen root PostCSS dependencies and frozen desktop dependencies. `pnpm run package:windows` in `clients/desktop` now runs version/provenance checks, typecheck, renderer/main builds, portable compilation and independent 7-Zip extraction. The extracted ASAR must match the compiled unpacked ASAR. Its embedded package name/version/main entry and **every** compiled build file are compared. The native application executable must be x64 and the portable remains explicitly unsigned. The configured build counter is reported separately from embedded native executable resources; no verified Windows signing or user launch is implied.

Both flows record the Git commit/tree, tracked source digest, workflow URL when available, timings, measured artifact bytes and SHA256. Uncommitted source, untracked source and changes during packaging are rejected. Only the existing generated root TypeScript cache and local suite report may differ; both are excluded from this package-source digest. Reports are written atomically as running/passed/failed. Failed runs keep their failure report and do not constitute a deliverable merely because an older binary exists in the output folder. Read `status`, `source.commit`, `semanticVersion` and `artifact.sha256`, then verify the file hash before using a package.

Each successful package directory contains `SHA256SUMS.txt` for the actual binary and report. CI uploads the reports even on failure. Artifact names include the exact source SHA and have 30-day retention; permanent Owner-controlled handovers are still required. Never upload a full private operating database/handover to a public release or commit app binaries to source Git.

The local `package-provenance` suite executes dirty/untracked source rejection, commit-change detection, generated-evidence exceptions, embedded-version/code mismatches, ASAR traversal/links/bounds, and malformed PE headers. Those fixtures are code verification. A successful hosted packaging run is compilation evidence. Physical Android/Windows launch, browser-to-app identity connection, captions/seek/background and cross-device progress require separate real device acceptance.

Current hosting audience, original Owner/viewer roles and database remain unchanged. Native ingress is closed until a supported authenticated route is verified. No service/bypass credential belongs in an app. iPhone/iPad export remains separate from a macOS/Xcode-provisioned IPA. Payment activation and production automatic deployment remain deferred.

## Continue without rebuilding from zero

1. Restore the handover source/Git bundle and private captured database separately. Inspect remote main before integrating newer work.
2. Reuse `ah123san/AhsanStream`, check the corresponding successful source CI and native workflow run; inspect the recorded package commit/version/hash.
3. Download successful artifact ZIPs from the private Actions run; never mistake a failed report or Hermes export for an APK/Windows binary/IPA.
4. Preserve historical packages in the full handover, add newly verified packages and their reports, and update the current artifact index. Source and deployment must match the recorded GitHub commit.
5. Complete the explicit device/ingress gates in APP-CONNECTION-ACCEPTANCE.md. No account/role, database, audience, payment or signing-policy reset is part of package delivery.
