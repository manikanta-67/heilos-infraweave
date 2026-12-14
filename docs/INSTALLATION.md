# Installation

## Dependency-free browser workspace

From the repository root:

```bash
cd frontend/public
python3 -m http.server 8000
```

On Windows use `py -m http.server 8000`. Visit `http://localhost:8000`. No npm install, API keys, database, or account is required for this browser version.

For cached offline shell support, serve over localhost or HTTPS. Opening the page using `file://` can work for basic interactions but does not enable service-worker caching.

## React + TypeScript companion

Requires Node.js 20+ and npm with access to the npm registry:

```bash
cd frontend
npm install
npm run dev -- --open /react.html
```

For a production build, run `npm run build`. Build output is in `frontend/dist/`. The current primary feature-complete interface is the dependency-free app in `frontend/public/`.

## Python

Python 3.10 or later:

```bash
cd python-engine
python -m pip install -e .
python -m unittest discover -s tests -v
```

The project code uses the Python standard library.

## Go

Go 1.22 or later:

```bash
cd go-tools
go test ./...
go run ./cmd/civicgrid validate --input ../data/demo-workspace.json
```

No third-party Go module dependencies are required.

## Rust

Install a stable Rust toolchain and then:

```bash
cd rust-engine
cargo test
cargo run -- validate ../data/demo-workspace.json
```

Cargo uses dependencies declared in `Cargo.toml`; the first build may need dependency download access.
