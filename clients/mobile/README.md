# Android / iPhone / iPad client

Run Node 22.13+ and pnpm 11.25.0 in this directory. Install with `pnpm install --frozen-lockfile --ignore-scripts`; run `pnpm run typecheck`, `pnpm run export` and `pnpm run prebuild` separately. Android compilation needs the SDK/build tools/NDK requested by the generated project and reachable Gradle/Maven repositories. `pnpm run android` runs the development build. iOS compilation requires macOS, Xcode and Owner-controlled Apple provisioning; `pnpm run ios` is not a Linux build command.

`dist/bundles` contains exports only. No APK or IPA is claimed without its recorded compiled artifact and actual device tests. Do not include default development signing material as an Owner release key. The package/bundle identifiers are configurable before public signing.

The app opens the existing website in the system browser for verified sign-in/signup and PKCE connection approval. The one-use code is pasted back; the viewer key stays in device-only SecureStore. No role or email submitted by the app grants admin access.

Catalog/search/filters/pages, episodes, explicit list add/remove, history/resume, profile and grouped settings use the existing viewer API. Saved appearance applies immediately. App labels are currently English; the language preference controls website language. Data saver disables autoplay and does not invent unavailable video renditions.

Player progress respects both history/privacy flags and does not retry mutations automatically. Sidecar captions have a 1 MiB budget. Without a readable native fetch body the budget is a post-read check; it cannot prevent transport buffering. Disconnect revokes when reachable and always clears local connection. Revoke the device on the website if offline. Already issued/playing media cannot be recalled.

Current private Site dispatch does not accept a native viewer key directly. Do not enable the server flag or distribute platform secrets to bypass it. Actual native sign-in, phone/tablet player/background/fullscreen/caption and synchronized-account acceptance remains required.
