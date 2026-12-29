---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 3)
severity: medium
repo: hectorchanht/openbible
---

# No analytics opt-out control on the page

## Evidence
- `index.html:241` says "opt-out in footer/settings"; `index.html:276` says the toggle must call `DA.setOptOut`
- `DA.setOptOut` (`index.html:531`) is never called; KNOWN-GAP at `test-units.js:542`
- Only Do Not Track stops collection (`index.html:320-324`)

## Next step
Add the control. Check first whether the shared Dawn footer or the privacy page should own it for every product. Load `impeccable` before the UI edit.

## Done when
- A reader can turn analytics off and on from the site; the KNOWN-GAP becomes a hard `ok()`.
