# Ahsan Stream — modern account release (30 September 2026)

## Decisions
- Viewing stays free. No payment processor or paid subscription activated.
- Keep the existing Site identity and owner-private access.
- Owner admin: the verified Site owner's ChatGPT account.
- Prefer ordinary links and server-rendered forms; playback uses native video controls.

## Implemented
- Discover, Movies, Series, dynamic search, genres and sorting.
- Durable D1 catalog with title metadata, drafts, publish/unpublish and deletion.
- Protected `/admin`: movie/series forms, seasons/episodes, media uploads and sample visibility.
- R2 storage: chunked uploads (8 MiB), retry of failed parts while the page stays open, incomplete-upload cancellation, unused-file deletion.
- MP4 up to 1 GiB; JPG/PNG/WebP posters up to 8 MiB; WebVTT subtitles up to 1 MiB.
- Uploaded assets enforce title publication or owner access. Native streaming supports byte ranges, seeking, HEAD, ETags and conditional ranges.
- Movie/series pages, episode queue, next-episode link and optional subtitle track.
- ChatGPT sign-in; persistent per-user watchlist, watch progress and continue watching.
- Responsive cinema interface, clear header/search, native account menu, and grouped Profile/Settings/Help screens.
- Per-user profile name and avatar; supported ChatGPT sign-in/signup entry points. Google is chosen on the ChatGPT sign-in screen, not through app-owned OAuth.
- Display preferences: English/Roman Urdu, dark/light/system theme, text size, contrast, collection density and reduced motion.
- Playback preferences: autoplay, eight-second auto-next with cancellation, data-saving preload, speed, volume, mute, subtitles/size and keyboard shortcuts.
- Sleep timer, seek buttons and conditional fullscreen/Picture in Picture tools supplement native video controls.
- History can be disabled; resume can be disabled separately. Favorite genres filter a personalized Home section.
- Account export, individual history removal, confirmation-based history/list clearing, settings reset and website-data deletion. All actions preserve the catalog and media.
- Request-scoped catalog caching, lazy images with reserved dimensions, deferred enhancements and accessible loading/error states.
- All metadata and viewer state persist in D1. Videos/posters/subtitles persist in R2. No browser storage is authoritative.
- Open-film samples remain available until the owner hides them from Admin.
- Defensive validation, same-origin writes, owner checks, prepared statements and explicit deletion confirmation pages.

## Validation
- TypeScript and production build pass.
- 220 local built-Worker integration assertions, 30 playback-enhancement behavior assertions and 27 settings-save regression assertions pass.
- Dependency patch updates: Next/eslint-config-next 16.3.6 and React/React DOM/RSC 19.2.7; lockfile retains other package versions.
- Local built-Worker integration suite exercises auth/CSRF, title/episode CRUD, multi-part R2 upload, draft privacy, ranges, subtitles, saved-list separation and progress separation.
- Test data is created and removed locally, never in the production catalog.
- This environment lacks the supported browser QA skill. Actual browser clicks, desktop/mobile layout, codec decoding and uninterrupted playback still require an owner browser check. HTTP tests do not establish that browser playback works.

## Remaining for a wider launch
- Owner adds real movies/series and compatible MP4s; sample content is not the user's catalog.
- Automatic transcoding, multiple quality levels/HLS, encoding jobs and large-scale streaming infrastructure are not implemented.
- Automatic uploads resume only on the current page; closing it requires a new upload (stale upload can be removed from Media).
- Public sharing, public launch/load testing, a custom domain, operations/backup procedures and billing safeguards need a deliberate launch step.
- Annual paid access and payments remain inactive until requested.

## Continuation
- Routes: `app/profile`, `app/settings`, `app/signin`, `app/signup`, `app/help`, `app/admin`, `app/api`, `app/assets`, `app/library`, `app/title`, `app/watch`.
- Server helpers: `lib/server`; schema: `db/schema.ts`; immutable migrations: `drizzle`.
- Current Site identity: `.openai/hosting.json`. Preserve it.

## Account storage
- Migration 0001 creates only `profiles`; migration 0000 and the existing tables remain unchanged.
- Settings/profile APIs take identity only from the verified platform session, never a submitted user ID.
- Preferences merge by section in SQLite; unrelated profile/preferences remain intact.
- Data saver overrides automatic playback and does not claim adaptive quality. Sleep timers apply only to the current page.
- Direct app-owned Google OAuth/password accounts are not configured or supported by the current starter auth path.

## Settings-save fix (30 September 2026)
- Confirmed display preferences apply to the current page immediately after the D1 write succeeds, without a full settings-page navigation.
- Repeated saves previously redirected to the same path/query/fragment and left stale server-rendered appearance and a disabled Save button.
- JSON replies now contain only the validated, committed settings section; native form redirects remain supported.
- Each save shows pending/success/error feedback, prevents duplicate pending submission and restores controls in a finally block.
- A 20-second client timeout reports that confirmation did not arrive and permits retry; it does not claim the server write was rolled back.
- Changed interface language refreshes server-translated text automatically. Other appearance changes do not reload the page.
- Generic same-document form redirects force a real reload; the updated enhancement URL avoids an old cached script.
- No schema, catalog, media or audience changes. Browser QA remains unavailable in this environment.
