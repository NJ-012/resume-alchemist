import re
from collections import Counter

STOP_WORDS = {"the", "and", "or", "to", "a", "in", "for", "of", "with", "on", "as", "an"}


def calculate_jd_match(resume_text: str, job_description: str) -> dict:
    original_words = re.findall(r"\b[\w+#.]+\b", job_description)
    jd_words = [word.casefold() for word in original_words]
    resume_words = set(re.findall(r"\b[\w+#.]+\b", resume_text.casefold()))
    frequencies = Counter(jd_words)
    display_words = {}
    for word in original_words:
        display_words.setdefault(word.casefold(), word)
    keywords = [
        (word, count) for word, count in frequencies.most_common(30)
        if word not in STOP_WORDS
    ][:10]
    matches = []
    for word, count in keywords:
        matches.append(
            {
                "keyword": display_words[word],
                "present": word in resume_words,
                "importance": "JD frequency",
                "frequency_in_jd": count,
            }
        )
    matched_count = sum(item["present"] for item in matches)
    return {
        "jd_match_estimate": round(100 * matched_count / len(matches)) if matches else 0,
        "matched_keyword_count": matched_count,
        "keywords_checked": len(matches),
        "hot_keywords": matches,
        "method": "JD match estimate: exact token overlap among up to 10 frequent job-description terms; not an ATS score.",
    }
