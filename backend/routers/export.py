import io
from fastapi import APIRouter, HTTPException, Depends
from fastapi.responses import StreamingResponse
from sqlalchemy.ext.asyncio import AsyncSession
from pydantic import BaseModel
from db.database import get_db
from db import crud
import weasyprint

router = APIRouter()

class ExportPdfRequest(BaseModel):
    analysis_id: str
    format: str # "ats" or "human"
    user_id: str

ATS_TEMPLATE = """
<!DOCTYPE html>
<html>
<head>
<style>
    body {{
        font-family: Arial, sans-serif;
        font-size: 11pt;
        color: #000;
        margin: 0;
        padding: 40px;
    }}
    h1, h2, h3 {{ font-size: 12pt; text-transform: uppercase; margin-bottom: 5px; }}
    p {{ margin: 0; padding: 0 0 5px 0; }}
    ul {{ margin: 0; padding: 0 0 10px 20px; }}
</style>
</head>
<body>
    <h2>Contact</h2>
    <p>{contact}</p>
    
    <h2>Summary</h2>
    <p>{summary}</p>
    
    <h2>Experience</h2>
    {experience}
    
    <h2>Skills</h2>
    <p>{skills}</p>
    
    <h2>Education</h2>
    <p>{education}</p>
    
    <h2>Projects</h2>
    <p>{projects}</p>
</body>
</html>
"""

HUMAN_TEMPLATE = """
<!DOCTYPE html>
<html>
<head>
<style>
    body {{
        font-family: 'DM Sans', sans-serif;
        font-size: 10pt;
        color: #1E1E3A;
        margin: 0;
        padding: 40px;
    }}
    h1 {{ color: #C9A84C; font-size: 24pt; font-family: 'Cormorant Garamond', serif; }}
    h2 {{ color: #C9A84C; font-size: 14pt; border-bottom: 1px solid #eee; padding-bottom: 5px; }}
    .container {{ display: flex; width: 100%; }}
    .left {{ width: 70%; padding-right: 20px; float: left; }}
    .right {{ width: 30%; float: right; border-left: 1px solid #eee; padding-left: 20px; }}
    .clear {{ clear: both; }}
</style>
</head>
<body>
    <h1>{name}</h1>
    <div class="container">
        <div class="left">
            <h2>Summary</h2>
            <p>{summary}</p>
            
            <h2>Experience</h2>
            {experience}
            
            <h2>Education</h2>
            <p>{education}</p>
        </div>
        <div class="right">
            <h2>Contact</h2>
            <p>{contact}</p>
            
            <h2>Skills</h2>
            <p>{skills}</p>
            
            <h2>Projects / Certifications</h2>
            <p>{projects}</p>
        </div>
        <div class="clear"></div>
    </div>
</body>
</html>
"""

@router.post("/api/export/pdf")
async def export_pdf(req: ExportPdfRequest, db: AsyncSession = Depends(get_db)):
    analysis = await crud.get_analysis(db, req.analysis_id)
    if not analysis:
        raise HTTPException(status_code=404, detail="Analysis not found")
    
    designer_output = analysis.agent_c_output or {}
    ats_data = designer_output.get("ats_version", {}).get("sections", {})
    human_data = designer_output.get("human_version", {})
    
    # Very crude fallback formatting for placeholders
    if req.format == "ats":
        exp_html = "".join([f"<h3>{e.get('header', '')}</h3><ul>" + "".join([f"<li>{b}</li>" for b in e.get('bullets', [])]) + "</ul>" for e in ats_data.get("experience", [])])
        html = ATS_TEMPLATE.format(
            contact=ats_data.get("contact", ""),
            summary=ats_data.get("summary", ""),
            experience=exp_html,
            skills=ats_data.get("skills", ""),
            education=ats_data.get("education", ""),
            projects=ats_data.get("projects", "")
        )
    else:
        exp_html = "".join([f"<h3>{e.get('header', '')}</h3><ul>" + "".join([f"<li>{b}</li>" for b in e.get('bullets', [])]) + "</ul>" for e in ats_data.get("experience", [])])
        html = HUMAN_TEMPLATE.format(
            name=ats_data.get("contact", "Candidate Name").split()[0], # crude proxy
            contact=ats_data.get("contact", ""),
            summary=human_data.get("summary_narrative", ats_data.get("summary", "")),
            experience=exp_html,
            skills=ats_data.get("skills", ""),
            education=ats_data.get("education", ""),
            projects=ats_data.get("projects", "") or ats_data.get("certifications", "")
        )
        
    pdf_bytes = weasyprint.HTML(string=html).write_pdf()
    
    return StreamingResponse(io.BytesIO(pdf_bytes), media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename=resume_{req.format}.pdf"})

@router.get("/api/market/{industry}")
async def get_market_data(industry: str):
    # Static seed data mapped proxy per requirements
    return {
        "trending_keywords": [
            {"keyword": "React", "frequency_pct": 85, "salary_impact": "+$10k"},
            {"keyword": "Python", "frequency_pct": 75, "salary_impact": "+$15k"},
            {"keyword": "Prompt Engineering", "frequency_pct": 45, "salary_impact": "+$25k"}
        ],
        "avg_salary_range": {
            "low": "$95,000",
            "high": "$165,000"
        }
    }
