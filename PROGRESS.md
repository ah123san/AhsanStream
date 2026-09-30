# Ahsan Stream — Phase 1

## User's decisions
- All content free initially. An annual subscription may be added later; no payments now.
- Streaming catalog inspired by MovieBox, with a clean responsive design.
- Phase 1: homepage, movie/series search, genres, title pages, episode selection, working sample player.
- Working brand: Ahsan Stream (may be renamed).

## Implemented
- React + TypeScript, Next.js App Router conventions running on Sites' Vinext/Cloudflare Worker runtime.
- Discover, Movies and Series navigation; search, genre filters and sorting.
- /title/[id] detail routes and /watch/[id] playback routes.
- Native HTML5 video controls: volume, seeking and fullscreen; friendly retry state.
- Three open films; Sintel uses an explicitly labelled 52-second trailer.
- Open Cinema is clearly labelled as a sample collection; three episode selections.
- Local image assets and Sintel trailer, external full Big Buck Bunny / Tears of Steel MP4s.
- All free. No fabricated reviews, audience counts or ratings.

## Remaining for Phase 2
- Real catalog database, secure owner admin login and upload UI.
- Durable video storage, transcoding and CDN delivery.
- Replace sample catalog with user's own/licensed films and actual series.
- Phase 3: audience accounts, watchlist, continue watching, launch testing.
- Annual subscription only when user later requests activation.

## Important limitations
- Phase 1 has NO admin upload, account or database backend. Do not claim a complete public streaming business.
- Source catalog lives in lib/catalog.ts; UI components in components/stream; routes in app.
- Local assets in public/images and public/media.
- Local browser QA capability was unavailable in this environment; TypeScript/build and media checks are used. Desktop/mobile visual review remains needed.
- This initial deployment is owner-private; public audience opening is a later deliberate step.

## Run and edit
Use package.json scripts with the retained pnpm lockfile. See root README.md for architecture and source credits.

## 2026-09-30 repair: navigation and playback
- User reported that all clicks and videos failed on the first release.
- Production HTTP checks confirm direct title/watch/query routes and JavaScript/video assets returned 200; no server error logs were found. Exact browser exception could not be captured because browser QA is unavailable.
- Removed dependence on client router navigation: ordinary anchors now serve navigation, title cards, episodes and genre filters.
- Header and catalog render on the server, reading query parameters. Search and sorting use native GET forms; sorting has an Apply button.
- Watch route resolves episode selection on the server.
- Removed the custom play overlay. Native video controls remain functional before JavaScript hydration, with a direct video link and optional client error/retry feedback outside the video.
- No paid services, public sharing change or Phase 2 uploads added.
