# Verification record — 2–3 October 2026

The 2 October continuation checked the cinema-design application runtime from source `c8139d8fc70fbd7ab4a79d37b8fd0c8674f9027a`; its changes were limited to the local integration-test runner and documentation. The 3 October continuation opened source `7cf64735ef7ae56f804c98d548fa5727f86ded53` and improves the existing player as recorded below. Movies, database migrations, authentication, permissions and production network configuration are preserved.

## 2 October results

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

## 3 October — Player startup, resume and back navigation

The added regression fails against the opening source: after `pagehide` destroys the HLS instance, cached `pageshow` does not rebuild it. The updated player also handles early Play/Resume requests while its dependency/manifest is loading, cancellation, and retry position. This is a deterministic controller reproduction with mocked media/events, not an observed production browser trace.

- A visible Play/Pause control follows native play/pause events and permits cancelling queued playback.
- A single pending HLS-library request is shared; generation checks prevent an old retry or departed page from attaching a player.
- Resume starts HLS loading at its requested position without calling native `video.load()` on the HLS-managed media element.
- Cached Back navigation rebuilds the released HLS engine, retains its position and waits for Play. Page-local sleep/next timers are cleared when leaving.
- Retry preserves the current position. Native HLS/MP4, saved preferences, draft protection, viewer isolation and server APIs are retained.
- The served watch page uses the new control and updated player-script URL; two integration assertions verify that wiring.

| Check | Result | Scope |
| --- | --- | --- |
| TypeScript | Passed | Current TypeScript sources |
| Production build | Passed | Current player/control output |
| Player behavior | 81 checks passed | Mocked media, library events, cached navigation, retry, cancellation and native controls |
| Settings behavior | 27 checks passed | Immediate/repeated saves and pending/error recovery |
| Upload behavior | 37 checks passed | Resume, verification, pause, recovery and bounded retry |
| Targeted built-Worker checks on final source | 224 checks passed | Existing catalog/streaming/account sections, new watch-control/script wiring and byte-for-byte served player source |
| Two current full-suite attempts | Both timed out after 348 checks on `GET /account-restricted` | About 15 seconds waiting for the HTTP status line, with the controlled local runner |

The restricted-page timeout predates this player change and remains open. These attempts show that the controlled runner does not eliminate it. An additional experiment reading identity headers without React memoization also timed out after 348 checks; that auth-helper change was reverted. No request-timeout retry, extended normal timeout or skipped assertion was added to the full suite. A complete current full-suite pass remains outstanding.

After reverting that experiment, the final application was rebuilt. The targeted run executes the unchanged catalog/streaming and profile/settings sections of `verify-streaming.py` up to its staff-appointment stage, plus the served-player source equality check. It uses the same local startup and fixture teardown. Its 224-check result is explicitly a subset, not a full-suite pass. No production fixture or simulated identity request was used.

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
