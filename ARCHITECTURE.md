# Architecture

## Runtime boundaries

The primary browser app is served from `frontend/public/`. It uses HTML5, CSS3, JavaScript ES modules, SVG, browser file APIs, geolocation permission, LocalStorage, and a service worker. It does not call a server or remote API.

The optional React/TypeScript source under `frontend/src/` contains typed models and a companion UI. It is built with Vite when React/Vite packages are installed. It does not replace the complete dependency-free browser workspace in the current release.

Python, Rust, and Go are local command-line companion tools. They consume a user-selected JSON file or fixture; they are not runtime dependencies of the browser app and they do not create a network server.

## Data flow

1. A report form validates its required fields and coordinate range.
2. The browser's deterministic phrase engine suggests one or more categories; the user can select or correct the category.
3. The duplicate engine calculates category, area, text-similarity, and optional Haversine distance signals. A suggestion is shown before save; the user decides whether to keep both observations.
4. The priority engine calculates factor contributions using a supplied reference time.
5. A local work order can be created and assigned to a locally defined department. Completion moves a linked report to `Awaiting Verification`.
6. The verification screen requires a separate result and note to mark the report `Resolved`; failed verification reopens the issue.
7. Analytics are recalculated from records currently stored in LocalStorage.
8. JSON and CSV are interchange formats. Native tools run against local files only.

## Workspace schema

The top-level JSON structure is versioned with `app: "HEILOS InfraWeave"` and `schemaVersion: 1`. The collections are `reports`, `assets`, `departments`, `workOrders`, and `auditLog`, with a `settings` object. `data/demo-workspace.json` is a synthetic, clearly labelled example.

## Priority parity

Each language implementation uses the 100-point formula documented in the root README. The reference clock is injected to keep age-based scores deterministic. The fixture in `data/test-fixtures.json` is the cross-language reference case. Any intentional scoring change must update the fixture and tests in all supported engines.

## Security boundaries

There is no identity, authorization, server validation, or encryption layer. The application is intended for local personal or small-team use on a controlled browser profile. Imported text is rendered as text or escaped before insertion into DOM strings. Photo file types and sizes are checked before canvas compression. Destructive actions require confirmation.
