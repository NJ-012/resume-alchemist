import json
from agents.provider import create_model, parse_model_json

SYSTEM_PROMPT = """
You suggest learning steps for skills listed as missing from the supplied resume.
Do not claim to have searched external sources. Do not invent URLs, credentials,
course outcomes, success rates, or candidate experience.

JSON schema per skill:
{
  "learning_roadmap": {
    "<missing skill>": [
      {"type": "study", "title": "Practical learning step", "platform": "Self-study", "url": null, "duration": "Self-paced", "level": "beginner"}
    ]
  },
  "suggested_projects": []
}

"""

class MentorAgent:
    def __init__(self):
        self.model = create_model(SYSTEM_PROMPT)

    async def run(self, missing_skills: list, industry: str, resume_skills: dict) -> dict:
        prompt = f"""
Explicit job-description skill gaps:
{json.dumps(missing_skills, indent=2)}

Resume facts and parsed skills:
{json.dumps(resume_skills, indent=2)}

Industry label (context only): {industry}
Provide a short, practical learning outline for each listed gap. Do not represent a
learning suggestion as a qualification the candidate already has. Use empty URLs
unless a URL is provided in the supplied content.
"""
        response = await self.model.generate_content_async(prompt)
        result = parse_model_json(response.text)
        result.setdefault("learning_roadmap", {})
        result.setdefault("suggested_projects", [])
        return result
