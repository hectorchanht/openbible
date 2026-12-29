---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 1)
severity: high
repo: hectorchanht/openbible
---

# READMEs say "no trackers"; the page ships PostHog analytics

## Evidence
- `README.md:11` (沒有 tracker), `README.en.md:11` (no trackers): text dates from the first commit `2d978ab`
- `index.html:241-593`: Dawn Analytics, sends to `us.i.posthog.com` (`index.html:283`) since `f6479a0`
- `index.html:190` `spaceMore` itself says "our anonymous page analytics"
- Reported in the coverage audits since 2026-12-07, never ticketed

## Next step
Correct both READMEs: anonymous analytics, no cookies, no account, Do Not Track respected.

## Done when
- The "no trackers" KNOWN-GAP in `test-units.js:545` is gone and turned into a hard `ok()`.
