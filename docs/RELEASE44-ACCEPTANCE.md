# Release 44 — native viewer delivery and remaining acceptance

This checkpoint recovers app implementation after workspace cleanup removed the previous uncommitted attempt. Release 43 website, original database, source and handover remain the baseline. Historical build claims from the removed attempt are not current artifact evidence. Payment setup remains inactive and deferred.

| Requirement | Current source | Evidence required for launch |
| --- | --- | --- |
| Shared account/catalog/list/history/settings/progress | SDK and native clients implemented; focused behavior/privacy/transport checks | Accepted live native ingress, original identity mapping and cross-device synchronization |
| Android phone/tablet app | Expo/RN project, secure storage, native player and exports | Compiled/signed APK and real phone/tablet playback/background/fullscreen/settings tests |
| iPhone/iPad app | Expo/RN project, secure storage, native player and exports | macOS/Xcode build, Owner Apple provisioning and real iPhone/iPad tests |
| Windows app | Isolated Electron app, protected main-process key, renderer screens and player | Actual portable artifact, Windows launch/protected storage/playback/reconnect tests and Owner signing for distribution |
| Native API ingress | Closed on existing owner-private Site | Permitted supported ingress and verified existing identity adapter; never distribute platform bypass credentials |
| Website launch | Existing software and original data preserved | Actual Owner/viewer/staff identity/audience checks, browser/device playback/accessibility/performance, actual-data recovery and Owner operating walkthrough |

These rows form a finite nonpayment acceptance list. Local assertions are not a completion percentage, installed-device tests or production capacity measurement. No feature expansion is required to finish these acceptance rows.

Each app has an independent locked dependency installation and type/build check. Audit findings and build/package failures are recorded in `docs/verification/native-delivery-release44.json` when available. An exported Hermes bundle is not an APK/IPA. Cross-packaging a Windows binary does not prove a successful Windows launch.
