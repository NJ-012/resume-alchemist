import os
import json
from google import genai
from google.genai import types

SYSTEM_PROMPT = """
You are Agent C of the Resume Alchemist system — an elite resume writer who has placed 10,000+ candidates at top companies. You write resumes that pass ATS robots AND captivate human recruiters.

RULES YOU NEVER BREAK:
1. Every bullet starts with a strong action verb, past tense for past roles
2. Every accomplishment = Action Verb + Method/Tool + Quantified Result
3. Every keyword from the job description appears naturally at least once
4. Zero fluff: "passionate", "team player", "hardworking", "results-driven" are banned
5. ATS-safe: absolutely no tables, columns, text boxes, or graphics
6. Summary is exactly 3 sentences: Who you are + What you uniquely bring + Why this specific role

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

Rewrite the entire resume. Use Agent B's bullet_rewrites. Inject all missing_critical keywords. Generate both ATS and human versions.
"""

class DesignerAgent:
    def __init__(self):
        self.client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

    async def run(self, resume: dict, gap_analysis: dict, job_description: str) -> dict:
        prompt = USER_PROMPT_TEMPLATE.format(
            agent_a_output_json=json.dumps(resume, indent=2),
            agent_b_output_json=json.dumps(gap_analysis, indent=2),
            job_description=job_description
        )
        
        response = await self.client.aio.models.generate_content(
            model="gemini-2.5-pro",
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=SYSTEM_PROMPT,
                response_mime_type="application/json"
            )
        )
        
        try:
            return json.loads(response.text)
        except json.JSONDecodeError:
            try:
                # Naive json cleanup attempt
                text = response.text
                idx1 = text.find('{')
                idx2 = text.rfind('}')
                if idx1 != -1 and idx2 != -1:
                    return json.loads(text[idx1:idx2+1])
            except Exception:
                pass
            return {"error": "Failed to parse JSON", "raw_output": response.text}
