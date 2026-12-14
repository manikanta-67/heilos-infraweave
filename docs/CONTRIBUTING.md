# Contributing

1. Keep the primary app functional without external services or credentials.
2. Do not add database dependencies, remote map tiles, tracking, analytics beacons, or secrets.
3. Keep user-generated content escaped or rendered through text nodes.
4. Validate all imported workspace structures before replacing browser data.
5. Keep duplicate detection advisory; never silently merge or delete citizen reports.
6. Preserve the separate `Awaiting Verification` and `Resolved` lifecycle states.
7. When changing the priority model, update the JavaScript, TypeScript, Python, Rust, and Go implementations and the shared `data/test-fixtures.json` expectations.
8. Include deterministic tests with an injected reference time for any age-dependent logic.
9. Update the data dictionary and changelog when changing the workspace schema.
10. Mark functionality as untested where a toolchain or browser test is unavailable; do not fabricate test results or screenshots.

Pull requests should explain the civic problem addressed, limitations, compatibility changes, and tests actually executed.
