from .indexer import get_collection

def get_context(industry: str, resume_skills: list[str]) -> str:
    collection = get_collection()
    
    # We query the DB for the given industry context.
    # Since we don't have a semantic query string, we can filter by metadata.
    results = collection.get(
        where={"industry": industry},
        limit=10
    )
    
    if not results or not results["metadatas"]:
        return "No specific market data found for this industry."
    
    metadatas = results["metadatas"]
    
    # Process keywords: count frequencies across the 10 JDs
    keyword_counts = {}
    low_salaries = []
    high_salaries = []
    
    for meta in metadatas:
        kw_str = meta.get("top_keywords", "")
        if kw_str:
            kws = [k.strip() for k in kw_str.split(",")]
            for kw in kws:
                keyword_counts[kw] = keyword_counts.get(kw, 0) + 1
        low_salaries.append(meta.get("salary_low", 0))
        high_salaries.append(meta.get("salary_high", 0))
        
    # Sort by frequency
    sorted_kws = sorted(keyword_counts.items(), key=lambda x: x[1], reverse=True)
    top_20 = [k for k, v in sorted_kws[:20]]
    
    # Filter out skills already in resume
    resume_skills_lower = set(s.lower() for s in resume_skills)
    missing_kws = [k for k in top_20 if k.lower() not in resume_skills_lower]
    
    if not missing_kws:
        missing_kws = ["None! You are well-aligned."]
        
    avg_low = sum(low_salaries) // len(low_salaries) if low_salaries else 0
    avg_high = sum(high_salaries) // len(high_salaries) if high_salaries else 0
    
    trending_tools = top_20[:5]
    
    return f"Top missing keywords for {industry}: {', '.join(missing_kws)}.\nTrending tools: {', '.join(trending_tools)}.\nSalary range: ${avg_low}k-${avg_high}k."
