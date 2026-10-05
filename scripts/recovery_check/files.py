from __future__ import annotations

import hashlib
import os
import stat

from .records import read_json, validate_envelope
from .report import CheckFailure, digest
from .integrity import CHUNK_SIZE, media_integrity


def ascii_units(value, allowed):
    # Download names are sanitized by JavaScript without its Unicode flag.
    # Match UTF-16 units, including two underscores for an astral character.
    raw = value.encode("utf-16-le", "surrogatepass")
    return "".join(chr(number) if chr(number) in allowed else "_" for number in (int.from_bytes(raw[i:i + 2], "little") for i in range(0, len(raw), 2)))


def download_name(record):
    alphabet = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
    name = ascii_units(record["name"], set(alphabet + "_. -"))
    identity = ascii_units(record["id"], set(alphabet + "_-"))[:80]
    extensions = {"video/mp4": ".mp4", "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp", "text/vtt": ".vtt"}
    dot = name.rfind(".")
    extension = name[dot:][:12] if dot >= 0 else extensions.get(record["content_type"], "")
    stem = name[:dot] if dot >= 0 else name
    return identity + "-" + stem[:180 - len(identity) - 1 - len(extension)] + extension


def relative_parts(value):
    if not isinstance(value, str) or not value or len(value) > 1024 or "\\" in value or ":" in value or any(ord(char) < 32 or ord(char) == 127 for char in value):
        raise CheckFailure("unsafe_file_path", "File mappings must be ordinary relative paths inside the selected folder.")
    parts = value.split("/")
    if value.startswith("/") or any(part in ("", ".", "..") for part in parts):
        raise CheckFailure("unsafe_file_path", "Absolute, traversal or empty file paths are not accepted.")
    return parts


class Folder:
    def __init__(self, directory):
        if not hasattr(os, "O_NOFOLLOW") or not hasattr(os, "O_DIRECTORY") or os.open not in os.supports_dir_fd:
            raise CheckFailure("filesystem_unsupported", "Use Python 3.10+ on Linux or macOS with safe directory-relative file access.")
        try:
            self.fd = os.open(directory, os.O_RDONLY | os.O_NOFOLLOW | os.O_DIRECTORY)
        except OSError as error:
            raise CheckFailure("files_folder", "Choose an existing regular folder; its final component must not be a symbolic link.") from error

    def close(self):
        os.close(self.fd)

    def open(self, filename):
        parts = relative_parts(filename)
        directory = os.dup(self.fd)
        try:
            for part in parts[:-1]:
                opened = os.open(part, os.O_RDONLY | os.O_NOFOLLOW | os.O_DIRECTORY, dir_fd=directory)
                os.close(directory)
                directory = opened
            fd = os.open(parts[-1], os.O_RDONLY | os.O_NOFOLLOW | getattr(os, "O_NONBLOCK", 0), dir_fd=directory)
            if not stat.S_ISREG(os.fstat(fd).st_mode):
                os.close(fd)
                raise CheckFailure("file_not_regular", "A required download is not a regular file.")
            return os.fdopen(fd, "rb")
        except OSError as error:
            raise CheckFailure("file_unavailable", "A required download is missing, inaccessible or a symbolic link. Keep its original name or provide an explicit file map.") from error
        finally:
            os.close(directory)


def expected_objects(snapshot):
    return [("asset", index, record) for index, record in enumerate(snapshot["tables"]["assets"], 1)] + [("catalog-copy", index, record) for index, record in enumerate(snapshot["tables"].get("catalog_backups", []), 1)]


def load_map(filename, objects):
    value, _, _ = read_json(filename, 5 * 1024 * 1024)
    if not isinstance(value, dict) or set(value) != {"format", "version", "objects"} or value["format"] != "ahsan-stream-recovery-files" or type(value["version"]) is not int or value["version"] != 1 or not isinstance(value["objects"], list) or len(value["objects"]) > 20000:
        raise CheckFailure("file_map_format", "Choose a version-1 Ahsan Stream recovery file map.")
    known = {(kind, record["id"]) for kind, _, record in objects}
    mapping = {}
    for entry in value["objects"]:
        if not isinstance(entry, dict) or set(entry) != {"kind", "id", "file"} or not isinstance(entry["kind"], str) or not isinstance(entry["id"], str):
            raise CheckFailure("file_map_entry", "File map entries need only kind, id and file text fields.")
        key = (entry["kind"], entry["id"])
        if key not in known or key in mapping:
            raise CheckFailure("file_map_identity", "An object mapping is duplicated or absent from the database export.")
        relative_parts(entry["file"])
        mapping[key] = entry["file"]
    return mapping


