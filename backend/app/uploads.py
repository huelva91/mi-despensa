"""Gestión segura de fotos de productos subidas por el usuario."""

import base64
import os
from pathlib import Path
import re
import uuid

_DATA_URL_RE = re.compile(
    r"^data:image/(?P<ext>jpeg|jpg|png|webp);base64,(?P<b64>[A-Za-z0-9+/=\s]+)$",
    re.IGNORECASE,
)
_MAX_IMAGE_BYTES = 3 * 1024 * 1024  # 3 MB máximo


def get_uploads_dir() -> Path:
    custom = os.environ.get("UPLOAD_DIR", "").strip()
    if custom:
        path = Path(custom)
    else:
        path = Path(__file__).resolve().parents[2] / "data" / "uploads"
    path.mkdir(parents=True, exist_ok=True)
    return path


def save_base64_image(data_url: str) -> str:
    """Valida y guarda una imagen base64 en disco; devuelve la URL relativa `/api/uploads/<file>`."""
    match = _DATA_URL_RE.match(data_url.strip())
    if not match:
        raise ValueError("Formato de imagen no válido (usa JPEG, PNG o WebP).")

    ext = match.group("ext").lower()
    if ext == "jpeg":
        ext = "jpg"

    try:
        raw = base64.b64decode(match.group("b64"), validate=True)
    except Exception as exc:
        raise ValueError("Datos base64 de imagen inválidos.") from exc

    if not raw or len(raw) > _MAX_IMAGE_BYTES:
        raise ValueError("La imagen supera el tamaño máximo permitido (3 MB).")

    filename = f"{uuid.uuid4().hex}.{ext}"
    dest = get_uploads_dir() / filename
    dest.write_bytes(raw)
    return f"/api/uploads/{filename}"


def delete_uploaded_image(image_url: str | None) -> None:
    """Borra del disco una foto subida localmente (`/api/uploads/...`), si existe."""
    if not image_url or not image_url.startswith("/api/uploads/"):
        return
    filename = image_url.removeprefix("/api/uploads/").strip()
    if not filename or "/" in filename or "\\" in filename or ".." in filename:
        return
    uploads_dir = get_uploads_dir().resolve()
    candidate = (uploads_dir / filename).resolve()
    try:
        candidate.relative_to(uploads_dir)
    except ValueError:
        return
    if candidate.is_file():
        try:
            candidate.unlink()
        except OSError:
            pass
