// OpenBible behaviour tests — the code paths test.js does not reach.
// test.js guards the content (labels, sources, wording); this file runs the code itself:
//   1. cards.js render with hostile input (escaping), bgUrl encoding, language fallback, browser export
//   2. the page script in index.html (language choice, URL state, card open/close) on a stub DOM
//   3. the Dawn Analytics module in index.html (Do Not Track, opt-out, inert without a key)
//   4. the Space end to end: page script + space.js + the real shared module (needs its source, so
//      it runs from test.js, or alone with DAWN_SPACE_FILE=<path>)
//   5. what the site publishes: functions/_middleware.js + _routes.json, sitemap, and the shared-chrome CI gate
// No dependencies: node:vm runs each script in a fresh global with hand-rolled stubs.
// Run alone: `node test-units.js`; test.js also runs it so CI covers both.
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = __dirname;
const CARDS_SRC = fs.readFileSync(path.join(ROOT, 'cards.js'), 'utf8');
const PAGE = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const INLINE = [...PAGE.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
const PAGE_JS = INLINE.find(s => s.includes('const I='));
const DA_JS = INLINE.find(s => s.includes('window.DA ='));

// Load cards.js as the browser does (window global, no module) in its own realm,
// so mutating CARDS here never leaks into test.js's copy.
function loadCards() {
  const g = { };
  g.window = g;
  vm.runInNewContext(CARDS_SRC, g, { filename: 'cards.js' });
  return g.OpenBibleCards;
}

function cardsTests(ok, known) {
  const C = loadCards();
  ok(C && typeof C.render === 'function' && typeof C.legend === 'function', 'cards.js: browser build exposes window.OpenBibleCards');
  ok(C.CARDS.length === 10, 'cards.js: browser build sees the same ten cards');

  // --- bgUrl
  ok(C.bgUrl('1 Corinthians 15:3', 'KJV') === 'https://www.biblegateway.com/passage/?search=1+Corinthians+15%3A3&version=KJV', 'bgUrl: spaces → +, colon encoded, version appended');
  ok(C.bgUrl('Genesis 1:1', 'CUVMPT').endsWith('search=Genesis+1%3A1&version=CUVMPT'), 'bgUrl: 和合本 version code');
  ok(!/[ "<>]/.test(C.bgUrl('Song of Solomon 2:1 "<x>"', 'KJV')), 'bgUrl: no raw space, quote or angle bracket survives');

  // --- language fallback: anything but "zh" is English (a bad ?lang must not render undefined)
  const en = C.render('en');
  ['fr', '', undefined, null, 'ZH', 'zh-Hant'].forEach(l => ok(C.render(l) === en, 'render(' + JSON.stringify(l) + ') falls back to English'));
  ok(C.legend('xx') === C.legend('en'), 'legend falls back to English');
  ok(!/undefined|null|NaN/.test(en + C.render('zh') + C.legend('en') + C.legend('zh')), 'render/legend never print undefined/null/NaN');
  ok(C.render('zh') === C.render('zh'), 'render is deterministic (pure)');

  // --- numbering and links
  const nums = (en.match(/<span class="qn">(\d+)<\/span>/g) || []).map(s => s.replace(/\D/g, ''));
  ok(nums.join(',') === '01,02,03,04,05,06,07,08,09,10', 'cards are numbered 01–10 in order: ' + nums.join(','));
  const blank = en.match(/<a [^>]*target="_blank"[^>]*>/g) || [];
  ok(blank.length > 0 && blank.every(a => /rel="noopener"/.test(a)), 'every new-tab link carries rel="noopener" (' + blank.length + ')');
  ok(/<span class="lbl lbl-consensus" data-label="consensus"><span aria-hidden="true">●<\/span>/.test(C.legend('en')), 'label glyph is aria-hidden (screen readers read the words, not ●◐◆❝)');

  // --- escaping: append a hostile card and render it
  const EVIL = '<script>alert(1)</script>"&\'';
  const evilUrl = 'https://en.wikipedia.org/wiki/X"onmouseover="alert(1)';
  C.CARDS.push({
    id: 'evil', label: 'text',
    q: { en: EVIL, zh: EVIL }, a: { en: EVIL, zh: EVIL },
    points: [
      { label: 'text', en: EVIL, zh: EVIL, quote: { en: EVIL, zh: EVIL, refEn: 'John 1:1', ref: { en: EVIL, zh: EVIL } } },
      { label: 'consensus', en: EVIL, zh: EVIL }
    ],
    sources: [{ title: EVIL, url: evilUrl }]
  });
  ['en', 'zh'].forEach(l => {
    const html = C.render(l);
    const card = html.slice(html.lastIndexOf('<article '));
    ok(!/<script/i.test(card), l + ': hostile text cannot open a <script>');
    ok(card.includes('&lt;script&gt;alert(1)&lt;/script&gt;&quot;&amp;'), l + ': <, >, " and & are escaped in card text');
    ok(card.includes('href="https://en.wikipedia.org/wiki/X&quot;onmouseover=&quot;alert(1)"'), l + ': a quote in a source URL cannot break out of href');
    ok(!/ onmouseover=/.test(card), l + ': no injected attribute survives');
    ok((card.match(/<article /g) || []).length === 1 && card.endsWith('</details></article>'), l + ': hostile card stays one well-formed article');
  });
  C.CARDS.pop();

  // Not escaped: id, label key and UI strings come from code, not content. A bad label key throws.
  let threw = false;
  try { C.CARDS.push({ id: 'x', label: 'nope', q: {}, a: {}, points: [], sources: [] }); C.render('en'); } catch (e) { threw = true; }
  C.CARDS.length = 10;
  ok(threw, 'an unknown truth label fails loudly at render (not a silent blank pill)');
}

// ---------------------------------------------------------------- stub DOM for the page script
function makePage(opts) {
  opts = opts || {};
  const url = new URL(opts.url || 'https://openbible.dawnstudio.app/');
  const store = Object.assign({}, opts.storage || {});
  const replaced = [];
  const tracked = [];
  const listeners = {};
  const cardEls = {};
  const plain = id => ({ id, innerHTML: '', textContent: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k]; }, addEventListener(t, f, c) { (listeners[id + ':' + t] = listeners[id + ':' + t] || []).push(f); } });
  const els = {};
  ['qs', 'legend', 'what', 'road', 'btn-en', 'btn-zh'].concat(opts.space ? ['sp', 'sp-met'] : []).forEach(id => { els[id] = plain(id); });
  const mounts = [];
  const observed = [];
  const i18n = [...PAGE.matchAll(/data-i18n="([^"]+)"/g)].map(m => { const e = plain(null); e.attrs['data-i18n'] = m[1]; return e; });
  // #qs innerHTML setter: re-rendering replaces every card element (old <details> state is gone)
  let qsHtml = '';
  Object.defineProperty(els.qs, 'innerHTML', {
    get() { return qsHtml; },
    set(v) {
      qsHtml = v;
      Object.keys(cardEls).forEach(k => delete cardEls[k]);
      for (const m of v.matchAll(/<article class="qcard" id="(q-[a-z]+)"/g)) {
        const art = { id: m[1], scrolled: 0, scrollIntoView() { this.scrolled++; } };
        art.details = { tagName: 'DETAILS', open: false, parentNode: art };
        art.querySelector = sel => (sel === 'details' ? art.details : null);
        cardEls[m[1]] = art;
      }
    }
  });
  const location = {
    get href() { return url.href; }, get search() { return url.search; }, get pathname() { return url.pathname; },
    get hash() { return url.hash; }, get host() { return url.host; }
  };
  const g = {
    console, URL, URLSearchParams,
    location,
    history: { replaceState(_s, _t, u) { replaced.push(String(u)); const n = new URL(String(u), url.href); url.href = n.href; } },
    localStorage: opts.noStorage
      ? { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } }
      : { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); } },
    document: {
      documentElement: { lang: '' },
      getElementById: id => els[id] || cardEls[id] || null,
      querySelectorAll: sel => {
        if (sel === '[data-i18n]') return i18n;
        if (sel === '#qs details[open]') return Object.values(cardEls).map(a => a.details).filter(d => d.open);
        if (sel === '#sp .sp-row input[data-sp="done"]:checked') return (opts.checked || []).map(id => ({ closest: () => ({ getAttribute: () => id }) }));
        throw new Error('stub: unexpected selector ' + sel);
      }
    },
    addEventListener: (t, f) => { (listeners['window:' + t] = listeners['window:' + t] || []).push(f); }
  };
  g.window = g;
  vm.runInNewContext(CARDS_SRC, g, { filename: 'cards.js' });
  if (opts.space) {
    // Stand-in for space.js (the real one needs the shared Dawn Space module from the network; test.js covers it).
    g.MutationObserver = class { constructor(f) { this.f = f; } observe(t, o) { observed.push({ t, o, f: this.f }); } };
    g.OpenBibleSpace = {
      packFrom: (C, l) => C.CARDS.map(c => ({ id: c.id, title: c.q[l === 'zh' ? 'zh' : 'en'] })),
      mount: (sp, l, pack, ls, doc) => { let lsOk; try { ls.getItem('openbible-space-v1'); lsOk = true; } catch (e) { lsOk = false; } mounts.push({ sp, l, pack, lsOk, doc }); },
      metHTML: (C, l, ids) => 'met:' + l + ':' + ids.join(',')
    };
  }
  if (opts.withDA !== false) g.DA = { track: (e, p) => tracked.push([e, p]) };
  vm.runInNewContext(PAGE_JS, g, { filename: 'index.html#page-script' });
  const fire = (key, ev) => (listeners[key] || []).forEach(f => f(ev));
  return {
    g, url, store, replaced, tracked, els, cardEls, i18n, mounts, observed,
    lang: () => g.document.documentElement.lang,
    click: id => fire(id + ':click', {}),
    fireToggle: ev => fire('qs:toggle', ev),
    toggle: (id, open) => { const d = cardEls[id].details; d.open = open; fire('qs:toggle', { target: d }); },
    hash: h => { url.hash = h; fire('window:hashchange', {}); }
  };
}

