from __future__ import annotations

import hashlib
import datetime
import json
import os
import re
import sqlite3
import stat

from .report import CheckFailure, digest

MAX_BACKUP_BYTES = 25 * 1024 * 1024
MAX_ROWS = 10000
TABLES = (
    "assets", "settings", "members", "profiles", "titles", "episodes", "library_items",
    "watch_progress", "support_tickets", "support_messages", "audit_events", "catalog_backups",
    "billing_orders", "billing_events",
)
CATALOG_TABLES = ("assets", "settings", "titles", "episodes")
# Access credentials and disposable recovery previews are deliberately not
# portable datasets. A recovered account must reconnect each native app.
EXCLUDED_TABLES = ("catalog_recoveries", "client_sessions")
ENVELOPE = {
    "format", "version", "exportedAt", "scope", "mediaIncluded", "incompleteUploadsIncluded",
    "savedCatalogCopiesIncluded", "incompleteCatalogCopiesIncluded", "temporaryRecoveryPreviewsIncluded",
    "notes", "tables",
}


def strict_json(content):
    def pairs(items):
        result = {}
        for key, value in items:
            if key in result:
                raise CheckFailure("duplicate_json_key", "A JSON object contains a duplicate field.")
            result[key] = value
        return result

    def invalid_number(_):
        raise CheckFailure("invalid_json_number", "JSON contains a non-finite number.")

    try:
        return json.loads(content, object_pairs_hook=pairs, parse_constant=invalid_number)
    except (ValueError, UnicodeError, RecursionError) as error:
        raise CheckFailure("invalid_json", "Choose an intact UTF-8 JSON file.") from error


def read_bytes(filename, maximum):
    flags = os.O_RDONLY | getattr(os, "O_NOFOLLOW", 0) | getattr(os, "O_NONBLOCK", 0)
    try:
        with os.fdopen(os.open(filename, flags), "rb") as source:
            info = os.fstat(source.fileno())
            if not stat.S_ISREG(info.st_mode):
                raise CheckFailure("input_not_regular", "The input must be a regular file, without a symbolic link.")
            if info.st_size > maximum:
                raise CheckFailure("input_too_large", "This input exceeds its supported byte limit.")
            raw = source.read(maximum + 1)
            after = os.fstat(source.fileno())
            if len(raw) > maximum:
                raise CheckFailure("input_too_large", "This input exceeds its supported byte limit.")
            if (info.st_size, info.st_mtime_ns, info.st_ctime_ns) != (after.st_size, after.st_mtime_ns, after.st_ctime_ns):
                raise CheckFailure("input_changed", "The input changed during its read. Keep a stable copy and retry.")
    except OSError as error:
        raise CheckFailure("input_unavailable", "The input cannot be read as a regular local file.") from error
    return raw


def read_json(filename, maximum=MAX_BACKUP_BYTES):
    raw = read_bytes(filename, maximum)
    try:
        value = strict_json(raw.decode("utf-8-sig"))
    except UnicodeError as error:
        raise CheckFailure("invalid_utf8", "The input is not valid UTF-8 JSON.") from error
    return value, hashlib.sha256(raw).hexdigest(), len(raw)


