# Source, CI and deployment continuity

## Current state

v1.48.2 adds the permanent native package workflow described in [NATIVE-PACKAGING.md](NATIVE-PACKAGING.md). It checks out the exact successful main source CI SHA and compiles/inspects Android and Windows independently. Current run/SHA/deployment/artifact evidence is recorded in the matching handover. The historical import and earlier CI details below remain preserved.

Private repository https://github.com/ah123san/AhsanStream is owned by the personal `ah123san` account (confirmed by connector profile; repository ID 1417118594). Original source ad0ff8f60a51761954fb63786c831656904ea398, all 57 original commits and 519 files were imported and independently verified. The v1.48.0 tag remains at that original commit. PR #1 added full-history checkout and serialized suites; CI-fixed main a1258e62cb877c0e6e7d67537360c5159153a61b has 60 reachable source commits and passed https://github.com/ah123san/AhsanStream/actions/runs/38431380874 (37 suites / 12,458 checks; both jobs successful). Do not repeat repository creation/import or force-reset main. New patch/feature work uses branches, successful actual CI and matching handover receipts.

Current hosting is the existing Sites project, `appgprj_6abcde70173c81918780f19e2248bbf6`, https://ahsan-stream.ahsan-123.chatgpt.site . Frontend and backend are one built Vinext/Cloudflare Worker deployment with separate D1 database and R2 storage bindings. Preserve the original Owner and allowed visitor audience; hosting access is not an app admin role. A transferred ZIP does not transfer hosted project ownership or credentials.

`.github/workflows/ci.yml` is ready for main/develop/tags/pull requests: frozen dependencies, version and source safety guards, production Worker build, all local fixture suites, mobile typecheck/Hermes exports and desktop typecheck/build. Evidence artifacts are keyed by the exact GitHub SHA. Actions are pinned to full commits resolved from their official repositories. No private database or key is uploaded by CI. An uploaded workflow is not a passed remote run.

## Future continuation

1. Reuse existing **private** `ah123san/AhsanStream`. Use the connected Owner account or authenticate through official `gh auth login` and `gh auth setup-git --hostname github.com` on the Owner's computer. Keep tokens out of chat/source/docs/ZIP. Check remote main before applying a handover; preserve any newer commits. Official CLI reference: https://cli.github.com/manual/gh_auth_setup-git .
2. Restore the full current Git bundle using the transfer guide. Run a fresh build and full verification on the restored source. Native package acceptance is separately tracked.
3. On the exact clean verified commit, run `node scripts/publish-github.mjs ah123san/AhsanStream`. The bridge validates Owner login, private repository identity, full verification/source fingerprint and safe current paths, preserves Sites origin, pushes history/main and an immutable version tag without force, and verifies remote HEAD equality.
4. Inspect actual GitHub Actions jobs. Use the matching `docs/releases/v<VERSION>.md` for a new immutable version release; keep **pre-release** while operational channel is prelaunch. Never move an existing tag. Attach only checked public-safe artifacts; no private database capture/full private handover. Record URL, GitHub SHA, CI run/status and Sites publication SHA in the next handover.
5. For further work use feature branches, verified commits, main integration and immutable tags. Reject divergent remote history; inspect it before integrating. Never force-overwrite or mirror-delete Owner refs.

## Production deployment

Local/Sites publishing remains: source helper opening → install/build → immutable suite report → helper exact source commit/push/package → save matching version/archive → deploy preserving audience → inspect terminal deployment result. Keep the previous successful deployment/archive for rollback. Database migrations are append-only; preserve all eleven existing migrations and never reset production storage. A source-only release does not require a database migration.

The available Sites connector provides short-lived interactive repository credentials and publication calls. It provides **no documented GitHub Actions production deployment credential**. No bypass token or ephemeral source token is put into GitHub secrets or native apps. Automatic test/build CI is prepared; automatic production deployment is not configured or claimed. Moving hosting needs Owner-owned authenticated ingress/account integration, secure provider secrets and explicit deployment evidence; do not publish a Worker that trusts forged hosting identity headers on an unprotected endpoint.

## Restore and private services

Use `source/`, `history/current.bundle`, `deployment/` and the guide from the latest four-file handover. `database/` is private operating data: keep it offline or in encrypted Owner-controlled backup storage; **never add it to Git**. SQL/SQLite mirrors and the read-only capture include accessible records and have explicit scope/time. Native session keys are not reusable handover credentials. Storage exports cover only materialized files; external sample URLs and unknown/unregistered cloud objects are not a complete bucket backup. Service/key names and restoration steps are documented without values. Acquire new owner-controlled credentials in the destination service; another Google login alone grants no hosting/source/admin ownership.
