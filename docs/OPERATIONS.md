# Operating Ahsan Stream

## Daily use

Sign in through the platform and open **Manage website**. Editors manage catalog/media, Support staff manage conversations, Admins also see activity figures, and only the owner manages access, website operations and backups.

Publish only after checking a title's metadata, poster, video, captions and episode ordering. Store source/permission details in the private notes. Age ratings are descriptive; there is no parental-control enforcement. Keep viewing free until an explicit paid-access release.

Upload compatible files. If an upload is interrupted, choose it under incomplete uploads, reselect the original file and resume. The client verifies saved parts before reusing them. Only its original uploader can continue/cancel an incomplete upload. Staff can use completed catalog media. Files attached to titles/episodes cannot be deleted as unused.

Support is read inside the website, without email notifications. Check the inbox regularly, reply and choose the appropriate status. Member records require a successful platform sign-in; app staff roles do not grant access through the private hosting audience.

## Monitoring and incidents

**Activity overview** shows saved activity, registered members and ready storage. Do not report these as full audience, playback or revenue figures. **Admin activity** records new privileged actions; it does not invent historical events.

In **Website & backups**, check database/storage status and use an announcement when needed. A confirmed pause stops new viewer playback through the Site while staff can investigate. Already buffered video may continue, and external public video URLs remain accessible independently.

For a playback problem, note the title, episode, file/link, device/browser and exact failure. Test MP4 compatibility, media availability and seeking. For external HLS, check manifest/segment/key availability, CORS and the supplied quality/audio tracks. Uploading an MP4 does not create adaptive HLS. A retry is bounded; persistent failures need investigation rather than repeated automatic recovery.

For settings issues, inspect the confirmed response and save feedback. A timeout does not prove the server write was rolled back. Retrying a section preserves unrelated preferences. Appearance saves apply without manual F5; language changes reload translated text.

## Backups

1. The owner downloads a catalog backup, or confirms a full backup containing private account data.
2. Download ready media files separately. The operations page lists the latest 100; use the full manifest and media library for older files. Keep each file's asset ID/object mapping with the export.
3. Keep source history and the database migrations with the backup. Store copies independently of the live website and restrict full-backup access.
4. Record when the backup was made and check its table/file counts. Exports refuse tables over 10,000 rows or JSON over 25 MiB; use provider-level database backups for larger datasets.

JSON exports contain records and ready-media metadata, not video/poster/subtitle bytes or incomplete-upload credentials. An export request in the audit log records the request, not proof that the operator saved the download. There is no automated schedule, import button or tested production restoration claim.

## Recovery exercise

Create isolated storage and a separate staging deployment. Do not overwrite the production database. Apply the immutable migrations in order, restore complete records while preserving relations, upload the matching media and validate asset mappings. Reconcile owner/account IDs with the trusted authentication provider; IDs from another hosting system are not automatically interchangeable.

Check title and episode counts, draft privacy, file downloads/ranges, sign-in, staff permissions, saved preferences, support isolation and actual device playback. Keep the exercise isolated until the results and rollback path are reviewed. This requires a migration/import process; the website does not currently supply a one-click restore.

## Schema and release handling

Migrations 0000 and 0001 are existing releases. Migration 0002 adds membership, support and audit storage; 0003 adds age ratings/private notes. Generate a new migration for each additional schema change. Do not rewrite or replay applied migrations.

Preserve the Site project ID and existing audience. Use the native Sites source/build/publish workflow and verify native deployment success. Local tests use loopback identity fixtures and local D1/R2 only. Never use those fixtures against the deployed Site.

## Before wider launch

Run actual browser/device checks and measure delivery capacity, concurrent playback and storage/bandwidth costs. Exercise recovery. Confirm the intended hosting audience and domain. Paid access, automatic encoding, scheduled backups and hosting transfer are separate changes, not implied by a successful deployment.
