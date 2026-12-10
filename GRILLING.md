# OpenBible — roadmap step 3: grilling (2026-12-10)

Stress-test of OpenBible's next shape before building more: the ten v1 cards (拆解十問, `cards.js`) and the product as a whole. Four open questions from the step-3 order — depth per card, how far cross-religion comparison reaches, the tone line, the 繁中 register. Each is mapped as a decision tree: facts first (looked up, not asked), then the decision, its state and the recommended answer.

States (`test.js` checks every decision carries one):
- **AUTO** — a reversible implementation detail; recommended answer applied, logged in agent-board `.planning/AUTO-DECISIONS.md`.
- **OPEN** — a product, tone, design or outward-facing call; it waits for the founder (Hector). The recommended answer is what an agent builds if the founder says yes.
- **SETTLED** — already decided by the page itself, quoted.

## Facts found (2026-12-10)

- F1. The ten cards (`cards.js`): 4–6 points each; 124–178 English words per card (question + answer + points); answers 23–47 words. Card-level labels: 8 × consensus, 2 × split (revelation, paul). 5 of 10 cards quote the text (moses, exodus, gospels, revelation, translation). 9 of 10 carry a "tradition" point (scrolls does not).
- F2. Sources: 31 in all; 29 on `en.wikipedia.org`, 1 on `zh.wikipedia.org`, 1 primary (`www.deadseascrolls.org.il`, the Israel Antiquities Authority's Leon Levy library). Quotations link `www.biblegateway.com`. `SOURCE_HOSTS` in `test.js` allows only these four hosts. No card cites an ancient witness (Athanasius' Letter 39, Josephus, Tacitus) or a scholarly work directly.
- F3. Register: the card text is written Chinese (書面語 — 是、沒有、怎樣; at most one Cantonese character per card), and so are the Space strings (`space.js`: 「此處任何一問，均可請它……」). The page copy (`index.html`, `I.zh`) is Cantonese colloquial (82 colloquial characters: 嘅、唔、係、佢…). One truth label is colloquial inside written cards: 「學者真係有分歧」. Sibling pages Dawn Buddha and OpenClassics write 繁中 in Cantonese (「望出去嘅王子」).
- F4. Dawn Buddha (https://dawnbuddha.dawnstudio.app, v2.3 2026-12-06) already plays **Dawn Jesus** (10 chapters) and **Moses** as first-person lives, "sources with evidence classes, viewpoints", with **Paul** in preparation; OpenClassics is "the home of the path: life → insight → classic". Three OpenBible cards (jesus, moses, paul) sit on people Dawn Buddha also writes about.
- F5. OpenEarth (https://openearth.dawnstudio.app) has two halls: East Asia and South-east Asia (`halls/index.js`). No hall covers Egypt, Sinai, the Levant or Mesopotamia, so the page's "Bible ↔ OpenEarth (the real geography of the texts)" bridge has nowhere to land yet.
- F6. The page promises "Bible ↔ OpenEarth ↔ history ↔ the Dawn Buddha / esoterica shelf". No Dawn product is named "esoterica shelf"; OpenSecret ("Forbidden knowledge is no longer forbidden.") and OpenMetaphysics exist on the dawnstudio.app index, neither with Bible-related content found.
- F7. The tone guard today (`test.js`): banned preaching / mocking / proof words (EN + 繁中), every "tradition" point attributes the belief, one-verse quotations only, every card uses at least two truth labels.
- F8. The page lists the famous questions: canon, Moses, Exodus, Dead Sea Scrolls, apocrypha, the four Gospels, Revelation, translation (和合本係點嚟). The ten cards cover those eight plus jesus and paul. Hard texts — violence (Joshua), slavery, women, sexuality, miracles and the resurrection, prophecy — are not covered.
- F9. The Space (`space.js`, shared Dawn Space module, MD5 pinned in `test.js`) keys readers' rows by card id; the shared module keeps and counts orphans. Bridges today: OpenTeacher, OpenAcademy, OpenDeFi's Space.
- F10. The page names the Chinese Bible: the "famous questions" promise 「翻譯點樣走樣（和合本係點嚟）」, and every 繁中 quotation is 和合本 (CUVMPT), checked verbatim by `node test.js --live`.

## Decision tree

### Q1 — Depth per card

- **Q1a — How deep a card goes.** **OPEN**. Recommended: keep each card a one-minute answer (answer ≤ 60 words, 4–6 points, as today — F1); depth goes into a per-card "go deeper" list of 2–3 sources beyond the encyclopedia, not into longer cards. A card that needs more than 7 points is two questions.
- **Q1b — What counts as a source.** **OPEN** (it defines what "every card is sourced" promises). Recommended: Wikipedia stays as the entry point, and every card gains at least one primary or scholarly source of a named class — (i) an ancient witness in a public-domain translation (Athanasius' Letter 39, Josephus, Tacitus; via Wikisource / CCEL / Perseus), (ii) a museum or antiquities authority (IAA, British Museum), (iii) an open scholarly reference. Each class adds its hosts to `SOURCE_HOSTS` with a test. Never apologetics or counter-apologetics sites — both argue a side.
- **Q1c — More cards after the ten.** **OPEN**. Recommended: a second pack of ten, only after Q3a is settled; its candidates are the hard texts (F8).
- **Q1d — Pin v1 depth in the tests.** **AUTO → pinned.** `test.js` now fails if a card has fewer than 4 or more than 7 points, an answer over 60 English words, or a card over 220 English words. Why: depth stays the founder's call (Q1a) and cannot drift silently while it is open; reversible — change the numbers when Q1a is answered.

### Q2 — How far cross-religion comparison reaches

- **Q2a — The scope.** **OPEN**. Recommended: compare only where history shows contact or a shared form — the Ancient Near East (the flood and Gilgamesh, law codes and Hammurabi, creation and Enuma Elish), Second Temple Judaism with its Persian and Hellenistic setting, and canon formation side by side (how the Pali canon, the Qur'an and the Bible each became a fixed book). The question is always "how did this scripture come to be", never "which is truer". Every compared point wears a truth label.
- **Q2b — Who owns another tradition's facts.** **AUTO → one owner per fact.** OpenBible never writes another tradition's claims into `cards.js` as its own content; a comparison point states the Bible side and links the sibling that owns the other side (Dawn Buddha / OpenClassics for the lives). Why: Platform Sync check 2 (no stale copies); reversible.
- **Q2c — Overlap with Dawn Jesus, Moses and Paul in Dawn Buddha (F4).** **OPEN** (a cross-product call). Recommended: split by role — Dawn Buddha / OpenClassics is the life, lived in first person; OpenBible is the scholarship about the text and the person, truth-labelled. Bridge both ways: card `jesus` ↔ Dawn Jesus, `moses` ↔ Moses, `paul` ↔ Paul once live. Needs a stable deep link per life on Dawn Buddha.
- **Q2d — The OpenEarth bridge.** **AUTO → wait for a hall.** No OpenEarth hall covers the Bible's places (F5); no link is added until one does, and that link must then resolve under `node test.js --live` like every other bridge. Reversible; nothing promised changes.
- **Q2e — The "esoterica shelf" the page names.** **OPEN** (page copy). Recommended: keep "Dawn Buddha" in the "Always linked" promise and drop "esoterica shelf" until a sibling holds content that pairs with a card (F6) — a promise with no product behind it reads as filler.

### Q3 — The tone line between dissection and offence

- **Q3a — The line.** **OPEN**. Recommended: four rules — (1) describe and attribute, never adjudicate faith — no card says a belief is true or false; it says who holds it and what evidence bears on it; (2) no sarcasm, no gotcha in a question's wording; (3) a hard text goes text first (quoted), then scholarship, then how traditions read it — never softened, never mocked; (4) the fairness test: a believing reader and a sceptical reader would both call the card fair.
- **Q3b — Hard texts in the next pack.** **OPEN**. Recommended: yes, all of F8's list, each under Q3a's three-voice order; leaving them out would itself be a stance.
- **Q3c — Contempt words in the tone guard.** **AUTO → added.** `test.js` now also bans contempt words (EN: ridiculous, absurd, laughable, gullible, primitive, silly; 繁中: 荒謬、可笑、無知、愚昧、幼稚). Why: mockery is the half of the line a word list can catch; none of the ten cards uses them, so nothing changed on the page. Reversible.
- **Q3d — A corrections channel.** **OPEN** (outward-facing). Recommended: a per-card "report an error" link that opens a prefilled GitHub issue on hectorchanht/openbible (the reader's own account; the page stores nothing) — the page already says the ten are "open to correction" but gives no way to send one.

### Q4 — The 繁中 register

- **Q4a — The page copy's register.** **OPEN**. Recommended: move the page copy (`I.zh` in `index.html`) to 書面語, matching the cards and the Space (F3): one register per page, readable by every 繁中 reader (Taiwan included), and a scholarly voice fits the guardrail. Cost: the page then differs from the Cantonese voice of Dawn Buddha and OpenClassics — a fleet voice call.
- **Q4b — The truth label 「學者真係有分歧」.** **OPEN** (follows Q4a). Recommended: if Q4a goes 書面語, rename it 「學者確有分歧」 in `cards.js`, the page guardrail and `test.js` together. The Space reads label wording from `cards.js` and keys rows by card id, so no reader's note is orphaned.
- **Q4c — The Chinese Bible quoted.** **SETTLED** by the page: 和合本 (F10). A second Chinese translation (e.g. Catholic 思高本) would be a Q1b-style source decision, not a register one.

## What this settles for step 4

Step 4 = **sources beyond the encyclopedia**: every card gains at least one primary or scholarly source, on the recommended Q1b classes, with `SOURCE_HOSTS` and the live link check widened per class. It changes no card id (F9) and needs no other OPEN answer; it waits only for the founder's yes on Q1b. Card wording changes (Q3a rules, Q4 register) and new packs (Q1c, Q3b) follow after.

## Platform Sync check

1. Shared layer — PASS: the Space is the shared Dawn Space module (MD5 pinned); Dawn chrome and Dawn Analytics are the shared ones.
2. One owner per fact — PASS for OpenBible's own content (`cards.js` is the one source; the Space and page read it). At risk at Q2c: Jesus, Moses and Paul are written about by both OpenBible and Dawn Buddha; Q2b's rule and Q2c's role split keep each fact with one owner.
3. Bridges named — PARTIAL: OpenTeacher, OpenAcademy, OpenDeFi's Space are live; Dawn Buddha (Q2c) and OpenEarth (Q2d) are named and waiting; the "esoterica shelf" (Q2e) names no product.
4. Rebuildable from code — PASS: this record + README + `test.js`.
