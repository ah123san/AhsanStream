from __future__ import annotations

import argparse
from contextlib import closing
import json
import os
from pathlib import Path
import signal
import sqlite3
import sys
import tempfile

from .files import Folder, file_fingerprint, inspect_files, relative_parts
from .records import read_json, validate_envelope, migrate, validate_records, restore
from .report import CheckFailure, Report


def verify_kit(root):
    filename = root / "recovery-kit.json"
    if not filename.exists():
        return  # The checked-out source has no generated bundle metadata.
    manifest, _, _ = read_json(filename, 128 * 1024)
    if not isinstance(manifest, dict) or set(manifest) != {"format", "version", "files"} or manifest.get("format") != "ahsan-stream-recovery-kit" or type(manifest.get("version")) is not int or manifest.get("version") != 1 or not isinstance(manifest.get("files"), list) or not manifest["files"] or len(manifest["files"]) > 250:
        raise CheckFailure("kit_manifest", "The recovery kit metadata is invalid. Download a fresh kit.")
    seen, folder = set(), Folder(root)
    try:
        for record in manifest["files"]:
            if not isinstance(record, dict) or set(record) != {"path", "bytes", "sha256"} or not isinstance(record["path"], str):
                raise CheckFailure("kit_manifest", "The recovery kit file list is invalid.")
            relative_parts(record["path"])
            if record["path"] in seen or type(record["bytes"]) is not int or not 0 <= record["bytes"] <= 1024 * 1024:
                raise CheckFailure("kit_manifest", "The recovery kit file list is invalid.")
            seen.add(record["path"])
            try:
                with folder.open(record["path"]) as source:
                    if file_fingerprint(source, record["bytes"]) != record["sha256"]:
                        raise CheckFailure("kit_checksum", "A recovery-kit file is missing or modified. Download a fresh kit.")
            except (OSError, CheckFailure) as error:
                raise CheckFailure("kit_checksum", "A recovery-kit file is missing or modified. Download a fresh kit.") from error
    finally:
        folder.close()
    journal, _, _ = read_json(root / "drizzle/meta/_journal.json", 128 * 1024)
    if not isinstance(journal, dict) or not isinstance(journal.get("entries"), list):
        raise CheckFailure("kit_manifest", "The recovery kit migration list is invalid.")
    expected = {"README.md", "drizzle/meta/_journal.json", "scripts/verify-recovery.py"}
    expected.update("scripts/recovery_check/" + name + ".py" for name in ("__init__", "cli", "files", "integrity", "records", "report"))
    for entry in journal["entries"]:
        if not isinstance(entry, dict) or not isinstance(entry.get("tag"), str):
            raise CheckFailure("kit_manifest", "The recovery kit migration list is invalid.")
        expected.add("drizzle/" + entry["tag"] + ".sql")
    if seen != expected:
        raise CheckFailure("kit_manifest", "The recovery kit file list is incomplete or contains unsupported files. Download a fresh kit.")


def main(argv=None):
    parser = argparse.ArgumentParser(description="Check an Ahsan Stream export and downloaded files offline. Restore records only into temporary SQLite; never into the live Site.")
    parser.add_argument("--backup", required=True, help="Current catalog/full JSON database export, up to 25 MiB")
    parser.add_argument("--files-dir", help="Folder containing separately downloaded media and saved catalog copies")
    parser.add_argument("--file-map", help="Optional JSON map for renamed downloads inside --files-dir")
    parser.add_argument("--records-only", action="store_true", help="Check only database records; result stays partial even when they pass")
    parser.add_argument("--report", required=True, help="New JSON report filename; it will never overwrite an existing file")
    args = parser.parse_args(argv)
    if args.records_only and (args.files_dir or args.file_map):
        parser.error("--records-only cannot be combined with file options")
    if args.file_map and not args.files_dir:
        parser.error("--file-map requires --files-dir")
    report = Report()
    # Claim the output before processing private data or creating any database.
    try:
        descriptor = os.open(args.report, os.O_WRONLY | os.O_CREAT | os.O_EXCL | getattr(os, "O_NOFOLLOW", 0), 0o600)
    except OSError:
        print("CHECK FAILED: Choose a new report filename in an existing writable folder. No existing file was overwritten.", file=sys.stderr)
        return 1
    previous_signal = signal.getsignal(signal.SIGTERM)
    def interrupted(*_):
        raise KeyboardInterrupt()
    signal.signal(signal.SIGTERM, interrupted)
    exit_code = 1
    try:
        root = Path(__file__).resolve().parents[2]
        verify_kit(root)
        snapshot, checksum, size = read_json(args.backup)
        tables = validate_envelope(snapshot)
        report.data["backup"] = {"scope": snapshot["scope"], "version": snapshot["version"], "exportedAt": snapshot["exportedAt"], "bytes": size, "sha256": checksum}
        with tempfile.TemporaryDirectory(prefix="ahsan-stream-recovery-check-") as temporary:
            os.chmod(temporary, 0o700)
            database_path = Path(temporary) / "isolated.sqlite"
            with closing(sqlite3.connect(database_path)) as connection:
                os.chmod(database_path, 0o600)
                try:
                    migrate(connection, root, report)
                    selected = validate_records(connection, snapshot, tables)
                    restore(connection, snapshot, tables, selected, report)
                except Exception:
                    report.data["database"]["status"] = "failed"
                    raise
            if args.records_only:
                report.issue("files_not_checked", "File checks were deliberately omitted. This is a database-only result.", severity="warning")
            else:
                inspect_files(snapshot, args.files_dir, args.file_map, report)
        if report.data["files"]["status"] == "failed":
            status = "failed"
        elif args.records_only or snapshot["scope"] != "full" or report.data["files"].get("unverifiedMedia", 0):
            status = "partial"
            if snapshot["scope"] != "full":
                report.issue("catalog_scope_only", "A catalog export excludes accounts, support, financial records and saved catalog copies. Use a full export for a full-record rehearsal.", severity="warning")
            if report.data["files"].get("unverifiedMedia", 0):
                report.issue("media_fingerprints_missing", "Older media has no recorded upload fingerprints. Size/local hash checks passed, but original media bytes remain unverified.", severity="warning")
        else:
            status = "passed"
        exit_code = {"passed": 0, "partial": 2, "failed": 1}[status]
        report.finish(status)
    except CheckFailure as failure:
        report.fail(failure)
        report.finish("failed")
    except KeyboardInterrupt:
        report.issue("interrupted", "The check was interrupted; temporary database cleanup was attempted.")
        report.finish("failed")
        exit_code = 130
    except (OSError, sqlite3.Error, UnicodeError, ValueError, TypeError, RecursionError):
        report.issue("local_check_failed", "The local source, file or database could not be checked. Keep the input unchanged and review the kit and supported format.")
        report.finish("failed")
    finally:
        signal.signal(signal.SIGTERM, previous_signal)
        try:
            with os.fdopen(descriptor, "wb") as destination:
                destination.write((json.dumps(report.data, ensure_ascii=True, indent=2) + "\n").encode("utf-8"))
                destination.flush()
                os.fsync(destination.fileno())
        except OSError:
            print("CHECK FAILED: The report could not be saved completely.", file=sys.stderr)
            exit_code = 1
    print("Recovery check: " + report.data["status"] + ". " + str(report.data["database"].get("totalRecords", 0)) + " database records; " + str(report.data["files"]["checked"]) + "/" + str(report.data["files"]["expected"]) + " files checked.")
    print("The live website was not changed. This result does not certify launch readiness.")
    return exit_code
