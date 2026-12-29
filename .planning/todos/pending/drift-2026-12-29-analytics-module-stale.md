---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 5)
severity: medium
repo: hectorchanht/openbible
---

# Inlined Dawn Analytics is v1.3.0; the shared source is v1.5.0, and no gate notices

## Evidence
- `index.html:350` `$lib_version: '1.3.0'`; canonical `browser/dawn-analytics.js` is 1.5.0 (dawn-analytics `8b90cfc`, `e7dc382`, 2026-12-13)
- `check-inline.mjs index.html` → FAIL, stale or edited copy, exit 1
- Effect: `session_end` sends `duration_bucket` (`index.html:518`); v1.5.0 renamed it `duration_s` because the standard never declared the old name
- `GRILLING.md:59` calls this layer shared, yet CI checks only the chrome and the Space module

## Next step
Re-inline the canonical file byte for byte (keep the wrapper at `index.html:570-592`), then run `check-inline.mjs` in CI.

## Done when
- `check-inline.mjs` passes and CI turns red when the copy is old.
