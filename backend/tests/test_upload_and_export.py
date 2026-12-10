import io
import sys
import unittest
import uuid
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi import HTTPException
from routers.demo import export_demo_pdf, get_demo
from routers.export import ExportPdfRequest, export_pdf
from routers.upload import MAX_FILE_SIZE, _read_limited, upload_resume
from starlette.datastructures import Headers, UploadFile
from docx import Document
import fitz


class UploadAndExportTests(unittest.IsolatedAsyncioTestCase):
    async def test_invalid_type_and_oversized_upload_are_rejected(self):
        image = UploadFile(
            filename="synthetic.png",
            file=io.BytesIO(b"not a resume"),
            headers=Headers({"content-type": "image/png"}),
        )
        with self.assertRaises(HTTPException) as raised:
            await upload_resume(image, None, SimpleNamespace(), {"clerk_id": "test", "email": None})
        self.assertEqual(raised.exception.status_code, 415)

        oversized = UploadFile(filename="large.pdf", file=io.BytesIO(b"x" * (MAX_FILE_SIZE + 1)))
        with self.assertRaises(HTTPException) as raised:
            await _read_limited(oversized)
        self.assertEqual(raised.exception.status_code, 413)

    async def test_pasted_resume_is_saved_without_creating_a_file(self):
        db = SimpleNamespace()
        db_user = SimpleNamespace(id=uuid.uuid4())
        with (
            patch("routers.upload.crud.ensure_user", new=AsyncMock(return_value=db_user)),
            patch("routers.upload.crud.create_resume", new=AsyncMock()) as create_resume,
        ):
            result = await upload_resume(
                None,
                "Synthetic Candidate\nBuilt a small Python service.",
                db,
                {"clerk_id": "synthetic_user", "email": None},
            )
        self.assertEqual(result["word_count"], 7)
        self.assertIsNone(create_resume.await_args.args[1]["file_url"])
        self.assertIn("Synthetic Candidate", create_resume.await_args.args[1]["raw_text"])

    async def test_synthetic_pdf_upload_is_extracted_and_saved(self):
        document = fitz.open()
        document.new_page().insert_text((72, 72), "Synthetic Candidate\nPython developer")
        pdf_bytes = document.tobytes()
        document.close()
        upload = UploadFile(
            filename="synthetic.pdf",
            file=io.BytesIO(pdf_bytes),
            headers=Headers({"content-type": "application/pdf"}),
        )
        db_user = SimpleNamespace(id=uuid.uuid4())
        with (
            patch("routers.upload.crud.ensure_user", new=AsyncMock(return_value=db_user)),
            patch("routers.upload.crud.create_resume", new=AsyncMock()) as create_resume,
        ):
            result = await upload_resume(upload, None, SimpleNamespace(), {"clerk_id": "synthetic_user"})
        self.assertIn("Synthetic Candidate", result["raw_text_preview"])
        self.assertIn("Python developer", create_resume.await_args.args[1]["raw_text"])

    async def test_synthetic_docx_upload_is_extracted_and_saved(self):
        document = Document()
        document.add_paragraph("Synthetic Candidate")
        document.add_paragraph("Python developer")
        docx_file = io.BytesIO()
        document.save(docx_file)
        upload = UploadFile(
            filename="synthetic.docx",
            file=io.BytesIO(docx_file.getvalue()),
            headers=Headers({
                "content-type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
            }),
        )
        db_user = SimpleNamespace(id=uuid.uuid4())
        with (
            patch("routers.upload.crud.ensure_user", new=AsyncMock(return_value=db_user)),
            patch("routers.upload.crud.create_resume", new=AsyncMock()) as create_resume,
        ):
            result = await upload_resume(upload, None, SimpleNamespace(), {"clerk_id": "synthetic_user"})
        self.assertIn("Synthetic Candidate", result["raw_text_preview"])
        self.assertIn("Python developer", create_resume.await_args.args[1]["raw_text"])

    async def test_pdf_renderer_receives_exact_saved_preview(self):
        saved = {
            "full_text": "Synthetic resume\nOriginal fact: improved latency by 20%.",
            "unsupported_skills": ["Kubernetes"],
            "changes_applied": 0,
        }
        analysis = SimpleNamespace(status="completed", resume_preview=saved)
        with (
            patch("routers.export._owned_analysis", new=AsyncMock(return_value=analysis)),
            patch("routers.export.render_resume_pdf", return_value=b"%PDF-synthetic") as render,
        ):
            response = await export_pdf(
                ExportPdfRequest(analysis_id=str(uuid.uuid4()), format="ats"),
                SimpleNamespace(),
                {"clerk_id": "synthetic_user"},
            )
        render.assert_called_once_with(saved["full_text"], "ats")
        self.assertEqual(response.media_type, "application/pdf")

    async def test_public_demo_is_fictional_and_has_a_saved_preview(self):
        result = await get_demo()
        self.assertIn("Synthetic demo", result["label"])
        self.assertEqual(result["status"], "completed")
        self.assertIn("Kubernetes", result["resume_preview"]["unsupported_skills"])
        self.assertNotIn("Kubernetes", result["resume_preview"]["full_text"])

    async def test_demo_pdf_download_contains_preview_text(self):
        response = await export_demo_pdf()
        pdf_bytes = b"".join([chunk async for chunk in response.body_iterator])
        self.assertEqual(response.media_type, "application/pdf")
        self.assertIn(b"%PDF", pdf_bytes[:8])

        import fitz

        document = fitz.open(stream=pdf_bytes, filetype="pdf")
        extracted_text = "\n".join(page.get_text() for page in document)
        document.close()
        self.assertIn("Jordan Lee (synthetic demo profile)", extracted_text)
        self.assertIn("Reduced report generation time by 20%", extracted_text)
        self.assertNotIn("Kubernetes", extracted_text)


if __name__ == "__main__":
    unittest.main()
