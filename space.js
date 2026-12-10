/* OpenBible Space — roadmap step 2: the reader's founding home for the ten questions (拆解十問).
 * The Space itself is the shared Dawn Space module (https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js,
 * repo dawn-studio, owned by its seam suite lib/dawn-space/v1/dawn-space.test.js): device-local storage,
 * export / import (malformed refused whole), forget, orphans kept and counted, unreadable or blocked storage
 * said out loud, no network, no analytics. This file is only OpenBible's config for it:
 *  - Storage key `openbible-space-v1`.
 *  - Rows: the cards in cards.js (OpenBibleCards.CARDS) — id and question only, read at render time.
 *    This file holds no card text and no truth label of its own.
 *  - "Read" is the shared module's done tick; the reader's own note sits beside each question.
 *  - Truth labels met: which of the four labels the reader has met in the questions they marked read,
 *    computed from the cards' own labels. The Space never adds content and never changes a label.
 *  - Bridges: OpenTeacher and OpenAcademy (teachers, the school), OpenDeFi's Space (the sibling Space).
 * One Dawn account (@dawn-studio/auth) sync is named, not built: until it exists the Space is device-local.
 * test.js pins the shared module's MD5. Exposes window.OpenBibleSpace and module.exports for tests.
 */
(function (root) {
  'use strict';
  var DS = (root && root.DawnSpace) || (typeof globalThis !== 'undefined' && globalThis.DawnSpace);
  if (!DS) { // the shared module did not load: say so where the Space would be, never fail silently
    var el = root && root.document && root.document.getElementById('sp');
    if (el) el.innerHTML = '<p class="sp-warn" role="status">The Space could not load (dawnstudio.app unreachable). Nothing on this device was changed — reload to try again. ／ Space 無法載入（未能連上 dawnstudio.app）。此裝置上的資料未有改動——請重新載入再試。</p>';
    return;
  }

  var api = DS.checklist({
    key: 'openbible-space-v1',
    file: 'openbible-space.json',
    href: function (id) { return '#q-' + id; },
    checkFirst: false,
    bridges: [
      { id: 'openteacher', url: 'https://openteacher.dawnstudio.app/', anchor: '', product: 'OpenTeacher',
        en: 'Teachers — ask to be taught any question here deeper, at your own level.',
        zh: '老師——此處任何一問，均可請它按你的程度再深入教。' },
      { id: 'openacademy', url: 'https://openacademy.dawnstudio.app/', anchor: '', product: 'OpenAcademy',
        en: 'The school — every Dawn Space, a real school.',
        zh: '學校——每個 Dawn Space，都是一所真正的學校。' },
      { id: 'opendefi-space', url: 'https://opendefi.dawnstudio.app/#space', anchor: 'space', product: 'OpenDeFi',
        en: 'A sibling Space — the same private home, for working through DeFi lessons.',
        zh: '姊妹 Space——同一種私人據點，供逐課讀通 DeFi。' }
    ],
    strings: {
      en: {
        privacy: 'Your Space lives only in this browser. Nothing you tick or write here is sent to Dawn or anyone else — not even to our anonymous page analytics. No account, no sign-up.',
        progress: 'questions read', of: 'of', notePh: 'What I make of it, or still want to ask…', noteLabel: 'Your note',
        done: 'I have read this',
        tools: 'Keep or move your Space', exp: 'Download a copy', imp: 'Load a copy', forget: 'Forget everything on this device',
        forgetConfirm: 'Erase your Space from this browser? Download a copy first if you want to keep it.',
        saved: 'Saved in this browser.', forgotten: 'Erased from this browser.', loaded: 'Copy loaded.',
        noStorage: 'This browser is not keeping data (private mode or blocked storage). Your entries last until you close the tab — download a copy to keep them.',
        badStore: 'The Space saved in this browser could not be read, so it was left untouched and nothing new is saved over it. Load a copy, or forget it to start fresh.',
        badFile: 'That file is not an OpenBible Space copy: ', orphans: 'entries kept for questions no longer published',
        bridges: 'Bridges to the rest of Dawn',
        account: 'One Dawn account to carry your Space across devices is planned, not built. Until then, move it with a downloaded copy.'
      },
      zh: {
        privacy: '你的 Space 只存於此瀏覽器。你在此剔選或寫下的任何內容，均不會傳給 Dawn 或任何人——連我們的匿名網頁分析亦收不到。無須帳戶或註冊。',
        progress: '問已讀', of: '／', notePh: '我的看法，或仍想追問之處……', noteLabel: '你的筆記',
        done: '我已讀過',
        tools: '保存或搬走你的 Space', exp: '下載副本', imp: '載入副本', forget: '在此裝置忘記一切',
        forgetConfirm: '從此瀏覽器刪除你的 Space？如欲保留，請先下載副本。',
        saved: '已存於此瀏覽器。', forgotten: '已從此瀏覽器刪除。', loaded: '副本已載入。',
        noStorage: '此瀏覽器不保存資料（私密模式或儲存被封鎖）。你寫下的內容只保留至關閉分頁——如欲保留，請下載副本。',
        badStore: '此瀏覽器所存的 Space 無法讀取，故原封不動，亦不會以新內容覆蓋。請載入副本，或忘記它重新開始。',
        badFile: '此檔案並非 OpenBible Space 副本：', orphans: '條紀錄屬已下架問題，照樣保留',
        bridges: '通往 Dawn 其他部分',
        account: '以一個 Dawn 帳戶在不同裝置帶上你的 Space——已計劃，未建成。在此之前，請以下載副本搬移。'
      }
    }
  });

  var MET = {
    en: { h: 'Truth labels you have met', none: 'Mark a question read to see which truth labels it carries.', met: 'met', not: 'not yet' },
    zh: { h: '你已遇見的真理標籤', none: '把一問標為已讀，便會看到它帶有哪些真理標籤。', met: '已遇見', not: '未遇見' }
  };
  api.MET = MET;

  // The rows, from the one source (cards.js): { id, title } in pack order, titled by the question.
  api.packFrom = function (cards, lang) {
    var l = lang === 'zh' ? 'zh' : 'en';
    return cards.CARDS.map(function (c) { return { id: c.id, title: c.q[l] }; });
  };

  // Labels met: for each of the four labels (cards.js order), how many read questions carry it
  // (on the card or on any point inside it). Read-only over the cards: nothing is added or changed.
  api.labelsMet = function (cards, readIds) {
    return Object.keys(cards.LABELS).map(function (k) {
      var n = cards.CARDS.filter(function (c) {
        return readIds.indexOf(c.id) >= 0 && (c.label === k || c.points.some(function (p) { return p.label === k; }));
      }).length;
      return { label: k, cards: n };
    });
  };

  // readIds: the ids ticked "read" right now (the page reads them off the rendered Space).
  api.metHTML = function (cards, lang, readIds) {
    var l = lang === 'zh' ? 'zh' : 'en', u = MET[l], esc = DS.esc;
    var rows = api.labelsMet(cards, readIds);
    var h = '<h3>' + esc(u.h) + '</h3>';
    if (!readIds.length) return h + '<p class="sp-lead">' + esc(u.none) + '</p>';
    return h + '<ul class="sp-met">' + rows.map(function (r) {
      var L = cards.LABELS[r.label], on = r.cards > 0;
      return '<li class="' + (on ? 'met' : 'unmet') + '" data-met="' + r.label + '"><span class="lbl lbl-' + r.label + '"><span aria-hidden="true">' +
        esc(L.glyph) + '</span>' + esc(L[l]) + '</span> <span class="sp-met-n">' + (on ? esc(u.met) + ' · ' + r.cards : esc(u.not)) + '</span></li>';
    }).join('') + '</ul>';
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.OpenBibleSpace = api;
})(typeof window !== 'undefined' ? window : null);
