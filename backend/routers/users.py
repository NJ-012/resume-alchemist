from fastapi import APIRouter, HTTPException, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import desc
from pydantic import BaseModel
from typing import Optional

from db.database import get_db
from db import models

router = APIRouter()

class UserUpsertRequest(BaseModel):
    clerk_id: str
    email: str
    name: Optional[str] = None

@router.post("/api/users")
async def upsert_user(req: UserUpsertRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(models.User).where(models.User.clerk_id == req.clerk_id))
    user = result.scalars().first()
    
    if not user:
        user = models.User(
            clerk_id=req.clerk_id,
            email=req.email,
            name=req.name
        )
        db.add(user)
    else:
        user.email = req.email
        if req.name:
            user.name = req.name
            
    await db.commit()
    await db.refresh(user)
    return {
        "id": user.id,
        "clerk_id": user.clerk_id,
        "email": user.email,
        "name": user.name,
        "plan": user.plan
    }

@router.get("/api/users/{user_id}/analyses")
async def get_user_analyses(
    user_id: str, 
    page: int = Query(1, ge=1), 
    limit: int = Query(10, ge=1, le=100), 
    db: AsyncSession = Depends(get_db)
):
    offset = (page - 1) * limit
    
    result = await db.execute(select(models.Analysis).where(models.Analysis.user_id == user_id).order_by(desc(models.Analysis.created_at)).offset(offset).limit(limit))
    analyses = result.scalars().all()
    
    # Return brief mappings
    return {"analyses": [{
        "id": a.id,
        "job_description": a.job_description,
        "industry": a.industry,
        "status": a.status,
        "created_at": a.created_at,
        "scores": {
            "ats": a.ats_score,
            "overall": a.overall_score
        }
    } for a in analyses]}
