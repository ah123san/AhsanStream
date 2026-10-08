"""Child fixture verifier; called only by verify-recovery-kit.mjs."""
import copy
import hashlib
import importlib
import io
import json
import os
from pathlib import Path
import shutil
import sqlite3
import stat
import subprocess
import sys
import tempfile
import zipfile

sys.dont_write_bytecode = True
if len(sys.argv) != 1:
    raise SystemExit("This verifier accepts no inputs.")
fixture = Path(os.environ.get("AHSAN_RECOVERY_FIXTURE_ROOT", "")).resolve()
if fixture.parent != Path(tempfile.gettempdir()).resolve() or not fixture.name.startswith("ahsan-stream-recovery-kit-fixture-"):
    raise SystemExit("Only a fresh recovery-kit fixture is accepted.")
marker = json.loads((fixture / "fixture-marker.json").read_text())
assert marker["format"] == "ahsan-stream-recovery-kit-fixture" and marker["version"] == 1
original = json.loads((fixture / "full.json").read_text())
private_temporary = fixture / "private-temp"
private_temporary.mkdir(mode=0o700)
unpacked = fixture / "unpacked"
unpacked.mkdir()
checks = 0


def same(actual, expected, message):
    global checks
    assert actual == expected, message + ": " + repr(actual)[:300]
    checks += 1


def check(value, message):
    global checks
    assert value, message
    checks += 1


with zipfile.ZipFile(fixture / "kit.zip") as archive:
    same(archive.testzip(), None, "Actual downloaded ZIP CRCs verify")
    names = archive.namelist()
    same(len(names), len(set(names)), "ZIP has no duplicate entries")
    for name in names:
        check(name.startswith("ahsan-stream-recovery-kit/") and ".." not in Path(name).parts and not Path(name).is_absolute(), "Kit has only its fixed relative source paths")
        check(archive.getinfo(name).file_size <= 1024 * 1024, "Every kit entry is bounded")
    archive.extractall(unpacked)
kit = unpacked / "ahsan-stream-recovery-kit"
entry = kit / "scripts/verify-recovery.py"
manifest = json.loads((kit / "recovery-kit.json").read_text())
same(manifest["format"], "ahsan-stream-recovery-kit", "Portable kit has versioned metadata")
for record in manifest["files"]:
    contents = (kit / record["path"]).read_bytes()
    same(hashlib.sha256(contents).hexdigest(), record["sha256"], "Kit component matches its checksum")
    same(len(contents), record["bytes"], "Kit component matches its byte size")
    source = Path.cwd() / ("docs/RECOVERY-CHECK.md" if record["path"] == "README.md" else record["path"])
    same(contents, source.read_bytes(), "Actual downloaded kit matches current source")
check(not any(text in (kit / "README.md").read_text() for text in ("PRIVATE-PAYMENT-REFERENCE", "PRIVATE-UPLOAD-CREDENTIAL")), "Source-only instructions have no fixture data")

run_number = 0
environment = {**os.environ, "TMPDIR": str(private_temporary), "PYTHONDONTWRITEBYTECODE": "1"}
for proxy in ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "http_proxy", "https_proxy", "all_proxy"):
    environment.pop(proxy, None)


def run(snapshot=None, *, options=None, raw=None, expected=0, report_path=None):
    global run_number
    run_number += 1
    backup = fixture / ("case-" + str(run_number) + ".json")
    backup.write_bytes(raw if raw is not None else json.dumps(original if snapshot is None else snapshot, ensure_ascii=True).encode())
    report_path = report_path or fixture / ("report-" + str(run_number) + ".json")
    old_report = report_path.read_bytes() if report_path.exists() else None
    command = [sys.executable, "-B", str(entry), "--backup", str(backup), "--report", str(report_path)]
    command += options if options is not None else ["--files-dir", str(fixture / "downloads")]
    before = hashlib.sha256(backup.read_bytes()).hexdigest()
    result = subprocess.run(command, cwd=fixture, env=environment, capture_output=True, timeout=25)
    same(result.returncode, expected, "Offline command exit code")
    check(b"Traceback" not in result.stderr and len(result.stdout) < 4096 and len(result.stderr) < 4096, "Failures are bounded and do not expose a traceback")
    same(hashlib.sha256(backup.read_bytes()).hexdigest(), before, "Input export remains unchanged")
    same(list(private_temporary.iterdir()), [], "Temporary database is removed")
    if old_report is not None:
        same(report_path.read_bytes(), old_report, "A pre-existing report was preserved")
        return {"status": "refused"}
    data = json.loads(report_path.read_text())
    same(stat.S_IMODE(report_path.stat().st_mode), 0o600, "Report is owner-readable/writable only")
    check(data["completedAt"] and data["status"] != "running", "Report reaches a terminal result")
    for private in ("kit-private-viewer@example.test", "kit-fixture-owner", "PRIVATE-TITLE", "PRIVATE-DESCRIPTION", "PRIVATE-RIGHTS-NOTE", "PRIVATE-SUPPORT-TEXT", "PRIVATE-PAYMENT-REFERENCE", "PRIVATE-PROVIDER-EVENT", "PRIVATE-UPLOAD-CREDENTIAL", "PRIVATE-PART-CREDENTIAL", str(fixture)):
        check(private not in report_path.read_text(), "Report excludes private contents and paths")
    return data


