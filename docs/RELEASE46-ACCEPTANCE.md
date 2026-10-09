# Release 46 — Android internal preview acceptance

Continues exact saved Release 45 e241f1bc80942a38a5abbb33ef1b53190d3c90d8. After workspace cleanup removed an unsaved Android attempt, recovered R45 source/complete handover were verified and new packaging code was pushed in checkpoint 81ffbaeb2edc59f26fe7447b7775d60d33d082e6 before compilation. The existing website/backend, accounts, roles, migrations and audience are preserved; payment remains inactive/deferred.

## Completed in this stage

- Actual Android universal preview APK 0.46.0-preview / versionCode 46: 73,561,337 bytes; SHA256 f06cee20d82875dc49b7efe490441a385615e98c9d1cb4dfe090bf0632b62d2e.
- Gradle compilation, verified development signature, exact application ID/version, Android API 24 minimum/36 target, ARM64/ARMv7/x86/x86_64 libraries and embedded player/screens bundle pass. The package does not need Metro for launch, but launch itself has not been tested on a device.
- Repeatable Android prerequisite/preview/Owner-release scripts, Gradle distribution checksum, separate preview ID/name/signing and explicit step/artifact reports. APK version/permissions/malformed-directory guards pass 45 fixtures. Actual missing Owner signing inputs refuse public release before compilation. No private Owner key was generated.
- Storage, overlay, camera, microphone and media-library permissions are blocked and absent from the final merged APK. SecureStore backup exclusions remain. Original authentication/key boundaries are preserved.
- All existing suites plus the new package suite pass on one unchanged build/source: 12,081 recorded assertions / 33 suites, not a cumulative count or completion percentage.
- Current Android/iOS Hermes exports and iOS native source generation pass. Windows 0.44.1 is the unchanged unsigned portable package from Release 45; its previous package-file evidence is retained and whole-package hash rechecked in the handover.
- Latest native database capture: 16 user tables / 8 records. SQLite integrity/SQL replay and isolated 14-dataset recovery rehearsal pass. Records-only rehearsal is overall Partial and does not establish full hosted recovery or media availability.

## Finite nonpayment acceptance still open

1. Supported native API ingress and real verified account connection on the chosen hosting, preserving identity/roles and viewer-only key boundaries. Current private Site flag remains unset/closed.
2. Real Android phone/tablet startup, playback/seek/fullscreen/captions/background, settings/list/history and cross-device progress tests. Owner signing/store release is separate from the internal preview.
3. macOS/Xcode iPhone/iPad compilation/provisioning, IPA and actual Apple device checks.
4. Actual Windows portable launch/playback/account checks and Owner signing.
5. Existing hosted web identity/audience/browser accessibility/performance, original-media recovery and Owner operating walkthrough from RELEASE44-ACCEPTANCE.md.

APK source/package reports are in verification/native-delivery-release46.json. Preview install/key/environment instructions are in clients/mobile/README.md; owner operation/recovery guides remain. Package and local checks do not close the finite launch gates. Hosting and payment account choices remain at the end.
