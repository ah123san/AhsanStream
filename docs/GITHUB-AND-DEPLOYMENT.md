# Source, CI and deployment continuity

## Current state

Connected GitHub identity: `ah123san` (Owner confirmed by connector profile). No AhsanStream repository appeared in the accessible repository list on 12 October 2026. The connected GitHub toolset can write an existing repository but cannot create a repository or release. No unrelated public repository has been used. **Private repository creation, first push and actual GitHub Actions execution are blocked**, not completed.

Current hosting is the existing Sites project, `appgprj_6abcde70173c81918780f19e2248bbf6`, https://ahsan-stream.ahsan-123.chatgpt.site . Frontend and backend are one built Vinext/Cloudflare Worker deployment with separate D1 database and R2 storage bindings. Preserve the original Owner and allowed visitor audience; hosting access is not an app admin role. A transferred ZIP does not transfer hosted project ownership or credentials.

`.github/workflows/ci.yml` is ready for main/develop/tags/pull requests: frozen dependencies, version and source safety guards, production Worker build, all local fixture suites, mobile typecheck/Hermes exports and desktop typecheck/build. Evidence artifacts are keyed by the exact GitHub SHA. Actions are pinned to full commits resolved from their official repositories. No private database or key is uploaded by CI. An uploaded workflow is not a passed remote run.

## One-time Owner setup

1. Create **private** `ah123san/AhsanStream` without starter README/license/ignore, or use the bundled publishing bridge with an authenticated official `gh` CLI. Authenticate interactively on the Owner's computer, then use `gh auth setup-git --hostname github.com` to configure Git authentication. Never paste a token into chat/source/docs/ZIP. Official CLI references: https://cli.github.com/manual/gh_auth_setup-git and https://cli.github.com/manual/gh_repo_create .
2. Restore the full current Git bundle using the transfer guide. Run a fresh build and full verification on the restored source. Native package acceptance is separately tracked.
3. On the exact clean verified commit, run `node scripts/publish-github.mjs ah123san/AhsanStream`. The bridge validates Owner login, private repository identity, full verification/source fingerprint and safe current paths, preserves Sites origin, pushes history/main and an immutable version tag without force, and verifies remote HEAD equality.
4. Inspect actual GitHub Actions jobs. Create a GitHub release with `docs/releases/v1.48.0.md`; use the **pre-release** checkbox while operational channel is prelaunch. Attach only checked artifacts; no private database capture. Record URL, GitHub SHA, CI run/status and Sites publication SHA in the next handover.
5. For further work use feature branches, verified commits, main integration and immutable tags. Reject divergent remote history; inspect it before integrating. Never force-overwrite or mirror-delete Owner refs.

## Production deployment

Local/Sites publishing remains: source helper opening → install/build → immutable suite report → helper exact source commit/push/package → save matching version/archive → deploy preserving audience → inspect terminal deployment result. Keep the previous successful deployment/archive for rollback. Database migrations are append-only; preserve all eleven existing migrations and never reset production storage. A source-only release does not require a database migration.

The available Sites connector provides short-lived interactive repository credentials and publication calls. It provides **no documented GitHub Actions production deployment credential**. No bypass token or ephemeral source token is put into GitHub secrets or native apps. Automatic test/build CI is prepared; automatic production deployment is not configured or claimed. Moving hosting needs Owner-owned authenticated ingress/account integration, secure provider secrets and explicit deployment evidence; do not publish a Worker that trusts forged hosting identity headers on an unprotected endpoint.

## Restore and private services

Use `source/`, `history/current.bundle`, `deployment/` and the guide from the latest four-file handover. `database/` is private operating data: keep it offline or in encrypted Owner-controlled backup storage; **never add it to Git**. SQL/SQLite mirrors and the read-only capture include accessible records and have explicit scope/time. Native session keys are not reusable handover credentials. Storage exports cover only materialized files; external sample URLs and unknown/unregistered cloud objects are not a complete bucket backup. Service/key names and restoration steps are documented without values. Acquire new owner-controlled credentials in the destination service; another Google login alone grants no hosting/source/admin ownership.
