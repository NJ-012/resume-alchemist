import io
import uuid
import os
from fastapi import APIRouter, UploadFile, File, Form, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from db.database import get_db
from db import crud
from db.models import Resume
from parsers.pdf_parser import extract_from_pdf
from parsers.docx_parser import extract_from_docx

router = APIRouter()

MAX_FILE_SIZE = 5 * 1024 * 1024  # 5 MB

@router.post("/api/upload")
async def upload_resume(
    file: UploadFile = File(...),
    user_id: str = Form(...),
    db: AsyncSession = Depends(get_db)
):
    # Validate file type
    if file.content_type not in ["application/pdf", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]:
        raise HTTPException(status_code=415, detail="Unsupported file type. Only PDF and DOCX are allowed.")
    
    # Read and validate file size
    file_bytes = await file.read()
    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File too large. Maximum size is 5MB.")
    
    # Parse text based on mimetype
    if file.content_type == "application/pdf":
        parsed_data = extract_from_pdf(file_bytes)
        raw_text = parsed_data.get("raw_text", "")
    else:
        raw_text = extract_from_docx(file_bytes)
        parsed_data = {"raw_text": raw_text, "structured": {}}

    # Optional: Supabase upload placeholder
    # In absence of integrated logic, saving to local tmp fallback
    file_uuid = str(uuid.uuid4())
    ext = ".pdf" if file.content_type == "application/pdf" else ".docx"
    file_name = f"{file_uuid}{ext}"
    local_path = f"/tmp/{file_name}"
    
    try:
        os.makedirs("/tmp", exist_ok=True)
        with open(local_path, "wb") as f:
            f.write(file_bytes)
        file_url = local_path
    except Exception:
        file_url = None

    # Save Resume record to DB
    resume_id = uuid.uuid4()
    resume_data = {
        "id": resume_id,
        "user_id": user_id,
        "raw_text": raw_text,
        "parsed_json": parsed_data,
        "file_url": file_url
    }
    
    await crud.create_resume(db, resume_data)
    
    return {
        "resume_id": str(resume_id),
        "file_url": file_url,
        "raw_text_preview": raw_text[:200] if raw_text else "",
        "word_count": len(raw_text.split()) if raw_text else 0
    }
