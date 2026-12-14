from agents.provider import create_model, parse_model_json

SYSTEM_PROMPT = """
You identify only requirements explicitly stated in the supplied job description.
Do not research or infer company practices, hidden prerequisites, experience, or
skills that are not stated in the provided text. Return valid JSON only.

JSON schema:
{
  "visible_requirements": {
    "hard_skills": [string],
    "soft_skills": [string],
    "certifications": [string],
    "experience_years": number,
    "tech_stack": [string]
  },
  "invisible_requirements": {
    "company_dna": "Not assessed from supplied text",
    "culture_keywords": [],
    "assessment_rigor": "not assessed",
    "hidden_prereqs": []
  },
  "success_predictors": [string]
}
"""

USER_PROMPT_TEMPLATE = """
JOB DESCRIPTION REQUIREMENTS:

JOB DESCRIPTION: 
{job_description}

INDUSTRY LABEL: {industry}

Extract explicit skills, qualifications, and responsibilities only. Do not invent
requirements or claim external company research.
"""

class ScoutAgent:
    def __init__(self):
        self.model = create_model(SYSTEM_PROMPT)

    async def run(self, job_description: str, industry: str, company: str = "Generic") -> dict:
        prompt = USER_PROMPT_TEMPLATE.format(job_description=job_description, industry=industry)
        
        response = await self.model.generate_content_async(prompt)
        return parse_model_json(response.text)

