"""Rule-driven recommendations with explicit supporting calculations."""
from __future__ import annotations
from collections import Counter, defaultdict
from .scoring import score_report


def generate_recommendations(reports: list[dict], reference_time: str) -> list[dict]:
    by_area: dict[str, list[dict]] = defaultdict(list)
    for report in reports:
        by_area[report.get("neighborhood") or report.get("ward") or "Not specified"].append(report)
    output = []
    for area, records in by_area.items():
        open_records = [r for r in records if r.get("status") != "Resolved"]
        counts = Counter(r.get("category", "Unspecified") for r in open_records)
        if counts:
            category, count = counts.most_common(1)[0]
            if count >= 2:
                output.append({"title": f"Review recurring {category.lower()} in {area}", "evidence": f"{count} open report(s) in this area are classified as {category}.", "sourceCount": count})
        critical = [r for r in open_records if score_report(r, reference_time)["classification"] == "Critical"]
        if critical:
            output.append({"title": f"Prioritize critical issues in {area}", "evidence": f"{len(critical)} open report(s) in this area currently score Critical.", "sourceCount": len(critical)})
    return output
