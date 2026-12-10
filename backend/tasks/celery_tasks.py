import asyncio
import logging
from celery import Celery
from asgiref.sync import async_to_sync

from core.config import settings
from db.database import async_session
from db import crud, models
from agents.factuality import build_factual_preview
from agents.pipeline import run_agent_pipeline
from agents.extractor import ExtractorAgent
from agents.scout import ScoutAgent
from agents.matchmaker import CriticAgent
from agents.mentor import MentorAgent
from agents.designer import AlchemistAgent
from rag.retriever import get_context

logger = logging.getLogger(__name__)
celery_app = Celery("resume_alchemist", broker=settings.REDIS_URL, backend=settings.REDIS_URL)

async def process_analysis(analysis_id: str):
    async with async_session() as db:
        analysis = await crud.get_analysis(db, analysis_id)
        if not analysis:
            raise ValueError(f"Analysis {analysis_id} not found")
        await crud.update_analysis(db, analysis_id, {"status": "running", "progress": 0, "error_message": None})
        resume = await db.get(models.Resume, analysis.resume_id)
        if not resume:
            raise ValueError("Resume not found")

        raw_text = resume.raw_text

        async def save_progress(progress: int, field: str, value: dict):
            await crud.update_analysis(db, analysis_id, {field: value, "progress": progress})

        def rag_context_for(extracted: dict) -> str:
            skills = extracted.get("skills", {})
            resume_skills = skills.get("technical", []) + skills.get("soft", []) if isinstance(skills, dict) else []
            return get_context(analysis.industry, resume_skills)

        result = await run_agent_pipeline(
            raw_text,
            analysis.job_description,
            analysis.industry,
            rag_context_for,
            ExtractorAgent(),
            ScoutAgent(),
            CriticAgent(),
            MentorAgent(),
            AlchemistAgent(),
            save_progress,
        )
        await crud.update_analysis(
            db,
            analysis_id,
            {
                **result,
                "match_score": result["jd_match_estimate"],
                "ats_score": None,
                "keyword_score": None,
                "overall_score": result["jd_match_estimate"],
                "progress": 5,
                "status": "completed",
                "error_message": None,
            },
        )

async def set_failure_status(analysis_id: str, status: str):
    async with async_session() as db:
        await crud.update_analysis(
            db,
            analysis_id,
            {
                "status": status,
                "error_message": "Analysis failed. Please retry." if status == "error" else None,
            },
        )


@celery_app.task(bind=True, name="run_analysis", max_retries=2)
def run_analysis_task(self, analysis_id: str):
    try:
        return async_to_sync(process_analysis)(analysis_id)
    except Exception as exc:
        logger.error(
            "Analysis worker failed for analysis %s (exception_type=%s)",
            analysis_id,
            type(exc).__name__,
        )
        retrying = self.request.retries < self.max_retries
        async_to_sync(set_failure_status)(analysis_id, "queued" if retrying else "error")
        if retrying:
            raise self.retry(countdown=2 ** (self.request.retries + 1))
        raise RuntimeError("Analysis task failed") from None