function pageTests(ok, known) {
  ok(typeof PAGE_JS === 'string' && typeof DA_JS === 'string', 'page: found the page script and the analytics script');
  const ids = loadCards().CARDS.map(c => c.id);

  // --- initial language: ?lang beats localStorage beats English
  ok(makePage().lang() === 'en', 'init: no ?lang, nothing stored → English');
  ok(makePage({ url: 'https://x.test/?lang=zh' }).lang() === 'zh-Hant', 'init: ?lang=zh → 繁中 (html lang zh-Hant)');
  ok(makePage({ url: 'https://x.test/?lang=en', storage: { 'openbible-lang': 'zh' } }).lang() === 'en', 'init: ?lang=en beats a stored 繁中 choice');
  ok(makePage({ storage: { 'openbible-lang': 'zh' } }).lang() === 'zh-Hant', 'init: stored 繁中 choice is remembered');
  ok(makePage({ url: 'https://x.test/?lang=fr', storage: { 'openbible-lang': 'zh' } }).lang() === 'zh-Hant', 'init: unknown ?lang falls through to the stored choice');
  ok(makePage({ storage: { 'openbible-lang': '<x>' } }).lang() === 'en', 'init: junk in storage → English');
  ok(makePage({ noStorage: true, url: 'https://x.test/?lang=zh' }).lang() === 'zh-Hant', 'init: storage blocked (private mode) still honours ?lang');
  ok(makePage({ noStorage: true }).lang() === 'en', 'init: storage blocked → English, no crash');

  // --- first paint fills every section
  const p = makePage();
  ok((p.els.qs.innerHTML.match(/class="qcard"/g) || []).length === 10, 'first paint renders ten cards');
  ok(p.els.legend.innerHTML.split('class="lbl lbl-').length - 1 === 4, 'first paint renders the legend');
  ok(p.els.what.innerHTML.includes('<div class="card">') && p.els.road.innerHTML.includes('<li>'), 'first paint fills "what" and the roadmap');
  ok(p.i18n.every(e => e.textContent.length > 0), 'every data-i18n element gets text (' + p.i18n.length + ')');
  ok(p.els['btn-en'].attrs['aria-pressed'] === 'true' && p.els['btn-zh'].attrs['aria-pressed'] === 'false', 'aria-pressed marks the active language');
  ok(p.replaced.length === 0, 'first paint does not rewrite the URL');

  // --- switching language
  p.toggle('q-' + ids[2], true);
  p.click('btn-zh');
  ok(p.lang() === 'zh-Hant' && /學界主流共識/.test(p.els.legend.innerHTML), 'clicking 繁中 re-renders in 繁中');
  ok(p.url.searchParams.get('lang') === 'zh', 'clicking 繁中 writes ?lang=zh (shareable URL)');
  ok(p.url.hash === '#q-' + ids[2], 'language switch keeps the open card in the hash');
  ok(p.store['openbible-lang'] === 'zh', 'clicking 繁中 stores the choice');
  ok(p.cardEls['q-' + ids[2]].details.open === true, 'an open card stays open across the language switch');
  ok(p.els['btn-zh'].attrs['aria-pressed'] === 'true' && p.els['btn-en'].attrs['aria-pressed'] === 'false', 'aria-pressed follows the switch');
  p.click('btn-en');
  ok(p.lang() === 'en' && p.url.searchParams.get('lang') === 'en', 'switching back to English updates html lang and ?lang');

  // --- card open / close ↔ hash, analytics
  const q = makePage();
  const id0 = 'q-' + ids[0], id1 = 'q-' + ids[1];
  q.toggle(id0, true);
  ok(q.url.hash === '#' + id0, 'opening a card puts #q-<id> in the URL');
  ok(q.tracked.some(([e, pr]) => e === 'card_open' && pr.card === id0), 'opening a card tracks card_open with its id');
  q.toggle(id1, true);
  q.toggle(id0, false);
  ok(q.url.hash === '#' + id1, 'closing a card that is not the hash leaves the hash alone');
  q.toggle(id1, false);
  ok(q.url.hash === '' && q.url.pathname === '/', 'closing the card in the hash clears the hash');
  ok(q.tracked.filter(([e]) => e === 'card_open').length === 2, 'closing does not track card_open');
  const n0 = q.replaced.length;
  // toggle events bubble from anything inside #qs; only <details> counts
  q.fireToggle({ target: { tagName: 'DIV', open: true, parentNode: { id: id0 } } });
  q.fireToggle({ target: null });
  ok(q.replaced.length === n0 && q.url.hash === '', 'toggle events from non-<details> targets are ignored');

  // --- deep link #q-<id>
  const d = makePage({ url: 'https://x.test/#' + id1 });
  ok(d.cardEls[id1].details.open === true && d.cardEls[id1].scrolled === 1, 'loading with #q-<id> opens and scrolls to that card');
  ok(Object.values(d.cardEls).filter(a => a.details.open).length === 1, 'deep link opens only that card');
  d.hash('#' + 'q-' + ids[5]);
  ok(d.cardEls['q-' + ids[5]].details.open === true, 'hashchange to another #q-<id> opens it');
  let crashed = false;
  try {
    d.hash('#q-nope'); d.hash('#q-<img src=x>'); d.hash('#Q-' + ids[0].toUpperCase()); d.hash('#top'); d.hash('#legend'); d.hash('#qs'); d.hash('');
  } catch (e) { crashed = e; }
  ok(!crashed, 'unknown, malformed or foreign hashes are ignored without error' + (crashed ? ': ' + crashed.message : ''));
  ok(Object.values(d.cardEls).filter(a => a.details.open).length === 2, 'ignored hashes open nothing');

  // --- added 2026-12-14: page ↔ Space wiring (mount per language, labels met follow the ticks)
  const sp = makePage({ space: true, checked: ['canon', 'exodus'] });
  ok(sp.mounts.length === 1 && sp.mounts[0].l === 'en' && sp.mounts[0].sp === sp.els.sp && sp.mounts[0].lsOk === true, 'space: first paint mounts the Space once, in English, with working storage');
  ok(sp.mounts[0].pack.map(r => r.id).join(',') === ids.join(','), 'space: the Space rows are the ten cards, in pack order');
  ok(sp.els['sp-met'].innerHTML === 'met:en:canon,exodus', 'space: labels met are drawn from the ticked rows on first paint');
  ok(sp.observed.length === 1 && sp.observed[0].t === sp.els.sp && sp.observed[0].o.childList === true, 'space: a MutationObserver redraws labels met when the Space re-renders');
  sp.click('btn-zh');
  ok(sp.mounts.length === 2 && sp.mounts[1].l === 'zh' && sp.mounts[1].pack[0].title === loadCards().CARDS[0].q.zh, 'space: switching to 繁中 remounts the Space with 繁中 rows');
  ok(sp.els['sp-met'].innerHTML === 'met:zh:canon,exodus', 'space: labels met follow the language switch');
  sp.g.document.querySelectorAll = (orig => sel => (sel.startsWith('#sp ') ? [] : orig(sel)))(sp.g.document.querySelectorAll);
  (sp.observed[0].f)();
  ok(sp.els['sp-met'].innerHTML === 'met:zh:', 'space: unticking everything and redrawing empties labels met');
  const spb = makePage({ space: true, noStorage: true });
  ok(spb.mounts.length === 1 && spb.mounts[0].lsOk === false, 'space: blocked storage reaches the Space as a throwing store (so it can say so), page does not crash');
  ok(makePage({ space: false }).mounts.length === 0, 'space: no #sp element → nothing mounted, no crash');

  // space.js when the shared Dawn Space module failed to load: say so in #sp, export nothing.
  const SPACE_SRC = fs.readFileSync(path.join(ROOT, 'space.js'), 'utf8');
  const spEl = { innerHTML: '' };
  const sg = { document: { getElementById: id => (id === 'sp' ? spEl : null) } }; sg.window = sg;
  let spCrash = null;
  try { vm.runInNewContext(SPACE_SRC, sg, { filename: 'space.js' }); } catch (e) { spCrash = e; }
  ok(!spCrash && /class="sp-warn"/.test(spEl.innerHTML) && /could not load/.test(spEl.innerHTML) && /無法載入/.test(spEl.innerHTML), 'space.js: shared module missing → #sp says so in EN and 繁中, no throw');
  ok(!('OpenBibleSpace' in sg), 'space.js: shared module missing → no half-built OpenBibleSpace (page skips the Space)');
  const sg2 = { document: { getElementById: () => null } }; sg2.window = sg2;
  let spCrash2 = null;
  try { vm.runInNewContext(SPACE_SRC, sg2, { filename: 'space.js' }); } catch (e) { spCrash2 = e; }
  ok(!spCrash2, 'space.js: shared module missing and no #sp → no throw');

  // --- the page script must not need analytics
  let noDA = null;
  try { const n = makePage({ withDA: false }); n.toggle(id0, true); noDA = n.url.hash; } catch (e) { noDA = e; }
  ok(noDA === '#' + id0, 'page works when analytics is blocked (window.DA missing)');
}

