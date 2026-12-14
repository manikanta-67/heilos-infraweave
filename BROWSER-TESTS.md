# Browser workflow record

A Playwright-controlled Chromium session loaded the current `frontend/public/index.html`, `styles.css`, `algorithms.mjs`, and `app.js`. To work around this environment's browser-navigation restriction, those exact assets were inlined into the test page. A small in-memory LocalStorage-compatible shim seeded the clearly labelled synthetic workspace.

## Results

| Check | Result |
|---|---|
| Dashboard and four overview cards render | PASS |
| Synthetic demonstration warning is visible | PASS |
| All 14 navigation destinations render | PASS |
| Report list and detail drawer open | PASS |
| Report create, edit, and delete | PASS |
| JSON backup download, row deletion, and restore round-trip | PASS |
| Telugu text returns a Telugu classification result | PASS |
| Possible duplicate appears before saving | PASS |
| User can save the suggested duplicate as a separate record | PASS |
| Work order can be created and marked completed | PASS |
| Report waits in Awaiting Verification after work completion | PASS |
| Successful verification sets a report to Resolved | PASS |
| Failed verification returns a report to In Progress | PASS |
| Mobile report-management view renders at 390 × 844 | PASS |
| Browser page and console runtime errors | 0 |

Screenshots: `../docs/screenshots/dashboard.png`, `dashboard-workflows.png`, and `mobile-reports.png`.

## Not covered by this browser run

The shim is in-memory, so this run does not prove browser-profile persistence after reload. It also does not test actual file download/restore, CSV import, image compression and quota exhaustion, service-worker registration/offline navigation, every form edit/delete path, or all 14 pages. See `ACCEPTANCE-REPORT.md` for the full status matrix.
