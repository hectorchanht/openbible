// OpenBible seam tests. `node test.js` runs offline; `node test.js --live` also checks the
// deployed site matches this checkout, every source link resolves, and every quotation is
// verbatim from its linked translation. Failing-if-broken: the guardrails on the page.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const C = require('./cards.js');

let failed = 0, passed = 0;
function ok(cond, name) {
  if (cond) { passed++; } else { failed++; console.error('FAIL ' + name); }
}

const LABEL_KEYS = ['consensus', 'split', 'tradition', 'text'];
const LABEL_ZH = { consensus: '學界主流共識', split: '學者真係有分歧', tradition: '傳統所相信', text: '經文字面所講' };
const SOURCE_HOSTS = ['en.wikipedia.org', 'zh.wikipedia.org', 'www.deadseascrolls.org.il', 'www.biblegateway.com'];

// Words that preach, mock or claim proof. A card using any of them breaks the neutral stance.
const BANNED_EN = /\b(proves?|proven|debunk\w*|myth(?!\w)|fairy[- ]?tale|a lie|liars?|hoax|fraud|nonsense|obviously|truth is|praise (the lord|god)|hallelujah|amen|repent|be saved|you must believe|stupid|superstition|ridiculous|absurd\w*|laughable|gullible|primitive|silly)\b/i;
const BANNED_ZH = /(證明了|謊言|騙局|騙人|迷信|童話|胡說|愚蠢|顯然|事實上神|讚美主|哈利路亞|阿們|悔改吧|信主得救|你必須相信|荒謬|可笑|無知|愚昧|幼稚)/;
// "tradition" points must say whose belief it is.
const ATTRIB_EN = /\b(tradition\w*|believ\w*|hold|holds|regard|regards|teach\w*)\b/i;
const ATTRIB_ZH = /(傳統|相信|持守|視之|認為)/;

// --- data ---------------------------------------------------------------------
ok(C.CARDS.length === 10, 'exactly ten cards (拆解十問): ' + C.CARDS.length);
const ids = C.CARDS.map(c => c.id);
ok(new Set(ids).size === ids.length, 'card ids unique');
ok(ids.every(id => /^[a-z]+$/.test(id)), 'card ids are url-safe lower-case words');
ok(LABEL_KEYS.every(k => C.LABELS[k] && C.LABELS[k].zh === LABEL_ZH[k]), 'the four truth labels match the page guardrail wording');

