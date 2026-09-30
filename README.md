# Ahsan Stream

A free streaming website, first working release. Editable TypeScript/React source using Next.js App Router conventions and the Sites Vinext runtime.

## Structure
- `app/`: routes, layout and global styles
- `components/stream/`: header, catalog, details and player
- `lib/catalog.ts`: typed sample catalog
- `public/images/`: local film stills
- `public/media/`: local Sintel trailer
- `PROGRESS.md`: decisions, completed work and next phase

## Local development
Install using the package manager and lockfile supplied with the project. Run `pnpm dev`; run `pnpm build` for production. Managed Sites environments use their supervised preview command. There is no database or admin panel in Phase 1.

## Media credits
- Sintel (2010), Blender Foundation, CC BY 3.0: https://durian.blender.org/sharing/
- Big Buck Bunny (2008), Blender Foundation, CC BY 3.0: https://peach.blender.org/about/
- Tears of Steel (2012), Blender Foundation, CC BY 3.0: https://mango.blender.org/about/
- License: https://creativecommons.org/licenses/by/3.0/
- Sintel image and trailer from https://media.w3.org/2010/05/sintel/
- Big Buck Bunny image and full video from https://media.w3.org/2010/05/bunny/
- Tears of Steel frame extracted from https://bradmax.com/static/video/tears_of_steel.mp4
- Stills are displayed with layout cropping; no AI-generated film art.
- Open Cinema is a demonstration collection, not an official series. Sintel playback is its trailer, not the full film.

## Deployment
The Sites identity is in `.openai/hosting.json`. Keep this identity when continuing. Source and deployed version are saved together through Sites. No secret belongs in source control.
