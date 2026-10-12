# Current source checkpoint — v1.48.0, 12 October 2026

Stable Viewer API v1, guarded legacy aliases, compatibility negotiation, reply validation and account-change cancellation are implemented. Source/native counters are 50; the operational channel remains prelaunch. Version policy and exact scope: docs/releases/v1.48.0.md and docs/VERSIONING.md. GitHub CI/source safety and an Owner-run private publishing bridge are prepared; repository creation/push/remote CI are blocked by the current connector capability. See docs/GITHUB-AND-DEPLOYMENT.md. Current immutable verification/native delivery evidence is recorded separately in docs/verification. Actual live native ingress, physical Android/Windows acceptance, iOS IPA and hosted operations remain pending. Payments remain inactive. All following dated entries are historical.

# Source version v0.47.0

Browser approval now offers a fixed app-return link; mobile and Windows share a secure pending-login coordinator with cold-start support and manual fallback. Configured counters are 48. See APP-CONNECTION-ACCEPTANCE.md and releases/v0.47.0.md. Native live ingress remains blocked on the owner-private Site and actual-device acceptance is open. Earlier dated statements below are historical and describe the old manual-only flow.

# Previous source version v0.46.1

Current source/configuration uses 0.46.1; platform counters are 47. Consult [VERSIONING.md](VERSIONING.md) for the single-source policy. The old Android 0.46.0-preview and Windows 0.44.1 files below retain their original identities and checksums; changing source metadata does not update an installed binary. Historical evidence follows.

# Current Release 46 delivery — 9 October 2026

| Client | Current deliverable | Remaining acceptance |
| --- | --- | --- |
| Website/backend | Existing private website, shared viewer API/SDK and 12,081/33 passing local run | Real hosted account/audience, browser playback/accessibility/performance and recovery walkthrough |
| Android | Actual 0.46.0 universal internal preview APK; verified development signer, four architectures, embedded bundle and minimal streaming permissions | Real phone/tablet installation/player/account checks, supported native ingress, Owner release signing/store delivery |
| iPhone/iPad | 0.46.0 source project, TypeScript and Hermes export | macOS/Xcode build/provisioning, IPA and actual device/player/account checks |
| Windows | Unchanged 0.44.1 unsigned x64 portable EXE plus source/build-file evidence from Release 45 | Actual Windows launch/player/account tests and Owner signing |

Native viewer keys, account/list/settings/history/progress API and original permissions are preserved. The current private Site still blocks native ingress; distributing a platform bypass credential is not an acceptable connection strategy. Payment and hosting/account choices remain deferred as requested. Android package steps/key handling are in clients/mobile/README.md. See RELEASE46-ACCEPTANCE.md; no percentage is inferred from artifacts or local assertion counts.

Earlier delivery entries are historical.

# Current Release 45 delivery — 9 October 2026

The Release 44 shared mobile and Windows projects are preserved. Release 45 adds the desktop stale account-response correction and rebuilds the unsigned Windows 0.44.1 portable package. The complete measured evidence is in RELEASE45-ACCEPTANCE.md and verification/native-delivery-release45.json. The finite remaining nonpayment launch checklist is unchanged. Native connections are closed on the owner-private Site, APK/IPA are not delivered, and real-device/hosted acceptance remains open. Earlier delivery entries below are historical.

# Current Release 44 delivery — 9 October 2026

Shared mobile and Windows viewer app projects have been reconstructed from the saved Release 43 backend and previous implementation notes. The removed uncommitted attempt is not the delivered source. Native API ingress remains closed on the current owner-private Site. Consult RELEASE44-ACCEPTANCE.md and verification/native-delivery-release44.json for measured build/package/acceptance states. Payment setup remains deferred.

The following section records the prior backend milestone. Its statement that native app projects were absent applies to Release 43, not current Release 44 source.

# Platform delivery — 8 October 2026

The Owner requires real Android phone/tablet, iPhone/iPad and Windows applications as well as the responsive website. A PWA or a browser shortcut does not close the app requirement. Native clients are core scope; the old Release 42 classification as a later optional feature is superseded.

