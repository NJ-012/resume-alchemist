import logging

from db import crud
from db.database import async_session
from tasks.analysis_pipeline import process_analysis

logger = logging.getLogger(__name__)


async def run_analysis_background(analysis_id: str) -> None:
    try:
        await process_analysis(analysis_id)
    except Exception as exc:
        logger.error(
            "Analysis failed for %s (exception_type=%s)",
            analysis_id,
            type(exc).__name__,
        )
        async with async_session() as db:
            await crud.update_analysis(
                db,
                analysis_id,
                {
                    "status": "error",
                    "error_message": "AI analysis failed. Check Gemini configuration and try again.",
                },
            )
