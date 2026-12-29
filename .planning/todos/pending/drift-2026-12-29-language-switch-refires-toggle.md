---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 4)
severity: medium
repo: hectorchanht/openbible
---

# Switching language counts open cards again and can change the URL to another card

## Evidence
- `index.html:202` reopens the cards; the `toggle` listener at `index.html:225-232` then runs for each
- `node test.js`: `card_open counted 4x for 2 opens, URL hash moved from #q-moses to #q-scrolls`
- KNOWN-GAP at `test-units.js:803`, known since 2026-12-21

## Next step
Ignore `toggle` events caused by `setLang`.

## Done when
- The KNOWN-GAP becomes a hard `ok()`: 2 opens count as 2 and the hash stays on the same card.
