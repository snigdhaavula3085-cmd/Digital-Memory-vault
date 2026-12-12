"""File validation and media classification utilities for Digital Memory Vault."""

import mimetypes
import os
from django.conf import settings
from rest_framework.exceptions import ValidationError

ALLOWED_EXTENSIONS = {
    "photo": {".jpg", ".jpeg", ".png", ".gif", ".webp", ".bmp", ".heic"},
    "video": {".mp4", ".webm", ".mov", ".avi", ".mkv"},
    "audio": {".mp3", ".wav", ".ogg", ".webm", ".m4a", ".aac", ".flac"},
    "voice": {".mp3", ".wav", ".ogg", ".webm", ".m4a", ".aac", ".flac"},
    "document": {".pdf", ".txt", ".md", ".csv", ".doc", ".docx", ".png", ".jpg", ".jpeg", ".webp"},
}

ALL_ALLOWED_EXTENSIONS = set().union(*ALLOWED_EXTENSIONS.values())


def validate_uploaded_file(uploaded_file, memory_type: str | None = None) -> tuple[str, int, str]:
    """Validates file size and extension, returning (extension, size_bytes, mime_type)."""
    if uploaded_file is None:
        return "", 0, ""

    max_bytes = getattr(settings, "MAX_UPLOAD_SIZE_MB", 50) * 1024 * 1024
    if uploaded_file.size > max_bytes:
        raise ValidationError(
            f"File size ({uploaded_file.size // (1024 * 1024)} MB) exceeds the {settings.MAX_UPLOAD_SIZE_MB} MB limit."
        )

    _, ext = os.path.splitext(uploaded_file.name or "")
    ext = ext.lower()
    if not ext or ext not in ALL_ALLOWED_EXTENSIONS:
        raise ValidationError(f"Unsupported file extension '{ext or 'none'}'.")

    if memory_type in ALLOWED_EXTENSIONS and ext not in ALLOWED_EXTENSIONS[memory_type]:
        if not (memory_type in ("audio", "voice") and ext == ".webm"):
            raise ValidationError(f"File extension '{ext}' is not valid for memory type '{memory_type}'.")

    mime_type, _ = mimetypes.guess_type(uploaded_file.name)
    mime_type = mime_type or getattr(uploaded_file, "content_type", "application/octet-stream")
    return ext, uploaded_file.size, mime_type
