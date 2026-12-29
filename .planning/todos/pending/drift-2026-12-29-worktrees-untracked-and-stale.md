---
created: 2026-12-29
class: drift
source: .planning/audits/drift-2026-12-29.md (finding 16)
severity: low
repo: hectorchanht/openbible
---

# No .gitignore, and eight finished worktrees remain

## Evidence
- `git status` shows `?? .claude/`; there is no `.gitignore`, so `git add -A` could pick up worktree folders
- `git worktree list`: eight older worktrees under `.claude/worktrees/`, each branch 0 commits ahead of main

## Next step
Ignore `.claude/worktrees/`. Before removing a worktree, check that it has no uncommitted files and no live session.

## Done when
- `git status` is clean and only live worktrees remain.
