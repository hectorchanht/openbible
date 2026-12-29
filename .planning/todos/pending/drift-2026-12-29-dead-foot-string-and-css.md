---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 14)
severity: low
repo: hectorchanht/openbible
---

# Unused footer string and style

## Evidence
- `index.html:190` `foot` in EN and 繁中: no `data-i18n="foot"` and no script reads it
- `index.html:53` `.footer-legal`: no element uses it; the shared footer has its own class

## Next step
Delete both.

## Done when
- Neither remains and `node test.js` passes.