C.CARDS.forEach(c => {
  const t = 'card ' + c.id + ': ';
  ok(LABEL_KEYS.includes(c.label), t + 'has a valid card-level truth label');
  ['q', 'a'].forEach(k => ok(c[k] && c[k].en && c[k].zh, t + k + ' has EN and 繁中'));
  ok(Array.isArray(c.points) && c.points.length >= 3, t + 'has at least three points');
  // GRILLING Q1d (AUTO): v1 depth is pinned until the founder answers Q1a.
  const words = x => x.trim().split(/\s+/).length;
  ok(c.points.length >= 4 && c.points.length <= 7, t + 'depth pin: 4–7 points (' + c.points.length + ')');
  ok(words(c.a.en) <= 60, t + 'depth pin: answer ≤ 60 English words (' + words(c.a.en) + ')');
  ok(words([c.q.en, c.a.en].concat(c.points.map(p => p.en)).join(' ')) <= 220, t + 'depth pin: card ≤ 220 English words');
  const used = new Set(c.points.map(p => p.label));
  ok(used.size >= 2, t + 'points use at least two truth labels (belief kept apart from scholarship)');
  ok(used.has(c.label), t + 'card label is one its own points carry');
  c.points.forEach((p, i) => {
    const pt = t + 'point ' + i + ': ';
    ok(LABEL_KEYS.includes(p.label), pt + 'valid truth label');
    ok(p.en && p.zh, pt + 'has EN and 繁中');
    if (p.label === 'tradition') {
      ok(ATTRIB_EN.test(p.en), pt + 'tradition point attributes the belief (EN)');
      ok(ATTRIB_ZH.test(p.zh), pt + 'tradition point attributes the belief (繁中)');
    }
    if (p.label === 'text') {
      const q = p.quote;
      ok(q && q.en && q.zh && q.refEn && q.ref && q.ref.en && q.ref.zh, pt + 'text point carries a quotation with reference');
      ok(q && /^[1-3]? ?[A-Z][a-z]+ \d+:\d+$/.test(q.refEn), pt + 'quotation is a single verse: ' + (q && q.refEn));
      ok(q && q.en.length <= 200 && q.zh.length <= 60, pt + 'quotation is short (summarise and link, never bulk-reproduce)');
    } else {
      ok(!p.quote, pt + 'only text-labelled points carry quotations');
    }
  });
  ok(Array.isArray(c.sources) && c.sources.length >= 2, t + 'has at least two sources');
  c.sources.forEach(s => {
    let u = null; try { u = new URL(s.url); } catch (e) {}
    ok(u && u.protocol === 'https:' && SOURCE_HOSTS.includes(u.host), t + 'source on an allowed https host: ' + s.url);
    ok(s.title && s.title.length > 3, t + 'source has a title');
  });
  const all = [c.q, c.a].concat(c.points).map(x => x.en + '\n' + x.zh).join('\n');
  const en = [c.q.en, c.a.en].concat(c.points.map(p => p.en)).join('\n');
  const zh = [c.q.zh, c.a.zh].concat(c.points.map(p => p.zh)).join('\n');
  ok(!BANNED_EN.test(en), t + 'no preaching / mocking / proof words (EN): ' + (en.match(BANNED_EN) || [''])[0]);
  ok(!BANNED_ZH.test(zh), t + 'no preaching / mocking / proof words (繁中): ' + (zh.match(BANNED_ZH) || [''])[0]);
  ok(!/[<>]/.test(all), t + 'no raw markup in card text');
});
ok(C.CARDS.some(c => c.points.some(p => p.label === 'text')), 'at least one card quotes the text');
ok(LABEL_KEYS.every(k => C.CARDS.some(c => c.points.some(p => p.label === k))), 'all four truth labels are in use');

