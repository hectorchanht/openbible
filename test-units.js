// OpenBible behaviour tests — the code paths test.js does not reach.
// test.js guards the content (labels, sources, wording); this file runs the code itself:
//   1. cards.js render with hostile input (escaping), bgUrl encoding, language fallback, browser export
//   2. the page script in index.html (language choice, URL state, card open/close) on a stub DOM
//   3. the Dawn Analytics module in index.html (Do Not Track, opt-out, inert without a key)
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
  ['qs', 'legend', 'what', 'road', 'btn-en', 'btn-zh'].forEach(id => { els[id] = plain(id); });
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
        throw new Error('stub: unexpected selector ' + sel);
      }
    },
    addEventListener: (t, f) => { (listeners['window:' + t] = listeners['window:' + t] || []).push(f); }
  };
  g.window = g;
  vm.runInNewContext(CARDS_SRC, g, { filename: 'cards.js' });
  if (opts.withDA !== false) g.DA = { track: (e, p) => tracked.push([e, p]) };
  vm.runInNewContext(PAGE_JS, g, { filename: 'index.html#page-script' });
  const fire = (key, ev) => (listeners[key] || []).forEach(f => f(ev));
  return {
    g, url, store, replaced, tracked, els, cardEls, i18n,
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
    location: { pathname: '/', href: 'https://openbible.dawnstudio.app/', host: 'openbible.dawnstudio.app' },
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
  vm.runInNewContext(DA_JS, g, { filename: 'index.html#analytics' });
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
  ok(keys === '$lib,$lib_version,game,game_version,is_returning,lang,page,platform,product_type,session_id', 'analytics: pageview sends only the whitelisted properties: ' + keys);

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
  // BUG (2026-12-07): endSession() sets enabled=false, queues session_end, then calls flush(),
  // which returns early when !enabled — so session_end (and anything still queued) is never sent.
  known(e.events().includes('session_end'), 'BUG: pagehide never sends session_end (endSession disables before flush; flush bails when disabled)');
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

  // Known gaps (reported, not failed — product code is out of scope for this test pass)
  known(/DA\.setOptOut\(/.test(PAGE.replace(DA_JS, '')), 'page offers an analytics opt-out control (module header says "opt-out in footer/settings"; DA.setOptOut is never called)');
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
  known(!/no trackers/i.test(readme), 'README says "no trackers" but index.html ships PostHog analytics');
}

function run(ok, known) {
  known = known || ((cond, name) => { if (!cond) console.warn('KNOWN-GAP ' + name); });
  cardsTests(ok, known);
  pageTests(ok, known);
  analyticsTests(ok, known);
}
module.exports = run;

if (require.main === module) {
  let failed = 0, passed = 0, gaps = 0;
  run((cond, name) => { if (cond) passed++; else { failed++; console.error('FAIL ' + name); } },
      (cond, name) => { if (!cond) { gaps++; console.warn('KNOWN-GAP ' + name); } });
  console.log((failed ? 'FAILED ' : 'ok ') + passed + ' passed, ' + failed + ' failed, ' + gaps + ' known gaps');
  process.exit(failed ? 1 : 0);
}
