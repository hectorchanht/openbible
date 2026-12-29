---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 7)
severity: medium
repo: hectorchanht/openbible
---

# README deploy line and file list predate the publish allowlist

## Evidence
- `README.md:23`, `README.en.md:23`: "Cloudflare serves the repo root"; since `f4f7215` only `_routes.json` `exclude` paths are served
- A new site file therefore answers 404 until `_routes.json` is updated, and neither README says so
- File list (`README.md:15-21`) omits `test-units.js`, `_routes.json`, `functions/_middleware.js`, `dawn-publish.json`, `dawn-chrome.json`, `platform-stores.json`, `scripts/`, `.smoke/`
- `README.en.md:21` says `--live` checks "deployed files"; `test.js:266` compares six of them

## Next step
Describe the allowlist and its `sync` command, and complete the file list, in both languages.

## Done when
- Someone adding a site file can publish it from the README alone.
