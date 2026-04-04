import os
import json
import google.generativeai as genai

SYSTEM_PROMPT = """
You are Agent 1 (The Scout) of the Resume Alchemist's Gap Analysis engine. 
Your mission: Extract "Invisible Requirements" from Job Descriptions + simulate Company DNA research.

For target companies:
- KPMG: Azure, Agile/Scrum, SOX compliance, Big4 consulting frameworks
- Google: System Design, LeetCode Hard, ML/Cloud infra 
- Microsoft: Azure certifications, GitHub contributions, enterprise patterns
- Default: Industry standard + 20% premium skills

Return ONLY valid JSON with company-specific intel.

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
    "company_dna": string,
    "culture_keywords": [string],
    "assessment_rigor": "low"|"medium"|"high",
    "hidden_prereqs": [string]  // e.g., "3+ yrs Kubernetes", "STAR behavioral mastery"
  },
  "success_predictors": [string]
}
"""

USER_PROMPT_TEMPLATE = """
COMPANY INTELLIGENCE MISSION:

JOB DESCRIPTION: 
{job_description}

INDUSTRY: {industry}

TARGET ROLE: {role}

Research the company's hiring DNA. What do they REALLY want? Extract explicit + implicit reqs.
Infer from JD patterns. Prioritize skills that appear 2+ times.
"""

class ScoutAgent:
    def __init__(self):
        self.model = genai.GenerativeModel(
            'gemini-1.5-pro',
            generation_config=genai.types.GenerationConfig(
                response_mime_type='application/json',
            ),
            system_instruction=SYSTEM_PROMPT
        )

    async def run(self, job_description: str, industry: str, company: str = "Generic") -> dict:
        # Extract role from JD heuristically
        role_patterns = {
            "web developer": "Web Dev",
            "data scientist": "Data Scientist", 
            "software engineer": "SWE",
            "consultant": "Consultant"
        }
        role = "Software Engineer"  # default
        for pattern, name in role_patterns.items():
            if pattern in job_description.lower():
                role = name
                break
        
        prompt = USER_PROMPT_TEMPLATE.format(
            job_description=job_description,
            industry=industry,
            role=role,
            company=company
        )
        
        response = await self.model.generate_content(prompt)
        
        try:
            return json.loads(response.text)
        except json.JSONDecodeError:
            try:
                text = response.text
                idx1 = text.find('{')
                idx2 = text.rfind('}')
                if idx1 != -1 and idx2 != -1:
                    return json.loads(text[idx1:idx2+1])
            except:
                pass
            return {"error": response.text[:500]}

