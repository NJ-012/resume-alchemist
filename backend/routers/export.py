import io
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from core.auth import get_current_principal
from db import crud
from db.database import get_db
from routers.analyze import _owned_analysis
from services.pdf import render_resume_pdf

router = APIRouter()


class ExportPdfRequest(BaseModel):
    analysis_id: str
    format: Literal["ats", "human"] = "ats"


@router.post("/api/export/pdf")
async def export_pdf(
    req: ExportPdfRequest,
    db: AsyncSession = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    analysis = await _owned_analysis(db, req.analysis_id, principal)
    if analysis.status != "completed" or not analysis.resume_preview:
        raise HTTPException(status_code=409, detail="Resume preview is not ready")
    resume_text = analysis.resume_preview.get("full_text")
    if not isinstance(resume_text, str) or not resume_text.strip():
        raise HTTPException(status_code=409, detail="Saved resume preview is empty")

    pdf_bytes = render_resume_pdf(resume_text, req.format)
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="resume-{req.format}.pdf"'},
    )


@router.get("/api/market/{industry}")
async def get_market_data(industry: str):
    return {
        "trending_keywords": [
            {"name": "React", "freq": 85},
            {"name": "Python", "freq": 75},
            {"name": "Prompt Engineering", "freq": 45},
        ],
        "salary_signals": [
            {"title": "React", "desc": "Illustrative frequency: 85%"},
            {"title": "Python", "desc": "Illustrative frequency: 75%"},
            {"title": "Prompt Engineering", "desc": "Illustrative frequency: 45%"},
        ],
        "data_notice": f"Illustrative seed values for {industry}; not live market data.",
    }
