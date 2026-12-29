"""Stores prescription files. The type comes from the content, never from the file name."""

import secrets
from pathlib import Path, PurePosixPath
from typing import BinaryIO

from app.config import MAX_UPLOAD_BYTES
from app.errors import AppError

SIGNATURES = (
    (b"\xff\xd8\xff", "image/jpeg"),
    (b"\x89PNG\r\n\x1a\n", "image/png"),
    (b"%PDF-", "application/pdf"),
)


def _media_type(content: bytes) -> str:
    for signature, media_type in SIGNATURES:
        if content.startswith(signature):
            return media_type
    message = "This file can't be used. Choose a JPG, PNG or PDF."
    raise AppError(415, "WRONG_FILE_TYPE", message)


def save_upload(folder: Path, file: BinaryIO) -> tuple[str, str]:
    """Save the file under a random name and return (stored name, media type)."""
    content = file.read(MAX_UPLOAD_BYTES + 1)
    if len(content) > MAX_UPLOAD_BYTES:
        raise AppError(413, "FILE_TOO_LARGE", "This file is over 5 MB. Choose a smaller one.")
    media_type = _media_type(content)
    stored_name = secrets.token_hex(16)
    folder.mkdir(parents=True, exist_ok=True)
    (folder / stored_name).write_bytes(content)
    return stored_name, media_type


def display_name(name: str | None) -> str:
    """Keep only the last part of the name, for showing on screen."""
    last = PurePosixPath((name or "").replace("\\", "/")).name
    return "".join(c for c in last if c.isprintable())[:120] or "prescription"
