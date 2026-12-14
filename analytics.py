"""Data-driven neighborhood, trend, workload, repeat-issue and SLA analytics."""
from __future__ import annotations
from collections import Counter, defaultdict
from datetime import datetime, timezone
from .scoring import score_report


def neighborhood_summary(reports: list[dict], reference_time: str) -> list[dict]:
    groups: dict[str, list[dict]] = defaultdict(list)
    for report in reports:
        groups[report.get("neighborhood") or report.get("ward") or "Not specified"].append(report)
    output = []
    for name, items in groups.items():
        scores = [score_report(item, reference_time)["score"] for item in items]
        output.append({"name": name, "total": len(items), "open": sum(r.get("status") != "Resolved" for r in items),
                       "resolved": sum(r.get("status") == "Resolved" for r in items), "averagePriority": round(sum(scores) / len(scores))})
    return sorted(output, key=lambda item: item["total"], reverse=True)


def monthly_trends(reports: list[dict]) -> dict[str, int]:
    counts: Counter[str] = Counter()
    for report in reports:
        try:
            value = datetime.fromisoformat(report["createdAt"].replace("Z", "+00:00"))
            counts[value.strftime("%Y-%m")] += 1
        except (KeyError, ValueError, TypeError):
            continue
    return dict(sorted(counts.items()))


def department_workload(reports: list[dict], departments: list[dict]) -> list[dict]:
    names = {item.get("id"): item.get("name", "Unassigned") for item in departments}
    counts: Counter[str] = Counter(report.get("departmentId") or "" for report in reports if report.get("status") != "Resolved")
    return [{"department": names.get(key, "Unassigned"), "openReports": amount} for key, amount in counts.items()]


def sla_analysis(work_orders: list[dict], reference_time: str) -> dict:
    ref = datetime.fromisoformat(reference_time.replace("Z", "+00:00"))
    overdue = []
    for item in work_orders:
        if item.get("status") in ("Completed", "Cancelled") or not item.get("targetDate"):
            continue
        try:
            target = datetime.fromisoformat(item["targetDate"].replace("Z", "+00:00"))
            if target.tzinfo is None:
                target = target.replace(tzinfo=timezone.utc)
            if target < ref:
                overdue.append(item.get("id", "unknown"))
        except (ValueError, TypeError):
            continue
    return {"overdueCount": len(overdue), "overdueWorkOrderIds": overdue}


def recurring_categories(reports: list[dict]) -> list[dict]:
    counts = Counter(report.get("category", "Unspecified") for report in reports)
    return [{"category": key, "count": value} for key, value in counts.most_common() if value > 1]