def failure(snapshot=None, code=None, *, options=None, raw=None):
    data = run(snapshot, options=options, raw=raw, expected=1)
    same(data["status"], "failed", "Bad input has a failed result")
    if code:
        check(any(item["code"] == code for item in data["issues"]), "Failure records the relevant issue code")
    return data


complete = run()
same(complete["status"], "passed", "Actual full export plus files passes")
same(complete["database"]["totalRecords"], sum(len(rows) for rows in original["tables"].values()), "All exported rows are accounted for")
same(len(complete["database"]["tables"]), 14, "All fourteen datasets are rehearsed")
same(complete["files"]["checked"], 4, "Three media files and one catalog copy checked")
same(len(complete["migrations"]), 11, "Immutable migration history and appended viewer-session schema exercised")
same(complete["database"]["exactRows"], "passed", "Exact values survived restore")
same(complete["database"]["foreignKeys"], "passed", "Declared relations verified")
same(complete["database"]["temporaryStateExcluded"], True, "No upload credentials or previews recreated")
same(complete["database"]["connectedAppCredentialsExcluded"], True, "Connected-app credentials require fresh authorization after recovery")
same(sum(item["matchedRecordedSha256"] for item in complete["files"]["objects"]), 1, "Only the saved copy has an original recorded file hash")
same(complete["files"]["matchedMediaFingerprints"], 3, "Every fixture media file matches its recorded upload fingerprints")
same(complete["files"]["unverifiedMedia"], 0, "A full passing result has no unverified media")

partial = run(options=["--records-only"], expected=2)
same(partial["status"], "partial", "Full records-only check remains partial")
same(partial["files"]["status"], "not_checked", "Records-only does not imply files verified")
catalog = copy.deepcopy(original)
catalog["scope"] = "catalog"
catalog["savedCatalogCopiesIncluded"] = False
catalog["tables"] = {name: catalog["tables"][name] for name in ("titles", "episodes", "assets", "settings")}
partial = run(catalog, expected=2)
same(partial["status"], "partial", "Catalog export stays partial despite matching files")
same(len(partial["database"]["tables"]), 4, "Catalog excludes private datasets")
same(partial["files"]["checked"], 3, "Only declared catalog media files checked")
failure(code="files_required", options=[])

for table in original["tables"]:
    changed = copy.deepcopy(original)
    changed["tables"].pop(table)
    failure(changed, "backup_tables")
changed = copy.deepcopy(original)
changed["tables"]["catalog_recoveries"] = []
failure(changed, "backup_tables")
changed = copy.deepcopy(original)
changed["tables"]["client_sessions"] = [{"token_hash": "PRIVATE-APP-CREDENTIAL"}]
failure(changed, "backup_tables")
changed = copy.deepcopy(original)
changed["tables"]["assets; DROP TABLE titles"] = []
failure(changed, "backup_tables")

for change, code in (({"version": True}, "backup_version"), ({"version": 4}, "backup_version"), ({"scope": "accounts"}, "backup_scope"), ({"exportedAt": "2026-99-99T99:99:99.999Z"}, "backup_date"), ({"mediaIncluded": True}, "backup_exclusions"), ({"savedCatalogCopiesIncluded": False}, "backup_exclusions")):
    changed = copy.deepcopy(original)
    changed.update(change)
    failure(changed, code)