// ---------------------------------------------------------------- Dawn Analytics module
function makeDA(opts) {
  opts = opts || {};
  const store = Object.assign({}, opts.storage || {});
  const beacons = [];
  const fetches = [];
  const winL = {}, docL = {};
  const intervals = [];
  const g = {
    console, JSON, Date, Math, Object, String, parseInt, Array, URL,
    Blob: class { constructor(parts) { this.text = parts.join(''); } },
    location: { pathname: '/', href: 'https://openbible.dawnstudio.app/', host: 'openbible.dawnstudio.app', origin: 'https://openbible.dawnstudio.app' },
    navigator: {
      doNotTrack: opts.dnt || null,
      sendBeacon: opts.noBeacon ? undefined : (u, b) => { beacons.push({ url: u, body: JSON.parse(b.text) }); return true; }
    },
    fetch: (u, o) => { fetches.push({ url: u, body: JSON.parse(o.body) }); return { catch() {} }; },
    localStorage: {
      getItem: k => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: k => { delete store[k]; }
    },
    crypto: { randomUUID: (() => { let n = 0; return () => '00000000-0000-4000-8000-' + String(++n).padStart(12, '0'); })() },
    innerWidth: opts.width || 1280,
    setInterval: (f, ms) => { intervals.push({ f, ms, cleared: false }); return intervals.length; },
    clearInterval: id => { if (intervals[id - 1]) intervals[id - 1].cleared = true; },
    addEventListener: (t, f) => { winL[t] = f; },
    document: {
      documentElement: { lang: 'en' }, visibilityState: 'visible',
      addEventListener: (t, f) => { docL[t] = f; }
    }
  };
  g.window = g;
  vm.runInNewContext(opts.src || DA_JS, g, { filename: 'index.html#analytics' });
  const events = () => beacons.concat(fetches).flatMap(b => b.body.batch.map(e => e.event));
  return { g, DA: g.DA, store, beacons, fetches, events, winL, docL, intervals };
}

