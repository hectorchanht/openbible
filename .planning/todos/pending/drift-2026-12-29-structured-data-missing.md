---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 13)
severity: low
repo: hectorchanht/openbible
---

# No structured data on the public page

## Evidence
- `index.html:1-124` has description, canonical and social tags but no `application/ld+json`
- The board consistency template (conv-680) asks every public page for it

## Next step
Add JSON-LD that describes the page without presenting contested claims as fact.

## Done when
- The page has valid JSON-LD and a test parses it.
