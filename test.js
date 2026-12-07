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
const BANNED_EN = /\b(proves?|proven|debunk\w*|myth(?!\w)|fairy[- ]?tale|a lie|liars?|hoax|fraud|nonsense|obviously|truth is|praise (the lord|god)|hallelujah|amen|repent|be saved|you must believe|stupid|superstition)\b/i;
const BANNED_ZH = /(證明了|謊言|騙局|騙人|迷信|童話|胡說|愚蠢|顯然|事實上神|讚美主|哈利路亞|阿們|悔改吧|信主得救|你必須相信)/;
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
});
ok(C.legend('zh').split('class="lbl lbl-').length - 1 === 4, 'legend shows the four labels');
ok(C.render('en').includes('&lt;') === false, 'render escapes and data has nothing to escape');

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
ok(I.en.road.length === 3 && /Seed content pack/.test(I.en.road[0]), 'founding roadmap left intact');
ok(/function openFromHash/.test(page) && /searchParams\.set\("lang"/.test(page), 'URL = state: #q-<id> opens a card, ?lang= picks the language');
ok(page.includes('property="og:image"') && page.includes('rel="canonical"'), 'link media card and canonical still present');
const readme = fs.readFileSync(path.join(__dirname, 'README.md'), 'utf8');
ok(!/No content cards are published yet/.test(readme) && /拆解十問/.test(readme), 'README status matches the page');

// --- live ---------------------------------------------------------------------
async function live() {
  const BASE = 'https://openbible.dawnstudio.app';
  const md5 = b => crypto.createHash('md5').update(b).digest('hex');
  const get = async (u) => { const r = await fetch(u, { headers: { 'user-agent': 'Mozilla/5.0 (openbible-test)' }, redirect: 'follow' }); return { status: r.status, body: Buffer.from(await r.arrayBuffer()) }; };
  for (const f of ['index.html', 'cards.js']) {
    const r = await get(BASE + '/' + (f === 'index.html' ? '' : f) + '?v=' + Date.now());
    const local = fs.readFileSync(path.join(__dirname, f));
    ok(r.status === 200, 'live ' + f + ' is 200');
    ok(md5(r.body) === md5(local), 'live ' + f + ' matches this checkout (md5 ' + md5(local) + ' vs ' + md5(r.body) + ')');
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
require('./test-units.js')(ok);

(async () => {
  if (process.argv.includes('--live')) await live();
  console.log((failed ? 'FAILED ' : 'ok ') + passed + ' passed, ' + failed + ' failed');
  process.exit(failed ? 1 : 0);
})();
