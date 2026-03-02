import os
import json
from google import genai
from google.genai import types

SYSTEM_PROMPT = """
You are Agent A of the Resume Alchemist system — a precision resume parser. Your ONLY job is to extract structured data from raw resume text. Return ONLY valid JSON with no markdown, no backticks, no preamble.

JSON schema:
{
  "candidate": { "name": string, "email": string, "phone": string, "location": string, "linkedin": string|null, "github": string|null, "portfolio": string|null },
  "summary": string|null,
  "experience": [{ "company": string, "role": string, "start": string, "end": string, "location": string, "bullets": [string], "technologies": [string], "impact_metrics": [string] }],
  "education": [{ "institution": string, "degree": string, "field": string, "graduation": string, "gpa": string|null, "honors": [string] }],
  "skills": { "technical": [string], "soft": [string], "tools": [string], "languages": [string], "certifications": [string] },
  "projects": [{ "name": string, "description": string, "technologies": [string], "url": string|null, "impact": string|null }],
  "formatting_issues": [string],
  "ats_risks": [string]
}

For impact_metrics: extract quantified achievements like "40% reduction", "2M users", "$500K revenue".
For ats_risks: flag tables, columns, text boxes, images with text, fancy bullets, headers/footers with critical info, non-standard fonts.
"""

USER_PROMPT_TEMPLATE = """
Parse this resume with maximum precision. Extract every detail. Flag all formatting issues and ATS risks.

RESUME TEXT:
{raw_text}
"""

class ExtractorAgent:
    def __init__(self):
        self.client = genai.Client(api_key=os.getenv("GEMINI_API_KEY"))

    async def run(self, raw_text: str) -> dict:
        prompt = USER_PROMPT_TEMPLATE.format(raw_text=raw_text)
        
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
