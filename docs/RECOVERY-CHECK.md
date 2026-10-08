# Check a downloaded backup

Use this kit before relying on a downloaded backup or preparing a separate
recovery exercise. It works offline, reads your exports/files, and rehearses the
database records in a new temporary SQLite database that is removed afterwards.
It has no live destination, login, network call or production import option.

The kit needs **Python 3.10 or newer on Linux or macOS**. It uses the Python
standard library; no package installation is needed. On Windows, use a Linux
environment such as WSL and keep the files in that environment. Protect full
exports and downloaded files because they contain private account, support,
financial or licensed-media data.

## Prepare your files

1. In Studio, open **Website & backups** and download a **full account backup**.
   Confirm the existing private-data checkbox. The JSON contains fourteen
   datasets, including financial records and ready saved-copy metadata.
2. Download every ready media file from **Media backup list**. Download every
   ready saved catalog copy from **Saved catalog copies** as well. Put these
   downloads together in one folder, outside the kit. Keep their original
   download names. Browser suffixes such as `(1)` need explicit mapping below.
3. Download and extract **Recovery check kit** from the Owner's recovery-check
   page. Keep its scripts, migration files and metadata together. Use the kit
   with the current migrations. Version-3 exports also preserve each purchased
   membership duration. Exact version-1/2 financial records use the known
   twelve-month migration default; they do not acquire monthly entitlements.
   Version-2/3 exports preserve upload fingerprints. The exact earlier version-1
   field set uses an explicit empty integrity default and cannot prove original
   media bytes. Other missing
   tables/columns are refused rather than silently dropped.
4. Make a second copy of the source/export/files in an independent secure
   location. Running a check does not create that independent backup.

## Run the complete offline check

From the extracted `ahsan-stream-recovery-kit` folder, run:

```bash
python3 scripts/verify-recovery.py \
  --backup /absolute/path/ahsan-stream-full.json \
  --files-dir /absolute/path/downloaded-files \
  --report /absolute/path/new-recovery-report.json
```

The report filename must be new; the tool never overwrites an existing file.
Files are hashed in 1 MiB reads, so a large video is not read into one large
memory buffer. No video is duplicated in the temporary directory. The source
backup/files are not written to. The report is created with owner-only file
permissions; the temporary database folder is private and removed on ordinary
success, failure or handled interruption. A forced OS/process kill can bypass
cleanup; remove any remaining private `ahsan-stream-recovery-check-*` folder
from the system temporary directory before handing the machine over.

| Exit/result | Meaning | Next step |
| --- | --- | --- |
| `0` / `passed` | Full-record rehearsal and every required recorded file fingerprint matched | Keep the dated report; continue actual hosting/identity/playback acceptance |
| `2` / `partial` | Catalog/records-only checks, or media without recorded fingerprints | Supply full records/files; compare older media with trusted originals |
| `1` / `failed` | Bad format/schema, broken records or missing/changed files | Read the report's issue code/table/one-based row; fix the backup package and rerun |
| `130` / `failed` | Handled interruption | Keep a stable copy and run again using a new report filename |

The JSON report records export/migration hashes, complete table counts and
restored-row fingerprints, SQLite integrity/declared-relation results, file
counts/local SHA-256 values, matched upload-fingerprint and unverified-media counts, and failures. It does not include emails, account
IDs, movie names, support messages, rights notes, payment references, local
paths or storage keys. Hashes and backup dates still deserve private handling.
At most 100 detailed issues are listed; `issueCount` retains the full count.
An issue's row refers to its order in the original exported table array.

## Renamed downloads

If files were deliberately renamed or placed in subfolders, create a JSON map
using the original IDs in the export. The file values are relative to
`--files-dir`; they cannot escape that folder or follow symbolic links.

```json
{
  "format": "ahsan-stream-recovery-files",
  "version": 1,
  "objects": [
    {"kind": "asset", "id": "original-asset-id", "file": "movies/my-copy.mp4"},
    {"kind": "catalog-copy", "id": "original-copy-id", "file": "copies/catalog.json"}
  ]
}
```

Pass `--file-map /absolute/path/file-map.json` alongside `--files-dir`.
Unmapped objects use their original download names. Duplicate/unknown mappings,
absolute paths, `..`, symbolic links, nonregular files and two objects selecting
the same download are refused. Keep separate copies when two original objects
had identical bytes. Files not mentioned by this backup are not read/deleted.

For record diagnosis only, use `--records-only` instead of file options.
Even a good full export returns `partial` / exit `2` in this mode. A catalog
export also remains partial because it excludes private account/financial data.

## What passing does and does not establish

The current source migrations run in an empty temporary database. All declared
datasets/columns and their types are required; row limits, uniqueness, foreign
keys, exact restored values, file-type references, completed-object states and
basic account/payment consistency are checked. Upload credentials and temporary
recovery previews stay excluded. The current schema also creates an empty
`client_sessions` table: connected-app credentials are never exported or restored.
The kit refuses credential state in the recovery destination, and its passing
report records `connectedAppCredentialsExcluded: true`. Reconnect each app from
the verified website account after recovery. A saved catalog copy must match its recorded
size, SHA-256, catalog scope and title/episode counts.

**New completed uploads preserve server-computed SHA-256 fingerprints for each
8 MiB upload chunk, including the exact final partial chunk.** Version-2/3 exports
include a separate integrity record without multipart IDs or etags. The kit
compares every downloaded byte with these fingerprints using bounded reads.
Wrong bytes, including same-sized changes and swapped chunks, fail with
`media_checksum`. Fingerprints do not require another full-file read at upload
completion and are not a claimed single whole-file SHA-256.

Older uploads, earlier resumable uploads missing any original chunk hash, and
version-1 exports have no complete fingerprint coverage. Their known-empty
integrity record remains `{}`. The kit counts these as `unverifiedMedia`, adds
`media_fingerprints_missing` and returns `partial` / exit `2`, even when every
size/local hash check passes. A fingerprint generated from a later download
cannot retroactively prove the originally accepted bytes. Keep trusted originals
or hashes separately and verify playback. Malformed/incomplete integrity records
are refused; they are never silently treated as a verified file.

Protect the source export as well as its downloads: somebody who can alter both
bytes and fingerprints can defeat this comparison. Fingerprints are not a signed
certificate, codec check, malware scanner, DRM or proof of content rights. The
kit does not fetch external links, copy files into R2, exercise D1-specific API
behavior or import accounts into the live Site.

Preserved Site-scoped identities, Owner mapping and financial records are
rehearsed unchanged. They must be mapped deliberately for another identity or
merchant environment. Runtime secrets, native audience/domain, provider
delivery and incomplete uploads are outside the export. Check new hosted
accounts, permissions/revocation/suspension, sample/private playback, payment
events and real devices on isolated hosting before cutover. Record the actual
source/export/files, results, operators, cutover and rollback procedure.

A passing offline report is useful recovery evidence. It does not close the
four launch milestones or certify that the entire website is ready.
