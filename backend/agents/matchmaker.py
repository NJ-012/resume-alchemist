import json

from agents.provider import create_model, parse_model_json

SYSTEM_PROMPT = """
Compare the supplied resume only against facts in the supplied job description.
Do not infer qualifications, company practices, seniority, or experience. Return only
valid JSON and never invent a skill, employer, credential, date, metric, or achievement.

JSON schema:
{
  "matched_keywords": [string],
  "missing_critical": [{
    "keyword": string,
    "importance": "keyword coverage",
    "frequency_in_jd": number,
    "why_it_matters": "The term appears in the supplied job description.",
    "how_to_add": "Only add it if it reflects real experience."
  }],
  "bullet_rewrites": [{"source_quote": string, "improved": string}]
}
"""

USER_PROMPT_TEMPLATE = """
PARSED RESUME:
{agent_a_output_json}

JOB DESCRIPTION:
{job_description}

INDUSTRY LABEL (context only):
{rag_context}

Compare only facts explicitly present in the resume with requirements explicitly present
in the job description. Do not infer qualifications, company practices, or experience.
For each missing skill, explain that the JD requests it, without suggesting the candidate
has it. Provide an exact source_quote with each rewrite and do not add skills or metrics.
"""

class CriticAgent:
    def __init__(self):
        self.model = create_model(SYSTEM_PROMPT)

    async def run(self, resume: dict, job_description: str, rag_context: str) -> dict:
        prompt = USER_PROMPT_TEMPLATE.format(
            agent_a_output_json=json.dumps(resume, indent=2),
            job_description=job_description,
            rag_context=rag_context
        )
        
        response = await self.model.generate_content_async(prompt)
        return parse_model_json(response.text)
