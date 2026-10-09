# Windows viewer client

Run Node 22.13+ and pnpm 11.25.0 in this directory. `pnpm install --frozen-lockfile`, `pnpm run typecheck` and `pnpm run build` prepare the app. `pnpm run start` launches it on a supported desktop with protected OS storage. `pnpm run package:windows` builds an unsigned x64 portable executable in `dist/package`; signed public distribution requires the Owner's identity. An actual Windows launch/playback/account test is separate from cross-packaging on Linux.

The main process owns the viewer key and OS-encrypted connection file. The renderer has a small main-frame-only bridge, no Node access, context isolation, sandboxing, CSP, denied new windows/permissions and fixed website actions. Linux plaintext key storage is refused. No Git or Site platform service/bypass token is included.

Viewer requests are bounded and allowlisted. Writes reuse the existing guarded API. Progress identifies the account and device connection generation, so a queued old player cannot write under a replacement connection. Protected assets are streamed through `ahsan://app/media/:id`, supporting range/HEAD. Protected HLS playlist references are rewritten to that proxy; HTTPS external media never receives the viewer key. Sample posters are bundled.

The source includes catalog/search/filters/pagination, episode lists, saved list, history/resume, profile and all existing viewer setting sections. Appearance changes apply after the successful response. MP4/HLS playback, captions, seeking/fullscreen and privacy-aware progress require hardware acceptance. Current app labels are English. Data saver disables autoplay; source rendition availability determines bandwidth.

Current native API ingress is closed on the owner-private Site. A portable EXE alone cannot establish live app login. Use the working website while permitted API ingress and original account identity mapping are accepted. Payment setup remains deferred.