for raw, code in ((b'{"format":"one","format":"two"}', "duplicate_json_key"), (b'{"value":NaN}', "invalid_json_number"), (b'{"value":Infinity}', "invalid_json_number"), (b"\xff\xfe", "invalid_utf8"), (b'{"tables":', "invalid_json")):
    failure(raw=raw, code=code)
failure(raw=b" " * (25 * 1024 * 1024 + 1), code="input_too_large")

for table, field, value in (("titles", "year", "2026"), ("titles", "year", True), ("titles", "year", 2**53), ("titles", "description", None), ("assets", "size", 52.5), ("support_messages", "staff", 2)):
    changed = copy.deepcopy(original)
    changed["tables"][table][0][field] = value
    failure(changed, "record_semantics" if table == "support_messages" else "record_value")
changed = copy.deepcopy(original)
changed["tables"]["assets"][0]["upload_id"] = "PRIVATE-UPLOAD-CREDENTIAL"
failure(changed, "record_columns")
changed = copy.deepcopy(original)
changed["tables"]["titles"][0].pop("rights_notes")
failure(changed, "record_columns")
changed = copy.deepcopy(original)
changed["tables"]["assets"][0]["status"] = "uploading"
failure(changed, "record_temporary")

for table in ("titles", "episodes", "billing_orders", "billing_events", "library_items", "watch_progress", "members", "support_messages"):
    changed = copy.deepcopy(original)
    changed["tables"][table].append(copy.deepcopy(changed["tables"][table][0]))
    data = failure(changed, "database_constraint")
    same(data["database"]["status"], "failed", "Constraint rejection never marks database passed")
for table, field, value, code in (("episodes", "title_id", "absent-parent", "database_constraint"), ("titles", "video_asset", "absent-file", "database_constraint"), ("support_messages", "ticket_id", "absent-ticket", "database_constraint"), ("billing_events", "order_id", "absent-order", "database_constraint"), ("billing_events", "environment", "sandbox", "record_semantics"), ("billing_orders", "period_end", 1, "record_semantics"), ("members", "role", "owner", "record_semantics"), ("episodes", "season", 0, "record_semantics"), ("titles", "video_asset", original["tables"]["titles"][0]["poster_asset"], "asset_kind")):
    changed = copy.deepcopy(original)
    changed["tables"][table][0][field] = value
    failure(changed, code)
changed = copy.deepcopy(original)
next(record for record in changed["tables"]["settings"] if record["key"] == "owner_user_id")["value"] = "missing-owner"
failure(changed, "owner_mapping")
changed = copy.deepcopy(original)
changed["tables"]["catalog_backups"][0]["object_key"] = changed["tables"]["assets"][0]["object_key"]
failure(changed, "object_key_collision")
changed = copy.deepcopy(original)
for index in range(150):
    record = copy.deepcopy(changed["tables"]["assets"][0])
    record.update({"id": "missing-file-" + str(index), "object_key": "missing-object-" + str(index), "name": "Missing.jpg"})
    changed["tables"]["assets"].append(record)
many_missing = failure(changed, "file_unavailable")
same(many_missing["issueCount"], 150, "All missing-file failures are counted")
same(len(many_missing["issues"]), 100, "Detailed issues stay bounded")
same(many_missing["files"]["checked"], 4, "Available original files still verify after other files are missing")
changed = copy.deepcopy(original)
changed["tables"]["settings"] = [{"key": "row-" + str(index), "value": "value"} for index in range(10001)]
failure(changed, "table_limit")

source_files = fixture / "downloads"
altered = fixture / "altered-files"
shutil.copytree(source_files, altered)
video = next(item for item in marker["assets"] if item["kind"] == "video")
poster = next(item for item in marker["assets"] if item["kind"] == "poster")
video_path = altered / video["filename"]
bytes_before = video_path.read_bytes()
video_path.unlink()
failure(code="file_unavailable", options=["--files-dir", str(altered)])
video_path.write_bytes(bytes_before[:-1])
failure(code="file_size", options=["--files-dir", str(altered)])
video_path.write_bytes(bytes([bytes_before[0] ^ 1]) + bytes_before[1:])
same_size = failure(code="media_checksum", options=["--files-dir", str(altered)])
same(same_size["status"], "failed", "Same-size media corruption fails against recorded upload fingerprints")
video_row = next(index for index, record in enumerate(original["tables"]["assets"], 1) if record["id"] == video["id"])
video_hash = lambda result: next(item["localSha256"] for item in result["files"]["objects"] if item["kind"] == "asset" and item["row"] == video_row)
legacy = copy.deepcopy(original)
legacy["version"] = 1
for record in legacy["tables"]["assets"]:
    record.pop("integrity")
