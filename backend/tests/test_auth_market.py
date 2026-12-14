import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from fastapi import HTTPException
from routers.auth import Credentials, _hash_password, _verify_password
from routers.market import get_market_data


class AuthAndMarketTests(unittest.IsolatedAsyncioTestCase):
    def test_password_hash_is_salted_and_verified(self):
        password = "synthetic-password-for-test"
        first_hash = _hash_password(password)
        second_hash = _hash_password(password)
        self.assertNotEqual(first_hash, second_hash)
        self.assertTrue(_verify_password(password, first_hash))
        self.assertFalse(_verify_password("incorrect-password", first_hash))

    def test_invalid_email_is_rejected(self):
        with self.assertRaises(ValueError):
            Credentials(email="not-an-email", password="synthetic-password")

    async def test_market_response_labels_illustrative_values(self):
        result = await get_market_data("full_stack")
        self.assertTrue(result["trending_keywords"])
        self.assertIn("Illustrative sample data", result["data_notice"])
        self.assertIn("not measured job-market data", result["sample_signals"][0]["desc"])

    async def test_unknown_market_category_is_not_fabricated(self):
        with self.assertRaises(HTTPException) as raised:
            await get_market_data("unknown-category")
        self.assertEqual(raised.exception.status_code, 404)


if __name__ == "__main__":
    unittest.main()
