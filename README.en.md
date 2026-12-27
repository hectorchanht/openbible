# OpenBible

**[繁體中文](README.md) | [English](README.en.md)**

**Opening and dissecting the most influential book in human history.**

OpenBible opens the Bible and takes it apart — how it was written, by whom, and what scholarship can and cannot support — with truth labels on every card. Dissection, not preaching, not mockery. 繁中 first.

**Live:** https://openbible.dawnstudio.app/

Founding brief: `~/openbible-idea-2026-11-21.md` in the Dawn workspace (filed 2026-11-21). Single static page, no trackers, EN / 繁中 toggle.

Status: Space live (2026-12-07) — roadmap step 2. Readers mark which of the ten questions (拆解十問) they have read, keep their own note per question, and see which of the four truth labels they have met; device-local only, nothing sent. Step 1, the seed content pack (2026-12-07): ten dissection cards, each card and every point truth-labelled, quotations one verse each (KJV / 和合本) and linked, every card sourced. Grilling done (2026-12-10) — roadmap step 3: depth, cross-religion scope, the tone line and the 繁中 register mapped as a decision tree in `GRILLING.md`; product and tone calls are OPEN for the founder. Next roadmap step 4: sources beyond the encyclopedia (waits on GRILLING Q1b).

## Files

- `index.html` — the page (EN / 繁中, `?lang=en|zh`, `#q-<id>` opens a question).
- `cards.js` — the ten cards (data + pure render). Edit content here.
- `space.js` — the Space: config only for the one shared Dawn Space module (`https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js`, repo dawn-studio `lib/dawn-space/v1/`). Rows = `cards.js` card ids; key `openbible-space-v1`; adds the truth-labels-met view (read-only over the cards).
- `GRILLING.md` — roadmap step 3 decision record (AUTO / OPEN / SETTLED); `test.js` checks every decision carries a state.
- `test.js` — guardrail seam tests: `node test.js` (offline, runs in CI) and `node test.js --live` (deployed files match this checkout by MD5, every source link resolves, every quotation is verbatim from its linked translation, the shared Space module matches its pinned MD5, every Space bridge resolves). `OPENBIBLE_BASE=<preview url> node test.js --live` checks a preview deploy.

Deploy: push to `main` (Cloudflare serves the repo root).
