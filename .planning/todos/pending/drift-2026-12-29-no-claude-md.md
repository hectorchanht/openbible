---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 15)
severity: low
repo: hectorchanht/openbible
---

# No CLAUDE.md, so repo rules live only in test comments and old audits

## Evidence
- No CLAUDE.md or AGENTS.md at the root
- Rules an agent needs are scattered: shared copies must not be edited (`.smoke/RESULTS.md:38`, `functions/_middleware.js:4`, `index.html:243-245`), allowlist sync (`dawn-publish.yml:3`), pinned module MD5 (`test.js:107`)

## Next step
Write a short one: test commands, shared files and their owners, allowlist, push = deploy.

## Done when
- A new session finds those four things in one file.
