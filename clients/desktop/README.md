# Current packaging — v1.48.2

Run `pnpm run package:windows` on Windows with the project's pinned dependencies installed at both root (PostCSS) and desktop, and 7-Zip available in PATH. Commit source changes first. The command now performs typecheck, compilation, independent portable extraction and embedded identity/code inspection, then writes `dist/package/windows-package-report.json` and `SHA256SUMS.txt`. Require passed status, matching source commit/version and actual file SHA256; an old executable or failed report is not a successful new package. Automatic main builds and remaining device/hosting gates: [../../docs/NATIVE-PACKAGING.md](../../docs/NATIVE-PACKAGING.md). Historical entries follow.

# Source version v0.48.0

Account access in Settings opens the verified website closure confirmation. The browser link contains no viewer credential or account ID. Backend closure/suspension revokes app keys; reconnect after the Owner restores access. Configured platform counters are 49. Binary delivery and device acceptance are reported separately in the dated release evidence. Historical entries follow.

# Source version v0.47.0

Browser approval can return directly through `ahsan://connect`. The main process validates state and redeems a one-use PKCE code; cold/warm Windows returns share the same encrypted pending state. The renderer receives only status. Manual code entry remains available. Keep the portable EXE in a stable directory: OS protocol registration targets that file, and moving/deleting it may require opening the app again to re-register. The registration and real Windows launch remain hardware acceptance items. Configured build counter: 48. See ../../docs/APP-CONNECTION-ACCEPTANCE.md.

# Previous source version v0.46.1

Current source/configuration uses 0.46.1; platform counters are 47. Consult [../../docs/VERSIONING.md](../../docs/VERSIONING.md) for the single-source policy. The old Android 0.46.0-preview and Windows 0.44.1 files below retain their original identities and checksums; changing source metadata does not update an installed binary. Historical evidence follows.

# Windows viewer client

Run Node 22.13+ and pnpm 11.25.0 in this directory. `pnpm install --frozen-lockfile`, `pnpm run typecheck` and `pnpm run build` prepare the app. `pnpm run start` launches it on a supported desktop with protected OS storage. `pnpm run package:windows` builds an unsigned x64 portable executable in `dist/package`; signed public distribution requires the Owner's identity. An actual Windows launch/playback/account test is separate from cross-packaging on Linux.

The main process owns the viewer key and OS-encrypted connection file. The renderer has a small main-frame-only bridge, no Node access, context isolation, sandboxing, CSP, denied new windows/permissions and fixed website actions. Linux plaintext key storage is refused. No Git or Site platform service/bypass token is included.

Viewer requests are bounded and allowlisted. Writes reuse the existing guarded API. Progress identifies the account and device connection generation, so a queued old player cannot write under a replacement connection. Protected assets are streamed through `ahsan://app/media/:id`, supporting range/HEAD. Protected HLS playlist references are rewritten to that proxy; HTTPS external media never receives the viewer key. Sample posters are bundled.

The source includes catalog/search/filters/pagination, episode lists, saved list, history/resume, profile and all existing viewer setting sections. Appearance changes apply after the successful response. MP4/HLS playback, captions, seeking/fullscreen and privacy-aware progress require hardware acceptance. Current app labels are English. Data saver disables autoplay; source rendition availability determines bandwidth.

Current native API ingress is closed on the owner-private Site. A portable EXE alone cannot establish live app login. Use the working website while permitted API ingress and original account identity mapping are accepted. Payment setup remains deferred.
