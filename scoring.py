"""Deterministic and explainable 0–100 report priority model."""
from __future__ import annotations
from datetime import datetime, timezone
import math

STAGE_POINTS = {"Reported": 5, "Under Review": 4, "Assigned": 3, "In Progress": 2, "Awaiting Verification": 1, "Resolved": 0}


def _parse_time(value: str | datetime) -> datetime:
    if isinstance(value, datetime):
        parsed = value
    else:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def score_report(report: dict, reference_time: str | datetime, recurrence: int | None = None) -> dict:
    reference = _parse_time(reference_time)
    try:
        created = _parse_time(report.get("createdAt", reference.isoformat()))
        age_days = max(0.0, (reference - created).total_seconds() / 86400)
    except (TypeError, ValueError):
        age_days = 0.0
    severity = min(5, max(1, int(report.get("severity", 1) or 1)))
    impact = report.get("impact") or {}
    recurrence_count = max(0, int(report.get("recurrenceCount", 0) if recurrence is None else recurrence))
    population = max(0, float(report.get("affectedPopulation", 0) or 0))
    status = report.get("status", "Reported")
    factors = [
        {"name": "Severity", "points": severity * 3, "maximum": 15, "detail": f"Severity {severity}/5 × 3"},
        {"name": "Public safety", "points": min(20, max(0, float(impact.get("safety", 0) or 0))), "maximum": 20, "detail": "Recorded safety impact."},
        {"name": "Health", "points": min(15, max(0, float(impact.get("health", 0) or 0))), "maximum": 15, "detail": "Recorded health impact."},
        {"name": "Accessibility", "points": min(10, max(0, float(impact.get("accessibility", 0) or 0))), "maximum": 10, "detail": "Recorded accessibility impact."},
        {"name": "Environment", "points": min(10, max(0, float(impact.get("environment", 0) or 0))), "maximum": 10, "detail": "Recorded environmental impact."},
        {"name": "Affected population", "points": min(10.0, population / 1000 * 10), "maximum": 10, "detail": f"{population:g} people recorded; capped at 1,000."},
        {"name": "Recurring incidents", "points": min(10, recurrence_count * 2), "maximum": 10, "detail": f"{recurrence_count} related prior incident(s)."},
        {"name": "Issue age", "points": min(5.0, age_days / 30), "maximum": 5, "detail": f"{math.floor(age_days)} days since reporting; capped at 150 days."},
        {"name": "Workflow state", "points": STAGE_POINTS.get(status, 5), "maximum": 5, "detail": f"Workflow state: {status}."},
    ]
    score = min(100, max(0, math.floor(sum(factor["points"] for factor in factors) + 0.5)))
    classification = "Critical" if score >= 80 else "High" if score >= 65 else "Medium" if score >= 40 else "Low"
    return {"score": score, "classification": classification, "factors": factors}
