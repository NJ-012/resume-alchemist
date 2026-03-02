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
    job_description: str
    industry: str
    user_id: str

class LabScoreRequest(BaseModel):
    resume_text: str
    job_description: str

@router.post("/api/analyze")
async def start_analysis(req: AnalyzeRequest, db: AsyncSession = Depends(get_db)):
    analysis_id = uuid.uuid4()
    
    analysis_data = {
        "id": analysis_id,
        "user_id": req.user_id,
        "resume_id": req.resume_id,
        "job_description": req.job_description,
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
        
    return {
        "agent_a": analysis.agent_a_output,
        "agent_b": analysis.agent_b_output,
        "agent_c": analysis.agent_c_output,
        "scores": {
            "ats": analysis.ats_score,
            "keyword": analysis.keyword_score,
            "format": analysis.format_score,
            "overall": analysis.overall_score
        }
    }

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
