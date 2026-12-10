import re
import uuid
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.auth import get_current_principal
from db import crud, models
from db.database import get_db
from parsers.docx_parser import extract_from_docx
from parsers.pdf_parser import extract_from_pdf

router = APIRouter()

MAX_FILE_SIZE = 5 * 1024 * 1024
ALLOWED_CONTENT_TYPES = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
}


async def _read_limited(file: UploadFile) -> bytes:
    chunks = []
    size = 0
    while True:
        chunk = await file.read(min(64 * 1024, MAX_FILE_SIZE + 1 - size))
        if not chunk:
            break
        size += len(chunk)
        if size > MAX_FILE_SIZE:
            raise HTTPException(status_code=413, detail="File too large. Maximum size is 5 MiB.")
        chunks.append(chunk)
    return b"".join(chunks)


@router.post("/api/upload")
async def upload_resume(
    file: UploadFile | None = File(default=None),
    resume_text: str | None = Form(default=None),
    db: AsyncSession = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    if file is not None and resume_text and resume_text.strip():
        raise HTTPException(status_code=400, detail="Upload a file or paste resume text, not both.")
    if file is None and not (resume_text and resume_text.strip()):
        raise HTTPException(status_code=400, detail="Choose a PDF/DOCX file or paste resume text.")

    if file is not None:
        try:
            if file.content_type not in ALLOWED_CONTENT_TYPES:
                raise HTTPException(status_code=415, detail="Only PDF and DOCX files are supported.")
            file_bytes = await _read_limited(file)
            if file.content_type == "application/pdf":
                parsed_data = extract_from_pdf(file_bytes)
                raw_text = parsed_data["raw_text"]
            else:
                raw_text = extract_from_docx(file_bytes)
                parsed_data = {"raw_text": raw_text, "structured": {}}
        except ValueError as exc:
            raise HTTPException(status_code=415, detail=str(exc)) from exc
        finally:
            await file.close()
    else:
        raw_text = resume_text.strip()
        if len(raw_text.encode("utf-8")) > MAX_FILE_SIZE:
            raise HTTPException(status_code=413, detail="Pasted resume is larger than 5 MiB.")
        parsed_data = {"raw_text": raw_text, "structured": {}}

    if not raw_text.strip():
        raise HTTPException(status_code=400, detail="No readable resume text was found.")

    user = await crud.ensure_user(db, principal["clerk_id"], principal.get("email"))
    resume_id = uuid.uuid4()
    await crud.create_resume(
        db,
        {
            "id": resume_id,
            "user_id": user.id,
            "raw_text": raw_text,
            "parsed_json": parsed_data,
            "file_url": None,
        },
    )
    return {
        "resume_id": str(resume_id),
        "raw_text_preview": raw_text[:200],
        "word_count": len(raw_text.split()),
    }


@router.delete("/api/resumes/{resume_id}", status_code=204)
async def delete_resume(
    resume_id: str,
    db: AsyncSession = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    try:
        resume_uuid = uuid.UUID(resume_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Resume not found") from exc
    user = await crud.ensure_user(db, principal["clerk_id"], principal.get("email"))
    resume = await db.scalar(
        select(models.Resume).where(
            models.Resume.id == resume_uuid,
            models.Resume.user_id == user.id,
        )
    )
    if resume is None:
        raise HTTPException(status_code=404, detail="Resume not found")

    if resume.file_url and re.fullmatch(r"/tmp/[0-9a-fA-F-]{36}\.(pdf|docx)", resume.file_url):
        try:
            Path(resume.file_url).unlink(missing_ok=True)
        except OSError as exc:
            raise HTTPException(status_code=500, detail="Could not remove the stored resume file") from exc

    analysis_ids = list(
        (
            await db.scalars(
                select(models.Analysis.id).where(models.Analysis.resume_id == resume_uuid)
            )
        ).all()
    )
    if analysis_ids:
        await db.execute(delete(models.Task).where(models.Task.analysis_id.in_(analysis_ids)))
        await db.execute(delete(models.Analysis).where(models.Analysis.id.in_(analysis_ids)))
    await db.delete(resume)
    await db.commit()
    return None
