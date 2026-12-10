from pydantic import BaseModel, Field
from typing import List, Dict, Optional, Any
from datetime import datetime

class CandidateInfo(BaseModel):
    name: str
    email: str
    phone: str
    location: str

class MissingSkill(BaseModel):
    keyword: str
    importance: str  # "critical" | "high" | "medium"
    frequency_in_jd: int
    why_it_matters: str
    how_to_add: Optional[str] = None
    company_context: Optional[str] = None  # e.g., "KPMG requires Azure"

class LearningResource(BaseModel):
    type: str  # "course" | "video" | "cert" | "project"
    title: str
    platform: str  # "Coursera", "Udemy", "YouTube", "freeCodeCamp"
    url: Optional[str] = None
    duration: Optional[str] = None  # "4 hours", "2 weeks"
    level: str  # "beginner" | "intermediate" | "advanced"

class SuggestedProject(BaseModel):
    name: str
    description: str
    technologies: List[str]
    learning_outcome: str
    estimated_time: str

class AnalysisResponse(BaseModel):
    jd_match_estimate: float = Field(..., ge=0, le=100, description="Estimated match to the supplied job description")
    status: str
    job_description: str
    resume_id: str
    resume_preview: Optional[Dict[str, Any]] = None
    missing_skills: List[MissingSkill] = Field(..., description="Structured skills matrix")
    learning_roadmap: Dict[str, List[LearningResource]] = Field(..., description="Resources per missing skill")
    suggested_projects: List[SuggestedProject] = Field(..., description="Hands-on projects to bridge gaps")
    
    # Existing agent outputs for compatibility
    agent_scout_output: Optional[Dict[str, Any]] = None
    agent_critic_output: Optional[Dict[str, Any]] = None
    agent_mentor_output: Optional[Dict[str, Any]] = None
    agent_alchemist_output: Optional[Dict[str, Any]] = None
    
    # Legacy scores
    ats_score: Optional[int] = None
    keyword_score: Optional[int] = None
    overall_score: Optional[int] = None
    
    created_at: datetime = Field(default_factory=datetime.utcnow)
