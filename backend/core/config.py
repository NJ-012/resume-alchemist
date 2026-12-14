import os
from pathlib import Path
from pydantic_settings import BaseSettings

REPOSITORY_ROOT = Path(__file__).resolve().parents[2]

class Settings(BaseSettings):
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./resume_alchemist.db")
    APP_SECRET_KEY: str = os.getenv("APP_SECRET_KEY", "")
    GEMINI_API_KEY: str = os.getenv("GEMINI_API_KEY", "")
    GEMINI_MODEL: str = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")
    CORS_ORIGINS: str = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
    DEMO_MODE: bool = False

    class Config:
        env_file = REPOSITORY_ROOT / ".env"
        env_file_encoding = 'utf-8'

settings = Settings()
