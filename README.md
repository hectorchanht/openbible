# OpenBible

**[繁體中文](README.md) | [English](README.en.md)**

**打開並拆解人類歷史上影響力最大的一本書。**

OpenBible 打開聖經，逐件拆開 — 它如何寫成、由誰寫成、學術研究能支持甚麼、不能支持甚麼 — 每張卡都附真確度標籤。是拆解，不是傳教，也不是嘲諷。繁中優先。

**線上：** https://openbible.dawnstudio.app/

創立 brief：Dawn workspace 內的 `~/openbible-idea-2026-11-21.md`（2026-11-21 存檔）。單一靜態頁面，沒有 tracker，可切換 EN / 繁中。

狀態：Space 已上線（2026-12-07）— roadmap 第 2 步。讀者可標記十個問題（拆解十問）中已讀的項目，為每題寫下自己的筆記，並查看自己已遇過四種真確度標籤中的哪幾種；資料只存於裝置，不會傳送任何內容。第 1 步，種子內容包（2026-12-07）：十張拆解卡，每張卡及每個論點均附真確度標籤，引文每段限一節經文（KJV / 和合本）並附連結，每張卡均有出處。Grilling 已完成（2026-12-10）— roadmap 第 3 步：深度、跨宗教範圍、語氣界線及繁中語域，已在 `GRILLING.md` 整理成決策樹；產品及語氣的決定仍為 OPEN，待創辦人定奪。下一步為 roadmap 第 4 步：百科全書以外的來源（待 GRILLING Q1b）。

## 檔案

- `index.html` — 頁面本身（EN / 繁中，`?lang=en|zh`，`#q-<id>` 開啟某一題）。
- `cards.js` — 十張卡（資料 + 純 render）。內容在此編輯。
- `space.js` — Space：只含共用的唯一 Dawn Space module 的 config（`https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js`，repo dawn-studio `lib/dawn-space/v1/`）。各行 = `cards.js` 的卡 id；key 為 `openbible-space-v1`；另加「已遇過的真確度標籤」檢視（對各卡唯讀）。
- `GRILLING.md` — roadmap 第 3 步的決策紀錄（AUTO / OPEN / SETTLED）；`test.js` 檢查每項決策均帶有狀態。
- `test.js` — 護欄 seam test：`node test.js`（離線，在 CI 執行）及 `node test.js --live`（已 deploy 的檔案與此 checkout 的 MD5 一致、每個來源連結均可開啟、每段引文均與其連結的譯本逐字相同、共用的 Space module 與固定的 MD5 一致、每條 Space bridge 均可開啟）。`OPENBIBLE_BASE=<preview url> node test.js --live` 檢查 preview deploy。

Deploy：push 到 `main`（Cloudflare 直接提供 repo root）。
