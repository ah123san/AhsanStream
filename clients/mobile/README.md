# Current packaging — v1.48.2

Android preview packaging now requires a clean committed source and records its exact Git commit/tree/digest and workflow URL. A source change during compilation fails the package. Successful APK/report checksums are in `dist/packages/SHA256SUMS.txt`; verify them and the report's passed status/version/source before installation. The permanent workflow compiles the exact successful main source CI SHA; see [../../docs/NATIVE-PACKAGING.md](../../docs/NATIVE-PACKAGING.md). Physical devices and supported native ingress remain separate acceptance gates. Historical entries follow.

# Source version v0.48.0

Account access in Settings opens the verified website closure confirmation. The browser link contains no viewer credential or account ID. Backend closure/suspension revokes app keys; reconnect after the Owner restores access. Configured platform counters are 49. Binary delivery and device acceptance are reported separately in the dated release evidence. Historical entries follow.

# Source version v0.47.0

Browser approval can return through `ahsanstream://connect`. Initial/live URL events validate the original random state and redeem a one-use code with the original verifier. Pending login uses device-only SecureStore protection and survives an OS restart for up to ten minutes. Manual-code fallback is retained. Configured Android/iOS counters are 48; prebuild/export is not an APK/IPA or physical-device acceptance. See ../../docs/APP-CONNECTION-ACCEPTANCE.md. Native ingress on the existing private Site remains closed.

# Previous source version v0.46.1

Current source/configuration uses 0.46.1; platform counters are 47. Consult [../../docs/VERSIONING.md](../../docs/VERSIONING.md) for the single-source policy. The old Android 0.46.0-preview and Windows 0.44.1 files below retain their original identities and checksums; changing source metadata does not update an installed binary. Historical evidence follows.

# Android packaging — Release 46

The repeatable Android flow is `pnpm run android:check`, then `pnpm run android:preview`. It checks the JDK/SDK, types the app, generates Android through the reviewed Expo plugin, invokes the included pinned Gradle wrapper and inspects the resulting APK. A successful report in `dist/packages` includes measured bytes/SHA256, verified signer, application ID, SDK levels, embedded JavaScript and actual compiled architectures. A failed step leaves an explicit failed report, never a success claim. Gradle/Maven/native dependencies need reachable official repositories.

Use JDK 17 or 21 and the existing supported Node/pnpm versions. Install Android SDK platform android-36, build-tools 36.0.0, NDK 27.1.12297006 and CMake 3.22.1. Set ANDROID_HOME to its absolute SDK directory and JAVA_HOME to the JDK (not only a JRE). The Gradle cache is local/ignored. The wrapper distribution is checksum pinned; review the official checksum if its version changes.

The preview APK has application ID `com.ahsanstream.viewer.preview` and a development signer. It embeds the player/screens bundle and does not need a Metro server to launch. It is for internal testing, not a public-store release. The APK still requires supported native API ingress for a real account/catalog connection; current owner-private Site native access remains closed. No platform bypass credential is bundled.

Streaming does not need storage, overlay, camera or microphone access. Android prebuild blocks those permissions and APK inspection rejects them in the final merged package, including permissions added by dependencies. The package report records the permissions actually declared. SecureStore credentials stay excluded from Android backup; this package does not request biometric authentication.

For an authorized test device, copy the preview APK and install it locally, or use `adb install -r dist/packages/Ahsan-Stream-<source-version>-preview.apk` from this directory. Verify the delivered SHA256 first. Test startup separately from account connection: the current private Site cannot yet serve native login/API requests. Installing the preview does not activate payments or grant admin access. Keep the original unsigned Windows portable package and iOS generated sources as separate delivery items.

For an Owner release, supply AHSAN_ANDROID_KEYSTORE_PATH, AHSAN_ANDROID_STORE_PASSWORD, AHSAN_ANDROID_KEY_ALIAS and AHSAN_ANDROID_KEY_PASSWORD in the process environment, then run `pnpm run android:release`. Keep the keystore outside the repository and exported project copies; do not put passwords in a command, source, report or chat. The release path refuses missing Owner inputs, rejects a development-signed result and compares its signer to the chosen Owner certificate. Signing-file backup and store accounts are Owner-controlled launch inputs, not generated fake credentials.

Real phone/tablet installation, player/background/fullscreen/captions and cross-device account tests remain required. Minimum API 24 is a build contract; it is not a claim that every historical Android phone works. iPhone/iPad compilation still needs macOS/Xcode and Owner provisioning. The source-only checks do not deliver IPA/AAB/store publication.

Official references: https://developer.android.com/studio, https://developer.android.com/tools/sdkmanager, https://developer.android.com/studio/publish/app-signing, https://docs.expo.dev/guides/local-app-development/ and https://docs.gradle.org/current/userguide/gradle_wrapper.html.

The previous client notes follow for preserved account/player behavior.

# Android / iPhone / iPad client

Run Node 22.13+ and pnpm 11.25.0 in this directory. Install with `pnpm install --frozen-lockfile --ignore-scripts`; run `pnpm run typecheck`, `pnpm run export` and `pnpm run prebuild` separately. Android compilation needs the SDK/build tools/NDK requested by the generated project and reachable Gradle/Maven repositories. `pnpm run android` runs the development build. iOS compilation requires macOS, Xcode and Owner-controlled Apple provisioning; `pnpm run ios` is not a Linux build command.

`dist/bundles` contains exports only. A compiled artifact needs its own completed package report; real-device acceptance is a separate check. Do not include default development signing material as an Owner release key. The package/bundle identifiers are configurable before public signing.

The app opens the existing website in the system browser for verified sign-in/signup and PKCE connection approval. The one-use code is pasted back; the viewer key stays in device-only SecureStore. No role or email submitted by the app grants admin access.

Catalog/search/filters/pages, episodes, explicit list add/remove, history/resume, profile and grouped settings use the existing viewer API. Saved appearance applies immediately. App labels are currently English; the language preference controls website language. Data saver disables autoplay and does not invent unavailable video renditions.

Player progress respects both history/privacy flags and does not retry mutations automatically. Sidecar captions have a 1 MiB budget. Without a readable native fetch body the budget is a post-read check; it cannot prevent transport buffering. Disconnect revokes when reachable and always clears local connection. Revoke the device on the website if offline. Already issued/playing media cannot be recalled.

Current private Site dispatch does not accept a native viewer key directly. Do not enable the server flag or distribute platform secrets to bypass it. Actual native sign-in, phone/tablet player/background/fullscreen/caption and synchronized-account acceptance remains required.
