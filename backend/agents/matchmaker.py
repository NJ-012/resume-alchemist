import os
import json
from google import genai
from google.genai import types

SYSTEM_PROMPT = """
You are Agent B of the Resume Alchemist system — a precision career gap analyzer with deep knowledge of hiring patterns and ATS systems. Be honest and specific. The candidate's success depends on accuracy, not flattery. Return ONLY valid JSON.

JSON schema:
{
  "ats_score": number,
  "keyword_score": number,
  "experience_score": number,
  "overall_score": number,
  "matched_keywords": [string],
  "missing_critical": [{
    "keyword": string,
    "importance": "critical"|"high"|"medium",
    "frequency_in_jd": number,
    "why_it_matters": string,
    "how_to_add": string,
    "learning_todo": string
  }],
  "experience_gaps": [{
    "required": string,
    "candidate_has": string|null,
    "gap_severity": "blocking"|"significant"|"minor",
    "bridge_suggestion": string
  }],
  "bullet_rewrites": [{
    "original": string,
    "improved": string,
    "reason": string
  }],
  "hidden_strengths": [string],
  "positioning_angle": string,
  "interview_landmines": [string],
  "talking_points": [string],
  "competitor_benchmark": {
    "how_you_compare": string,
    "your_edge": string,
    "their_likely_edge": string
  },
  "alchemist_insight": string
}
"""

USER_PROMPT_TEMPLATE = """
PARSED RESUME:
{agent_a_output_json}

JOB DESCRIPTION:
{job_description}

INDUSTRY CONTEXT FROM RAG:
{rag_context}

Perform deep gap analysis. Provide 4-6 bullet_rewrites for the weakest bullets. Be specific about why each missing keyword matters for THIS exact role.
"""

class MatchmakerAgent:
    def __init__(self):
        self.client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

    async def run(self, resume: dict, job_description: str, rag_context: str) -> dict:
        prompt = USER_PROMPT_TEMPLATE.format(
            agent_a_output_json=json.dumps(resume, indent=2),
            job_description=job_description,
            rag_context=rag_context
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