def validate_envelope(snapshot):
    if not isinstance(snapshot, dict) or set(snapshot) != ENVELOPE:
        raise CheckFailure("backup_envelope", "Choose a current Ahsan Stream database export; unexpected or missing metadata is not accepted.")
    if snapshot["format"] != "ahsan-stream-backup" or type(snapshot["version"]) is not int or snapshot["version"] not in (1, 2, 3):
        raise CheckFailure("backup_version", "This backup format/version is unsupported.")
    if snapshot["scope"] not in ("full", "catalog"):
        raise CheckFailure("backup_scope", "The backup must declare full or catalog scope.")
    if not isinstance(snapshot["exportedAt"], str) or not re.fullmatch(r"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z", snapshot["exportedAt"]):
        raise CheckFailure("backup_date", "The export date is missing or invalid.")
    try:
        datetime.datetime.fromisoformat(snapshot["exportedAt"].replace("Z", "+00:00"))
    except ValueError as error:
        raise CheckFailure("backup_date", "The export date is missing or invalid.") from error
    if not isinstance(snapshot["notes"], list) or not all(isinstance(note, str) for note in snapshot["notes"]):
        raise CheckFailure("backup_notes", "Backup notes must be text entries.")
    for flag in ("mediaIncluded", "incompleteUploadsIncluded", "incompleteCatalogCopiesIncluded", "temporaryRecoveryPreviewsIncluded"):
        if snapshot[flag] is not False:
            raise CheckFailure("backup_exclusions", "This tool accepts exported records only, without embedded files or temporary credentials.")
    if snapshot["savedCatalogCopiesIncluded"] is not (snapshot["scope"] == "full"):
        raise CheckFailure("backup_exclusions", "Saved catalog-copy metadata does not match the declared scope.")
    tables = TABLES if snapshot["scope"] == "full" else CATALOG_TABLES
    if not isinstance(snapshot["tables"], dict) or set(snapshot["tables"]) != set(tables):
        raise CheckFailure("backup_tables", "The declared scope needs every current dataset exactly once. Export again or review an older format explicitly.")
    for table in tables:
        records = snapshot["tables"][table]
        if not isinstance(records, list):
            raise CheckFailure("table_shape", "Each dataset must be an array of records.", table=table)
        if len(records) > MAX_ROWS:
            raise CheckFailure("table_limit", "A dataset exceeds 10,000 records. Use a provider-level recovery.", table=table)
    return tables


