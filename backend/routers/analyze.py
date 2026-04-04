import uuid
import re
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel

from typing import List, Optional

from db.database import get_db
from db import crud
from db.models import Analysis, Resume
from tasks.celery_tasks import run_analysis_task

router = APIRouter()

class AnalyzeRequest(BaseModel):
    resume_id: str
    target_role: str
    target_company: Optional[str] = None
    job_description_reqs: Optional[str] = None
    industry: str
    user_id: str

class LabScoreRequest(BaseModel):
    resume_text: str
    job_description: str

@router.post("/api/analyze")
async def start_analysis(req: AnalyzeRequest, db: AsyncSession = Depends(get_db)):
    analysis_id = uuid.uuid4()
    
    # Construct job description internally since frontend splits it
    constructed_jd = f"Role: {req.target_role}\n"
    if req.target_company:
        constructed_jd += f"Company Context: {req.target_company}\n"
    if req.job_description_reqs:
        constructed_jd += f"Requirements: {req.job_description_reqs}\n"

    analysis_data = {
        "id": analysis_id,
        "user_id": req.user_id,
        "resume_id": req.resume_id,
        "job_description": constructed_jd,
        "target_company": req.target_company,
        "target_role": req.target_role,
        "industry": req.industry,
        "status": "queued",
        "progress": 0
    }
    
    await crud.create_analysis(db, analysis_data)
    
    # Dispatch Celery
    task = run_analysis_task.delay(str(analysis_id))
    
    await crud.update_analysis(db, str(analysis_id), {"celery_task_id": task.id})
    
    return {
        "analysis_id": str(analysis_id),
        "job_id": task.id,
        "status": "queued"
    }

@router.get("/api/analyze/{analysis_id}/status")
async def get_analysis_status(analysis_id: str, db: AsyncSession = Depends(get_db)):
    analysis = await crud.get_analysis(db, analysis_id)
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found")
        
    return {
        "status": analysis.status,
        "progress": analysis.progress,
        "error_message": analysis.error_message
    }

@router.get("/api/result/{analysis_id}")
async def get_analysis_result(analysis_id: str, db: AsyncSession = Depends(get_db)):
    analysis = await crud.get_analysis(db, analysis_id)
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found")
        
    # Build structured AnalysisResponse from DB fields
    from schemas import AnalysisResponse, MissingSkill, LearningResource, SuggestedProject
    
    critic_out = analysis.agent_critic_output or {}
    mentor_out = analysis.agent_mentor_output or {}
    
    missing_skills = [
        MissingSkill(**skill) for skill in critic_out.get('missing_critical', [])
    ]
    
    learning_roadmap = mentor_out.get('learning_roadmap', {})
    suggested_projects = mentor_out.get('suggested_projects', [])
    
    return AnalysisResponse(
        match_score=analysis.match_score or 0,
        missing_skills=missing_skills,
        learning_roadmap=learning_roadmap,
        suggested_projects=suggested_projects,
        agent_scout_output=analysis.agent_scout_output,
        agent_critic_output=analysis.agent_critic_output, 
        agent_mentor_output=analysis.agent_mentor_output,
        agent_alchemist_output=analysis.agent_alchemist_output,
        ats_score=analysis.ats_score,
        keyword_score=analysis.keyword_score,
        overall_score=analysis.overall_score
    )

@router.post("/api/lab/score")
async def lab_score(req: LabScoreRequest):
    jd_words = re.findall(r'\b\w+\b', req.job_description.lower())
    resume_words = set(re.findall(r'\b\w+\b', req.resume_text.lower()))
    
    # Very basic TF-IDF mock / keyword counting constraint (< 200ms real-time pure python)
    from collections import Counter
    jd_counts = Counter(jd_words)
    
    # Exclude common stop words roughly
    stop_words = {"the","and","or","to","a","in","for","of","with","on","as","an"}
    top_keywords = [w for w, c in jd_counts.most_common(20) if w not in stop_words][:10]
    
    hot_keywords = []
    matches = 0
    for kw in top_keywords:
        present = kw in resume_words
        if present:
            matches += 1
        hot_keywords.append({
            "keyword": kw,
            "present": present,
            "importance": "high"
        })
        
    keyword_score = int((matches / len(top_keywords)) * 100) if top_keywords else 100
    ats_score = min(100, keyword_score + 10) # Mock correlation
    format_score = 85 # Mock heuristic
    
    return {
        "ats_score": ats_score,
        "keyword_score": keyword_score,
        "format_score": format_score,
        "hot_keywords": hot_keywords,
        "ats_warnings": ["Ensure standard margins", "Avoid complex tables"]
    }

class GenerateResumeRequest(BaseModel):
    selected_tasks: List[str]

@router.post("/api/analyze/{analysis_id}/generate_resume")
async def generate_resume_endpoint(analysis_id: str, req: GenerateResumeRequest, db: AsyncSession = Depends(get_db)):
    analysis = await crud.get_analysis(db, analysis_id)
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found")
        
    # Ideally trigger a Celery job to call Agent Alchemist with selected tasks.
    # We will mock the output creation for now with a slight delay, simulating the Alchemist AI.
    
    import asyncio
    await asyncio.sleep(2)
    
    mock_resume = f"""
# Your Optimized Resume
## Role: {analysis.target_role} 
## Target Company: {analysis.target_company or 'General Application'}

**Summary**
An experienced professional who has upgraded their skills based on targeted market feedback. Ready to excel in {analysis.industry}.

**Integrated Skills (from checklist)**
- {', '.join(req.selected_tasks) if req.selected_tasks else 'Core fundamental skills'}

**Experience**
... (ATS compliance formatting ensured) ...
"""

    return {"status": "success", "generated_resume": mock_resume}

