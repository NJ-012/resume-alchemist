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
from tasks.analysis import run_analysis_background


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
    async def test_background_failure_is_saved_as_an_error(self):
        db = SimpleNamespace()
        session_context = AsyncMock()
        session_context.__aenter__.return_value = db
        with (
            patch("tasks.analysis.process_analysis", new=AsyncMock(side_effect=RuntimeError("stub failure"))),
            patch("tasks.analysis.async_session", return_value=session_context),
            patch("tasks.analysis.crud.update_analysis", new=AsyncMock()) as update_status,
        ):
            await run_analysis_background("synthetic-analysis")
        update_status.assert_awaited_once_with(
            db,
            "synthetic-analysis",
            {
                "status": "error",
                "error_message": "AI analysis failed. Check Gemini configuration and try again.",
            },
        )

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
