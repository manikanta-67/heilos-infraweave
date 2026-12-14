# Testing guide

## Automated test commands

Run from the repository root using Bash:

```bash
./scripts/test.sh
```

The script executes:

- Node's built-in test runner against JavaScript classification, score parity, Haversine distance, and duplicate suggestions.
- Python `unittest` coverage for classification, multilingual text, ambiguous candidates, deterministic scoring, data validation, analytics, recommendations, and SLA calculations.
- Go `go test ./...` for the JSON engine, priority model, Haversine distance, text similarity, and ambiguous classification.
- Rust `cargo test` when the toolchain is installed.

## Manual browser checks

1. Serve `frontend/public/` from localhost.
2. Confirm the overview starts empty rather than showing fake operational figures.
3. Create reports with and without coordinates.
4. Try descriptions in English, Hindi, and Telugu. Confirm ambiguous category candidates remain visible.
5. Add a matching second report and confirm the duplicate prompt allows saving it separately.
6. Edit and delete a report.
7. Add an asset and department; link a report to the asset and assign a department.
8. Create and complete a work order. Confirm the report moves to `Awaiting Verification`, not `Resolved`.
9. Verify once successfully and once unsuccessfully in separate test reports.
10. Export a JSON backup and CSV. Restore the JSON backup in a disposable browser profile.
11. Add an image and confirm local preview plus smaller compressed storage payload; do not upload any image.
12. Load the application once, confirm service-worker registration, then test offline navigation in a controlled browser profile.
13. Test narrow/mobile viewport layouts and keyboard-only form navigation.

Manual checks should be recorded in `verification/ACCEPTANCE-REPORT.md`; do not mark a workflow as tested unless it was actually exercised.
