# Portable handover and delivery acceptance

Source is maintained in the owner's private `ah123san/AhsanStream` repository. Do not place operational database captures, uploaded media, credentials or native binaries in that source repository. The owner's explicitly selected personal Drive is the private handover destination. A new ChatGPT account needs its own authorized GitHub/Site access; possession of a ZIP does not transfer hosted identity or ownership.

## Produce a complete checkpoint

1. Finish a bounded compatible change and its focused checks. Update the central SemVer/counters only for a meaningful source release, preserving the append-only history. Build and run the full release verifier on one immutable build.
2. Push the verified source through a branch/PR, verify the final main commit and CI receipts, and build native artifacts from that exact commit. An old binary keeps its actual old version; never rename it as current. Preserve successful and failed packaging reports. Distinguish exports, preview binaries and real-device acceptance.
3. Save/deploy the matching Site archive while preserving its audience. Record the exact source commit, saved-version/deployment IDs and status. Do not export bypass tokens or runtime credentials.
4. Capture the live application's D1 tables read-only, following only returned pagination offsets. Reject truncated cells or omitted rows. Record capture times and the non-atomic boundary. Apply all migrations to an isolated temporary SQLite database, insert captured values with parameterized statements, compare every cell/type and foreign-key/integrity results, then separately restore the SQL dump and compare again. Never restore into production as a handover test.
5. Inventory registered media. A database export is not a copy of external video URLs or unlisted cloud objects. Record any storage/identity/provider limitations explicitly and retain required service/restore instructions.
6. Preserve the preceding full package and every available prior binary. Put overwritten source/history/documentation bytes into a named baseline snapshot. Include current tracked source, a verified full Git bundle, safe configuration templates, migrations, current available builds, deployment archive, verification receipts and the private data capture. Scan for secrets before packaging.
7. Generate a per-file path/byte/SHA-256 manifest. Verify that every current source file equals the final Git tree and that every preceding payload file survives at its original or documented baseline path. Execute the offline transfer helper against fresh nonexisting directories; reject changed files, path traversal, overwrites and missing Git history.
8. Deliver four files: full project ZIP, SHA-256 checksum, transfer guide and resume text. Additional evidence belongs inside the full project ZIP. Stream-read all archive entries, checking CRC/hash and the expected four outer entries. Report measured compressed bytes and extracted payload bytes separately.

## Do not leave another partial delivery

If delivery needs split parts, create the expected-part manifest and join/verify helpers **before** the first upload. Keep an upload receipt after every confirmed part and reconcile it against the destination before resuming. Check part byte counts and SHA-256 values, then verify the joined archive hash and exact expected file inventory. Upload instructions/helpers early. A folder containing only some parts is **incomplete**, regardless of whether the source build passed.

Prefer a complete single-file download when the connected destination supports it. Stronger compression can make a complete package smaller; report the original payload inventory and hashes instead of padding it. Never imply that a smaller source-only ZIP includes missing data or binaries. Do not delete an older complete backup until its complete successor is independently verified.

After delivery, provide the live URL, private GitHub main SHA/CI/release state, personal Drive download link, archive integrity status and a full ready-to-copy Roman Urdu continuation message inline. Include precise remaining launch gates and next actions; do not use test counts or archive size as a completion percentage.
