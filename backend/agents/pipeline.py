import asyncio
from collections.abc import Awaitable, Callable

from agents.factuality import build_factual_preview
from services.matching import calculate_jd_match


ProgressCallback = Callable[[int, str, dict], Awaitable[None]]


async def run_agent_pipeline(
    raw_text: str,
    job_description: str,
    industry: str,
    rag_context_for: Callable[[dict], str],
    extractor,
    scout,
    critic,
    mentor,
    alchemist,
    on_progress: ProgressCallback,
    match_job_description: str | None = None,
) -> dict:
    extracted = await extractor.run(raw_text)
    await on_progress(1, "agent_a_output", extracted)

    scout_output = await scout.run(job_description, industry)
    await on_progress(2, "agent_scout_output", scout_output)

    rag_context = rag_context_for(extracted)
    critic_output = await critic.run(extracted, job_description, rag_context)
    match = calculate_jd_match(raw_text, match_job_description or job_description)
    critic_output["matched_keywords"] = [
        item["keyword"] for item in match["hot_keywords"] if item["present"]
    ]
    critic_output["missing_critical"] = [
        {
            "keyword": item["keyword"],
            "importance": "keyword coverage",
            "frequency_in_jd": item["frequency_in_jd"],
            "why_it_matters": "The term appears in the supplied job description.",
            "how_to_add": "Only add it if it reflects real experience.",
        }
        for item in match["hot_keywords"]
        if not item["present"]
    ]
    critic_output["overall_score"] = match["jd_match_estimate"]
    critic_output.pop("ats_score", None)
    critic_output.pop("keyword_score", None)
    critic_output.pop("experience_score", None)
    await on_progress(3, "agent_critic_output", critic_output)

    mentor_task = asyncio.create_task(
        mentor.run(critic_output.get("missing_critical", []), industry, extracted)
    )
    alchemist_task = asyncio.create_task(alchemist.run(extracted, critic_output, job_description))
    mentor_result, alchemist_result = await asyncio.gather(mentor_task, alchemist_task)
    await on_progress(4, "agent_mentor_output", mentor_result)
    await on_progress(4, "agent_alchemist_output", alchemist_result)

    return {
        "agent_a_output": extracted,
        "agent_scout_output": scout_output,
        "agent_critic_output": critic_output,
        "agent_mentor_output": mentor_result,
        "agent_alchemist_output": alchemist_result,
        "resume_preview": build_factual_preview(raw_text, critic_output, alchemist_result),
        **match,
    }
