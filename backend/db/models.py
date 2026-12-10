import uuid
from datetime import datetime
from sqlalchemy import Column, String, Integer, Text, Boolean, ForeignKey, DateTime
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from .database import Base

class User(Base):
    __tablename__ = "users"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String, unique=True, index=True, nullable=True)
    name = Column(String)
    plan = Column(String, default="free")
    clerk_id = Column(String, unique=True, index=True)
    is_admin = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    resumes = relationship("Resume", back_populates="user")
    analyses = relationship("Analysis", back_populates="user")
    tasks = relationship("Task", back_populates="user")

class Resume(Base):
    __tablename__ = "resumes"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    version = Column(Integer, default=1)
    raw_text = Column(Text)
    parsed_json = Column(JSONB)
    file_url = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="resumes")
    analyses = relationship("Analysis", back_populates="resume")

class Analysis(Base):
    __tablename__ = "analyses"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    resume_id = Column(UUID(as_uuid=True), ForeignKey("resumes.id"))
    job_description = Column(Text)
    target_company = Column(String)
    target_role = Column(String)
    industry = Column(String)
    agent_a_output = Column(JSONB)  # Extractor
    agent_scout_output = Column(JSONB)
    agent_critic_output = Column(JSONB)
    agent_mentor_output = Column(JSONB) 
    agent_alchemist_output = Column(JSONB)
    resume_preview = Column(JSONB)
    match_score = Column(Integer)  # New field for Pydantic
    ats_score = Column(Integer)
    keyword_score = Column(Integer)
    format_score = Column(Integer)
    overall_score = Column(Integer)
    status = Column(String, default="queued")
    progress = Column(Integer, default=0)
    error_message = Column(Text)
    celery_task_id = Column(String)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="analyses")
    resume = relationship("Resume", back_populates="analyses")
    tasks = relationship("Task", back_populates="analysis")

class Task(Base):
    __tablename__ = "tasks"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    analysis_id = Column(UUID(as_uuid=True), ForeignKey("analyses.id"))
    skill = Column(Text)
    description = Column(Text)
    priority = Column(String)  # critical/high/medium
    completed = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User", back_populates="tasks")
    analysis = relationship("Analysis", back_populates="tasks")
