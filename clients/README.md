# Ahsan Stream viewer clients

The existing website/backend remains one service and database. `shared/` provides the viewer SDK, contracts, privacy-aware progress queue, captions and settings serialization. `mobile/` contains native React Native/Expo Android and iPhone/iPad screens. `desktop/` contains an isolated Electron Windows renderer and protected main-process connection.

Each app has its own manifest, lockfile, TypeScript check and build. Website compilation excludes native client projects; shared pure code is still checked by the website compiler. No viewer client exposes administration or includes a platform service/bypass key.

Native API ingress remains closed on the current owner-private website. A generated app project or exported JavaScript bundle does not prove installed-device acceptance. Read `docs/PLATFORM-DELIVERY.md` for current states. Payment setup stays deferred.