for record in legacy["tables"]["billing_orders"]:
    record.pop("period_months")
legacy_same_size = run(legacy, options=["--files-dir", str(altered)], expected=2)
same(legacy_same_size["status"], "partial", "An old export with no fingerprints never reports full integrity success")
same(legacy_same_size["files"]["unverifiedMedia"], 3, "Every unverified legacy file is counted")
check(any(issue["code"] == "media_fingerprints_missing" for issue in legacy_same_size["issues"]), "Legacy result explains missing fingerprints")
check(video_hash(legacy_same_size) != video_hash(complete), "Local hashes record the changed legacy bytes without claiming original-byte verification")
check(any("no original file hashes" in limit for limit in legacy_same_size["limitations"]), "Legacy hash limitation remains explicit")
video_path.write_bytes(bytes_before)
legacy_result = run(legacy, expected=2)
same(legacy_result["database"]["status"], "passed", "Exact old records restore with the explicit unknown-integrity default")
same(legacy_result["backup"]["version"], 1, "Legacy backup version remains visible")
previous = copy.deepcopy(original)
previous["version"] = 2
for record in previous["tables"]["billing_orders"]:
    record.pop("period_months")
previous_result = run(previous)
same(previous_result["database"]["exactRows"], "passed", "Exact version-two records restore with the explicit annual-duration default")
same(previous_result["backup"]["version"], 2, "Version-two provenance remains visible")
changed = copy.deepcopy(original)
changed["tables"]["billing_orders"][0].pop("period_months")
failure(changed, "record_columns")
changed = copy.deepcopy(original)
changed["tables"]["billing_orders"][0]["period_months"] = 3
failure(changed, "record_semantics")
changed = copy.deepcopy(original)
changed["tables"]["billing_orders"][0].update({"currency": "USD", "amount_minor": 100, "period_months": 1})
same(run(changed)["database"]["exactRows"], "passed", "A version-three dollar month keeps its exact quote and duration")
changed["tables"]["billing_orders"][0]["currency"] = "EUR"
failure(changed, "record_semantics")
changed = copy.deepcopy(original)
changed["tables"]["assets"][0]["integrity"] = "{}"
unknown = run(changed, expected=2)
same(unknown["files"]["unverifiedMedia"], 1, "A missing fingerprint makes a new full export explicitly partial")
for integrity in ("{", "[]", '{"version":1,"version":1}', json.dumps({"version": 1, "algorithm": "sha256-chunks", "chunkSize": 1, "size": 1, "chunks": []}), "x" * 10001):
    changed = copy.deepcopy(original)
    changed["tables"]["assets"][0]["integrity"] = integrity
    code = "invalid_json" if integrity == "{" else "duplicate_json_key" if "version\":1,\"version" in integrity else "media_integrity"
    failure(changed, code)
copy_path = altered / marker["copyName"]
copy_bytes = copy_path.read_bytes()
copy_path.write_bytes(bytes([copy_bytes[0] ^ 1]) + copy_bytes[1:])
failure(code="copy_checksum", options=["--files-dir", str(altered)])
copy_path.write_bytes(copy_bytes)
changed = copy.deepcopy(original)
changed["tables"]["catalog_backups"][0]["title_count"] += 1
failure(changed, "copy_counts", options=["--files-dir", str(altered)])

video_path.unlink()
video_path.symlink_to(source_files / video["filename"])
failure(code="file_unavailable", options=["--files-dir", str(altered)])
video_path.unlink()
os.mkfifo(video_path)
failure(code="file_not_regular", options=["--files-dir", str(altered)])
video_path.unlink()
video_path.write_bytes(bytes_before)

