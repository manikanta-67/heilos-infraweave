# HEILOS InfraWeave

### Infrastructure Intelligence & Resilience Platform

**Official identity:** HEILOS.TECH

HEILOS InfraWeave is an offline-first community infrastructure intelligence workspace for documenting public infrastructure issues, organizing local maintenance coordination, and turning community observations into transparent, explainable analysis.

> **Important scope note:** HEILOS InfraWeave is a local community coordination tool. It is not an official government reporting channel, a verified public infrastructure registry, a dispatch system, or an authenticated multi-user service. All records are stored in the current browser profile unless exported by the user.

## Screenshots

Captured from the running browser interface using clearly labelled synthetic demonstration records:

![HEILOS InfraWeave desktop dashboard](docs/screenshots/dashboard.png)

![HEILOS InfraWeave mobile report management](docs/screenshots/mobile-reports.png)

The architecture diagram is available at [docs/architecture.svg](docs/architecture.svg).

## What it does

- Record infrastructure observations such as potholes, road damage, drainage issues, garbage accumulation, water leakage, flooding, broken streetlights, damaged footpaths, accessibility obstacles, fallen trees, traffic signals, public property, and public toilet maintenance.
- Create, view, update, search, filter, sort, and delete reports.
- Classify common English, Hindi, and Telugu phrases with a local, explainable rule-based engine. Ambiguous descriptions can return more than one candidate.
- Calculate a transparent 0–100 priority score and show every contributing factor.
- Suggest possible duplicate reports by category, description similarity, ward/neighborhood, and coordinate distance. The application never automatically deletes or merges observations.
- Plot coordinate-bearing reports on a local schematic SVG view. This is not a full street map and does not fetch remote map tiles.
- Maintain local public-asset and department registries.
- Create local maintenance work orders and move issues through a workflow. A completed work order only advances a report to **Awaiting Verification**; a separate verification decision is required before a report becomes **Resolved**.
- Analyze report categories, ward/neighborhood totals, priority distributions, monthly trends, repeat incidents, resolution records, and workloads from the data currently stored in the browser.
- Export and restore versioned JSON workspace backups, and export report records to CSV.
- Resize photographs in the browser before storing them as Base64 data in LocalStorage.
- Cache the application shell as a PWA when served from localhost or HTTPS.

## Quick start — no npm install required

The complete browser workspace is in `frontend/public/` and has no runtime package dependencies.

**Windows PowerShell**

```powershell
cd .\frontend\public
py -m http.server 8000
```

**macOS / Linux**

```bash
cd frontend/public
python3 -m http.server 8000
```

Open `http://localhost:8000` in a modern browser. The application can be used without internet access after the local files are available. For application-shell offline caching, use localhost or HTTPS rather than opening `index.html` directly as a `file://` URL.

## Optional React + TypeScript app

An additional React/TypeScript companion workspace is provided in `frontend/src/`. It uses Vite and React and demonstrates the typed report model, local storage, classification, priority scoring, duplicate suggestions, and JSON backup workflow.

```bash
cd frontend
npm install
npm run dev -- --open /react.html
npm run build
npm run test:core
```

The full feature-rich, dependency-free browser interface is the default `frontend/public/index.html`. The React view is a companion implementation, not a replacement for all of the primary browser workflows. The React production bundle requires npm dependencies to be installed.

## Language engines

### Python

```bash
cd python-engine
python -m pip install -e .
python -m unittest discover -s tests -v
civicgrid validate ../data/demo-workspace.json
civicgrid summary ../data/demo-workspace.json --reference-time 2026-12-14T12:00:00Z
civicgrid score ../data/demo-workspace.json --reference-time 2026-12-14T12:00:00Z
civicgrid classify --text "There is a pothole near the school"
civicgrid csv ../data/demo-workspace.json --output reports.csv
```

The Python engine uses the standard library only. `pip install -e .` installs the local command entry point; it does not install a third-party analytics dependency.

### Rust

Rust is an optional native companion CLI; the browser app does not invoke it.

```bash
cd rust-engine
cargo test
cargo run -- validate ../data/demo-workspace.json
cargo run -- score ../data/demo-workspace.json 2026-12-14T12:00:00Z
cargo run -- classify "A pothole is on the road"
```

The crate uses `serde`, `serde_json`, and `chrono` for safe JSON and timestamp handling. An internet connection may be required the first time Cargo downloads these dependencies. Rust WebAssembly output is not a required frontend dependency and is not included in this version.

### Go

```bash
cd go-tools
go test ./...
go run ./cmd/civicgrid validate --input ../data/demo-workspace.json
go run ./cmd/civicgrid summary --input ../data/demo-workspace.json
go run ./cmd/civicgrid score --input ../data/demo-workspace.json --reference-time 2026-12-14T12:00:00Z
go run ./cmd/civicgrid classify --text "A pothole is on the road"
go run ./cmd/civicgrid duplicates --input ../data/demo-workspace.json
go run ./cmd/civicgrid csv --input ../data/demo-workspace.json --output reports.csv
go run ./cmd/civicgrid transform --input ../data/demo-workspace.json --output normalized-workspace.json
go run ./cmd/civicgrid integrity --input ../data/demo-workspace.json
```

Go uses only its standard library and reads/writes local files. It does not expose a web server or database connection.

## Priority model

The same 100-point formula is implemented in the JavaScript browser engine, TypeScript companion engine, Python engine, Go engine, and Rust source engine.

