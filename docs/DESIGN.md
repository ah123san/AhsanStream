# Ahsan Stream visual system — 4 October 2026, release 31

The viewer experience now uses an ink background, warm ivory typography,
electric-lime actions, cinematic imagery and clearly separated reading surfaces.
Light appearance uses neutral warm surfaces and a darker olive accent. This is
a coherent design choice, not a measured claim of universal popularity.

| Surface | New composition |
| --- | --- |
| Discover, movies, series and search | Cinematic featured opening, poster detail, discovery shortcuts, genre chips, native sorting and a spacious poster collection |
| Title details | Poster and backdrop, complete title, prominent watch/save controls, information chapters, episode rows and credits |
| Player | Cinema frame, compact controls, playback settings link, clearer help/resume states and selected episode queue |
| Sign-in and sign-up | Licensed sample-film collage, focused account entry and accurate native provider guidance |
| Profile, settings, list, history, membership and support | Shared account workspace and sidebar, current-section indication, labelled controls and organized panels |
| Help and policy pages | Topic shortcuts, in-page indexes and readable long-form content |
| Every Studio page | Permission-aware sidebar, role chip, website shortcut, management panels and grouped title editor |
| Loading, missing items, errors, paused and restricted playback | Matching skeletons, explicit next actions, branded states and retry controls |

Brand is a shared pure component. AccountWorkspace, AccountNav and ReadingNav
own reusable navigation structure. Stream pages remain independent components;
no whole-site client component or separate authentication stack is introduced.
Global CSS retains structural/native fallbacks; cinema.css owns the new visual
system and responsive layout. Studio navigation is a small optional enhancement:
its native links and open details disclosure also work without JavaScript.

Breakpoints adapt the header, poster grids, account workspace, title composition,
player queue, reading index and Studio sidebar. Narrow screens keep all routes,
all related titles and native actions. Large text, saved light/dark/system
appearance, high contrast, reduced motion, caption preferences, visible keyboard
focus and forced-color controls remain supported. Helper text in the design
sheet is at least 0.75 rem. Movies retain their complete names and descriptions;
cinematic openings use excerpts, with full text on title pages.

| Computed color pair | Dark ratio | Light ratio |
| --- | ---: | ---: |
| Secondary text on card | 8.39:1 | 6.25:1 |
| Primary button text on its fill | 15.32:1 | 7.50:1 |
| Input border on card | 3.74:1 | 4.14:1 |

These are mathematical checks of actual theme tokens. They are not a browser,
overlaid-art contrast or assistive-technology certification. The image reading
surfaces have independent dark gradients, with a stronger high-contrast option.
No new fonts, runtime dependencies, advertising trackers or invented content,
ratings, viewing-quality claims or audience statistics were added.

The design suite checks 59 rendered routes against a fresh local built Worker:
viewer/account pages, translated preferences, every Studio page family,
recovery states, current navigation, actual form labels, alt attributes, resolved
anchors/descriptions, unique IDs, one main/primary heading, private menus and
preserved player hooks. It settles React's literal streamed server boundaries
before checking the server document. It never executes page scripts. Separate
VM checks exercise the actual Studio navigation script at both breakpoints and
on nested routes. Long Unicode names and full descriptions remain available.

The full release runner passes 7,315 recorded checks across all 24 suites on one
unchanged source/build. Existing data/schema/migrations/dependencies, native
identity and current audience are preserved; viewing remains free. The exact
record is docs/verification/latest-local-checks.json. Existing launch milestones
in RELEASE-SCOPE.md remain open. Real browser/device layouts, screen readers,
network timings and hardware media decoding still need practical acceptance.
