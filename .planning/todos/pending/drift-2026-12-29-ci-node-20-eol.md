---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 10)
severity: low
repo: hectorchanht/openbible
---

# CI runs the tests on Node 20, past end of life

## Evidence
- `.github/workflows/test.yml:10` uses 20; `.github/workflows/dawn-publish.yml:18` uses 24
- Node 20 support ended April 2026

## Next step
Use Node 24 in `test.yml`.

## Done when
- Both workflows use the same supported version and pass.
