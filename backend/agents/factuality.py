import re

FUNCTION_WORDS = {
    "a", "an", "and", "as", "at", "by", "for", "from", "in", "into", "of",
    "on", "or", "the", "to", "with",
}


def _normalize(value: str) -> str:
    return " ".join(value.casefold().split())


def _contains_phrase(text: str, phrase: str) -> bool:
    return _normalize(phrase) in _normalize(text)


def build_factual_preview(raw_text: str, critic_output: dict, alchemist_output: dict) -> dict:
    preview = raw_text
    applied_rewrites = 0
    source_numbers = set(re.findall(r"\b\d+(?:[.,]\d+)*%?\b", raw_text))

    for rewrite in alchemist_output.get("bullet_rewrites", []):
        if not isinstance(rewrite, dict):
            continue
        source_quote = rewrite.get("source_quote", "")
        improved = rewrite.get("improved", "")
        if (
            not isinstance(source_quote, str)
            or not source_quote.strip()
            or not isinstance(improved, str)
            or not improved.strip()
            or source_quote not in preview
        ):
            continue

        improved_numbers = set(re.findall(r"\b\d+(?:[.,]\d+)*%?\b", improved))
        if not improved_numbers.issubset(source_numbers):
            continue
        source_terms = {
            token for token in re.findall(r"[a-z0-9]+", source_quote.casefold())
            if token not in FUNCTION_WORDS
        }
        improved_terms = {
            token for token in re.findall(r"[a-z0-9]+", improved.casefold())
            if token not in FUNCTION_WORDS
        }
        if not improved_terms.issubset(source_terms):
            continue
        unsupported = [
            item.get("keyword", "")
            for item in critic_output.get("missing_critical", [])
            if isinstance(item, dict) and isinstance(item.get("keyword"), str)
        ]
        if any(
            keyword
            and not _contains_phrase(raw_text, keyword)
            and _contains_phrase(improved, keyword)
            for keyword in unsupported
        ):
            continue

        preview = preview.replace(source_quote, improved.strip(), 1)
        applied_rewrites += 1

    missing_skills = critic_output.get("missing_critical", [])
    unsupported_skills = []
    seen_unsupported = set()
    for item in missing_skills if isinstance(missing_skills, list) else []:
        if not isinstance(item, dict):
            continue
        keyword = item.get("keyword")
        if isinstance(keyword, str) and keyword.strip() and not _contains_phrase(raw_text, keyword):
            normalized = _normalize(keyword)
            if normalized not in seen_unsupported:
                unsupported_skills.append(keyword.strip())
                seen_unsupported.add(normalized)
    model_unsupported = alchemist_output.get("unsupported_skills", [])
    for skill in model_unsupported if isinstance(model_unsupported, list) else []:
        if isinstance(skill, str) and skill.strip() and not _contains_phrase(raw_text, skill):
            normalized = _normalize(skill)
            if normalized not in seen_unsupported:
                unsupported_skills.append(skill.strip())
                seen_unsupported.add(normalized)

    return {
        "full_text": preview.strip(),
        "unsupported_skills": unsupported_skills,
        "changes_applied": applied_rewrites,
    }