def file_fingerprint(source, size, integrity=None):
    before = os.fstat(source.fileno())
    if before.st_size != size:
        raise CheckFailure("file_size", "A downloaded file's byte size differs from its exported record.")
    total, checksum = 0, hashlib.sha256()
    part_bytes, part_index, part_checksum = 0, 0, hashlib.sha256()
    while True:
        chunk = source.read(min(1024 * 1024, size - total + 1, CHUNK_SIZE - part_bytes))
        if not chunk:
            break
        total += len(chunk)
        if total > size:
            raise CheckFailure("file_changed", "A downloaded file grew during its read.")
        checksum.update(chunk)
        if integrity:
            part_checksum.update(chunk)
            part_bytes += len(chunk)
            if part_bytes == CHUNK_SIZE or total == size:
                if part_index >= len(integrity["chunks"]) or part_checksum.hexdigest() != integrity["chunks"][part_index]:
                    raise CheckFailure("media_checksum", "A downloaded media file differs from its server-recorded upload fingerprint.")
                part_index += 1
                part_bytes, part_checksum = 0, hashlib.sha256()
    after = os.fstat(source.fileno())
    if total != size or (integrity and part_index != len(integrity["chunks"])) or (before.st_ino, before.st_size, before.st_mtime_ns, before.st_ctime_ns) != (after.st_ino, after.st_size, after.st_mtime_ns, after.st_ctime_ns):
        raise CheckFailure("file_changed", "A downloaded file changed during its read. Keep a stable copy and retry.")
    return checksum.hexdigest()


def inspect_copy(source, record):
    source.seek(0)
    try:
        from .records import strict_json
        value = strict_json(source.read(5 * 1024 * 1024 + 1).decode("utf-8-sig"))
    except UnicodeError as error:
        raise CheckFailure("copy_json", "A saved catalog copy is not intact UTF-8 JSON.") from error
    validate_envelope(value)
    if value["scope"] != "catalog" or len(value["tables"]["titles"]) != record["title_count"] or len(value["tables"]["episodes"]) != record["episode_count"]:
        raise CheckFailure("copy_counts", "A saved catalog copy's scope/counts differ from its recorded metadata.")


def inspect_files(snapshot, directory, map_filename, report):
    objects = expected_objects(snapshot)
    mapping = load_map(map_filename, objects) if map_filename else {}
    report.data["files"].update({"expected": len(objects), "status": "running", "matchedMediaFingerprints": 0, "unverifiedMedia": 0})
    if not objects:
        report.data["files"]["status"] = "passed"
        return
    if directory is None:
        raise CheckFailure("files_required", "This export refers to downloaded files. Supply --files-dir or use --records-only for an explicitly partial check.")
    folder = Folder(directory)
    error_count, seen = 0, set()
    try:
        for kind, index, record in objects:
            table = "assets" if kind == "asset" else "catalog_backups"
            filename = mapping.get((kind, record["id"]))
            if filename is None:
                filename = download_name(record) if kind == "asset" else record["filename"]
            try:
                relative_parts(filename)
                if filename in seen:
                    raise CheckFailure("file_mapping_collision", "Two object records select the same file. Use an explicit file map with separate downloads.")
                seen.add(filename)
                with folder.open(filename) as source:
                    integrity = media_integrity(record) if kind == "asset" else None
                    checksum = file_fingerprint(source, record["size"], integrity)
                    if kind == "catalog-copy":
                        if checksum != record["sha256"]:
                            raise CheckFailure("copy_checksum", "A saved catalog copy differs from its recorded SHA-256.")
                        inspect_copy(source, record)
                        # Recheck the same open file after parsing its content.
                        source.seek(0)
                        if file_fingerprint(source, record["size"]) != checksum:
                            raise CheckFailure("file_changed", "A catalog copy changed while its content was checked.")
                if kind == "asset":
                    report.data["files"]["matchedMediaFingerprints" if integrity else "unverifiedMedia"] += 1
                report.data["files"]["objects"].append({"kind": kind, "row": index, "recordSha256": digest(record), "bytes": record["size"], "localSha256": checksum, "matchedRecordedSha256": kind == "catalog-copy", "matchedUploadFingerprints": bool(integrity)})
                report.data["files"]["checked"] += 1
            except CheckFailure as failure:
                error_count += 1
                report.issue(failure.code, failure.message, table=table, row=index)
        report.data["files"]["status"] = "failed" if error_count else "passed"
    finally:
        folder.close()
