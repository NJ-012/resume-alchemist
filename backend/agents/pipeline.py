import asyncio
from collections.abc import Awaitable, Callable

from agents.factuality import build_factual_preview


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
) -> dict:
    extracted = await extractor.run(raw_text)
    await on_progress(1, "agent_a_output", extracted)

    scout_output = await scout.run(job_description, industry)
    await on_progress(2, "agent_scout_output", scout_output)

    rag_context = rag_context_for(extracted)
    critic_output = await critic.run(extracted, job_description, rag_context)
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
        "jd_match_estimate": max(0, min(100, int(critic_output.get("overall_score", 0)))),
    }