mapping_path = fixture / "file-map.json"
mapped_directory = fixture / "mapped-files"
shutil.copytree(source_files, mapped_directory)
(mapped_directory / "movies").mkdir()
(mapped_directory / video["filename"]).rename(mapped_directory / "movies/renamed.mp4")
file_map = {"format": "ahsan-stream-recovery-files", "version": 1, "objects": [{"kind": "asset", "id": video["id"], "file": "movies/renamed.mp4"}]}
mapping_path.write_text(json.dumps(file_map))
map_options = ["--files-dir", str(mapped_directory), "--file-map", str(mapping_path)]
same(run(options=map_options)["status"], "passed", "Explicit contained subfolder mapping works")
for name in ("../outside.mp4", "/outside.mp4", "movies/../../outside.mp4", "movies\\outside.mp4", "C:/outside.mp4", "./movies/renamed.mp4", "movies//renamed.mp4"):
    changed = copy.deepcopy(file_map)
    changed["objects"][0]["file"] = name
    mapping_path.write_text(json.dumps(changed))
    failure(code="unsafe_file_path", options=map_options)
for entries in ([file_map["objects"][0], file_map["objects"][0]], [{"kind": "asset", "id": "missing-asset", "file": "movies/renamed.mp4"}]):
    changed = copy.deepcopy(file_map)
    changed["objects"] = entries
    mapping_path.write_text(json.dumps(changed))
    failure(code="file_map_identity", options=map_options)
outside_directory = fixture / "outside-files"
outside_directory.mkdir()
shutil.copy(source_files / video["filename"], outside_directory / "file.mp4")
(mapped_directory / "link").symlink_to(outside_directory, target_is_directory=True)
changed = copy.deepcopy(file_map)
changed["objects"][0]["file"] = "link/file.mp4"
mapping_path.write_text(json.dumps(changed))
failure(code="file_unavailable", options=map_options)
changed["objects"][0]["file"] = poster["filename"]
changed["objects"].append({"kind": "asset", "id": poster["id"], "file": poster["filename"]})
mapping_path.write_text(json.dumps(changed))
failure(code="file_mapping_collision", options=map_options)

original_report = fixture / "existing-report.json"
original_report.write_text('{"private":"keep"}')
run(report_path=original_report, expected=1)
same(original_report.read_text(), '{"private":"keep"}', "Existing report is never overwritten")

empty = copy.deepcopy(original)
empty["tables"] = {table: [] for table in original["tables"]}
same(run(empty, options=[])["status"], "passed", "An empty full export still verifies without invented files")

# Exercise transaction rollback and insertion order directly, on a new local DB.
sys.path.insert(0, str(kit / "scripts"))
records = importlib.import_module("recovery_check.records")
reports = importlib.import_module("recovery_check.report")
files = importlib.import_module("recovery_check.files")
with sqlite3.connect(fixture / "rollback.sqlite") as connection:
    report = reports.Report()
    records.migrate(connection, kit, report)
    changed = copy.deepcopy(original)
    changed["tables"]["billing_events"][0]["order_id"] = "absent-order"
    names = records.validate_records(connection, changed, records.TABLES)
    try:
        records.restore(connection, changed, records.TABLES, names, report)
        raise AssertionError("Broken relation should fail")
    except reports.CheckFailure:
        checks += 1
    for table in records.TABLES:
        same(connection.execute('SELECT COUNT(*) FROM "' + table + '"').fetchone()[0], 0, "A failed transaction restores no partial rows")
    report = reports.Report()
    names = records.validate_records(connection, original, records.TABLES)
    records.restore(connection, original, records.TABLES, names, report)
    same([row[0] for row in connection.execute("SELECT message FROM support_messages ORDER BY created_at,rowid")], [row["message"] for row in original["tables"]["support_messages"]], "Same-second support reply order survives restore")
    for table in records.TABLES:
        same(connection.execute('SELECT COUNT(*) FROM "' + table + '"').fetchone()[0], len(original["tables"][table]), "Successful rehearsal preserves every table's row count")
    same(connection.execute("SELECT COUNT(*) FROM client_sessions").fetchone()[0], 0, "Actual restored database has no native access credentials")
    try:
        records.migrate(connection, kit, reports.Report())
        raise AssertionError("Nonempty destination should fail")
    except reports.CheckFailure as error:
        same(error.code, "destination_not_empty", "Importer refuses an existing database")