// --- render -------------------------------------------------------------------
['en', 'zh'].forEach(lang => {
  const html = C.render(lang);
  const arts = html.match(/<article class="qcard" id="q-[a-z]+"/g) || [];
  ok(arts.length === 10, lang + ': render emits ten question cards');
  ids.forEach(id => ok(html.includes('id="q-' + id + '"') && html.includes('href="#q-' + id + '"'), lang + ': card ' + id + ' has an anchor and a self-link'));
  const pills = (html.match(/class="lbl lbl-/g) || []).length;
  const expected = C.CARDS.reduce((n, c) => n + 1 + c.points.length, 0);
  ok(pills === expected, lang + ': every card and every point renders a label pill (' + pills + '/' + expected + ')');
  ok(LABEL_KEYS.every(k => html.includes(C.LABELS[k][lang])), lang + ': label names render in this language');
  const verses = html.match(/data-translation="([A-Z]+)"/g) || [];
  ok(verses.length > 0 && verses.every(v => v.includes(lang === 'zh' ? 'CUVMPT' : 'KJV')), lang + ': quotations use ' + (lang === 'zh' ? '和合本' : 'KJV'));
  ok(!/<script/i.test(html), lang + ': rendered cards contain no script');
  // T17 seam: the data-design-lint="skip" opt-out is only true while every card is a CLOSED <details>
  // whose summary holds just number + question + label (the preview) and all body text sits in .qbody.
  const cards = html.split('<article ').slice(1);
  ok(cards.length === 10 && cards.every(a => /^class="qcard" [^>]*data-design-lint="skip">\s*<details><summary>/.test(a)), lang + ': T17 — every card carries the skip and opens straight into a closed <details>');
  ok(!/<details[^>]*\bopen\b/.test(html), lang + ': T17 — no card renders open by default');
  ok(cards.every(a => { const s = a.slice(a.indexOf('<summary>'), a.indexOf('</summary>')); return !/class="(ans|pts|pt|src)"/.test(s) && a.indexOf('<div class="qbody">') > a.indexOf('</summary>'); }), lang + ': T17 — summary holds no body text; answer, points and sources live in .qbody behind open');
});
ok(C.legend('zh').split('class="lbl lbl-').length - 1 === 4, 'legend shows the four labels');
ok(C.render('en').includes('&lt;') === false, 'render escapes and data has nothing to escape');

// --- the shared Dawn Space module: load the exact pinned bytes, or fail loudly ---------------
// The Space is https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js (repo dawn-studio). This pin turns red
// the moment the shared copy changes, so every change there is re-read here before it is called fine.
// DAWN_SPACE_FILE=<path> tests against a local checkout; DAWN_SPACE_URL=<url> against a preview.
const SHARED_URL = 'https://dawnstudio.app/lib/dawn-space/v1/dawn-space.js';
const SHARED_MD5 = 'b8cab9dd3a1ec3bad361a68d1af46e52';
function loadShared() {
  let src;
  if (process.env.DAWN_SPACE_FILE) src = fs.readFileSync(process.env.DAWN_SPACE_FILE);
  else src = require('child_process').execFileSync(process.execPath, ['-e',
    'fetch(process.argv[1],{cache:"no-store"}).then(r=>{if(!r.ok)throw new Error("HTTP "+r.status);return r.arrayBuffer()}).then(b=>process.stdout.write(Buffer.from(b))).catch(e=>{console.error(e.message);process.exit(1)})',
    (process.env.DAWN_SPACE_URL || SHARED_URL) + '?v=' + Date.now()]);
  const md5 = crypto.createHash('md5').update(src).digest('hex');
  ok(md5 === SHARED_MD5, 'shared Dawn Space md5 ' + md5 + ' == pinned ' + SHARED_MD5);
  loadShared.src = src.toString('utf8'); // test-units.js mounts these same bytes in a stub page
  const m = { exports: {} };
  new Function('module', 'window', loadShared.src)(m, undefined);
  return m.exports;
}
global.DawnSpace = loadShared();

// --- the Space (roadmap step 2) ---------------------------------------------------------------
// Failing-if-broken: the Space leaks data, copies card text, invents or changes a truth label,
// loses entries silently, or stops being the shared module (config only here).
const SP = require('./space.js');
const SIMPLIFIED = /[们这说时对为发见么样经现还进动过实观问题门开关读认识应该图书语简体软]/;
const spSrc = fs.readFileSync(path.join(__dirname, 'space.js'), 'utf8');
const spCode = spSrc.replace(/\/\*[\s\S]*?\*\//, '');
ok(!/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\bDA\.|posthog|navigator\.|document\.cookie|import\s*\(/i.test(spCode),
  'privacy: space.js makes no network call and never touches analytics or cookies');
ok(!/function parse|getItem|setItem|createObjectURL/.test(spSrc), 'space.js is config only: storage / import / export rules live in the shared module');
ok(SP.KEY === 'openbible-space-v1', 'storage key is openbible-space-v1');
ok(/getElementById\('sp'\)/.test(spSrc) && /could not load/.test(spSrc), 'if the shared module fails to load, the Space section says so');
C.CARDS.forEach(c => ok(!spCode.includes("'" + c.id + "'") && !spCode.includes(c.q.en) && !spCode.includes(c.q.zh) && !spCode.includes(c.a.en.slice(0, 40)),
  'one source: space.js holds no copy of card ' + c.id));
ok(LABEL_KEYS.every(k => !spCode.includes(C.LABELS[k].en) && !spCode.includes(C.LABELS[k].zh)), 'space.js holds no truth-label wording of its own (reads cards.js)');
// rows = cards.js card ids, in pack order
['en', 'zh'].forEach(l => {
  const pk = SP.packFrom(C, l);
  ok(JSON.stringify(pk.map(r => r.id)) === JSON.stringify(ids), l + ': Space rows are the cards.js ids, in pack order');
  ok(pk.every((r, i) => r.title === C.CARDS[i].q[l]), l + ': Space row titles are the cards\' own questions');
});
// model (shared): read + note, round-trip, malformed refused, orphans kept
const st = SP.empty();
SP.setDone(st, 'canon', true); SP.setDone(st, 'exodus', true); SP.setNote(st, 'jesus', 'Tacitus — which book?');
ok(SP.progress(st, ids).done === 2 && SP.progress(st, ids).total === 10, 'progress counts questions read of ten');
const rt = SP.parse(SP.serialize(st)); ok(!rt.error && JSON.stringify(rt.state) === JSON.stringify(st), 'export -> import round-trips exactly');
['nope', '{"v":2,"progress":{}}', '{"v":1,"progress":{"Bad Id":{}}}', '{"v":1,"progress":{"canon":{"done":"yes"}}}'].forEach(bad =>
  ok(!!SP.parse(bad).error && !SP.parse(bad).state, 'malformed import refused whole: ' + bad));
const orph = SP.parse('{"v":1,"progress":{"retired":{"done":true,"note":"kept"}}}').state;
ok(orph && SP.progress(orph, ids).orphans === 1 && orph.progress.retired.note === 'kept', 'entries for unpublished questions are kept and counted, not dropped');
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, removeItem: k => { delete m[k]; }, m }; };
const lsm = mem(); const store = SP.store(lsm);
ok(store.persistent && store.save(st) && JSON.stringify(SP.store(lsm).load()) === JSON.stringify(st), 'store saves and reloads under its own key');
ok(Object.keys(lsm.m).every(k => k === SP.KEY), 'store writes only its own key');
lsm.m[SP.KEY] = '{corrupt'; const cs = SP.store(lsm);
ok(cs.load() && cs.bad && cs.save(SP.setDone(SP.empty(), 'canon', true)) === false && lsm.m[SP.KEY] === '{corrupt', 'no silent loss: unreadable stored data is flagged and never overwritten');
store.clear(); ok(!(SP.KEY in lsm.m), 'forget erases the stored Space');
const dead = SP.store({ getItem() { throw new Error('x'); }, setItem() { throw new Error('blocked'); }, removeItem() {} });
ok(!dead.persistent && SP.renderHTML('en', st, SP.packFrom(C, 'en'), false).includes('class="sp-warn"'), 'blocked storage is detected and the page says so');
// truth labels met: computed from the cards, never added or changed
const before = JSON.stringify(C.CARDS);
const met = SP.labelsMet(C, ['canon', 'exodus']);
ok(JSON.stringify(met.map(m => m.label)) === JSON.stringify(Object.keys(C.LABELS)), 'labels met lists exactly the four cards.js labels, in order');
met.forEach(m => {
  const want = C.CARDS.filter(c => ['canon', 'exodus'].includes(c.id) && (c.label === m.label || c.points.some(p => p.label === m.label))).length;
  ok(m.cards === want, 'labels met: ' + m.label + ' counted from the cards themselves (' + m.cards + ')');
});
ok(SP.labelsMet(C, []).every(m => m.cards === 0), 'nothing read → no label met');
ok(SP.labelsMet(C, ids).every(m => m.cards > 0), 'all ten read → all four labels met');
ok(JSON.stringify(C.CARDS) === before, 'the Space never changes a card or a truth label');
['en', 'zh'].forEach((l, i) => {
  const h = SP.metHTML(C, l, ['canon']);
  ok(LABEL_KEYS.every(k => h.includes('class="lbl lbl-' + k + '"') && h.includes(C.LABELS[k][l])), l + ': labels met renders the four labels with the cards.js wording');
  ok(/data-met="consensus"/.test(h) && /class="met" data-met="consensus"/.test(h), l + ': a label carried by a read card shows as met');
  ok(SP.metHTML(C, l, []).includes(SP.MET[l].none), l + ': with nothing read, labels met says how to begin');
  const r = SP.renderHTML(l, st, SP.packFrom(C, l), true);
  ok((r.match(/class="sp-row"/g) || []).length === 10, l + ': one Space row per card');
  ids.forEach(id => ok(r.includes('href="#q-' + id + '"'), l + ': Space row links to #q-' + id));
  ok(SP.BRIDGES.every(b => r.includes('href="' + b.url + '"')), l + ': every bridge renders');
  ok(!/<script|data-cta/i.test(r + h), l + ': Space has no script and no analytics hooks');
  ok(/ checked>/.test(r) && r.includes('Tacitus — which book?'), l + ': saved state is shown back');
});
ok(!SP.renderHTML('en', SP.setNote(SP.empty(), 'canon', '</textarea><img src=x onerror=alert(1)>'), SP.packFrom(C, 'en'), true).includes('<img'), 'reader notes are escaped');
ok(Object.keys(SP.UI.en).every(k => SP.UI.zh[k]) && Object.keys(SP.UI.zh).every(k => SP.UI.en[k]), 'every Space string has EN and 繁中');
Object.keys(SP.UI.zh).concat(Object.keys(SP.MET.zh)).forEach(k => ok(!SIMPLIFIED.test((SP.UI.zh[k] || '') + (SP.MET.zh[k] || '')), 'Space string ' + k + ' 繁中 has no Simplified characters'));
SP.BRIDGES.forEach(b => ok(b.en && b.zh && !SIMPLIFIED.test(b.zh) && /^https:\/\/[a-z]+\.dawnstudio\.app\//.test(b.url), 'bridge ' + b.id + ' is a Dawn https URL with EN + 繁中'));

// --- page ---------------------------------------------------------------------
const page = fs.readFileSync(path.join(__dirname, 'index.html'), 'utf8');
ok(page.includes('<script src="/cards.js"></script>'), 'page loads cards.js');
ok(page.indexOf('/cards.js') < page.indexOf('const I='), 'cards.js loads before the page script');
ok(/id="qs"/.test(page) && /id="legend"/.test(page) && /id="questions"/.test(page), 'page has the questions section');
const I = JSON.parse(page.match(/const I=(\{.*?\});\n/s)[1]);
['en', 'zh'].forEach(l => ['qsK', 'qsH', 'qsIntro', 'status', 'statusBody'].forEach(k => ok(typeof I[l][k] === 'string' && I[l][k].length > 0, 'page string ' + l + '.' + k)));
ok(!/No content cards are published yet|no content cards are published yet/.test(I.en.status + I.en.statusBody), 'STATUS (EN) no longer says no cards are published');
ok(!/未有內容卡出版/.test(I.zh.status + I.zh.statusBody), 'STATUS (繁中) no longer says no cards are published');
ok(/拆解十問/.test(I.en.status) && /拆解十問/.test(I.zh.status), 'STATUS names the shipped seed pack');
ok(/2026-12-07/.test(I.en.statusBody) && /2026-12-07/.test(I.zh.statusBody), 'STATUS body dates the release');
ok(I.en.road.length === 4 && I.zh.road.length === 4 && /Seed content pack/.test(I.en.road[0]), 'founding roadmap left intact, step 4 appended');
ok(/function openFromHash/.test(page) && /searchParams\.set\("lang"/.test(page), 'URL = state: #q-<id> opens a card, ?lang= picks the language');
ok(page.includes('property="og:image"') && page.includes('rel="canonical"'), 'link media card and canonical still present');
ok(page.includes('<script src="' + SHARED_URL + '"></script>') && page.indexOf('/cards.js') < page.indexOf(SHARED_URL) && page.indexOf(SHARED_URL) < page.indexOf('src="/space.js"') && page.indexOf('/space.js') < page.indexOf('const I='),
  'page loads cards.js, then the one shared Dawn Space module (by URL, never a copy), then space.js, then its own script');
ok(/<section class="block" id="space">/.test(page) && /<div id="sp"><\/div><div id="sp-met"><\/div>/.test(page), 'page has the Space section (#space deep link) with labels met');
ok(/OpenBibleSpace\.mount\(sp,l,OpenBibleSpace\.packFrom\(OpenBibleCards,l\)/.test(page) && /mountSpace\(l\);/.test(page), 'page mounts the Space from cards.js on every language switch');
ok(/OpenBibleSpace\.metHTML\(OpenBibleCards,LANG,readIds\(\)\)/.test(page) && /MutationObserver\(drawMet\)/.test(page), 'labels met follows every tick, load and forget');
['en', 'zh'].forEach(l => ['spaceK', 'spaceH', 'spaceIntro'].forEach(k => ok(typeof I[l][k] === 'string' && I[l][k].length > 0, 'page string ' + l + '.' + k)));
ok(/^Space live/.test(I.en.status) && /^Space 已上線/.test(I.zh.status), 'STATUS pill names the Space');
ok(/Step 2 \(2026-12-07\): the Space/.test(I.en.statusBody) && /第 2 步（2026-12-07）：Space/.test(I.zh.statusBody), 'STATUS body records step 2');
ok(/done 2026-12-07/.test(I.en.road[1]) && /2026-12-07 完成/.test(I.zh.road[1]), 'ROADMAP: step 2 done');
// --- design lint seams (T3 icon surround, T7 explanation behind <details>) ----------------------
// Failing-if-broken: the installed app icon loses its black surround / maskable twin, or the Space's
// explanations come back onto the surface beside its controls.
{
  const man = JSON.parse(fs.readFileSync(path.join(__dirname, 'site.webmanifest'), 'utf8'));
  const pngSize = f => { const b = fs.readFileSync(path.join(__dirname, f)); return b.readUInt32BE(0) === 0x89504e47 ? [b.readUInt32BE(16), b.readUInt32BE(20), b[25]] : null; };
  const anyIcons = man.icons.filter(i => !/maskable/.test(i.purpose || ''));
  const mask = man.icons.filter(i => /maskable/.test(i.purpose || ''));
  ok(/^#0a0a0b$/i.test(man.background_color), 'T3: manifest splash background is the dark page colour');
  ok(mask.length === 1 && !anyIcons.some(i => i.src === mask[0].src), 'T3: manifest has its own maskable icon (not the regular file)');
  man.icons.forEach(i => { const sz = pngSize(i.src.replace(/^\//, '')); const [w, h] = i.sizes.split('x').map(Number);
    ok(sz && sz[0] === w && sz[1] === h && sz[2] === 2, 'T3: ' + i.src + ' is an opaque RGB PNG of its declared ' + i.sizes); });
  ok(fs.existsSync(path.join(__dirname, 'scripts/make-icons.mjs')), 'T3: icons are regenerated from one source (scripts/make-icons.mjs)');
  const r = require('child_process').spawnSync(process.execPath, ['--test', path.join(__dirname, 'test/icons.test.mjs')], { encoding: 'utf8' });
  ok(r.status === 0, 'T3: every icon file is the drawing in scripts/make-icons.mjs, inside the circle crop' + (r.status ? '\n' + r.stdout : ''));
  // space.js passes its strings straight into the shared module: read them from the source (en block first, then zh).
  const spaceString = (l, k) => { const all = [...spSrc.matchAll(new RegExp('\\b' + k + ": '([^']*)'", 'g'))].map(m => m[1]); return all.length === 2 ? all[l === 'en' ? 0 : 1] : 'x'.repeat(99); };
  const weight = t => [...t].reduce((n, ch) => n + (/[　-鿿豈-﫿]/.test(ch) ? 2 : 1), 0);
  ['en', 'zh'].forEach(l => ['privacy', 'account'].forEach(k => ok(weight(spaceString(l, k)) < 80,
    'T7: Space ' + l + '.' + k + ' stays a short line on the surface (full text behind <details>)')));
  ok(/<p class="sp-lead" data-i18n="spaceLead"><\/p><details class="sp-about"><summary data-i18n="spaceAboutS"><\/summary><p data-i18n="spaceIntro"><\/p><p data-i18n="spaceMore"><\/p><\/details><div id="sp">/.test(page),
    'T7: the Space intro and privacy detail sit behind a <details>, above the Space');
  ok(/\.sp-about:not\(\[open\]\)>:not\(summary\)\{display:none\}/.test(page), 'T7: closed Space details body is display:none (not measurable as visible)');
  ['en', 'zh'].forEach(l => { ok(weight(I[l].spaceLead) < 80, 'T7: page ' + l + '.spaceLead is a short line');
    ['spaceAboutS', 'spaceMore'].forEach(k => ok(typeof I[l][k] === 'string' && I[l][k].length > 0, 'page string ' + l + '.' + k)); });
  ok(/Dawn 帳戶/.test(I.zh.spaceMore) && /analytics/.test(I.en.spaceMore) && !SIMPLIFIED.test(I.zh.spaceMore + I.zh.spaceLead + I.zh.spaceAboutS), 'T7: the moved privacy/account text is kept in full, 繁中 only');
}
// README.md is Traditional Chinese (the default a visitor sees), README.en.md English; both record the same status.
const readmes = ['README.md', 'README.en.md'].map(f => [f, fs.readFileSync(path.join(__dirname, f), 'utf8')]);
readmes.forEach(([f, t]) => {
  ok(!/No content cards are published yet/.test(t) && /拆解十問/.test(t), f + ' status matches the page');
  ok(/Space live|Space 已上線/.test(t) && /space\.js/.test(t) && !/next roadmap step: Space/.test(t), f + ' records the Space');
});

// --- roadmap step 3: the grilling record (GRILLING.md) ------------------------------------------
const grill = fs.existsSync(path.join(__dirname, 'GRILLING.md')) ? fs.readFileSync(path.join(__dirname, 'GRILLING.md'), 'utf8') : '';
ok(!!grill, 'GRILLING.md exists (ROADMAP says step 3 is done)');
const decisions = [...grill.matchAll(/^- \*\*(Q\d[a-z]) — [^*]+\*\* \*\*(AUTO|OPEN|SETTLED)\b[^*]*\*\*(.*)$/gm)];
const dLines = grill.split('\n').filter(x => /^- \*\*Q\d[a-z] — /.test(x));
ok(dLines.length > 0 && decisions.length === dLines.length, 'every GRILLING decision carries a state (AUTO / OPEN / SETTLED): ' + decisions.length + '/' + dLines.length);
ok(['Q1', 'Q2', 'Q3', 'Q4'].every(q => decisions.some(d => d[1].startsWith(q))), 'GRILLING answers all four questions of the order: depth, cross-religion scope, tone line, 繁中 register');
decisions.filter(d => d[2] === 'OPEN').forEach(d => ok(/Recommended:/.test(d[3]), 'OPEN ' + d[1] + ' states a recommendation'));
decisions.filter(d => d[2] === 'SETTLED').forEach(d => ok(/by the page/.test(d[3]) && /\(F\d+\)/.test(d[3]), 'SETTLED ' + d[1] + ' cites the page fact it rests on'));
['Q1a', 'Q2a', 'Q3a', 'Q4a'].forEach(q => ok(decisions.some(d => d[1] === q && d[2] === 'OPEN'), 'product / tone call ' + q + ' is parked OPEN for the founder, not AUTO'));
ok(/Step 4 = \*\*sources beyond the encyclopedia\*\*/.test(grill) && /^Sources beyond the encyclopedia/.test(I.en.road[3]) && /下一步$/.test(I.zh.road[3]), 'GRILLING step 4 == ROADMAP step 4 (sources beyond the encyclopedia), marked next');
ok(/done 2026-12-10/.test(I.en.road[2]) && /2026-12-10 完成/.test(I.zh.road[2]) && /GRILLING\.md/.test(I.en.road[2]), 'ROADMAP marks step 3 (grilling) done and names the record');
ok(/Step 3 \(2026-12-10\): grilling/.test(I.en.statusBody) && /第 3 步（2026-12-10）：grilling/.test(I.zh.statusBody), 'STATUS body records step 3');
ok(!/Grilling[^.]*is next and not yet done/.test(I.en.statusBody) && !/下一步係 grilling/.test(I.zh.statusBody), 'STATUS no longer calls grilling next');
readmes.forEach(([f, t]) => ok(/Grilling done|Grilling 已完成/.test(t) && /GRILLING\.md/.test(t), f + ' records the grilling'));

// --- live ---------------------------------------------------------------------
async function live() {
  const BASE = process.env.OPENBIBLE_BASE || 'https://openbible.dawnstudio.app';
  const md5 = b => crypto.createHash('md5').update(b).digest('hex');
  const get = async (u) => { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (openbible-test)' }, redirect: 'follow' }); return { status: r.status, body: Buffer.from(await r.arrayBuffer()) }; };
  for (const f of ['index.html', 'cards.js', 'space.js', 'site.webmanifest', 'icon-512.png', 'icon-maskable-512.png']) {
    const r = await get(BASE + '/' + (f === 'index.html' ? '' : f) + '?v=' + Date.now());
    const local = fs.readFileSync(path.join(__dirname, f));
    ok(r.status === 200, 'live ' + f + ' is 200');
    ok(md5(r.body) === md5(local), 'live ' + f + ' matches this checkout (md5 ' + md5(local) + ' vs ' + md5(r.body) + ')');
  }
  { const r = await get(SHARED_URL + '?v=' + Date.now()); ok(r.status === 200 && md5(r.body) === SHARED_MD5, 'live shared Dawn Space md5 ' + md5(r.body) + ' == pinned ' + SHARED_MD5); }
  for (const b of SP.BRIDGES) {
    const r = await get(b.url.split('#')[0]);
    ok(r.status === 200 && (!b.anchor || r.body.toString('utf8').includes('id="' + b.anchor + '"')), 'live bridge ' + b.id + ' resolves' + (b.anchor ? ' with #' + b.anchor : '') + ': ' + b.url);
  }
  const urls = new Set();
  C.CARDS.forEach(c => c.sources.forEach(s => urls.add(s.url)));
  for (const u of urls) { const r = await get(u); ok(r.status === 200, 'source resolves: ' + u + ' → ' + r.status); }
  const quotes = [];
  C.CARDS.forEach(c => c.points.forEach(p => { if (p.quote) quotes.push(p.quote); }));
  for (const q of quotes) {
    for (const [ver, lang] of [['KJV', 'en'], ['CUVMPT', 'zh']]) {
      const r = await get(C.bgUrl(q.refEn, ver));
      const m = r.body.toString('utf8').match(/<meta property="og:description" content="([^"]*)"/);
      const txt = m ? m[1].replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&quot;/g, '"').replace(/&amp;/g, '&') : '';
      ok(txt.endsWith(q[lang]), 'quotation verbatim: ' + q.refEn + ' ' + ver + (txt.endsWith(q[lang]) ? '' : ' — site has: ' + txt));
    }
  }
}

// --- behaviour (cards.js render, page script, analytics) — see test-units.js ---
const spaceE2E = require('./test-units.js')(ok, undefined, loadShared.src);

(async () => {
  await spaceE2E;
  if (process.argv.includes('--live')) await live();
  console.log((failed ? 'FAILED ' : 'ok ') + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
