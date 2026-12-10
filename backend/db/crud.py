import uuid

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from . import models

async def get_user_by_email(db: AsyncSession, email: str):
    result = await db.execute(select(models.User).where(models.User.email == email))
    return result.scalars().first()

async def create_user(db: AsyncSession, user_data: dict):
    user = models.User(**user_data)
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user

async def ensure_user(db: AsyncSession, clerk_id: str, email: str | None = None):
    result = await db.execute(select(models.User).where(models.User.clerk_id == clerk_id))
    user = result.scalars().first()
    if user:
        if email and user.email != email:
            user.email = email
            await db.commit()
            await db.refresh(user)
        return user

    user = models.User(clerk_id=clerk_id, email=email)
    db.add(user)
    await db.commit()
    await db.refresh(user)
    return user

async def create_resume(db: AsyncSession, resume_data: dict):
    resume = models.Resume(**resume_data)
    db.add(resume)
    await db.commit()
    await db.refresh(resume)
    return resume

async def create_analysis(db: AsyncSession, analysis_data: dict):
    analysis = models.Analysis(**analysis_data)
    db.add(analysis)
    await db.commit()
    await db.refresh(analysis)
    return analysis

async def get_analysis(db: AsyncSession, analysis_id: str):
    if isinstance(analysis_id, str):
        try:
            analysis_id = uuid.UUID(analysis_id)
        except ValueError:
            return None
    result = await db.execute(select(models.Analysis).where(models.Analysis.id == analysis_id))
    return result.scalars().first()

async def update_analysis(db: AsyncSession, analysis_id: str, update_data: dict):
    analysis = await get_analysis(db, analysis_id)
    if not analysis:
        return None
    for key, value in update_data.items():
        setattr(analysis, key, value)
    db.add(analysis)
    await db.commit()
    await db.refresh(analysis)
    return analysis

async def create_task(db: AsyncSession, task_data: dict):
    task = models.Task(**task_data)
    db.add(task)
    await db.commit()
    await db.refresh(task)
    return task
