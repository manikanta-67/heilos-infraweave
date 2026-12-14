import json
import unittest
from pathlib import Path
from civicgrid.classification import classify_description
from civicgrid.scoring import score_report
from civicgrid.validation import validate_workspace
from civicgrid.analytics import neighborhood_summary, monthly_trends, sla_analysis
from civicgrid.recommendations import generate_recommendations
from civicgrid.cli import read_json

ROOT = Path(__file__).resolve().parents[2]
FIXTURE = json.loads((ROOT / "data" / "test-fixtures.json").read_text(encoding="utf-8"))

class ClassificationTests(unittest.TestCase):
    def test_english(self):
        result = classify_description("A large pothole is damaging the road")
        self.assertEqual(result["primary"], "Potholes")
        self.assertEqual(result["language"], "en")

    def test_telugu(self):
        result = classify_description("రోడ్డుపై పెద్ద గుంతలు ఉన్నాయి")
        self.assertEqual(result["language"], "te")
        self.assertTrue(result["candidates"])

    def test_hindi(self):
        result = classify_description("सड़क पर गड्ढा है")
        self.assertEqual(result["language"], "hi")
        self.assertEqual(result["primary"], "Potholes")

    def test_ambiguous(self):
        result = classify_description("A pothole and garbage pile are near the drain")
        self.assertGreaterEqual(len(result["candidates"]), 2)
        self.assertTrue(result["ambiguous"])

class ScoringTests(unittest.TestCase):
    def test_shared_fixture_parity(self):
        result = score_report(FIXTURE["report"], FIXTURE["referenceTime"])
        self.assertEqual(result["score"], FIXTURE["expected"]["score"])
        self.assertEqual(result["classification"], FIXTURE["expected"]["classification"])
        self.assertEqual(sum(f["maximum"] for f in result["factors"]), 100)

    def test_boundaries_and_injected_time(self):
        report = {"severity": 1, "impact": {}, "affectedPopulation": 0, "recurrenceCount": 0,
                  "status": "Resolved", "createdAt": "2026-01-01T00:00:00Z"}
        result = score_report(report, "2026-01-01T00:00:00Z")
        self.assertEqual(result["score"], 3)
        self.assertEqual(result["classification"], "Low")
        report["severity"] = 5
        report["impact"] = {"safety": 20, "health": 15, "accessibility": 10, "environment": 10}
        report["affectedPopulation"] = 1000
        report["recurrenceCount"] = 5
        report["status"] = "Reported"
        result = score_report(report, "2026-06-01T00:00:00Z")
        self.assertEqual(result["score"], 100)
        self.assertEqual(result["classification"], "Critical")

class DataTests(unittest.TestCase):
    def test_workspace_validation(self):
        self.assertEqual(validate_workspace({"app":"HEILOS InfraWeave", "schemaVersion":1, "reports":[], "assets":[], "departments":[], "workOrders":[]}), [])
        self.assertTrue(validate_workspace({"app":"bad"}))

    def test_analytics_are_derived(self):
        reports = [FIXTURE["report"], {**FIXTURE["report"], "id":"CGR-2", "status":"Resolved", "createdAt":"2026-12-01T10:00:00Z"}]
        summary = neighborhood_summary(reports, FIXTURE["referenceTime"])
        self.assertEqual(summary[0]["total"], 2)
        self.assertEqual(summary[0]["resolved"], 1)
        self.assertEqual(monthly_trends(reports), {"2026-10":1,"2026-12":1})
        recs = generate_recommendations(reports, FIXTURE["referenceTime"])
        self.assertIsInstance(recs, list)

    def test_sla_analysis(self):
        result = sla_analysis([{"id":"WO-1","status":"Open","targetDate":"2026-01-01"}], "2026-12-14T00:00:00Z")
        self.assertEqual(result["overdueCount"], 1)

if __name__ == "__main__":
    unittest.main()
