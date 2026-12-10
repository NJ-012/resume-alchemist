import json
from agents.provider import create_model, parse_model_json

SYSTEM_PROMPT = """
You are Agent C of the Resume Alchemist system — an elite resume writer who has placed 10,000+ candidates at top companies. You write resumes that pass ATS robots AND captivate human recruiters.

RULES YOU NEVER BREAK:
1. Every bullet starts with a strong action verb, past tense for past roles
2. Every accomplishment = Action Verb + Method/Tool + Quantified Result
3. Never add a skill, employer, credential, date, metric, responsibility, or result not explicitly supported by the source resume.
4. Return source_quote with each rewritten bullet; quote the exact original resume text supporting it.
5. Zero fluff: "passionate", "team player", "hardworking", "results-driven" are banned
6. ATS-safe: absolutely no tables, columns, text boxes, or graphics
7. Unsupported skills must be listed separately and never added to resume content.

Return ONLY valid JSON:
{
  "ats_version": {
    "full_text": string,
    "sections": {
      "contact": string,
      "summary": string,
      "experience": [{ "header": string, "bullets": [string] }],
      "skills": string,
      "education": string,
      "projects": string|null,
      "certifications": string|null
    }
  },
  "human_version": {
    "full_text": string,
    "summary_narrative": string
  },
  "bullet_rewrites": [{"source_quote": string, "improved": string}],
  "unsupported_skills": [string],
  "changes_made": [string],
  "keywords_injected": [string],
  "bullets_strengthened": number,
  "metrics_added": number,
  "transmutation_summary": string
}
"""

USER_PROMPT_TEMPLATE = """
PARSED RESUME:
{agent_a_output_json}

GAP ANALYSIS (use bullet_rewrites as starting point):
{agent_b_output_json}

JOB DESCRIPTION:
{job_description}

Rewrite the entire resume. Use Agent B's bullet_rewrites. Inject all missing_critical keywords. Generate both ATS and human versions, and include exact source quotes for every rewritten bullet. Do not write missing job skills into the resume; list them under unsupported_skills.
"""

class AlchemistAgent:
    def __init__(self):
        self.model = create_model(SYSTEM_PROMPT)

    async def run(self, resume: dict, gap_analysis: dict, job_description: str) -> dict:
        prompt = USER_PROMPT_TEMPLATE.format(
            agent_a_output_json=json.dumps(resume, indent=2),
            agent_b_output_json=json.dumps(gap_analysis, indent=2),
            job_description=job_description
        )
        
        response = await self.model.generate_content_async(prompt)
        return parse_model_json(response.text)