with sqlite3.connect(fixture / "credential-refusal.sqlite") as connection:
    report = reports.Report()
    records.migrate(connection, kit, report)
    connection.execute("INSERT INTO client_sessions (id,user_id,email,name,label,challenge,code_hash,token_hash,created_at,activated_at,expires_at,revoked_at,last_seen_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)", ("fixture-session", "fixture-user", "fixture@example.test", "Fixture", "Fixture", "", "", "PRIVATE-APP-CREDENTIAL", 1, 1, 2, 0, 1))
    connection.commit()
    names = records.validate_records(connection, original, records.TABLES)
    try:
        records.restore(connection, original, records.TABLES, names, report)
        raise AssertionError("An existing access credential must block a clean recovery")
    except reports.CheckFailure as error:
        same(error.code, "database_credentials", "Credential contamination refuses recovery")
    same(connection.execute("SELECT COUNT(*) FROM members").fetchone()[0], 0, "Credential refusal rolls back imported account records")
    same(connection.execute("SELECT token_hash FROM client_sessions").fetchone()[0], "PRIVATE-APP-CREDENTIAL", "Refusal preserves pre-existing data instead of silently deleting access state")

# Whole-file hashing is bounded even for a multi-block local video.
class BoundedRead(io.BytesIO):
    def __init__(self, raw, descriptor):
        super().__init__(raw)
        self.descriptor = descriptor
    def fileno(self):
        return self.descriptor
    def read(self, amount=-1):
        check(0 < amount <= 1024 * 1024, "Hashing never requests the whole large video")
        return super().read(amount)

large = fixture / "large-video.mp4"
block = bytes(range(256)) * 4096
with large.open("wb") as target:
    for _ in range(4):
        target.write(block)
with large.open("rb") as source:
    same(files.file_fingerprint(BoundedRead(block * 4, source.fileno()), len(block) * 4), hashlib.sha256(block * 4).hexdigest(), "Multi-block hash matches the exact bytes")

# Recorded upload fingerprints cover every boundary without large reads.
chunk_size = 8 * 1024 * 1024
multi_bytes = block * 8 + b"final partial chunk"
multi = fixture / "fingerprinted-video.mp4"
multi.write_bytes(multi_bytes)
integrity = {"version": 1, "algorithm": "sha256-chunks", "chunkSize": chunk_size, "size": len(multi_bytes), "chunks": [hashlib.sha256(multi_bytes[index:index + chunk_size]).hexdigest() for index in range(0, len(multi_bytes), chunk_size)]}
with multi.open("rb") as source:
    same(files.file_fingerprint(BoundedRead(multi_bytes, source.fileno()), len(multi_bytes), integrity), hashlib.sha256(multi_bytes).hexdigest(), "Exact multi-chunk bytes match their original fingerprints")
for offset in (0, chunk_size - 1, chunk_size, len(multi_bytes) - 1):
    damaged = bytearray(multi_bytes)
    damaged[offset] ^= 1
    multi.write_bytes(damaged)
    with multi.open("rb") as source:
        try:
            files.file_fingerprint(BoundedRead(damaged, source.fileno()), len(damaged), integrity)
            raise AssertionError("Same-size chunk corruption should fail")
        except reports.CheckFailure as error:
            same(error.code, "media_checksum", "First, boundary and final bytes are checked against original fingerprints")
multi.write_bytes(multi_bytes)
changed = copy.deepcopy(integrity)
changed["chunks"].reverse()
with multi.open("rb") as source:
    try:
        files.file_fingerprint(BoundedRead(multi_bytes, source.fileno()), len(multi_bytes), changed)
        raise AssertionError("Reordered fingerprints should fail")
    except reports.CheckFailure as error:
        same(error.code, "media_checksum", "Fingerprint order is part of the original byte proof")

tampered = kit / "README.md"
before = tampered.read_bytes()
tampered.write_bytes(before + b"\nchanged")
failure(code="kit_checksum")
tampered.write_bytes(before)
original_sql = kit / "drizzle" / (complete["migrations"][0]["tag"] + ".sql")
sql_bytes = original_sql.read_bytes()
original_sql.unlink()
original_sql.symlink_to(Path.cwd() / "drizzle" / original_sql.name)
failure(code="kit_checksum")
original_sql.unlink()
original_sql.write_bytes(sql_bytes)

same(run()["status"], "passed", "The unchanged complete kit still works after all failure cases")
print("OFFLINE CHECKS: " + str(checks))
