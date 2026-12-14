$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent (Split-Path -Parent $MyInvocation.MyCommand.Path)
Write-Host 'HEILOS InfraWeave setup'
Write-Host '1) Dependency-free browser app:'
Write-Host "   cd '$Root\frontend\public'"
Write-Host '   py -m http.server 8000'
Write-Host '   Open http://localhost:8000'
Write-Host '2) Optional React / TypeScript app (requires npm registry access):'
Write-Host "   cd '$Root\frontend'; npm install; npm run dev -- --open /react.html"
Write-Host '3) Python tests: py -m unittest discover -s tests -v from python-engine'
Write-Host '4) Go tests: go test ./... from go-tools'
Write-Host '5) Rust tests: cargo test from rust-engine (Rust stable required)'
