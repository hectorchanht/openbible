---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 6)
severity: medium
repo: hectorchanht/openbible
---

# `node test.js` is documented as offline but needs dawnstudio.app

## Evidence
- `README.md:21`, `README.en.md:21`, `test.js:1` say offline
- `test.js:108-113` downloads the shared Space module on every run
- Proof: `DAWN_SPACE_URL=https://127.0.0.1:9/x node test.js` → exit 1 before any summary line
- It has happened: `coverage-2026-12-21.md` records a first run that failed with `fetch failed` when dawnstudio.app timed out

## Next step
Either say "needs network (or DAWN_SPACE_FILE)" in all three places, or make the shared-module part a separate step so the other checks still report.

## Done when
- The docs match what a run without network does.
