import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from agents.pipeline import run_agent_pipeline
from services.matching import calculate_jd_match


class StubAgent:
    def __init__(self, value):
        self.value = value
        self.calls = []

    async def run(self, *args):
        self.calls.append(args)
        if isinstance(self.value, Exception):
            raise self.value
        return self.value


class PipelineSmokeTests(unittest.IsolatedAsyncioTestCase):
    def test_jd_match_is_exact_token_overlap(self):
        score = calculate_jd_match(
            "Python engineer with FastAPI experience",
            "Python FastAPI Kubernetes engineer",
        )

        self.assertEqual(score["jd_match_estimate"], 75)
        self.assertEqual(score["matched_keyword_count"], 3)
        self.assertEqual(score["keywords_checked"], 4)
        self.assertFalse(next(item for item in score["hot_keywords"] if item["keyword"] == "Kubernetes")["present"])

    def test_empty_job_description_has_zero_match(self):
        score = calculate_jd_match("Python engineer", "")
        self.assertEqual(score["jd_match_estimate"], 0)
        self.assertEqual(score["keywords_checked"], 0)

    async def test_stubbed_flow_saves_only_source_backed_rewrites(self):
        raw_text = (
            "Jordan Lee\n"
            "Python developer.\n"
            "Built a FastAPI service backed by PostgreSQL for internal users.\n"
            "Reduced report time by 20%.\n"
        )
        extracted = {"skills": {"technical": ["FastAPI", "PostgreSQL"], "soft": []}}
        critic_output = {
            "overall_score": 72,
            "missing_critical": [{"keyword": "fake model suggestion"}],
        }
        extractor = StubAgent(extracted)
        scout = StubAgent({"visible_requirements": {"hard_skills": ["Python"]}})
        critic = StubAgent(critic_output)
        mentor = StubAgent({"learning_roadmap": {}, "suggested_projects": []})
        alchemist = StubAgent(
            {
                "bullet_rewrites": [
                    {
                        "source_quote": "Built a FastAPI service backed by PostgreSQL for internal users.",
                        "improved": "Built FastAPI service backed by PostgreSQL for internal users.",
                    },
                    {
                        "source_quote": "Reduced report time by 20%.",
                        "improved": "Reduced report time by 30%.",
                    },
                    {
                        "source_quote": "Built a FastAPI service backed by PostgreSQL for internal users.",
                        "improved": "Built a Kubernetes service backed by PostgreSQL for internal users.",
                    },
                ],
                "unsupported_skills": ["Kubernetes"],
            }
        )
        progress = []

        async def on_progress(step, field, value):
            progress.append((step, field))

        result = await run_agent_pipeline(
            raw_text,
            "Target role: API Developer\nRequirements:\nPython Kubernetes",
            "software",
            lambda resume: "context",
            extractor,
            scout,
            critic,
            mentor,
            alchemist,
            on_progress,
            match_job_description="Python Kubernetes",
        )

        self.assertEqual(result["jd_match_estimate"], 50)
        self.assertEqual(result["agent_critic_output"]["matched_keywords"], ["Python"])
        self.assertEqual(
            [item["keyword"] for item in result["agent_critic_output"]["missing_critical"]],
            ["Kubernetes"],
        )
        self.assertEqual(result["resume_preview"]["changes_applied"], 1)
        self.assertIn("Built FastAPI service backed by PostgreSQL", result["resume_preview"]["full_text"])
        self.assertIn("Reduced report time by 20%.", result["resume_preview"]["full_text"])
        self.assertNotIn("30%", result["resume_preview"]["full_text"])
        self.assertNotIn("Built a Kubernetes service", result["resume_preview"]["full_text"])
        self.assertEqual(result["resume_preview"]["unsupported_skills"], ["Kubernetes"])
        self.assertEqual([item[0] for item in progress], [1, 2, 3, 4, 4])
        self.assertTrue(extractor.calls and scout.calls and critic.calls and mentor.calls and alchemist.calls)

    async def test_model_failure_propagates_instead_of_fabricating_result(self):
        broken = StubAgent(RuntimeError("stub provider failure"))

        async def on_progress(*_args):
            return None

        with self.assertRaisesRegex(RuntimeError, "stub provider failure"):
            await run_agent_pipeline(
                "synthetic resume",
                "synthetic job",
                "software",
                lambda _resume: "context",
                broken,
                StubAgent({}),
                StubAgent({}),
                StubAgent({}),
                StubAgent({}),
                on_progress,
            )


if __name__ == "__main__":
    unittest.main()
