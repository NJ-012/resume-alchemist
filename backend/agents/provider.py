import json

import google.generativeai as genai

from core.config import settings


def create_model(system_prompt: str):
    if not settings.GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is not configured")
    genai.configure(api_key=settings.GEMINI_API_KEY)
    return genai.GenerativeModel(
        "gemini-1.5-pro",
        generation_config=genai.types.GenerationConfig(response_mime_type="application/json"),
        system_instruction=system_prompt,
    )


def parse_model_json(response_text: str) -> dict:
    try:
        result = json.loads(response_text)
    except json.JSONDecodeError as exc:
        start = response_text.find("{")
        end = response_text.rfind("}")
        if start < 0 or end < start:
            raise ValueError("Gemini returned invalid JSON") from exc
        try:
            result = json.loads(response_text[start : end + 1])
        except json.JSONDecodeError as parse_exc:
            raise ValueError("Gemini returned invalid JSON") from parse_exc
    if not isinstance(result, dict):
        raise ValueError("Gemini response must be a JSON object")
    return result