## Current durable source

Release 42 source and its complete handover were recovered after automated workspace maintenance removed the unpublished checkout. No Release 43 source or native application package was available in the persistent backup. Earlier intermediate build messages are historical evidence, not evidence that those files exist in this release. The website was not rebuilt from a starter.

This continuation implements the shared viewer API, server-verified app connections, Connected apps account page, revocable/expiring viewer-only sessions and shared TypeScript SDK. The working source does not yet include delivered Android/iOS/Windows app projects or installable packages.

## Account connection

1. A native app generates a 32-byte random verifier, keeps it in memory, and opens the website connection URL containing only its SHA-256 challenge.
2. The user signs in through the existing website identity provider and explicitly confirms the connection. Submitted email, user ID or role never authenticates anyone.
3. The website displays a ten-minute, one-use code in a private response body. The code never appears in a URL or redirect.
4. The same originating app redeems the code with its original verifier. The server stores only hashes and issues a 30-day viewer key.
5. The app stores its connection in the OS secure store. Windows must use protected local storage; mobile adapters must use device secure storage. Never store platform service credentials or a viewer bearer in source, browser local storage or an external media request.
6. The user can disconnect any own device from Profile → Connected apps. Ordinary mutations check both current account permission and current session at the actual SQL write. Profile-data deletion revokes connections. An already-issued network/playing stream cannot be recalled by revocation.

Keys remain viewer-only even when the signed-in website account is Owner. Browser admin routes require their original verified platform identity. Native account reads cannot bootstrap an owner or create duplicate members.

## API and client contract

`/api/client/account`, `/catalog`, `/title/:id`, `/library`, `/history`, and `/playback/:id` reuse existing records, published visibility, paginated collections/episodes, membership and pause checks. POST `/profile`, `/preferences`, `/library`, and `/progress` delegate to the original guarded website handlers. POST `/activate` is PKCE redemption; `/logout` revokes the current viewer key. No staff, payment or account-role API is exposed.

`clients/shared/api.ts` provides a configured HTTPS-only viewer client, a 15-second request allowance, no implicit mutation retry, private-cookie omission, no intentional credential-bearing redirect and a 2 MiB response budget. Credentials accompany only the configured viewer API and exact-origin protected `/assets/:id` media. Native fetch implementations without a readable body need buffered fallback; the post-read limit cannot prevent their transport buffering.

Desktop CORS permits only `ahsan://app`. Mobile native callers do not need a browser Origin. Unknown browser origins are rejected. Media delivery retains the existing R2 range/HEAD and private caching behavior.

## Current hosting boundary

`STREAM_NATIVE_CLIENTS_ENABLED` is closed by default, and remains unset on the current owner-private Site. The private Site dispatch requires its own supported authentication before a native bearer reaches the Worker. An application flag alone does not remove that boundary. The server-side platform service/bypass token must never be distributed in an app.

Do not enable native connections until supported native API ingress and verified identity mapping have been accepted on the chosen permitted hosting. A separately hosted Worker must not trust arbitrary `oai-authenticated-user-*` headers. Those headers are trusted only behind the current verified Site dispatcher. A verified identity adapter is required before rehosting; preserve account ownership explicitly. Payment setup and hosting/account choices remain at the end, as requested by the Owner.

## Finite remaining acceptance

- Deliver real Android/iOS/Windows clients using this service, including secure storage, playback/captions, list/history/profile/settings and resume synchronization.
- Build Android APK and Windows package from recorded source. Build/sign iOS through an Apple toolchain and record actual package status. Store publication and signing require Owner-controlled developer identities.
- Accept actual native sign-in/API ingress; test at least one real Android, iPhone/iPad and Windows device, including seeking, buffering, fullscreen, captions, foreground/background, reconnect, settings saves and cross-device progress.
- Finish the existing hosted account/audience, accessibility/performance/security, real-data recovery and Owner operating walkthrough. Current local checks do not close these milestones.

Payments remain inactive. No launch-completion percentage or Netflix-scale equivalence is inferred from local checks.
