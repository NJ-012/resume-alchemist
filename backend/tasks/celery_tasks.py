import os
import asyncio
from celery import Celery
from asgiref.sync import async_to_sync

from db.database import async_session as sessionmaker
from db import crud, models
from agents.extractor import ExtractorAgent
from agents.scout import ScoutAgent
from agents.matchmaker import CriticAgent
from agents.mentor import MentorAgent
from agents.designer import AlchemistAgent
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
            
            # Step 2: Agent A (Extractor) -> progress 1
            agent_a = ExtractorAgent()
            agent_a_output = await agent_a.run(raw_text)
            await crud.update_analysis(db, analysis_id, {"agent_a_output": agent_a_output, "progress": 1})
            
            # Step 3: Agent 1 Scout (JD intel) -> progress 2
            scout = ScoutAgent()
            scout_output = await scout.run(job_description, industry)
            await crud.update_analysis(db, analysis_id, {"agent_scout_output": scout_output, "progress": 2})
            
            # Step 4: RAG + Agent 2 Critic (Gap matrix) -> progress 3  
            skills = agent_a_output.get("skills", {}).get("technical", []) + agent_a_output.get("skills", {}).get("soft", [])
            rag_context = get_context(industry, skills)
            critic = CriticAgent()
            critic_output = await critic.run(agent_a_output, job_description, rag_context)
            await crud.update_analysis(db, analysis_id, {"agent_critic_output": critic_output, "progress": 3})
            
            # Step 5: Parallel Agent 3 Mentor + Agent 4 Alchemist -> progress 4
            mentor = MentorAgent()
            alchemist = AlchemistAgent()
            
            async def run_mentor():
                missing = critic_output.get("missing_critical", [])
                return await mentor.run(missing, industry, agent_a_output)
            
            async def run_alchemist():
                return await alchemist.run(agent_a_output, critic_output, job_description)
            
            mentor_task = asyncio.create_task(run_mentor())
            alchemist_task = asyncio.create_task(run_alchemist())
            
            mentor_result, alchemist_result = await asyncio.gather(mentor_task, alchemist_task)
            
            await crud.update_analysis(db, analysis_id, {
                "agent_mentor_output": mentor_result,
                "agent_alchemist_output": alchemist_result, 
                "progress": 4
            })
            
            # Step 6: Compute match_score etc. -> done
            critic_parsed = critic_output if isinstance(critic_output, dict) else {}
            match_score = critic_parsed.get("overall_score", 0) / 100.0  # Normalize to 0-1
            
            await crud.update_analysis(db, analysis_id, {
                "match_score": match_score * 100,  # Store as %
                "ats_score": critic_parsed.get("ats_score"),
                "keyword_score": critic_parsed.get("keyword_score"), 
                "overall_score": critic_parsed.get("overall_score"),
                "progress": 5,
                "status": "done"
            })

        except Exception as e:
            await crud.update_analysis(db, analysis_id, {"status": "error", "error_message": str(e)})
            raise e

@celery_app.task(name="run_analysis")
def run_analysis_task(analysis_id: str):
    return async_to_sync(process_analysis)(analysis_id)
