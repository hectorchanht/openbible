# OpenBible

**Opening and dissecting the most influential book in human history.**

OpenBible opens the Bible and takes it apart — how it was written, by whom, and what scholarship can and cannot support — with truth labels on every card. Dissection, not preaching, not mockery. 繁中 first.

**Live:** https://openbible.dawnstudio.app/

Founding brief: `~/openbible-idea-2026-11-21.md` in the Dawn workspace (filed 2026-11-21). Single static page, no trackers, EN / 繁中 toggle.

Status: Seed content pack live (2026-12-07) — 拆解十問, ten dissection cards, each card and every point truth-labelled, quotations one verse each (KJV / 和合本) and linked, every card sourced. Grilling not yet done; next roadmap step: Space.

## Files

- `index.html` — the page (EN / 繁中, `?lang=en|zh`, `#q-<id>` opens a question).
- `cards.js` — the ten cards (data + pure render). Edit content here.
- `test.js` — guardrail seam tests: `node test.js` (offline, runs in CI) and `node test.js --live` (deployed files match this checkout by MD5, every source link resolves, every quotation is verbatim from its linked translation).

Deploy: push to `main` (Cloudflare serves the repo root).
