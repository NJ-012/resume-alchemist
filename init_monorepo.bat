@echo off
echo Starting Frontend...
call npx --yes create-next-app@14.2.3 frontend --typescript --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm

echo Starting Backend...
cd backend
python -m venv venv
call venv\Scripts\activate.bat
pip install fastapi uvicorn python-multipart anthropic pymupdf python-docx weasyprint chromadb celery redis sqlalchemy psycopg2-binary pydantic alembic python-jose

echo Initialization Complete
