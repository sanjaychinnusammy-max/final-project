import os
import uuid
from pathlib import Path
from fastapi import HTTPException, UploadFile, status
from app.config import settings

ALLOWED_IMAGE_TYPES = {"image/jpeg", "image/png", "image/webp", "image/gif"}
ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}

ALLOWED_VIDEO_TYPES = {"video/mp4", "video/webm", "video/quicktime"}
ALLOWED_VIDEO_EXTS = {".mp4", ".webm", ".mov"}


def _ensure_dir(path: Path) -> None:
    path.mkdir(parents=True, exist_ok=True)


async def save_upload(file: UploadFile, folder: str, kind: str = "image") -> str:
    """Validate and save an uploaded image or video to local storage or Cloudinary."""
    if not file.filename:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Missing filename")

    ext = Path(file.filename).suffix.lower()
    content_type = (file.content_type or "").lower()

    if kind == "image":
        if ext not in ALLOWED_IMAGE_EXTS and content_type not in ALLOWED_IMAGE_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid image format. Allowed: JPG, PNG, WEBP, GIF",
            )
        max_bytes = settings.MAX_IMAGE_SIZE_MB * 1024 * 1024
    elif kind == "video":
        if ext not in ALLOWED_VIDEO_EXTS and content_type not in ALLOWED_VIDEO_TYPES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Invalid video format. Allowed: MP4, WEBM, MOV",
            )
        max_bytes = settings.MAX_VIDEO_SIZE_MB * 1024 * 1024
    else:
        raise ValueError("Unsupported upload kind")

    data = await file.read()
    if len(data) == 0:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Uploaded file is empty")
    if len(data) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum size limit ({max_bytes // (1024 * 1024)} MB)",
        )

    if settings.STORAGE_BACKEND == "cloudinary" and settings.CLOUDINARY_CLOUD_NAME:
        import cloudinary
        import cloudinary.uploader

        cloudinary.config(
            cloud_name=settings.CLOUDINARY_CLOUD_NAME,
            api_key=settings.CLOUDINARY_API_KEY,
            api_secret=settings.CLOUDINARY_API_SECRET,
            secure=True,
        )
        resource_type = "video" if kind == "video" else "image"
        result = cloudinary.uploader.upload(
            data,
            folder=f"sanjay-priya-boutique/{folder}",
            resource_type=resource_type,
        )
        return result["secure_url"]

    # Local storage
    upload_root = Path(settings.UPLOAD_DIR) / folder
    _ensure_dir(upload_root)
    unique_name = f"{uuid.uuid4().hex}{ext}"
    dest = upload_root / unique_name
    dest.write_bytes(data)
    return f"/uploads/{folder}/{unique_name}"


def delete_local_upload(url: str) -> None:
    if not url or not url.startswith("/uploads/"):
        return
    rel = url.replace("/uploads/", "", 1)
    target = Path(settings.UPLOAD_DIR) / rel
    try:
        if target.exists() and target.is_file():
            os.remove(target)
    except OSError:
        pass
