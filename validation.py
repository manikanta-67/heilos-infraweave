"""Validation helpers for imported HEILOS InfraWeave workspace data."""
from __future__ import annotations

REQUIRED_WORKSPACE_KEYS = {"app", "schemaVersion", "reports", "assets", "departments", "workOrders"}


def validate_workspace(value: object) -> list[str]:
    errors: list[str] = []
    if not isinstance(value, dict):
        return ["Workspace root must be a JSON object."]
    missing = REQUIRED_WORKSPACE_KEYS - value.keys()
    if missing:
        errors.append("Missing workspace fields: " + ", ".join(sorted(missing)))
    if value.get("app") != "HEILOS InfraWeave":
        errors.append("app must equal HEILOS InfraWeave.")
    if value.get("schemaVersion") != 1:
        errors.append("Only schemaVersion 1 is supported.")
    for field in ("reports", "assets", "departments", "workOrders"):
        if field in value and not isinstance(value[field], list):
            errors.append(f"{field} must be an array.")
    for index, report in enumerate(value.get("reports", []) if isinstance(value.get("reports"), list) else []):
        if not isinstance(report, dict):
            errors.append(f"reports[{index}] must be an object.")
            continue
        for key in ("id", "title", "description", "category", "status", "createdAt"):
            if not isinstance(report.get(key), str) or not report[key]:
                errors.append(f"reports[{index}].{key} must be a non-empty string.")
        if not isinstance(report.get("severity"), (int, float)) or not 1 <= report["severity"] <= 5:
            errors.append(f"reports[{index}].severity must be between 1 and 5.")
    return errors


def validate_report(report: object) -> list[str]:
    if not isinstance(report, dict):
        return ["Report must be a JSON object."]
    errors = []
    for field in ("id", "title", "description", "category", "status", "createdAt"):
        if not isinstance(report.get(field), str) or not report[field]:
            errors.append(f"{field} must be a non-empty string.")
    if not isinstance(report.get("severity"), (int, float)) or not 1 <= report["severity"] <= 5:
        errors.append("severity must be between 1 and 5.")
    return errors
