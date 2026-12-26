"""Serve only the three pinned local snapshots and cited award releases."""

import gzip
import hashlib
import json
from functools import lru_cache
from pathlib import Path
from typing import Any

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from .sources import HASHES, ROOT

router = APIRouter(prefix="/api/v1/sources")


@lru_cache(maxsize=6)
def _digest(path: Path, modified: int, size: int) -> str:
    with path.open("rb") as stream:
        return hashlib.file_digest(stream, "sha256").hexdigest()


def verified(name: str) -> Path:
    if name not in HASHES:
        raise HTTPException(404, "Unknown source")
    path = ROOT / "data/raw" / name
    try:
        stat = path.stat()
        valid = _digest(path, stat.st_mtime_ns, stat.st_size) == HASHES[name]
    except OSError as exc:
        raise HTTPException(503, "Local source unavailable") from exc
    if not valid:
        raise HTTPException(503, "Local source checksum mismatch")
    return path


@router.get("/release/{line}")
def release(line: int) -> dict[str, Any]:
    if line > 0:
        with gzip.open(verified("himachal.jsonl.gz"), "rt", encoding="utf-8") as src:
            for number, raw in enumerate(src, 1):
                if number == line:
                    return dict(json.loads(raw))
    raise HTTPException(404, "Release not found")


@router.get("/{name}", operation_id="download_source")
@router.head("/{name}", operation_id="inspect_source")
def original(name: str) -> FileResponse:
    pdf = name.endswith(".pdf")
    return FileResponse(
        verified(name),
        filename=name,
        media_type="application/pdf" if pdf else "application/gzip",
        content_disposition_type="inline" if pdf else "attachment",
    )
