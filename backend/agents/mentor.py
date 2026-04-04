import os
import json
import google.generativeai as genai
from rag.retriever import get_context  # Reuse existing RAG

SYSTEM_PROMPT = """
You are Agent 3 (The Mentor) of the Resume Alchemist. 
Query high-authority sources for precise upskilling paths. 

RECOMMENDATIONS MUST BE:
1. Platform-specific: Coursera/Udemy/YouTube/freeCodeCamp 
2. 95%+ success rate for this exact skill
3. Include 1 project idea per skill (GitHub-worthy)
4. Time estimates realistic for working professional

JSON schema per skill:
{
  "roadmap": [
    {"type": "course", "title": "...", "platform": "Coursera", "url": "...", "duration": "12 hours"},
    {"type": "video", "title": "...", "platform": "YouTube", "duration": "2 hours"},
    {"type": "project", "title": "Build X with Y", "description": "...", "outcome": "..."}
  ]
}

Platforms priority: Coursera > Udemy > YouTube > Documentation
"""

class MentorAgent:
    def __init__(self):
        self.model = genai.GenerativeModel(
            'gemini-1.5-pro',
            generation_config=genai.types.GenerationConfig(
                response_mime_type='application/json',
            ),
            system_instruction=SYSTEM_PROMPT
        )

    async def run(self, missing_skills: list, industry: str, resume_skills: dict) -> dict:
        roadmap = {}
        
        for skill in missing_skills:
            skill_name = skill.get('keyword', '')
            
            # Enhance RAG context for learning resources
            rag_context = get_context(industry, [skill_name])
            
            prompt = f"""
Missing Skill: {skill_name}
Candidate background: {json.dumps(resume_skills, indent=2)}
Industry: {industry}
RAG Context: {rag_context}

Generate 3-5 step roadmap to mastery.
"""
            
            response = await self.model.generate_content(prompt)
            
            try:
                roadmap[skill_name] = json.loads(response.text)
            except:
                roadmap[skill_name] = [{"type": "course", "title": f"{skill_name} Fundamentals", "platform": "Coursera", "duration": "10 hours"}]
        
        return {"learning_roadmap": roadmap, "suggested_projects": []}  # Projects in roadmap
