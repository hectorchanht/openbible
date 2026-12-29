---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 12)
severity: low
repo: hectorchanht/openbible
---

# The push smoke check may test the previous deploy

## Evidence
- `.github/workflows/smoke.yml:22` sleeps a fixed 90 s and does not confirm the new version is live
- `.github/workflows/dawn-publish.yml:30` waits up to 1200 s for the same deploy

## Next step
Fix in the canonical `dawn-test-kit` `landing/smoke.yml`, then re-vendor. Do not edit the copy here.

## Done when
- Smoke waits for the pushed version, or says it checked an older one.
