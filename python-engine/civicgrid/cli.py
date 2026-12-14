"""HEILOS InfraWeave command line utilities. Reads and writes local files only."""
from __future__ import annotations
import argparse
import csv
import json
import sys
from pathlib import Path
from datetime import datetime, timezone
from .analytics import neighborhood_summary, monthly_trends, department_workload, sla_analysis, recurring_categories
from .classification import classify_description
from .scoring import score_report
from .validation import validate_workspace
from .recommendations import generate_recommendations


def read_json(path: str) -> dict:
    with Path(path).open("r", encoding="utf-8") as stream:
        value = json.load(stream)
    if not isinstance(value, dict):
        raise ValueError("JSON root must be an object")
    return value


def write_csv(path: str, rows: list[dict]) -> None:
    fields = sorted({key for row in rows for key in row})
    with Path(path).open("w", newline="", encoding="utf-8") as stream:
        writer = csv.DictWriter(stream, fieldnames=fields)
        writer.writeheader()
        writer.writerows(rows)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="civicgrid", description="Offline HEILOS InfraWeave analytics utilities")
    parser.add_argument("command", choices=["validate", "summary", "score", "classify", "csv", "recommend"])
    parser.add_argument("input", nargs="?", help="Workspace JSON file; for classify, use --text")
    parser.add_argument("--text", help="Description text to classify")
    parser.add_argument("--output", help="CSV output path for the csv command")
    parser.add_argument("--reference-time", default=datetime.now(timezone.utc).isoformat(), help="ISO-8601 reference timestamp for deterministic scoring")
    args = parser.parse_args(argv)
    try:
        if args.command == "classify":
            if not args.text:
                parser.error("classify requires --text")
            result = classify_description(args.text)
        else:
            if not args.input:
                parser.error(f"{args.command} requires an input workspace JSON path")
            data = read_json(args.input)
            reports = data.get("reports", [])
            if args.command == "validate":
                errors = validate_workspace(data)
                result = {"valid": not errors, "errors": errors}
            elif args.command == "summary":
                result = {"reportCount": len(reports), "neighborhoods": neighborhood_summary(reports, args.reference_time),
                          "monthlyTrends": monthly_trends(reports), "departmentWorkload": department_workload(reports, data.get("departments", [])),
                          "sla": sla_analysis(data.get("workOrders", []), args.reference_time), "recurringCategories": recurring_categories(reports)}
            elif args.command == "score":
                result = [{"id": report.get("id"), **score_report(report, args.reference_time)} for report in reports]
            elif args.command == "recommend":
                result = generate_recommendations(reports, args.reference_time)
            else:
                output = args.output or str(Path(args.input).with_suffix(".csv"))
                write_csv(output, reports)
                result = {"written": output, "rows": len(reports)}
        print(json.dumps(result, ensure_ascii=False, indent=2))
        return 0 if not isinstance(result, dict) or result.get("valid", True) else 2
    except (OSError, ValueError, json.JSONDecodeError) as error:
        print(json.dumps({"error": str(error)}, indent=2), file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
