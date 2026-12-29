---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 2)
severity: medium
repo: hectorchanht/openbible
---

# The page tells readers GRILLING.md is "served at /GRILLING.md"; that URL answers 404

## Evidence
- `index.html:190` `en.statusBody` ("served at /GRILLING.md") and `zh.statusBody` (網址 /GRILLING.md), added `ee1d8d3`
- Live check: `/GRILLING.md` → 404 since the publish allowlist `f4f7215`
- `test-units.js:593` pins that 404, so page copy and test contradict each other

## Next step
Remove the address from both languages, or link the file on GitHub if the repo is public. Publishing it again is the other choice (allowlist entry with a reason in `dawn-publish.json`).

## Done when
- No page string names a same-site path that answers 404; a test checks it.
