import re
import uuid
from typing import Optional

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import delete
from sqlalchemy.ext.asyncio import AsyncSession

from core.auth import get_current_principal
from db import crud
from db.database import get_db
from db.models import Analysis, Resume, Task
from schemas import AnalysisResponse, MissingSkill
from services.matching import calculate_jd_match
from core.config import settings
from tasks.analysis import run_analysis_background

router = APIRouter()


class AnalyzeRequest(BaseModel):
    resume_id: str
    target_role: str = Field(min_length=2, max_length=200)
    target_company: Optional[str] = Field(default=None, max_length=200)
    job_description_reqs: str = Field(min_length=10, max_length=20000)
    industry: str = Field(min_length=2, max_length=100)


class LabScoreRequest(BaseModel):
    resume_text: str = Field(min_length=1, max_length=200000)
    job_description: str = Field(min_length=1, max_length=20000)


class GenerateResumeRequest(BaseModel):
    selected_tasks: list[str] = Field(default_factory=list)


async def _owned_analysis(
    db: AsyncSession, analysis_id: str, principal: dict
) -> Analysis:
    try:
        analysis_uuid = uuid.UUID(analysis_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Analysis not found") from exc
    user = await crud.ensure_user(db, principal["clerk_id"], principal.get("email"))
    analysis = await crud.get_analysis(db, analysis_uuid)
    if analysis is None or analysis.user_id != user.id:
        raise HTTPException(status_code=404, detail="Analysis not found")
    return analysis


@router.post("/api/analyze")
async def start_analysis(
    req: AnalyzeRequest,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    if not settings.GEMINI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="AI tailoring is unavailable because GEMINI_API_KEY is not configured.",
        )
    try:
        resume_uuid = uuid.UUID(req.resume_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Resume not found") from exc
    user = await crud.ensure_user(db, principal["clerk_id"], principal.get("email"))
    resume = await db.get(Resume, resume_uuid)
    if resume is None or resume.user_id != user.id:
        raise HTTPException(status_code=404, detail="Resume not found")

    analysis_id = uuid.uuid4()
    job_description = req.job_description_reqs
    await crud.create_analysis(
        db,
        {
            "id": analysis_id,
            "user_id": user.id,
            "resume_id": resume_uuid,
            "job_description": job_description,
            "target_company": req.target_company,
            "target_role": req.target_role,
            "industry": req.industry,
            "status": "queued",
            "progress": 0,
        },
    )
    background_tasks.add_task(run_analysis_background, str(analysis_id))
    return {"analysis_id": str(analysis_id), "job_id": str(analysis_id), "status": "queued"}


@router.post("/api/analyze/{analysis_id}/retry")
async def retry_analysis(
    analysis_id: str,
    background_tasks: BackgroundTasks,
    db: AsyncSession = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    if not settings.GEMINI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="AI tailoring is unavailable because GEMINI_API_KEY is not configured.",
        )
    analysis = await _owned_analysis(db, analysis_id, principal)
    if analysis.status != "error":
        raise HTTPException(status_code=409, detail="Only failed analyses can be retried.")
    if await db.get(Resume, analysis.resume_id) is None:
        raise HTTPException(status_code=404, detail="Resume not found")

    await db.execute(delete(Task).where(Task.analysis_id == analysis.id))
    await crud.update_analysis(
        db,
        analysis_id,
        {
            "status": "queued",
            "progress": 0,
            "error_message": None,
            "agent_a_output": None,
            "agent_scout_output": None,
            "agent_critic_output": None,
            "agent_mentor_output": None,
            "agent_alchemist_output": None,
            "resume_preview": None,
            "match_score": None,
            "ats_score": None,
            "keyword_score": None,
            "overall_score": None,
        },
    )
    background_tasks.add_task(run_analysis_background, analysis_id)
    return {"analysis_id": analysis_id, "status": "queued"}


@router.get("/api/analyze/{analysis_id}/status")
async def get_analysis_status(
    analysis_id: str,
    db: AsyncSession = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    analysis = await _owned_analysis(db, analysis_id, principal)
    return {
        "status": analysis.status,
        "progress": analysis.progress,
        "error_message": analysis.error_message,
    }


@router.get("/api/result/{analysis_id}", response_model=AnalysisResponse)
async def get_analysis_result(
    analysis_id: str,
    db: AsyncSession = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    analysis = await _owned_analysis(db, analysis_id, principal)
    if analysis.status != "completed":
        raise HTTPException(status_code=409, detail="Analysis is not complete")
    critic_output = analysis.agent_critic_output or {}
    mentor_output = analysis.agent_mentor_output or {}
    missing_skills = [
        MissingSkill(**item)
        for item in critic_output.get("missing_critical", [])
        if isinstance(item, dict)
    ]
    return AnalysisResponse(
        jd_match_estimate=analysis.match_score or 0,
        status=analysis.status,
        job_description=analysis.job_description or "",
        resume_id=str(analysis.resume_id),
        resume_preview=analysis.resume_preview,
        missing_skills=missing_skills,
        learning_roadmap=mentor_output.get("learning_roadmap", {}),
        suggested_projects=mentor_output.get("suggested_projects", []),
        agent_scout_output=analysis.agent_scout_output,
        agent_critic_output=analysis.agent_critic_output,
        agent_mentor_output=analysis.agent_mentor_output,
        agent_alchemist_output=analysis.agent_alchemist_output,
        ats_score=analysis.ats_score,
        keyword_score=analysis.keyword_score,
        overall_score=analysis.overall_score,
    )


@router.post("/api/lab/score")
async def lab_score(req: LabScoreRequest):
    return calculate_jd_match(req.resume_text, req.job_description)


@router.get("/api/analyze/{analysis_id}/preview")
async def get_saved_preview(
    analysis_id: str,
    db: AsyncSession = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    analysis = await _owned_analysis(db, analysis_id, principal)
    if analysis.status != "completed" or not analysis.resume_preview:
        raise HTTPException(status_code=409, detail="Resume preview is not ready")
    return analysis.resume_preview


@router.post("/api/analyze/{analysis_id}/generate_resume")
async def generate_resume_endpoint(
    analysis_id: str,
    req: GenerateResumeRequest,
    db: AsyncSession = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    del req
    analysis = await _owned_analysis(db, analysis_id, principal)
    if analysis.status != "completed" or not analysis.resume_preview:
        raise HTTPException(status_code=409, detail="Resume preview is not ready")
    return {"status": "success", "resume_preview": analysis.resume_preview}