function analyticsTests(ok, known) {
  // Normal visit
  const a = makeDA();
  ok(a.DA && a.DA._state.enabled === true, 'analytics: enabled on a normal visit');
  ok(a.DA._state.game === 'openbible' && a.DA._state.type === 'site', 'analytics: init carries the product slug and type=site');
  a.DA.flush();
  ok(a.events().join(',') === 'session_start,pageview', 'analytics: first visit sends session_start + pageview, nothing else: ' + a.events().join(','));
  const ev = a.beacons[0].body.batch[1];
  ok(a.beacons[0].url === 'https://us.i.posthog.com/batch/' && /^phc_/.test(a.beacons[0].body.api_key), 'analytics: batch goes to PostHog with a public phc_ key');
  ok(ev.properties.page === '/' && ev.properties.game === 'openbible' && ev.properties.lang === 'en', 'analytics: pageview carries page, product and lang');
  ok(ev.distinct_id === a.store['dawn-anon-id'] && /^[0-9a-f-]{36}$/.test(ev.distinct_id), 'analytics: distinct_id is the stored anonymous UUID');
  const keys = Object.keys(ev.properties).sort().join(',');
  ok(keys === '$geoip_disable,$ip,$lib,$lib_version,$process_person_profile,game,game_version,is_returning,lang,page,platform,product_type,session_id', 'analytics: pageview sends only the whitelisted properties: ' + keys);

  // Queue flushes at 10 events
  const b = makeDA();
  for (let i = 0; i < 8; i++) b.DA.track('card_open', { card: 'q-x' + i });
  ok(b.beacons.length === 1 && b.beacons[0].body.batch.length === 10, 'analytics: queue auto-flushes at 10 events');

  // No sendBeacon → fetch keepalive
  const c = makeDA({ noBeacon: true });
  c.DA.flush();
  ok(c.fetches.length === 1 && c.events().includes('pageview'), 'analytics: falls back to fetch when sendBeacon is missing');

  // pagehide → session_end with a duration bucket; then disabled
  const e = makeDA();
  e.winL.pagehide();
  ok(e.DA._state.enabled === false, 'analytics: pagehide ends the session');
  // Was a KNOWN-GAP on 2026-12-07 (v1.1 disabled before flushing); fixed in module v1.2.0, now pinned.
  ok(e.events().includes('session_end'), 'analytics: pagehide sends session_end');
  e.DA.track('pageview', {}); e.DA.flush();
  ok(!e.events().includes('pageview') || e.events().filter(x => x === 'pageview').length === 1, 'analytics: nothing new is sent after session_end');

  // Returning visitor
  const r = makeDA({ storage: { 'dawn-anon-id': 'aaaaaaaa-0000-4000-8000-000000000000', 'dawn-last-visit': String(Date.now() - 3 * 86400000) } });
  r.DA.flush();
  const rv = r.beacons[0].body.batch.find(x => x.event === 'return_visit');
  ok(rv && rv.properties.days_since_last === 3 && rv.properties.is_returning === true, 'analytics: returning visitor sends return_visit with days since last');
  ok(r.beacons[0].body.batch.every(x => x.distinct_id === 'aaaaaaaa-0000-4000-8000-000000000000'), 'analytics: returning visitor keeps their anonymous id');

  // Do Not Track and opt-out: nothing leaves the page, nothing is stored
  const dnt = makeDA({ dnt: '1' });
  dnt.DA.track('card_open', { card: 'q-x' }); dnt.DA.flush(); if (dnt.winL.pagehide) dnt.winL.pagehide();
  ok(dnt.events().length === 0 && dnt.DA._state.enabled === false, 'analytics: Do Not Track → nothing is sent');
  ok(!('dawn-anon-id' in dnt.store), 'analytics: Do Not Track → no anonymous id is stored');
  const off = makeDA({ storage: { 'dawn-analytics-off': '1' } });
  off.DA.track('card_open', {}); off.DA.flush();
  ok(off.events().length === 0 && !('dawn-anon-id' in off.store), 'analytics: stored opt-out → nothing sent, no id stored');

  // setOptOut(true): last event, then silence, id wiped
  const o = makeDA();
  o.DA.setOptOut(true);
  const sent = o.events();
  ok(sent[sent.length - 1] === 'analytics_optout', 'analytics: opting out sends analytics_optout last');
  ok(o.store['dawn-analytics-off'] === '1' && !('dawn-anon-id' in o.store), 'analytics: opting out stores the flag and wipes the anonymous id');
  const n = o.events().length;
  o.DA.track('card_open', {}); o.DA.flush();
  ok(o.events().length === n, 'analytics: nothing is sent after opting out');
  o.DA.setOptOut(false);
  ok(!('dawn-analytics-off' in o.store), 'analytics: opting back in clears the flag');

  // Click tracking: cta + outbound
  const k = makeDA();
  const link = host => ({ getAttribute: () => null, parentNode: null, closest: () => ({ href: 'https://' + host + '/x' }) });
  k.docL.click({ target: link('en.wikipedia.org') });
  k.docL.click({ target: link('openbible.dawnstudio.app') });
  k.DA.flush();
  const outs = k.beacons[0].body.batch.filter(x => x.event === 'outbound');
  ok(outs.length === 1 && outs[0].properties.dest === 'en.wikipedia.org', 'analytics: outbound click records the host only, same-site links are not outbound');

  // --- added 2026-12-09: flush paths that run on their own (timer, tab hidden), cta_click, init guard
  // 5 s interval flush: init registers exactly one timer that sends what is queued.
  const t = makeDA();
  ok(t.intervals.length === 1 && t.intervals[0].ms === 5000 && !t.intervals[0].cleared, 'analytics: init starts one 5 s flush timer');
  t.intervals[0].f();
  ok(t.events().join(',') === 'session_start,pageview', 'analytics: the timer tick sends the queued events: ' + t.events().join(','));
  const sentAfterTick = t.beacons.length;
  t.intervals[0].f();
  ok(t.beacons.length === sentAfterTick, 'analytics: a timer tick with an empty queue sends nothing');
  t.DA.setOptOut(true);
  ok(t.intervals[0].cleared, 'analytics: opting out stops the flush timer');

  // visibilitychange: hidden flushes, visible does not.
  const v = makeDA();
  v.g.document.visibilityState = 'visible'; v.docL.visibilitychange();
  ok(v.events().length === 0, 'analytics: tab becoming visible does not flush');
  v.g.document.visibilityState = 'hidden'; v.docL.visibilitychange();
  ok(v.events().join(',') === 'session_start,pageview', 'analytics: tab going hidden flushes the queue (mobile tab-kill safety net)');

  // init is idempotent: a second DA.init must not start a second session or timer.
  const i2 = makeDA();
  i2.DA.init({ game: 'other', type: 'game' });
  i2.DA.flush();
  ok(i2.intervals.length === 1 && i2.DA._state.game === 'openbible', 'analytics: second init is ignored (one timer, product slug kept)');
  ok(i2.events().filter(x => x === 'session_start').length === 1, 'analytics: second init does not send a second session_start');

  // DNT / opt-out never start the timer or listeners.
  const dt = makeDA({ dnt: '1' });
  ok(dt.intervals.length === 0 && !dt.winL.pagehide && !dt.docL.visibilitychange, 'analytics: Do Not Track → no timer, no pagehide/visibility listeners');

  // cta_click: the nearest data-cta ancestor is recorded, once per click.
  const ct = makeDA();
  const btn = { getAttribute: k => (k === 'data-cta' ? 'hero-read' : null), parentNode: null, closest: () => null };
  const inner = { getAttribute: () => null, parentNode: btn, closest: () => null };
  ct.docL.click({ target: inner });
  ct.docL.click({ target: { getAttribute: () => null, parentNode: null, closest: () => null } });
  ct.DA.flush();
  const ctas = ct.beacons[0].body.batch.filter(x => x.event === 'cta_click');
  ok(ctas.length === 1 && ctas[0].properties.cta_id === 'hero-read', 'analytics: click inside a data-cta element records cta_click with its id; plain clicks record nothing');
  let clickCrash = null;
  try { ct.docL.click({ target: null }); ct.docL.click({ target: { parentNode: null } }); ct.docL.click({ target: { getAttribute: () => null, parentNode: null, closest: () => ({ href: 'not a url::' }) } }); } catch (e) { clickCrash = e; }
  ok(!clickCrash, 'analytics: click handler survives null targets, text nodes and bad hrefs' + (clickCrash ? ': ' + clickCrash.message : ''));

  // --- added 2026-12-14: module v1.2.0 privacy guardrails, resetId, v1.3.0 client error capture
  // Pseudonymous guardrails: every event says "no IP, no geo, no person profile"; callers cannot override.
  const pv = makeDA();
  pv.DA.track('card_open', { card: 'q-a', $ip: '203.0.113.7', $set: { email: 'a@b.com' }, $process_person_profile: true });
  pv.DA.flush();
  const pvb = pv.beacons[0].body.batch;
  ok(pvb.length === 3 && pvb.every(x => x.properties.$ip === '0.0.0.0' && x.properties.$geoip_disable === true && x.properties.$process_person_profile === false),
    'analytics: every event carries $ip 0.0.0.0, $geoip_disable and no person profile');
  const co = pvb.find(x => x.event === 'card_open');
  ok(co && co.properties.card === 'q-a' && !('$set' in co.properties) && co.properties.$ip === '0.0.0.0' && co.properties.$process_person_profile === false,
    'analytics: caller props starting with $ are dropped ($ip / $set / person-profile smuggling refused), plain props kept');
  ok(!pvb.some(x => /identify|\$create_alias/.test(x.event)), 'analytics: no identify / alias event is ever sent');

  // session_end carries a duration bucket and goes out together with anything still queued.
  const se = makeDA();
  se.DA._state.startedAt = Date.now() - 120000;
  se.DA.track('card_open', { card: 'q-b' });
  se.winL.pagehide();
  const seEv = se.events();
  ok(seEv.join(',') === 'session_start,pageview,card_open,session_end', 'analytics: pagehide sends the queue then session_end: ' + seEv.join(','));
  const seEnd = se.beacons[se.beacons.length - 1].body.batch.find(x => x.event === 'session_end');
  ok(seEnd && seEnd.properties.duration_bucket === '60-300', 'analytics: session_end carries a coarse duration bucket (2 min → 60-300)');
  const seN = se.beacons.length; se.winL.pagehide();
  ok(se.beacons.length === seN, 'analytics: a second pagehide (bfcache) sends no second session_end');

  // resetId: queued events leave under the old id, everything after under a new, stored one.
  const rs = makeDA({ storage: { 'dawn-anon-id': 'aaaaaaaa-0000-4000-8000-000000000000', 'dawn-last-visit': String(Date.now()) } });
  const oldSession = rs.DA._state.sessionId;
  const newId = rs.DA.resetId();
  rs.DA.track('card_open', { card: 'q-c' }); rs.DA.flush();
  ok(rs.beacons[0].body.batch.every(x => x.distinct_id === 'aaaaaaaa-0000-4000-8000-000000000000'), 'analytics: resetId sends pending events under the old id first');
  const after = rs.beacons[1].body.batch[0];
  ok(newId && newId !== 'aaaaaaaa-0000-4000-8000-000000000000' && rs.store['dawn-anon-id'] === newId && after.distinct_id === newId,
    'analytics: after resetId the new id is stored and used');
  ok(after.properties.is_returning === false && after.properties.session_id !== oldSession, 'analytics: after resetId the visitor is new (not returning, new session)');
  const rso = makeDA();
  rso.DA.setOptOut(true);
  ok(rso.DA.resetId() === '' && !('dawn-anon-id' in rso.store), 'analytics: resetId while opted out returns "" and stores no id');

  // Client error capture (v1.3.0): one scrubbed `error` event per distinct error, sent at once, max 5.
  const er = makeDA();
  ok(typeof er.winL.error === 'function' && typeof er.winL.unhandledrejection === 'function', 'errors: init listens for error and unhandledrejection');
  er.DA.flush();
  const before = er.beacons.length;
  er.winL.error({ message: 'Uncaught TypeError: x is undefined', filename: 'https://openbible.dawnstudio.app/cards.js?v=123#frag', lineno: 10, colno: 5 });
  ok(er.beacons.length === before + 1, 'errors: an error event is flushed at once (the page may be dying)');
  const e1 = er.beacons[before].body.batch[0];
  ok(e1.event === 'error' && e1.properties.error_kind === 'error' && e1.properties.message === 'TypeError: x is undefined',
    'errors: uncaught error → error_kind=error, "Uncaught " prefix dropped: ' + (e1.properties && e1.properties.message));
  ok(e1.properties.source === '/cards.js' && e1.properties.line === 10 && e1.properties.col === 5 && e1.properties.page_path === '/',
    'errors: same-origin source is its path only (no query, no fragment), with line/col/page_path');
  ok(!('stack' in e1.properties) && e1.properties.$ip === '0.0.0.0', 'errors: no stack is sent; the error event keeps the privacy guardrails');
  er.winL.error({ message: 'Uncaught TypeError: x is undefined', filename: 'https://openbible.dawnstudio.app/cards.js?v=999', lineno: 10, colno: 9 });
  ok(er.beacons.length === before + 1, 'errors: the same error twice is sent once');
  er.winL.error({ message: 'boom', filename: 'https://cdn.example.com/lib/x.js?token=SECRET', lineno: 1, colno: 1 });
  const e2 = er.beacons[er.beacons.length - 1].body.batch[0];
  ok(e2.properties.source === 'https://cdn.example.com/lib/x.js', 'errors: cross-origin source is origin + path, query (tokens) stripped');
  const nb = er.beacons.length;
  er.winL.error({ type: 'error' });                       // bare Event: a resource that failed to load
  er.winL.error({ message: '', filename: 'x.js' });       // empty message, no error object
  er.winL.error(null);
  ok(er.beacons.length === nb, 'errors: bare Events (failed resource loads), empty messages and null are not client errors');

  // scrub: what a reader typed, e-mails, long numbers and URL queries never leave the page.
  const sc = makeDA();
  sc.winL.error({ message: 'Unexpected token "my secret note" from a.reader@example.com at https://openbible.dawnstudio.app/x?note=private id 1234567 and \'single\' `tick`', filename: '', lineno: 0, colno: 0 });
  const scm = sc.beacons.flatMap(b => b.body.batch).find(x => x.event === 'error').properties.message;
  ok(!/secret|reader@|example\.com|note=|private|1234567|single|tick/.test(scm), 'errors: quoted text, e-mails, URL queries and 5+ digit numbers are scrubbed: ' + scm);
  ok(/\[email\]/.test(scm) && /https:\/\/openbible\.dawnstudio\.app\/x(\s|$)/.test(scm) && /#/.test(scm), 'errors: scrub leaves placeholders, keeps the URL path: ' + scm);
  const lg = makeDA();
  lg.winL.error({ message: 'E'.repeat(500), filename: '', lineno: 0, colno: 0 });
  ok(lg.beacons.flatMap(b => b.body.batch).find(x => x.event === 'error').properties.message.length === 200, 'errors: messages are capped at 200 characters');

  // Cap: at most 5 error events per page load.
  const cap = makeDA(); cap.DA.flush();
  for (let i = 0; i < 8; i++) cap.winL.error({ message: 'err ' + 'abcdefgh'[i], filename: '/a.js', lineno: i, colno: 0 });
  ok(cap.events().filter(x => x === 'error').length === 5, 'errors: at most 5 error events per page load');

  // Rejections: Error-like, string, non-error, and a reason whose getters throw.
  const rj = makeDA(); rj.DA.flush();
  rj.winL.unhandledrejection({ reason: { name: 'RangeError', message: 'bad 99999' } });
  rj.winL.unhandledrejection({ reason: 'plain text' });
  rj.winL.unhandledrejection({ reason: 42 });
  const evil = {}; Object.defineProperty(evil, 'reason', { get() { throw new Error('nope'); } });
  let rjCrash = null;
  try { rj.winL.unhandledrejection(evil); rj.winL.unhandledrejection(undefined); } catch (x) { rjCrash = x; }
  const rjm = rj.beacons.flatMap(b => b.body.batch).filter(x => x.event === 'error').map(x => x.properties.error_kind + ':' + x.properties.message);
  ok(!rjCrash, 'errors: the rejection handler never throws');
  ok(rjm[0] === 'rejection:RangeError: bad #' && rjm[1] === 'rejection:plain text' && rjm[2] === 'rejection:non-error rejection' && rjm.includes('rejection:unreadable rejection'),
    'errors: rejections are described by name+message, text, or a fixed label: ' + rjm.join(' | '));

  // Errors respect opt-out and DNT; errors:false adds no listeners.
  const eo = makeDA(); eo.DA.setOptOut(true);
  const eoN = eo.beacons.length;
  eo.winL.error({ message: 'after opt-out', filename: '', lineno: 1, colno: 1 });
  ok(eo.beacons.length === eoN, 'errors: nothing is sent after opting out');
  const ed = makeDA({ dnt: '1' });
  ok(!ed.winL.error && !ed.winL.unhandledrejection, 'errors: Do Not Track → no error listeners');
  const ef = makeDA({ src: DA_JS.replace("DA.init({ game: 'openbible'", "DA.init({ errors: false, game: 'openbible'") });
  ok(ef.DA._state.enabled === true && !ef.winL.error && !ef.winL.unhandledrejection, 'errors: DA.init({ errors: false }) adds no error listeners');

  // Inert without a key: the module must never break the page when unconfigured.
  const nk = makeDA({ src: DA_JS.replace(/var PH_KEY = '[^']*'/, "var PH_KEY = ''") });
  nk.DA.track('card_open', {}); nk.DA.flush();
  ok(nk.DA._state.enabled === false && nk.events().length === 0 && nk.intervals.length === 0 && !('dawn-anon-id' in nk.store), 'analytics: empty PH_KEY → inert (nothing sent, no id, no timer)');

  // --- added 2026-12-21: transport and environment fallbacks
  const rf = makeDA();
  rf.g.navigator.sendBeacon = () => false; // the browser refuses the beacon (queue full)
  rf.DA.flush();
  ok(rf.fetches.length === 1 && rf.fetches[0].body.batch.length === 2, 'analytics: a refused beacon (sendBeacon → false) is resent with fetch, not lost');
  const tb = makeDA();
  tb.g.navigator.sendBeacon = () => { throw new Error('blocked'); };
  tb.g.fetch = () => { throw new Error('blocked'); };
  let tbCrash = null; try { tb.DA.flush(); } catch (x) { tbCrash = x; }
  ok(!tbCrash, 'analytics: beacon and fetch both blocked → no throw into the page');
  [[640, 'mobile'], [641, 'tablet'], [1024, 'tablet'], [1025, 'desktop']].forEach(([w, want]) => {
    const pf = makeDA({ width: w }); pf.DA.flush();
    ok(pf.beacons[0].body.batch[0].properties.platform === want, 'analytics: width ' + w + ' → ' + want);
  });
  [[59, '<60'], [60, '60-300'], [299, '60-300'], [300, '300-900'], [900, '>900']].forEach(([sec, want]) => {
    const bk = makeDA(); bk.DA._state.startedAt = Date.now() - sec * 1000; bk.winL.pagehide();
    const end = bk.beacons.flatMap(x => x.body.batch).find(x => x.event === 'session_end');
    ok(end && end.properties.duration_bucket === want, 'analytics: a ' + sec + ' s session falls in bucket ' + want);
  });

  // Known gaps (reported, not failed — product code is out of scope for this test pass)
  known(/DA\.setOptOut\(/.test(PAGE.replace(DA_JS, '')), 'page offers an analytics opt-out control (module header says "opt-out in footer/settings"; DA.setOptOut is never called)');
  // Both README languages: on 2026-12-27 README.md became 繁中 and an English-only pattern went blind.
  const claims = ['README.md', 'README.en.md'].filter(f => /no trackers|沒有\s*tracker/i.test(fs.readFileSync(path.join(ROOT, f), 'utf8')));
  known(claims.length === 0, claims.join(' and ') + ' say "no trackers" but index.html ships PostHog analytics');
}

// ---------------------------------------------------------------- strings and shipped files
function siteTests(ok) {
  const I = JSON.parse(PAGE_JS.match(/const I=(\{.*?\});\n/s)[1]);
  const used = [...new Set([...PAGE.matchAll(/data-i18n="([^"]+)"/g)].map(m => m[1]))];
  // setLang skips a missing key, so a gap leaves the previous language on screen without any error.
  ['en', 'zh'].forEach(l => {
    const gone = used.filter(k => typeof I[l][k] !== 'string' || !I[l][k]);
    ok(used.length > 0 && gone.length === 0, 'i18n: every data-i18n key on the page has ' + l + ' text' + (gone.length ? ', missing: ' + gone : ''));
  });
  ok(Object.keys(I.en).sort().join() === Object.keys(I.zh).sort().join(), 'i18n: EN and 繁中 hold the same keys');
  ok(I.en.what.length === I.zh.what.length && I.en.what.concat(I.zh.what).every(x => x.length === 2 && x[0] && x[1]), 'i18n: "what" cards pair up in EN and 繁中');

  // Root-relative files named by the page, the manifest and the 404 page exist in the repo (it is served as is).
  const nf = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
  const refs = [...(PAGE + nf).matchAll(/(?:src|href)="(\/[^"\/][^"]*)"/g)].map(m => m[1])
    .concat(JSON.parse(fs.readFileSync(path.join(ROOT, 'site.webmanifest'), 'utf8')).icons.map(i => i.src));
  ok(refs.length > 5, 'files: found the root-relative references');
  [...new Set(refs)].forEach(f => ok(fs.existsSync(path.join(ROOT, f.split(/[?#]/)[0])), 'files: ' + f + ' exists'));
  ok(/<a href="\/">/.test(nf) && /<meta name="robots" content="noindex">/.test(nf), '404: links home and stays out of search indexes, without its script');
}

// ---------------------------------------------------------------- what the site publishes (added 2026-12-28)
// functions/_middleware.js answers every path that _routes.json does not exclude. If it breaks, either repo-only
// files go public or the site 404s. It is an ES module with JSON imports: swap those for the real files and run it.
function loadMiddleware() {
  const src = fs.readFileSync(path.join(ROOT, 'functions/_middleware.js'), 'utf8')
    .replace(/^import (\w+) from '\.\.\/([\w.-]+\.json)';$/gm, (_, name, f) => 'const ' + name + ' = ' + fs.readFileSync(path.join(ROOT, f), 'utf8') + ';')
    .replace(/^export (?=const|function|async)/gm, '');
  return vm.runInNewContext(src + '\n;({ isPublic, onRequest })', { URL, Response }, { filename: 'functions/_middleware.js' });
}

async function publishTests(ok) {
  const M = loadMiddleware();
  const ORIGIN = 'https://openbible.dawnstudio.app';
  const ask = async (p, method) => {
    const seen = { next: 0, assets: [] };
    const res = await M.onRequest({
      request: { url: ORIGIN + p, method: method || 'GET' },
      env: { ASSETS: { fetch: async u => { seen.assets.push(String(u)); return new Response('NOT-FOUND-PAGE'); } } },
      next: () => { seen.next++; return new Response('SERVED'); }
    });
    return { status: res.status, body: await res.text(), headers: res.headers, seen };
  };

  // Repo-only files: 404, with the site's own page and never the file.
  for (const p of ['/README.md', '/README.en.md', '/GRILLING.md', '/test.js', '/test-units.js', '/_routes.json', '/dawn-publish.json',
    '/functions/_middleware.js', '/scripts/dawn-chrome.mjs', '/.smoke/check-site.py', '/.github/workflows/test.yml',
    '/.planning/audits/coverage-2026-12-07.md', '/.git/config', '/a-file-added-tomorrow.txt']) {
    const r = await ask(p);
    ok(r.status === 404 && r.body === 'NOT-FOUND-PAGE' && r.seen.next === 0 && r.seen.assets.join() === ORIGIN + '/404', 'publish: ' + p + ' answers 404 with the not-found page');
  }
  // Spellings that must not slip a private file past the list.
  for (const p of ['/README', '/README.md/', '/README.md?x=/cards.js', '/cards.js/../test.js', '/%74est.js', '/TEST.JS', '/test.js/index.html', '/cards.js/x', '/cards.jsx']) {
    const r = await ask(p);
    ok(r.status === 404 && r.seen.next === 0, 'publish: ' + p + ' does not slip past the allowlist');
  }
  const h = await ask('/README.md', 'HEAD');
  ok(h.status === 404 && h.body === '', 'publish: HEAD on a private path is a 404 with no body');
  const g = await ask('/README.md');
  ok(g.headers.get('cache-control') === 'no-store' && g.headers.get('x-content-type-options') === 'nosniff' && /^text\/html/.test(g.headers.get('content-type')),
    'publish: the 404 is html, not cached (a path published later is not stuck on 404) and nosniff');
  // Site paths, and the spellings Pages redirects, go through untouched.
  for (const p of ['/', '/?lang=zh', '/index.html', '/index', '/404.html', '/404/', '/cards.js?v=1']) {
    const r = await ask(p);
    ok(r.status === 200 && r.body === 'SERVED' && r.seen.next === 1 && r.seen.assets.length === 0, 'publish: ' + p + ' is served');
  }

  // The allowlist and the site agree: everything the pages load is published, everything listed exists.
  const nf = fs.readFileSync(path.join(ROOT, '404.html'), 'utf8');
  const loads = [...(PAGE + nf).matchAll(/(?:src|href)="(\/[^"\/][^"]*)"/g)].map(m => m[1].split(/[?#]/)[0])
    .concat([...PAGE.matchAll(/content="https:\/\/openbible\.dawnstudio\.app(\/[^"]+\.png)[^"]*"/g)].map(m => m[1]))
    .concat(JSON.parse(fs.readFileSync(path.join(ROOT, 'site.webmanifest'), 'utf8')).icons.map(i => i.src), ['/robots.txt', '/sitemap.xml']);
  ok(loads.includes('/cards.js') && loads.includes('/space.js') && loads.includes('/og.png'), 'publish: found the page scripts and the social preview image');
  [...new Set(loads)].forEach(f => ok(M.isPublic(f), 'publish: ' + f + ' is on the allowlist (the site needs it)'));
  const routes = JSON.parse(fs.readFileSync(path.join(ROOT, '_routes.json'), 'utf8'));
  ok(routes.include.join() === '/*', 'publish: every path not on the allowlist reaches the gate');
  routes.exclude.forEach(p => {
    const f = p === '/' ? 'index.html' : p === '/404' ? '404.html' : p.slice(1);
    ok(!p.includes('*') && fs.existsSync(path.join(ROOT, f)), 'publish: allowlist entry ' + p + ' is one existing file, no wildcard');
  });

  // Search engines: robots names the sitemap, the sitemap lists the canonical page.
  const canonical = (PAGE.match(/<link rel="canonical" href="([^"]+)"/) || [])[1];
  const robots = fs.readFileSync(path.join(ROOT, 'robots.txt'), 'utf8');
  const locs = [...fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => m[1]);
  ok(canonical === ORIGIN + '/' && locs.join() === canonical, 'seo: the sitemap lists exactly the canonical URL: ' + locs);
  ok(robots.includes('Sitemap: ' + ORIGIN + '/sitemap.xml') && !/^Disallow:\s*\//m.test(robots), 'seo: robots.txt names the sitemap and blocks nothing');
}

// scripts/dawn-chrome.mjs is a CI gate that runs a downloaded component: it must never pass when that did not run.
function chromeGateTests(ok) {
  const { spawnSync } = require('child_process');
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'openbible-test-'));
  try {
    const gate = (cmd, component, status) => {
      const stub = 'globalThis.fetch=async()=>new Response(' + JSON.stringify(component) + ',{status:' + (status || 200) + '})';
      return spawnSync(process.execPath, ['--import', 'data:text/javascript,' + encodeURIComponent(stub), path.join(ROOT, 'scripts/dawn-chrome.mjs'), cmd],
        { encoding: 'utf8', env: Object.assign({}, process.env, { TMPDIR: tmp }) });
    };
    const good = gate('check', 'console.log("dawn-chrome: OK (v1)", process.argv.slice(2).join("|"))');
    ok(good.status === 0 && good.stdout.includes('check|' + ROOT), 'chrome gate: a component that says OK passes, and is given this repo: ' + good.stderr);
    ok(gate('check', '').status === 1, 'chrome gate: a component that exits 0 without saying OK fails');
    const drift = gate('check', 'console.error("drift"); process.exit(3)');
    ok(drift.status === 3 && /drift/.test(drift.stderr), 'chrome gate: a failing check keeps its exit code and message');
    ok(gate('check', 'process.kill(process.pid, "SIGKILL")').status === 1, 'chrome gate: a killed component fails');
    const down = gate('check', 'console.log("dawn-chrome: OK")', 503);
    ok(down.status === 1 && /HTTP 503/.test(down.stderr) && !/OK/.test(down.stdout), 'chrome gate: an error page is never run as the component');
    ok(fs.readdirSync(tmp).filter(f => f.startsWith('dawn-chrome-')).length === 0, 'chrome gate: the downloaded component is cleaned up');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}

// ---------------------------------------------------------------- the Space, end to end
// Page script + real space.js + real shared module + real analytics on a stub DOM. #sp is modelled from the
// HTML the module writes: rows, ticks and notes are read back out of it, as a browser would.
function makeSpacePage(sharedSrc, opts) {
  opts = opts || {};
  const store = opts.store || {};
  const L = {}, beacons = [], downloads = [], confirms = [], observers = [];
  const el = id => ({ id, innerHTML: '', textContent: '', attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k]; }, addEventListener(t, f) { (L[id + ':' + t] = L[id + ':' + t] || []).push(f); } });
  const els = {};
  ['qs', 'legend', 'what', 'road', 'btn-en', 'btn-zh', 'sp', 'sp-met'].forEach(id => { els[id] = el(id); });
  const unesc = s => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');
  let html = '', rows = {}, parts = {};
  Object.defineProperty(els.sp, 'innerHTML', {
    get: () => html,
    set(v) {
      html = v; rows = {};
      for (const m of v.matchAll(/<li class="sp-row" data-id="([^"]+)">([\s\S]*?)<\/li>/g)) {
        rows[m[1]] = { checked: /data-sp="done" checked/.test(m[2]), note: unesc(m[2].match(/<textarea[^>]*>([\s\S]*?)<\/textarea>/)[1]) };
      }
      parts = { '#sp-status': { textContent: '' }, '#sp-done': { textContent: v.match(/id="sp-done">(\d+)</)[1] } };
      observers.forEach(f => f());
    }
  });
  els.sp.querySelector = sel => parts[sel] || null;
  const ls = opts.blocked
    ? { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } }
    : { getItem: k => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: k => { delete store[k]; } };
  const loc = new URL('https://openbible.dawnstudio.app/');
  const g = {
    console, JSON, URLSearchParams, location: loc, localStorage: ls,
    URL: class extends URL { static createObjectURL(b) { return 'blob:' + b.text; } static revokeObjectURL() {} },
    Blob: class { constructor(p) { this.text = p.join(''); } },
    navigator: { sendBeacon: (u, b) => { beacons.push(b.text); return true; } },
    fetch: (u, o) => { beacons.push(String(o && o.body)); return { catch() {} }; },
    crypto: { randomUUID: () => '00000000-0000-4000-8000-000000000001' },
    innerWidth: 1280, setInterval: () => 1, clearInterval() {}, setTimeout: () => 1,
    confirm: msg => { confirms.push(msg); return opts.confirm !== false; },
    history: { replaceState() {} },
    MutationObserver: class { constructor(f) { this.f = f; } observe() { observers.push(this.f); } },
    addEventListener() {},
    document: {
      documentElement: { lang: '' }, visibilityState: 'visible', addEventListener() {},
      getElementById: id => els[id] || null,
      body: { appendChild() {} },
      createElement: () => ({ click() { downloads.push({ name: this.download, text: this.href.slice(5) }); }, remove() {} }),
      querySelectorAll: sel => {
        if (sel === '[data-i18n]' || sel === '#qs details[open]') return [];
        if (sel === '#sp .sp-row input[data-sp="done"]:checked') return Object.keys(rows).filter(id => rows[id].checked).map(id => ({ closest: () => ({ getAttribute: () => id }) }));
        throw new Error('stub: unexpected selector ' + sel);
      }
    }
  };
  g.window = g;
  [[CARDS_SRC, 'cards.js'], [sharedSrc, 'dawn-space.js'], [fs.readFileSync(path.join(ROOT, 'space.js'), 'utf8'), 'space.js'], [PAGE_JS, 'page-script'], [DA_JS, 'analytics']]
    .forEach(([src, filename]) => vm.runInNewContext(src, g, { filename }));
  const target = (kind, id, more) => Object.assign({ getAttribute: k => (k === 'data-sp' ? kind : null), closest: () => (id ? { getAttribute: () => id } : null) }, more);
  const change = t => { (L['sp:change'] || []).forEach(f => f({ type: 'change', target: t })); els.sp.onchange({ type: 'change', target: t }); };
  return {
    g, store, els, beacons, downloads, confirms,
    row: id => rows[id], rowCount: () => Object.keys(rows).length,
    status: () => parts['#sp-status'].textContent, done: () => Number(parts['#sp-done'].textContent),
    saved: () => JSON.parse(store['openbible-space-v1']),
    met: k => new RegExp('class="met" data-met="' + k + '"').test(els['sp-met'].innerHTML),
    tick: (id, on) => { rows[id].checked = on; change(target('done', id, { checked: on })); },
    note: (id, value) => { rows[id].note = value; els.sp.oninput({ type: 'input', target: target('note', id, { value }) }); },
    load: async text => { change(target('import', null, { files: [{ text: async () => text }] })); await new Promise(r => setImmediate(r)); },
    press: kind => els.sp.onclick({ target: target(kind) }),
    lang: l => L['btn-' + l + ':click'].forEach(f => f({}))
  };
}

async function spaceE2ETests(ok, known, sharedSrc) {
  const KEY = 'openbible-space-v1';
  const make = o => makeSpacePage(sharedSrc, o);

  // Tick and write: saved at once, shown at once, still there after a language switch and a reload.
  const a = make();
  ok(a.rowCount() === 10 && a.done() === 0 && !(KEY in a.store), 'space e2e: a new reader sees ten empty rows and nothing is stored before they act');
  a.tick('canon', true);
  ok(a.saved().progress.canon.done === true && a.done() === 1 && a.status() === a.g.OpenBibleSpace.UI.en.saved, 'space e2e: ticking a question saves it, moves the count and says so');
  ok(a.met('consensus'), 'space e2e: ticking redraws the truth labels met');
  const NOTE = 'my note </textarea><script>x</script> & "q"';
  a.note('jesus', NOTE);
  ok(a.saved().progress.jesus.note === NOTE && a.saved().progress.canon.done === true, 'space e2e: a note is saved as typed, beside the ticks');
  a.lang('zh');
  ok(a.row('canon').checked && a.row('jesus').note === NOTE && a.done() === 1, 'space e2e: switching to 繁中 keeps ticks and notes on screen');
  ok(!/<script/i.test(a.els.sp.innerHTML), 'space e2e: a hostile note stays text when the Space is redrawn');
  a.tick('exodus', true);
  ok(Object.keys(a.saved().progress).sort().join() === 'canon,exodus,jesus' && a.status() === a.g.OpenBibleSpace.UI.zh.saved, 'space e2e: edits after a language switch add to the same Space');
  const b = make({ store: a.store });
  ok(b.row('canon').checked && b.row('exodus').checked && b.row('jesus').note === NOTE && b.done() === 2, 'space e2e: a reload brings back every tick and note');
  b.tick('canon', false);
  ok(!('canon' in b.saved().progress) && b.done() === 1, 'space e2e: unticking is saved too');

  // The page promises: "Nothing you tick or write here is sent ... not even to our anonymous page analytics."
  const n0 = b.beacons.length;
  b.tick('paul', true); b.note('paul', 'PRIVATE-NOTE'); b.press('export');
  await b.load('{"v":1,"progress":{"canon":{"done":true,"note":"PRIVATE-NOTE"}}}');
  ok(b.g.DA._state.enabled && b.g.DA._state.queue.map(e => e.event).join() === 'session_start,return_visit,pageview' && b.beacons.length === n0,
    'privacy e2e: ticking, writing, exporting and importing queue no analytics event: ' + b.g.DA._state.queue.map(e => e.event).join());
  b.g.DA.flush();
  ok(b.beacons.length > n0 && !/PRIVATE-NOTE|openbible-space|"canon"/.test(b.beacons.join()), 'privacy e2e: nothing from the Space is in what analytics sends');

  // Export → load on another device; a bad file changes nothing.
  const c = make({ store: { [KEY]: JSON.stringify({ v: 1, progress: { canon: { done: true, note: 'n' }, retired: { done: true, note: 'old' } } }) } });
  c.press('export');
  ok(c.downloads.length === 1 && c.downloads[0].name === 'openbible-space.json' && JSON.parse(c.downloads[0].text).progress.retired.note === 'old', 'space e2e: the downloaded copy holds everything, including entries for retired questions');
  const d = make();
  await d.load(c.downloads[0].text);
  ok(d.row('canon').checked && d.row('canon').note === 'n' && JSON.stringify(d.saved()) === JSON.stringify(JSON.parse(c.downloads[0].text)) && d.met('consensus') && d.status() === d.g.OpenBibleSpace.UI.en.loaded,
    'space e2e: loading that copy elsewhere restores it whole, stored and on screen');
  const kept = d.store[KEY];
  for (const bad of ['not json', '{"v":9,"progress":{}}', '{"v":1,"progress":{"paul":{"done":true},"Bad Id":{}}}']) {
    await d.load(bad);
    ok(d.store[KEY] === kept && d.row('canon').checked && !d.row('paul').checked && d.status().startsWith(d.g.OpenBibleSpace.UI.en.badFile), 'space e2e: a bad file is refused whole, with a reason, and the Space is untouched: ' + bad);
  }

  // Forget asks first and wipes only its own key.
  const no = make({ confirm: false, store: { [KEY]: kept } });
  no.press('forget');
  ok(no.confirms.length === 1 && no.store[KEY] === kept && no.row('canon').checked, 'space e2e: cancelling "forget" keeps everything');
  const yes = make({ store: { [KEY]: kept, other: 'x' } });
  yes.press('forget');
  ok(!(KEY in yes.store) && yes.store.other === 'x' && 'openbible-lang' in yes.store && yes.done() === 0 && !yes.met('consensus'), 'space e2e: "forget" erases the Space only, on screen and in storage');

  // Unreadable or blocked storage: never overwrite, never pretend.
  const bad = make({ store: { [KEY]: '{corrupt' } });
  bad.tick('canon', true); bad.lang('zh'); bad.note('canon', 'x');
  ok(bad.store[KEY] === '{corrupt' && /sp-bad/.test(bad.els.sp.innerHTML) && bad.status() === bad.g.OpenBibleSpace.UI.zh.badStore, 'space e2e: unreadable saved data survives ticks, notes and a language switch, and the page says so');
  await bad.load(kept);
  ok(bad.store[KEY] === kept && !/sp-bad/.test(bad.els.sp.innerHTML), 'space e2e: loading a good copy replaces unreadable data');
  const bl = make({ blocked: true });
  bl.tick('canon', true); bl.lang('zh');
  ok(bl.row('canon').checked && /class="sp-warn"/.test(bl.els.sp.innerHTML) && bl.status() !== bl.g.OpenBibleSpace.UI.zh.saved, 'space e2e: with storage blocked, ticks last for the visit, the page warns and never claims "saved"');
}

// Browsers fire `toggle` when a script opens a <details>; the stub does not, so replay it for the reopened cards.
// Reproduced in headless Chrome 2026-12-21: hash #q-moses → #q-scrolls, card_open sent twice per open card.
function languageSwitchGap(known) {
  const p = makePage();
  p.toggle('q-scrolls', true); p.toggle('q-moses', true);
  p.click('btn-zh');
  Object.values(p.cardEls).filter(a => a.details.open).forEach(a => p.fireToggle({ target: a.details }));
  const opens = p.tracked.filter(([e]) => e === 'card_open').length;
  known(opens === 2 && p.url.hash === '#q-moses', 'switching language re-fires toggle on reopened cards: card_open counted ' + opens + 'x for 2 opens, URL hash moved from #q-moses to ' + p.url.hash);
}

// Returns a promise: the Space tests read files asynchronously, as the page does.
async function run(ok, known, sharedSrc) {
  known = known || ((cond, name) => { if (!cond) console.warn('KNOWN-GAP ' + name); });
  cardsTests(ok, known);
  pageTests(ok, known);
  analyticsTests(ok, known);
  siteTests(ok);
  languageSwitchGap(known);
  chromeGateTests(ok);
  await publishTests(ok).catch(e => ok(false, 'publish tests threw: ' + (e && e.stack)));
  if (!sharedSrc) { console.warn('SKIP space e2e: no shared module source (run test.js, or set DAWN_SPACE_FILE)'); return; }
  return spaceE2ETests(ok, known, sharedSrc).catch(e => ok(false, 'space e2e threw: ' + (e && e.stack)));
}
module.exports = run;

if (require.main === module) {
  let failed = 0, passed = 0, gaps = 0;
  const shared = process.env.DAWN_SPACE_FILE ? fs.readFileSync(process.env.DAWN_SPACE_FILE, 'utf8') : undefined;
  run((cond, name) => { if (cond) passed++; else { failed++; console.error('FAIL ' + name); } },
      (cond, name) => { if (!cond) { gaps++; console.warn('KNOWN-GAP ' + name); } }, shared).then(() => {
    console.log((failed ? 'FAILED ' : 'ok ') + passed + ' passed, ' + failed + ' failed, ' + gaps + ' known gaps');
    process.exit(failed ? 1 : 0);
  });
}
