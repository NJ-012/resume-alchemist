import uuid
from fastapi import APIRouter, HTTPException, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import desc
from pydantic import BaseModel
from typing import Optional

from db.database import get_db
from db.models import Task
from db import crud

router = APIRouter()

class CreateTaskRequest(BaseModel):
    user_id: str
    analysis_id: str
    skill: str
    description: str
    priority: str

class UpdateTaskRequest(BaseModel):
    completed: bool

@router.post("/api/tasks")
async def create_task(req: CreateTaskRequest, db: AsyncSession = Depends(get_db)):
    task_id = uuid.uuid4()
    task_data = {
        "id": task_id,
        "user_id": req.user_id,
        "analysis_id": req.analysis_id,
        "skill": req.skill,
        "description": req.description,
        "priority": req.priority,
        "completed": False
    }
    task = await crud.create_task(db, task_data)
    
    return {
        "id": task.id,
        "user_id": task.user_id,
        "analysis_id": task.analysis_id,
        "skill": task.skill,
        "description": task.description,
        "priority": task.priority,
        "completed": task.completed,
        "created_at": task.created_at
    }

@router.get("/api/tasks/{user_id}")
async def get_user_tasks(user_id: str, db: AsyncSession = Depends(get_db)):
    # Sort by priority (using manual sorting of specific priority strings or just natural sort depending on enum. 
    # Critical -> High -> Medium. Better handled in python for small sets or specific case orders in SQL.
    # We will fetch and sort in python for simplicity
    
    result = await db.execute(select(Task).where(Task.user_id == user_id).order_by(desc(Task.created_at)))
    tasks = result.scalars().all()
    
    priority_order = {"critical": 0, "high": 1, "medium": 2}
    sorted_tasks = sorted(tasks, key=lambda x: priority_order.get(x.priority.lower(), 99))
    
    completed = sum(1 for t in sorted_tasks if t.completed)
    by_priority = {
        "critical": sum(1 for t in sorted_tasks if t.priority.lower() == "critical"),
        "high":     sum(1 for t in sorted_tasks if t.priority.lower() == "high"),
        "medium":   sum(1 for t in sorted_tasks if t.priority.lower() == "medium"),
    }
    
    return {
        "tasks": [{
            "id": t.id,
            "analysis_id": t.analysis_id,
            "skill": t.skill,
            "description": t.description,
            "priority": t.priority,
            "completed": t.completed,
            "created_at": t.created_at
        } for t in sorted_tasks],
        "counts": {
            "total": len(sorted_tasks),
            "completed": completed,
            "by_priority": by_priority
        }
    }

@router.patch("/api/tasks/{task_id}")
async def update_task(task_id: str, req: UpdateTaskRequest, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalars().first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
        
    task.completed = req.completed
    await db.commit()
    await db.refresh(task)
    
    return {
        "id": task.id,
        "completed": task.completed
    }

@router.delete("/api/tasks/{task_id}", status_code=204)
async def delete_task(task_id: str, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Task).where(Task.id == task_id))
    task = result.scalars().first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
        
    await db.delete(task)
    await db.commit()
    return None
