---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 8)
severity: medium
repo: hectorchanht/openbible
---

# Local `main` was 8 commits ahead of `origin/main`: the coverage tests do not guard main

## Evidence
- `git log origin/main..main` at c1677d5: 8 commits, `06a670f` (2026-12-07) to `c1677d5` (2026-12-28), tests and audits only
- `coverage-2026-12-28.md` baseline: origin/main runs 598 checks without `test-units.js`; local main runs 853
- CI on branch `worktree-coverage-burn-2026-12-28` at `c1677d5` is green, so the commits are ready
- Same pitfall that audit recorded, still open

## Next step
Push `main`. It triggers a Pages deploy; these commits change no site file.

## Done when
- `git log origin/main..main` is empty and CI on main runs `test-units.js`.
