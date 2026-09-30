# Ahsan Stream — catalog and upload release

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
- All metadata and viewer state persist in D1. Videos/posters/subtitles persist in R2. No browser storage is authoritative.
- Open-film samples remain available until the owner hides them from Admin.
- Defensive validation, same-origin writes, owner checks, prepared statements and explicit deletion confirmation pages.

## Validation
- TypeScript and production build pass.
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
- Routes: `app/admin`, `app/api`, `app/assets`, `app/library`, `app/title`, `app/watch`.
- Server helpers: `lib/server`; schema: `db/schema.ts`; immutable migrations: `drizzle`.
- Current Site identity: `.openai/hosting.json`. Preserve it.
