import json

from google import genai
from google.genai import types

from core.config import settings


class GeminiModel:
    def __init__(self, client, system_prompt: str):
        self.client = client
        self.system_prompt = system_prompt

    async def generate_content_async(self, prompt: str):
        return await self.client.aio.models.generate_content(
            model=settings.GEMINI_MODEL,
            contents=prompt,
            config=types.GenerateContentConfig(
                system_instruction=self.system_prompt,
                response_mime_type="application/json",
            ),
        )


def create_model(system_prompt: str):
    if not settings.GEMINI_API_KEY:
        raise RuntimeError("GEMINI_API_KEY is not configured")
    return GeminiModel(genai.Client(api_key=settings.GEMINI_API_KEY), system_prompt)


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
