import io
from typing import Literal

from fastapi import APIRouter, Query
from fastapi.responses import StreamingResponse

from services.matching import calculate_jd_match
from services.demo_pdf import render_demo_pdf

router = APIRouter()

SYNTHETIC_RESUME = """Jordan Lee (synthetic demo profile)
jordan.lee@example.test | Example City

SUMMARY
Software engineer focused on Python services and data-backed web products.

EXPERIENCE
Software Engineer, Example Labs | 2022–2025
- Built a FastAPI service backed by PostgreSQL for internal users.
- Reduced report generation time by 20% by profiling database queries.

SKILLS
Python, FastAPI, PostgreSQL, SQL, Git

EDUCATION
BSc Computer Science, Example University | 2022"""

DEMO_JOB_DESCRIPTION = "Backend engineer: Python, FastAPI, PostgreSQL, and Kubernetes."
DEMO_RESULT = {
    "label": "Synthetic demo — fictional profile, no account or visitor API key required",
    "status": "completed",
    **calculate_jd_match(SYNTHETIC_RESUME, DEMO_JOB_DESCRIPTION),
    "source_resume": SYNTHETIC_RESUME,
    "job_description": DEMO_JOB_DESCRIPTION,
    "missing_skills": [
        {
            "keyword": "Kubernetes",
            "importance": "high",
            "frequency_in_jd": 1,
            "why_it_matters": "The example job description requests Kubernetes.",
            "how_to_add": "Only add it after gaining and being able to demonstrate the skill.",
        }
    ],
    "resume_preview": {
        "full_text": SYNTHETIC_RESUME,
        "unsupported_skills": ["Kubernetes"],
        "changes_applied": 0,
    },
}


@router.get("/api/demo")
async def get_demo():
    return DEMO_RESULT


@router.get("/api/demo/export/pdf")
async def export_demo_pdf(format: Literal["ats", "human"] = Query(default="ats")):
    pdf_bytes = render_demo_pdf(DEMO_RESULT["resume_preview"]["full_text"])
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="synthetic-demo-{format}.pdf"'},
    )
