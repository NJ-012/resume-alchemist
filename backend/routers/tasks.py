import uuid
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from core.auth import get_current_principal
from db import crud, models
from db.database import get_db

router = APIRouter()


class CreateTaskRequest(BaseModel):
    analysis_id: str
    skill: str
    description: str
    priority: Literal["critical", "high", "medium"]


class UpdateTaskRequest(BaseModel):
    completed: bool


async def _owned_task(db: AsyncSession, task_id: str, user_id):
    try:
        task_uuid = uuid.UUID(task_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Task not found") from exc
    task = await db.scalar(
        select(models.Task).where(models.Task.id == task_uuid, models.Task.user_id == user_id)
    )
    if task is None:
        raise HTTPException(status_code=404, detail="Task not found")
    return task


@router.post("/api/tasks")
async def create_task(
    req: CreateTaskRequest,
    db: AsyncSession = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    try:
        analysis_uuid = uuid.UUID(req.analysis_id)
    except ValueError as exc:
        raise HTTPException(status_code=404, detail="Analysis not found") from exc
    user = await crud.ensure_user(db, principal["clerk_id"], principal.get("email"))
    analysis = await db.scalar(
        select(models.Analysis).where(
            models.Analysis.id == analysis_uuid,
            models.Analysis.user_id == user.id,
        )
    )
    if analysis is None:
        raise HTTPException(status_code=404, detail="Analysis not found")
    task = await crud.create_task(
        db,
        {
            "id": uuid.uuid4(),
            "user_id": user.id,
            "analysis_id": analysis_uuid,
            "skill": req.skill,
            "description": req.description,
            "priority": req.priority,
            "completed": False,
        },
    )
    return {
        "id": str(task.id),
        "analysis_id": str(task.analysis_id),
        "skill": task.skill,
        "description": task.description,
        "priority": task.priority,
        "completed": task.completed,
        "created_at": task.created_at,
    }


@router.get("/api/tasks")
async def get_user_tasks(
    db: AsyncSession = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    user = await crud.ensure_user(db, principal["clerk_id"], principal.get("email"))
    result = await db.execute(
        select(models.Task)
        .where(models.Task.user_id == user.id)
        .order_by(desc(models.Task.created_at))
    )
    tasks = result.scalars().all()
    priority_order = {"critical": 0, "high": 1, "medium": 2}
    tasks = sorted(tasks, key=lambda task: priority_order.get(task.priority.lower(), 99))
    return {
        "tasks": [
            {
                "id": str(task.id),
                "analysis_id": str(task.analysis_id),
                "skill": task.skill,
                "description": task.description,
                "priority": task.priority,
                "completed": task.completed,
                "created_at": task.created_at,
            }
            for task in tasks
        ],
        "counts": {
            "total": len(tasks),
            "completed": sum(task.completed for task in tasks),
            "by_priority": {
                level: sum(task.priority.lower() == level for task in tasks)
                for level in priority_order
            },
        },
    }


@router.patch("/api/tasks/{task_id}")
async def update_task(
    task_id: str,
    req: UpdateTaskRequest,
    db: AsyncSession = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    user = await crud.ensure_user(db, principal["clerk_id"], principal.get("email"))
    task = await _owned_task(db, task_id, user.id)
    task.completed = req.completed
    await db.commit()
    await db.refresh(task)
    return {"id": str(task.id), "completed": task.completed}


@router.delete("/api/tasks/{task_id}", status_code=204)
async def delete_task(
    task_id: str,
    db: AsyncSession = Depends(get_db),
    principal: dict = Depends(get_current_principal),
):
    user = await crud.ensure_user(db, principal["clerk_id"], principal.get("email"))
    task = await _owned_task(db, task_id, user.id)
    await db.delete(task)
    await db.commit()
    return None