| Factor | Maximum points |
|---|---:|
| Severity | 15 |
| Public safety impact | 20 |
| Health impact | 15 |
| Accessibility impact | 10 |
| Environmental impact | 10 |
| Affected population | 10 |
| Recurring incidents | 10 |
| Issue age | 5 |
| Workflow state | 5 |
| **Total** | **100** |

Priority bands: Critical 80–100, High 65–79, Medium 40–64, Low 0–39. Age-based scoring uses an injected reference time for tests. The model is an explainable decision-support heuristic, not an official risk standard or a substitute for professional assessment.

The shared deterministic example is `data/test-fixtures.json`. Its expected result is **65 / High** at the supplied reference timestamp. The frontend Node tests, Python tests, and Go tests check this fixture. Rust contains a matching unit test but requires a Rust toolchain to execute.

## Data and privacy design

- The primary browser app persists records in `localStorage`; it does not use SQL, SQLite, IndexedDB, a database server, a backend, authentication provider, cloud infrastructure, external APIs, or external map tiles.
- The browser app does not upload reports or photographs.
- Images are checked for supported MIME types and an 8 MB pre-compression file-size limit, then resized to a maximum 1,400 px longest edge and JPEG-compressed before local storage. Up to three images can be attached per report.
- Browser storage capacity is limited and differs between browser implementations and profiles. HEILOS InfraWeave displays an estimated workspace payload size and reports storage write failures. Export backups regularly, especially when adding evidence images.
- LocalStorage is not encrypted or protected by user authentication. Anyone who can access the same browser profile may be able to read the workspace. Do not store sensitive personal information.
- JSON import checks the app/schema version and collection shape before replacing the current workspace. CSV report export does not include image evidence.
- The browser geolocation API is only requested after the user presses **Use current location**. Coordinates are optional and can be typed manually.

## Synthetic demonstration data

`data/demo-workspace.json` contains **synthetic examples only**. These are not real citizen observations, verified infrastructure conditions, or official government records. Import the file through **Data import / export** to populate an example workspace for evaluation. The default workspace starts empty and does not present made-up counts as live community data.

## Architecture

```mermaid
flowchart TB
  subgraph Browser[Browser — local-first application]
    UI[HTML + CSS + JavaScript]
    Domain[Classification · Scoring · Duplicate suggestions]
    Workflows[Reports · Assets · Departments · Work orders · Verification]
    Analytics[Neighborhood · Trends · Priority analysis]
    Store[(Browser LocalStorage)]
    UI --> Domain --> Workflows
    Workflows --> Store
    Store --> Analytics
  end
  subgraph Companion[Optional local companion engines]
    Python[Python analytics CLI]
    Rust[Rust native analysis CLI]
    Go[Go JSON / CSV utilities]
  end
  Backup[Versioned JSON / CSV interchange]
  Store <--> Backup
  Backup <--> Python
  Backup <--> Rust
  Backup <--> Go
```

### Cross-language integration contract

The browser workspace exports a versioned JSON object with `app: "HEILOS InfraWeave"`, `schemaVersion: 1`, and collections for `reports`, `assets`, `departments`, and `workOrders`. Python, Rust, and Go consume local JSON files; they do not run as hidden browser services. Shared fixtures are kept under `data/` and the browser can run independently of all native tools.

## Project structure

```text
HEILOS-InfraWeave/
├── frontend/
│   ├── public/                 # Full dependency-free browser app and PWA shell
│   ├── src/                    # React + TypeScript companion implementation
│   ├── package.json
│   ├── tsconfig.json
│   └── vite.config.ts
├── python-engine/
│   ├── civicgrid/              # CLI, validation, scoring, trends, recommendations
│   └── tests/
├── rust-engine/
│   └── src/                    # Classifier, scoring, similarity, geography, CLI
├── go-tools/
│   ├── cmd/civicgrid/
│   └── internal/engine/
├── data/                       # Demo workspace, sample assets, parity fixtures
├── docs/
├── scripts/
├── verification/
├── .github/workflows/ci.yml
├── README.md
├── LICENSE
└── CHANGELOG.md
```

## Testing and verification

Run `scripts/test.sh` from a Bash-compatible shell. It runs Node algorithm tests, Python unit tests, Go unit tests, and Rust tests when Cargo is installed. See `verification/ACCEPTANCE-REPORT.md` for tested items and explicit environment limitations.

Do not interpret a missing test as a passing test. CI is configured to run the React/Vite build, all language test suites, and Rust tests on an environment with the required toolchains and package access.

## Limitations and roadmap

- No user accounts, roles, server-side permissions, inter-device synchronization, or moderation workflow.
- LocalStorage capacity limits how many compressed photos and reports can be retained. Browser data clearing can erase the workspace; maintain backups.
- Rule classification uses keyword phrases, not a trained multilingual language model. Phrase coverage is incomplete and manual correction remains necessary.
- Coordinate plotting is a schematic view rather than a map with streets, boundaries, routing, or geocoding.
- Priority outputs are heuristic and depend on the completeness and accuracy of user-entered impact inputs.
- Duplicate detection is a candidate-ranking aid; it does not prove that two reports concern the same issue.
- Python/Rust/Go engines are companion file-processing tools. The browser app does not execute native binaries.

Potential future work includes broader language phrase coverage, stronger import validation, IndexedDB or a server-backed multi-user deployment as an explicitly separate architecture, a real geographic data source, and a full React migration of all primary screens.

## Contributing

See [docs/CONTRIBUTING.md](docs/CONTRIBUTING.md). Changes to priority scoring must update all language implementations and the shared parity fixture. Do not add secret keys, external APIs, database services, or claims about real civic outcomes without a reviewed scope change.

## License

MIT — see [LICENSE](LICENSE).