def migrate(connection, root, report):
    if connection.execute("SELECT name FROM sqlite_master WHERE type='table'").fetchall():
        raise CheckFailure("destination_not_empty", "Recovery checks require a newly created empty database.")
    journal, _, _ = read_json(root / "drizzle/meta/_journal.json", 128 * 1024)
    entries = journal.get("entries") if isinstance(journal, dict) else None
    if not isinstance(journal, dict) or journal.get("dialect") != "sqlite" or not isinstance(entries, list) or not entries or len(entries) > 200:
        raise CheckFailure("migration_journal", "The supplied source migration journal is invalid.")
    connection.execute("PRAGMA foreign_keys=ON")
    connection.execute("PRAGMA trusted_schema=OFF")
    connection.execute("PRAGMA journal_mode=DELETE")
    connection.execute("BEGIN")
    try:
        for index, entry in enumerate(entries):
            if not isinstance(entry, dict) or entry.get("idx") != index or not re.fullmatch(r"[0-9]{4}_[A-Za-z0-9_]+", str(entry.get("tag", ""))):
                raise CheckFailure("migration_journal", "Migration order or filename is invalid.")
            filename = root / "drizzle" / (entry["tag"] + ".sql")
            raw = read_bytes(filename, 1024 * 1024)
            for statement in raw.decode("utf-8").split("--> statement-breakpoint"):
                if statement.strip():
                    connection.execute(statement)
            report.data["migrations"].append({"tag": entry["tag"], "sha256": hashlib.sha256(raw).hexdigest()})
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    names = {row[0] for row in connection.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    if names != set(TABLES) | set(EXCLUDED_TABLES):
        raise CheckFailure("schema_tables", "This source schema requires a different recovery tool version.")


def columns(connection, table):
    return [dict(zip(("cid", "name", "type", "notnull", "default", "pk"), row)) for row in connection.execute('PRAGMA table_info("' + table + '")')]


def validate_records(connection, snapshot, tables):
    selected = {}
    for table in tables:
        # Version 1 predates integrity storage. Its exact earlier field set is
        # restored with the migration's explicit empty-integrity default.
        excluded = ("upload_id", "parts", "integrity") if snapshot["version"] == 1 else ("upload_id", "parts")
        schema = [column for column in columns(connection, table)
                  if (table != "assets" or column["name"] not in excluded)
                  and (table != "billing_orders" or snapshot["version"] >= 3 or column["name"] != "period_months")]
        names = [column["name"] for column in schema]
        selected[table] = names
        for index, record in enumerate(snapshot["tables"][table], 1):
            if not isinstance(record, dict) or set(record) != set(names):
                raise CheckFailure("record_columns", "A record has missing or unsupported columns; nothing is silently dropped.", table=table, row=index)
            for column in schema:
                value = record[column["name"]]
                valid = value is None and not column["notnull"]
                if column["type"].lower() == "text":
                    valid = valid or isinstance(value, str)
                elif column["type"].lower() == "integer":
                    valid = valid or type(value) is int and -(2**53 - 1) <= value <= 2**53 - 1
                if not valid:
                    raise CheckFailure("record_value", "A record contains an invalid type, required null or unsupported number.", table=table, row=index)
            if table in ("assets", "catalog_backups") and record["status"] != "ready":
                raise CheckFailure("record_temporary", "Only completed media and catalog-copy records belong in this export.", table=table, row=index)
            if table == "assets":
                from .integrity import media_integrity
                try:
                    media_integrity(record)
                except CheckFailure as failure:
                    raise CheckFailure(failure.code, failure.message, table=table, row=index) from failure
    return selected


def restore(connection, snapshot, tables, selected, report):
    connection.execute("BEGIN")
    current_table = None
    try:
        for table in tables:
            current_table = table
            names = selected[table]
            query = 'INSERT INTO "' + table + '" (' + ",".join('"' + name + '"' for name in names) + ') VALUES (' + ",".join("?" for _ in names) + ")"
            connection.executemany(query, ([record[name] for name in names] for record in snapshot["tables"][table]))
        if connection.execute("PRAGMA foreign_key_check").fetchone():
            raise CheckFailure("database_relations", "A declared database relation is broken.")
        if connection.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
            raise CheckFailure("database_integrity", "SQLite integrity verification failed.")
        result = []
        for table in tables:
            names = selected[table]
            restored = sorted(digest(dict(zip(names, row))) for row in connection.execute('SELECT ' + ",".join('"' + name + '"' for name in names) + ' FROM "' + table + '"'))
            expected = sorted(digest(record) for record in snapshot["tables"][table])
            if restored != expected:
                raise CheckFailure("database_rows", "Restored values do not match the exported records exactly.", table=table)
            result.append({"table": table, "records": len(restored), "recordsSha256": digest(restored)})
        if connection.execute("SELECT COUNT(*) FROM assets WHERE upload_id IS NOT NULL OR parts<>'{}'").fetchone()[0] or connection.execute("SELECT COUNT(*) FROM catalog_recoveries").fetchone()[0]:
            raise CheckFailure("database_temporary", "Temporary upload/recovery state must stay excluded.")
        if connection.execute("SELECT COUNT(*) FROM client_sessions").fetchone()[0]:
            raise CheckFailure("database_credentials", "Connected-app credentials must stay excluded; reconnect apps after recovery.")
        semantic_checks(connection, snapshot, report)
        connection.commit()
        report.data["database"] = {"status": "passed", "tables": result, "totalRecords": sum(item["records"] for item in result), "foreignKeys": "passed", "integrity": "passed", "exactRows": "passed", "temporaryStateExcluded": True, "connectedAppCredentialsExcluded": True}
    except sqlite3.IntegrityError as error:
        connection.rollback()
        raise CheckFailure("database_constraint", "A duplicate, missing parent or invalid database constraint blocks recovery.", table=current_table) from error
    except Exception:
        connection.rollback()
        raise


def semantic_checks(connection, snapshot, report):
    checks = [
        ("titles", "type NOT IN ('movie','series') OR status NOT IN ('draft','published')"),
        ("assets", "kind NOT IN ('video','poster','subtitle') OR size<1"),
        ("episodes", "season<1 OR number<1 OR NOT EXISTS (SELECT 1 FROM titles WHERE id=title_id AND type='series')"),
        ("catalog_backups", "size<1 OR size>5242880 OR length(sha256)<>64 OR sha256 GLOB '*[^0-9a-f]*' OR title_count<0 OR episode_count<0"),
        ("members", "role NOT IN ('member','editor','support','admin') OR status NOT IN ('active','suspended')"),
        ("support_messages", "staff NOT IN (0,1)"),
        ("billing_orders", "environment NOT IN ('live','sandbox') OR status NOT IN ('pending','paid','failed','cancelled','expired','refunded','reversed') OR amount_minor<1 OR currency NOT IN ('PKR','USD') OR period_months NOT IN (1,12) OR paid_at<0 OR period_start<0 OR period_end<0 OR (status='paid' AND (paid_at<1 OR period_start<paid_at OR period_end<=period_start))"),
        ("billing_events", "environment NOT IN ('live','sandbox') OR kind NOT IN ('paid','failed','refunded','reversed','cancelled','expired','review') OR applied NOT IN (0,1) OR NOT EXISTS (SELECT 1 FROM billing_orders WHERE id=order_id AND billing_orders.provider=billing_events.provider AND billing_orders.environment=billing_events.environment)"),
    ]
    for table, condition in checks:
        if table in snapshot["tables"] and connection.execute('SELECT 1 FROM "' + table + '" WHERE ' + condition + ' LIMIT 1').fetchone():
            raise CheckFailure("record_semantics", "A record has inconsistent catalog, access or payment state.", table=table)
    for table, fields in (("titles", (("poster_asset", "poster"), ("video_asset", "video"), ("subtitle_asset", "subtitle"))), ("episodes", (("video_asset", "video"), ("subtitle_asset", "subtitle")))):
        for field, kind in fields:
            if connection.execute('SELECT 1 FROM "' + table + '" JOIN assets ON assets.id="' + table + '"."' + field + '" WHERE assets.kind<>? LIMIT 1', (kind,)).fetchone():
                raise CheckFailure("asset_kind", "A title or episode refers to the wrong kind of file.", table=table)
    if connection.execute("SELECT 1 FROM assets JOIN catalog_backups USING(object_key) LIMIT 1").fetchone():
        raise CheckFailure("object_key_collision", "Media and catalog copies share a conflicting storage object.")
    if snapshot["scope"] == "full":
        owner = connection.execute("SELECT value FROM settings WHERE key='owner_user_id'").fetchone()
        if owner and not connection.execute("SELECT 1 FROM members WHERE user_id=?", owner).fetchone():
            raise CheckFailure("owner_mapping", "The saved Owner identity has no matching recorded account.")
        if not owner:
            report.issue("owner_unclaimed", "No Owner identity is recorded. Deliberate destination identity setup remains necessary.", severity="warning")
        for table, field in (("profiles", "user_id"), ("library_items", "user_id"), ("watch_progress", "user_id"), ("support_tickets", "user_id")):
            count = connection.execute('SELECT COUNT(*) FROM "' + table + '" WHERE NOT EXISTS (SELECT 1 FROM members WHERE members.user_id="' + table + '"."' + field + '")').fetchone()[0]
            if count:
                report.issue("account_reference_review", "Some preserved own-account records have no matching member; review identity mapping separately.", table=table, severity="warning")
    external = connection.execute("SELECT COUNT(*) FROM titles WHERE video_url LIKE 'https://%' UNION ALL SELECT COUNT(*) FROM episodes WHERE video_url LIKE 'https://%'").fetchall()
    if sum(row[0] for row in external):
        report.issue("external_media", "External video links are preserved but not fetched or verified by this offline check.", severity="warning")
