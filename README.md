# Ahsan Stream

A free streaming catalog with an owner admin, durable media uploads, series episodes, saved titles, watch progress, profiles and viewing preferences. React/TypeScript uses Next.js App Router conventions on the Sites Vinext/Cloudflare Worker runtime.

## Use
1. Open `/admin` with the verified owner's ChatGPT account.
2. Upload MP4 videos, poster images and optional WebVTT subtitles in Media uploads. Keep the page open until completion.
3. Add a movie, select its uploads (or provide a direct HTTPS MP4 link), and publish it.
4. For a series, save a draft, add seasons/episodes and their videos, then publish.
5. Hide the sample collection in Admin when your own titles are ready.

Viewing is free. Signing in enables My list, Continue watching, Profile and Settings. Use Continue with ChatGPT; Google-account users choose Continue with Google on that provider screen. This is the supported platform sign-in flow, not direct app-owned Google OAuth. The Site remains owner-private; publishing a title controls catalog visibility within the Site and does not change the Site's audience.

## Structure
- `app/`: viewer/admin pages, protected APIs and streamed assets.
- `components/account`, `components/stream`, `components/admin`: server-rendered product UI.
- `lib/server`: storage, authorization, catalog, validation and byte ranges.
- `db/schema.ts`, `drizzle`: D1 schema and migrations.
- `public/site.js`, `public/admin.js`, `public/player.js`: small enhancements independent of React hydration.
- `lib/catalog.ts`, `public/images`, `public/media`: attributed open-film samples.

D1 stores titles, episodes, upload state, settings, watchlists, progress and per-user profile/preferences. R2 stores uploaded media. Dispatcher-verified ChatGPT identity protects writes. Owner email is taken from the Site's verified access metadata; persisted viewer data uses the stable platform user ID. Admin writes and viewer mutations enforce same origin. Draft files require owner identity; published-title media can be streamed by Site viewers.

## Development and validation
Retain the supplied dependencies and pnpm lockfile. Use the Sites build helper for publishing; managed Sites environments use the supervised preview workflow.

Type check: `node node_modules/typescript/bin/tsc --noEmit`.

After a build, initialize the local test database once:

```
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_omniscient_elektra.sql
```

For a database with migration 0000 already applied, execute only the new `drizzle/0001_slimy_omega_sentinel.sql` migration using the same local command. Fresh databases need 0000 and then 0001.

Run `python scripts/verify-streaming.py`, `node scripts/verify-player.mjs` and `node scripts/verify-settings.mjs`. It starts a built Worker locally, uses local D1/R2, simulates trusted platform identity only on loopback, verifies 220 catalog/media/account assertions, removes its fixtures and stops the process. Never direct these test identities or mutations at a live Site. Do not replay an applied migration; generate a new migration for schema changes.

The current environment could not perform supported browser QA. The playback script checks 30 control/progress/countdown/sleep behaviors and the settings script checks 27 repeated-save/display/error recovery behaviors in a mocked DOM, not a browser. Actual browser playback and visual checks remain necessary. HTTP checks alone cannot verify codec decoding or user clicks.

## Viewing preferences
Profile supports a display name and five avatar colors with initials/film/star styles. Settings contains English/Roman Urdu, dark/light/system theme, larger text, high contrast, reduced motion, card density, default video speed/volume/mute, captions, auto-next, data-saving preload, keyboard shortcuts, history/resume controls and favorite genres. Preferences persist across sessions in D1. Settings saves apply the confirmed display values in place and show immediate save feedback. Language changes refresh translated text automatically; other display saves need no manual refresh. The player also offers a page-local sleep timer and device-supported fullscreen/PiP.

History/list clearing and website-profile deletion require confirmation and never delete catalog titles or media. Account export includes only the current viewer's data.

## Limits
Videos must already be compatible MP4s (H.264/AAC recommended). Upload limits are 1 GiB video, 8 MiB poster and 1 MiB WebVTT. Uploads use 8 MiB parts with retry while the page stays open. There is no automatic transcoding, quality selector, HLS pipeline or paid access. Larger videos may use a compatible hosted MP4 link. Before public launch, plan delivery capacity, costs, monitoring, recovery and backups.

## Media credits
- Sintel (2010), Blender Foundation, CC BY 3.0: https://durian.blender.org/sharing/
- Big Buck Bunny (2008), Blender Foundation, CC BY 3.0: https://peach.blender.org/about/
- Tears of Steel (2012), Blender Foundation, CC BY 3.0: https://mango.blender.org/about/
- License: https://creativecommons.org/licenses/by/3.0/
- Sintel still/trailer: https://media.w3.org/2010/05/sintel/
- Big Buck Bunny still/full film: https://media.w3.org/2010/05/bunny/
- Tears of Steel still extracted from https://bradmax.com/static/video/tears_of_steel.mp4
- Stills are cropped for display. Open Cinema is a sample collection, not an official series. Sintel plays its 52-second trailer.

## Deployment
Preserve `project_id` in `.openai/hosting.json`. Source is Git-backed and published through Sites. D1/R2 bindings are logical platform resources; credentials never belong in source control. Preserve owner-only access until the owner requests public sharing.
