from __future__ import annotations

import re

from .report import CheckFailure

CHUNK_SIZE = 8 * 1024 * 1024
MAX_MEDIA_SIZE = 1024 * 1024 * 1024


def media_integrity(record):
    value = record.get("integrity", "{}")
    if value == "{}":
        return None
    if not isinstance(value, str) or len(value) > 10000:
        raise CheckFailure("media_integrity", "A media integrity record is invalid or exceeds its limit.")
    from .records import strict_json
    item = strict_json(value)
    size = record["size"]
    if not isinstance(item, dict) or set(item) != {"version", "algorithm", "chunkSize", "size", "chunks"} or type(item["version"]) is not int or item["version"] != 1 or item["algorithm"] != "sha256-chunks" or type(item["chunkSize"]) is not int or item["chunkSize"] != CHUNK_SIZE or type(item["size"]) is not int or item["size"] != size or not 0 < size <= MAX_MEDIA_SIZE or not isinstance(item["chunks"], list) or len(item["chunks"]) != (size + CHUNK_SIZE - 1) // CHUNK_SIZE or not all(isinstance(checksum, str) and re.fullmatch(r"[0-9a-f]{64}", checksum) for checksum in item["chunks"]):
        raise CheckFailure("media_integrity", "A media integrity record does not match the exported file's exact size and chunk scope.")
    return item
