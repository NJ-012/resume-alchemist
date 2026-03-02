import os
import asyncio
from celery import Celery
from asgiref.sync import async_to_sync

from db.database import async_session
from db import crud, models
from agents.extractor import ExtractorAgent
from agents.matchmaker import MatchmakerAgent
from agents.designer import DesignerAgent
from rag.retriever import get_context

REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379")
celery_app = Celery("resume_alchemist", broker=REDIS_URL, backend=REDIS_URL)

async def process_analysis(analysis_id: str):
    async with async_session() as db:
        analysis = await crud.get_analysis(db, analysis_id)
        if not analysis:
            raise ValueError(f"Analysis {analysis_id} not found")
        
        try:
            # Step 1: Status running, progress 0
            await crud.update_analysis(db, analysis_id, {"status": "running", "progress": 0})
            
            # Ensure resume exists
            resume = await db.get(models.Resume, analysis.resume_id)
            if not resume:
                raise ValueError("Resume not found")
            
            raw_text = resume.raw_text
            job_description = analysis.job_description
            industry = analysis.industry
            
            # Step 2: Call Agent A -> progress 1
            agent_a = ExtractorAgent()
            agent_a_output = await agent_a.run(raw_text)
            
            await crud.update_analysis(db, analysis_id, {"agent_a_output": agent_a_output, "progress": 1})
            
            # Step 3: Call RAG Retriever
            skills = agent_a_output.get("skills", {}).get("technical", []) + agent_a_output.get("skills", {}).get("soft", [])
            rag_context = get_context(industry, skills)
            
            # Step 4: Call Agent B and Agent C in parallel -> progress 2
            agent_b = MatchmakerAgent()
            agent_c = DesignerAgent()
            
            async def run_b():
                return await agent_b.run(agent_a_output, job_description, rag_context)
            
            async def run_c(b_task):
                b_output = await b_task
                return await agent_c.run(agent_a_output, b_output, job_description)

            b_task = asyncio.create_task(run_b())
            c_task = asyncio.create_task(run_c(b_task))
            
            b_result, c_result = await asyncio.gather(b_task, c_task)
            
            await crud.update_analysis(db, analysis_id, {
                "agent_b_output": b_result,
                "agent_c_output": c_result,
                "progress": 2
            })
            
            # Step 5: Finalize -> progress 3, status done
            b_parsed = b_result if isinstance(b_result, dict) else {}
            await crud.update_analysis(db, analysis_id, {
                "ats_score": b_parsed.get("ats_score", 0),
                "keyword_score": b_parsed.get("keyword_score", 0),
                "overall_score": b_parsed.get("overall_score", 0),
                "progress": 3,
                "status": "done"
            })

        except Exception as e:
            await crud.update_analysis(db, analysis_id, {"status": "error", "error_message": str(e)})
            raise e

@celery_app.task(name="run_analysis")
def run_analysis_task(analysis_id: str):
    return async_to_sync(process_analysis)(analysis_id)
