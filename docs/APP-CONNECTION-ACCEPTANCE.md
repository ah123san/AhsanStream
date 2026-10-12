# App connection acceptance — v0.48.0

## Implemented scope

Browser-to-app return and manual fallback reuse the original platform website identity, original viewer key/API and existing database. Shared secure pending-state logic is used by mobile and desktop. The flow supports cold restart, duplicate delivery, expiry, mismatch rejection and cancellation. The website's sign-in return retains the app challenge/state. The same profile, saved list, preferences, history and watching progress remain shared records.

## Verification evidence

- `scripts/verify-app-connection.mjs` executes the shared flow and the actual mobile adapter, Electron main process and desktop renderer session with isolated OS APIs/transport. It checks cold/warm returns, encryption adapter usage, listener cleanup, manual fallback, duplicate/invalid links, safe portable registration, stale responses and sign-out during activation/storage.
- `scripts/verify-client-api.mjs` runs the compiled Worker with fresh local data and the original verified-identity fixtures. It checks real browser approval/sign-in return, fixed links, strict private response policies, one-use PKCE redemption, two-device data sharing, playback resume, membership, suspension, revocation and viewer-only privilege boundaries.
- `scripts/verify-release.mjs` runs all existing suites plus the connection suite against one unchanged build/source. Native/mobile typecheck, exports and actual package evidence are recorded separately.

OS API fixtures establish code behavior. They do not establish actual Windows protocol registration, Android/iPhone dispatch, browser sign-in or live network playback. The verification report states exact results and limitations.

## Live activation boundary

The current Site has a custom hosting audience: the original Owner and one explicitly invited external viewer (checked12October2026). Its dispatcher requires platform website access before requests reach the Worker. A native viewer key cannot bypass that boundary; a private Site service/bypass credential must never be embedded in an app. `STREAM_NATIVE_CLIENTS_ENABLED` remains unset. Existing records, runtime environment, audience and inactive payments are preserved.

A concrete public-audience/native-ingress decision is required for live native acceptance. If public audience is authorized, first preserve original roles/identity, verify the unauthenticated native API reaches its own authorization boundary, then enable native connections and test on actual devices. If the restricted audience must remain, use a supported separately reachable authenticated native ingress; rehosting also needs a verified identity adapter because arbitrary visitor headers cannot be trusted. No alternate host/account has been provisioned in this stage.

Do not describe either route as accepted until tested. Changing the flag alone is insufficient. Payment and merchant setup remain deferred.

## Remaining nonpayment launch gates

| Gate | Required evidence |
| --- | --- |
| Live native ingress | Actual browser sign-in → approval → app return → own viewer API/media, keeping original account identity |
| Android | Current APK compilation, phone/tablet installation, seek/captions/fullscreen/background, settings and cross-device resume |
| iPhone/iPad | macOS/Xcode provisioning/build, IPA and actual device playback/account acceptance |
| Windows | Actual portable launch and OS return registration, protected storage/player/seek/captions and shared account checks |
| Website/operations | Real hosted sign-in/roles, responsive/accessibility/performance checks, original media recovery and Owner operating walkthrough |

Owner signing and store publication are separately controlled distribution steps. Local counters and SemVer do not certify these launch gates or express completion percentages.
