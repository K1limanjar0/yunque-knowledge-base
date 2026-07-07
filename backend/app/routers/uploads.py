from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from sqlmodel import Session, select

from app.config import get_settings
from app.database import get_session
from app.models import Attachment, User
from app.schemas import UploadRead
from app.security import get_current_user

router = APIRouter(prefix="/api/uploads", tags=["uploads"])

ALLOWED_IMAGE_TYPES = {
    "image/gif": ".gif",
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
}

ALLOWED_FILE_TYPES = {
    "application/json": ".json",
    "application/msword": ".doc",
    "application/pdf": ".pdf",
    "application/vnd.ms-excel": ".xls",
    "application/vnd.ms-powerpoint": ".ppt",
    "application/vnd.openxmlformats-officedocument.presentationml.presentation": ".pptx",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet": ".xlsx",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
    "application/zip": ".zip",
    "text/csv": ".csv",
    "text/markdown": ".md",
    "text/plain": ".txt",
}

ALLOWED_FILE_SUFFIXES = set(ALLOWED_FILE_TYPES.values())


def clean_original_filename(original: str | None, fallback: str) -> str:
    raw_name = (original or fallback).replace("\\", "/").strip()
    cleaned = Path(raw_name).name.strip() or fallback
    return cleaned[:255]


def make_upload_read(attachment: Attachment, url: str, download_url: str | None = None) -> UploadRead:
    return UploadRead(
        id=attachment.id,
        filename=attachment.filename,
        original_filename=attachment.original_filename,
        url=url,
        download_url=download_url,
        mime_type=attachment.mime_type,
        size=attachment.size,
    )


@router.post("/images", response_model=UploadRead)
async def upload_image(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> UploadRead:
    settings = get_settings()
    suffix = ALLOWED_IMAGE_TYPES.get(file.content_type or "")
    if suffix is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image type",
        )

    content = await file.read()
    if len(content) > settings.upload_max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="Image too large",
        )

    filename = f"{uuid4().hex}{suffix}"
    destination = settings.upload_dir / filename
    destination.write_bytes(content)

    attachment = Attachment(
        filename=filename,
        original_filename=clean_original_filename(file.filename, filename),
        stored_path=str(destination),
        mime_type=file.content_type or "application/octet-stream",
        size=len(content),
        uploaded_by=current_user.id,
    )
    session.add(attachment)
    session.commit()
    session.refresh(attachment)

    return make_upload_read(
        attachment,
        url=f"/uploads/images/{attachment.filename}",
    )


@router.post("/files", response_model=UploadRead)
async def upload_file(
    file: UploadFile = File(...),
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> UploadRead:
    settings = get_settings()
    suffix = ALLOWED_FILE_TYPES.get(file.content_type or "")
    original_filename = clean_original_filename(file.filename, "attachment")
    if suffix is None:
        original_suffix = Path(original_filename).suffix.lower()
        if original_suffix not in ALLOWED_FILE_SUFFIXES:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Unsupported file type",
            )
        suffix = original_suffix

    content = await file.read()
    if len(content) > settings.upload_max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail="File too large",
        )

    filename = f"{uuid4().hex}{suffix}"
    destination = settings.file_upload_dir / filename
    destination.write_bytes(content)

    attachment = Attachment(
        filename=filename,
        original_filename=original_filename,
        stored_path=str(destination),
        mime_type=file.content_type or "application/octet-stream",
        size=len(content),
        uploaded_by=current_user.id,
    )
    session.add(attachment)
    session.commit()
    session.refresh(attachment)

    return make_upload_read(
        attachment,
        url=f"/uploads/files/{attachment.filename}",
        download_url=f"/api/uploads/files/{attachment.filename}/download",
    )


@router.get("/files/{filename}/download")
async def download_file(
    filename: str,
    current_user: User = Depends(get_current_user),
    session: Session = Depends(get_session),
) -> FileResponse:
    settings = get_settings()
    attachment = session.exec(select(Attachment).where(Attachment.filename == filename)).first()
    if attachment is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")

    file_upload_root = settings.file_upload_dir.resolve()
    stored_path = Path(attachment.stored_path).resolve()
    if not stored_path.is_relative_to(file_upload_root):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File not found")

    if not stored_path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="File missing")

    return FileResponse(
        stored_path,
        media_type=attachment.mime_type,
        filename=attachment.original_filename or attachment.filename,
    )
