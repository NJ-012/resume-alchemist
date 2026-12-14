from fastapi import APIRouter, HTTPException

router = APIRouter(prefix="/api/market", tags=["market"])

SAMPLE_MARKETS = {
    "full_stack": [("React", 85), ("TypeScript", 76), ("APIs", 68), ("SQL", 58)],
    "data_science": [("Python", 86), ("SQL", 78), ("Statistics", 67), ("Pandas", 59)],
    "cybersecurity": [("Incident response", 82), ("SIEM", 74), ("Linux", 63), ("Cloud security", 57)],
    "ai_ml": [("Python", 87), ("Machine learning", 79), ("Model evaluation", 65), ("Data pipelines", 56)],
    "ux_design": [("Prototyping", 80), ("User research", 73), ("Figma", 69), ("Accessibility", 58)],
    "devops": [("CI/CD", 84), ("Docker", 77), ("Kubernetes", 68), ("Infrastructure as code", 61)],
}


@router.get("/{industry}")
async def get_market_data(industry: str):
    skills = SAMPLE_MARKETS.get(industry)
    if skills is None:
        raise HTTPException(status_code=404, detail="Unknown market category.")

    keywords = [{"name": name, "freq": score} for name, score in skills]
    return {
        "industry": industry,
        "trending_keywords": keywords,
        "sample_signals": [
            {
                "title": item["name"],
                "desc": f"Illustrative sample index: {item['freq']}/100; not measured job-market data.",
            }
            for item in keywords[:3]
        ],
        "data_notice": (
            "Illustrative sample data for interface demonstration only. "
            "Percentages are not sourced from current job postings or salary surveys."
        ),
    }
