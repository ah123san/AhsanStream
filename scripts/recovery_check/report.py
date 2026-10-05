from __future__ import annotations

import datetime
import hashlib
import json


def digest(value):
    encoded = json.dumps(value, sort_keys=True, ensure_ascii=True, separators=(",", ":"))
    return hashlib.sha256(encoded.encode("utf-8")).hexdigest()


class CheckFailure(Exception):
    def __init__(self, code, message, *, table=None, row=None):
        super().__init__(message)
        self.code, self.message, self.table, self.row = code, message, table, row


class Report:
    def __init__(self):
        self.data = {
            "format": "ahsan-stream-recovery-check", "version": 1,
            "startedAt": self.time(), "completedAt": None, "status": "running",
            "backup": None, "migrations": [], "database": {"status": "not_checked"},
            "files": {"status": "not_checked", "expected": 0, "checked": 0, "objects": []},
            "issues": [], "issueCount": 0,
            "limitations": [
                "This offline check does not change the live website or restore a hosting account.",
                "Database records are rehearsed only in a fresh, temporary SQLite database, then removed.",
                "Downloaded files are read and hashed; they are not copied into production or R2.",
                "Older media exports have no original file hashes. Empty integrity records remain unverified: matching size and a local hash do not prove original bytes.",
                "Recorded media fingerprints verify upload chunks, not codec playback, rights or an untampered external source/backup.",
                "Saved catalog copies are checked against their recorded SHA-256.",
                "Hosting identity mapping, real playback, provider events, secrets and cutover need separate acceptance.",
            ],
        }

    @staticmethod
    def time():
        return datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")

    def issue(self, code, message, *, table=None, row=None, severity="error"):
        item = {"code": code, "message": message, "severity": severity}
        if table is not None:
            item["table"] = table
        if row is not None:
            item["row"] = row
        self.data["issueCount"] += 1
        if len(self.data["issues"]) < 100:
            self.data["issues"].append(item)

    def fail(self, failure):
        self.issue(failure.code, failure.message, table=failure.table, row=failure.row)

    def finish(self, status):
        if status == "failed":
            for section in ("database", "files"):
                if self.data[section]["status"] == "running":
                    self.data[section]["status"] = "failed"
        self.data["status"] = status
        self.data["completedAt"] = self.time()
        return self.data
