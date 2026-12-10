import asyncio
import sys
import unittest
import uuid
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi import HTTPException
from routers.analyze import get_analysis_status
from routers.upload import delete_resume
from tasks.celery_tasks import run_analysis_task
from celery.exceptions import Retry


class FakeDatabase:
    def __init__(self, resume=None):
        self.resume = resume
        self.deleted = []
        self.committed = False

    async def scalar(self, _statement):
        return self.resume

    async def scalars(self, _statement):
        return SimpleNamespace(all=lambda: [])

    async def delete(self, value):
        self.deleted.append(value)

    async def commit(self):
        self.committed = True


class OwnershipAndDeletionTests(unittest.IsolatedAsyncioTestCase):
    async def test_worker_failure_is_retried_and_not_reported_as_success(self):
        with (
            patch("tasks.celery_tasks.process_analysis", new=AsyncMock(side_effect=RuntimeError("stub failure"))),
            patch("tasks.celery_tasks.set_failure_status", new=AsyncMock()) as update_status,
            patch("tasks.celery_tasks.run_analysis_task.retry", side_effect=Retry()) as retry,
        ):
            with self.assertRaises(Retry):
                await asyncio.to_thread(run_analysis_task.run, "synthetic-analysis")
        retry.assert_called_once()
        update_status.assert_awaited_once_with("synthetic-analysis", "queued")

    async def test_analysis_is_not_visible_to_another_clerk_user(self):
        other_user_id = uuid.uuid4()
        analysis = SimpleNamespace(user_id=other_user_id, status="completed", progress=5)
        with (
            patch("routers.analyze.crud.ensure_user", new=AsyncMock(return_value=SimpleNamespace(id=uuid.uuid4()))),
            patch("routers.analyze.crud.get_analysis", new=AsyncMock(return_value=analysis)),
        ):
            with self.assertRaises(HTTPException) as raised:
                await get_analysis_status(
                    str(uuid.uuid4()),
                    FakeDatabase(),
                    {"clerk_id": "user_requesting", "email": None},
                )
        self.assertEqual(raised.exception.status_code, 404)

    async def test_resume_deletion_removes_owned_record_and_children(self):
        owner_id = uuid.uuid4()
        resume = SimpleNamespace(id=uuid.uuid4(), user_id=owner_id, file_url=None)
        db = FakeDatabase(resume)
        with patch(
            "routers.upload.crud.ensure_user",
            new=AsyncMock(return_value=SimpleNamespace(id=owner_id)),
        ):
            response = await delete_resume(
                str(resume.id),
                db,
                {"clerk_id": "resume_owner", "email": None},
            )
        self.assertIsNone(response)
        self.assertEqual(db.deleted, [resume])
        self.assertTrue(db.committed)


if __name__ == "__main__":
    unittest.main()
