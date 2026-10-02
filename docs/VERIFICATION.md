# Verification record — 2 October 2026

This continuation checks the existing cinema-design website. Its application runtime is unchanged from source `c8139d8fc70fbd7ab4a79d37b8fd0c8674f9027a`; changes are limited to the local integration-test runner and this documentation. Movies, database migrations, media storage, authentication, permissions and production network configuration are unchanged.

## Observed results

| Check | Result | Scope |
| --- | --- | --- |
| TypeScript and production build | Passed | Existing application source used for these runs |
| Full suite on a fresh local port, inherited proxy variables removed | 682 checks passed | Built Worker, local D1 and R2 |
| Revised runner on an automatically chosen port, inherited proxy variables removed | 682 checks passed | Same assertions and normal request timeout |
| Updated default `python scripts/verify-streaming.py` command | 682 checks passed | Automatic port and subprocess-only environment isolation, without an external wrapper |
| Invalid Worker configuration | Failed startup detected in about one second, before any integration checks | Owned process stopped; no fixture requests sent |
| Full suite with inherited proxy variables | Timeout after 315 checks on `GET /admin/users?q=stream-test-other` | About 15 seconds waiting for the HTTP status line |
| Earlier fixed-port runs | Repeated timeout after 346 checks on `GET /account-restricted` | About 15 seconds waiting for the HTTP status line |
| Cold restricted-account flow on a fresh port | 6 checks passed | Suspension, protected-watch redirect, restricted page and owner account lookup |

Other diagnostic runs also timed out on Users searches. Removing proxy variables alone on the original fixed port did not remove the restricted-page timeout. A free port alone did not remove the Users timeout. These observations do **not** establish a port conflict, proxy fault, application bug or framework defect as the root cause. Temporary page/layout changes and console traces did not resolve it and were reverted.

The full suite covers uploads, streaming ranges and conditional requests, profile/settings persistence, viewer isolation, staff role/status checks, stale and concurrent permission changes, support privacy, media lists, stored catalog copies, integrity and missing-title/episode recovery. It does not weaken assertions or retry timeouts. The only normal retry remains the existing explicit 503 `Your worker restarted mid-request` response, once.

## Running the checks

Build the current source and apply only outstanding immutable local migrations as described in the README, then run:

```bash
python scripts/verify-streaming.py
```

Each invocation chooses an available loopback port. Verification subprocesses omit inherited HTTP/HTTPS/all-proxy variables; the parent environment and deployed Site are untouched. Startup checks use short requests, check the child process and stop waiting after about 30 seconds. Failures retain their exception and report the method/path, elapsed time and completed checks. Startup failure skips fixture mutations. HTTP cleanup has a 30-second budget, after which the owned Worker is stopped and local fixture-record cleanup runs.

The runner still reuses `.wrangler/state` and fixed test identities. Run it sequentially with disposable local test state, separate from valuable preview data. Cleanup is best effort after a failure or interruption; check local fixture state before rerunning. No live Site requests or simulated production sign-ins are part of this verification.

## Remaining launch evidence

- Reproduce and explain the intermittent local Users/restricted-page timeouts if they recur under the controlled runner; keep failures visible.
- Verify actual sign-in, navigation, settings feedback and responsive layouts in supported browsers on Android, iPhone, tablet and desktop.
- Decode real uploaded MP4/HLS content, seek, change episodes, captions and available audio/quality tracks on those devices.
- Measure expected concurrent playback, delivery performance and storage/bandwidth cost.
- Restore a complete database/media copy on isolated hosting and verify its account/asset mappings and rollback procedure.
- Load the owner's actual content and confirm the intended hosting audience before wider launch.

A local test pass is not a claim of browser QA, load capacity, completed media recovery or launch certification. The existing Site remains owner-private.
