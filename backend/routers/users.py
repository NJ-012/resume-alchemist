from fastapi import APIRouter, Depends, Query
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.auth import get_current_principal
from db import crud, models
from db.database import get_db

router = APIRouter()


@router.get("/api/users/me/analyses")
async def get_user_analyses(
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    user = await crud.ensure_user(db, principal["clerk_id"], principal.get("email"))
    offset = (page - 1) * limit
    result = await db.execute(
        select(models.Analysis)
        .where(models.Analysis.user_id == user.id)
        .order_by(desc(models.Analysis.created_at))
        .offset(offset)
        .limit(limit)
    )
    analyses = result.scalars().all()
    return {
        "analyses": [
            {
                "id": str(item.id),
                "target_role": item.target_role,
                "target_company": item.target_company,
                "job_description": item.job_description,
                "industry": item.industry,
                "status": item.status,
                "created_at": item.created_at,
                "scores": {"match": item.match_score},
            }
            for item in analyses
        ]
    }
