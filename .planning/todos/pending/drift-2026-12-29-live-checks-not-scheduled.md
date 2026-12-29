---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 11)
severity: low
repo: hectorchanht/openbible
---

# Source links and quotations are checked only when someone runs `--live` by hand

## Evidence
- No workflow runs `node test.js --live`; `.github/workflows/test.yml:11` runs the plain form
- `.github/workflows/smoke.yml` is daily but does not check card sources or quotations
- Today `--live` passes: 910 passed, 0 failed

## Next step
Add a scheduled `--live` run, separate from push CI because it depends on Wikipedia and BibleGateway.

## Done when
- A dead source link is reported without a manual run.
