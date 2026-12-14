import asyncio
import uuid

from agents.pipeline import run_agent_pipeline
from agents.extractor import ExtractorAgent
from agents.scout import ScoutAgent
from agents.matchmaker import CriticAgent
from agents.mentor import MentorAgent
from agents.designer import AlchemistAgent
from agents.factuality import build_factual_preview
from db import crud, models
from db.database import async_session


async def process_analysis(analysis_id: str) -> None:
    async with async_session() as db:
        analysis = await crud.get_analysis(db, analysis_id)
        if not analysis:
            raise ValueError(f"Analysis {analysis_id} not found")
        await crud.update_analysis(
            db,
            analysis_id,
            {"status": "running", "progress": 0, "error_message": None},
        )
        resume = await db.get(models.Resume, analysis.resume_id)
        if not resume:
            raise ValueError("Resume not found")

        async def save_progress(progress: int, field: str, value: dict):
            await crud.update_analysis(db, analysis_id, {field: value, "progress": progress})

        job_context = (
            f"Target role: {analysis.target_role}\n"
            + (f"Target company: {analysis.target_company}\n" if analysis.target_company else "")
            + f"Requirements:\n{analysis.job_description}"
        )
        result = await run_agent_pipeline(
            resume.raw_text,
            job_context,
            analysis.industry,
            lambda _: "Use only facts in the resume and requirements in the supplied job description.",
            ExtractorAgent(),
            ScoutAgent(),
            CriticAgent(),
            MentorAgent(),
            AlchemistAgent(),
            save_progress,
            match_job_description=analysis.job_description,
        )
        result["resume_preview"] = build_factual_preview(
            resume.raw_text,
            result["agent_critic_output"],
            result["agent_alchemist_output"],
        )
        for missing_skill in result["agent_critic_output"].get("missing_critical", []):
            db.add(
                models.Task(
                    id=uuid.uuid4(),
                    user_id=analysis.user_id,
                    analysis_id=analysis.id,
                    skill=missing_skill["keyword"],
                    description=(
                        "Requested in the supplied job description but not verified in this resume. "
                        "Only add it if it reflects your real experience."
                    ),
                    priority="high",
                    completed=False,
                )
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
                "progress": 100,
                "status": "completed",
                "error_message": None,
            },
        )
