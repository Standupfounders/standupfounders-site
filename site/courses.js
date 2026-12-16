/* Stand Up Founders: courses, modules and lessons. Progress stays in this browser. */
(function () {
  'use strict';
  /* O01 speed. This file runs first of the three scripts, before site.json is asked for.
     1) On #today and #journal, start the room's painting now (same files and sizes as living.js picture(), ART.today and ART.journal), so it no longer waits for all three scripts and site.json.
     2) On Today, Journal, Practice and lesson pages only (pages that never show the home painting), stop the hidden home painting.
        It comes back on any move to another page (home, About, an unknown address that shows home) and 6 s after the page has loaded,
        so opening home later is instant. (About draws the same picture, and unknown addresses show home.) */
  (function () {
    try {
      var h = location.hash || '#home';
      var art = { '#today': 'module-m-c16', '#journal': 'module-m-d9' }[h];
      if (art) {
        var l = document.createElement('link'); l.rel = 'preload'; l.as = 'image'; l.type = 'image/webp';
        l.setAttribute('imagesrcset', 'img/lite/sm/' + art + '.webp 800w, img/lite/' + art + '.webp 1200w'); l.setAttribute('imagesizes', '100vw'); l.setAttribute('fetchpriority', 'high');
        document.head.appendChild(l);
      }
      var strip = function (x) { return x === '#today' || x === '#journal' || x === '#practice' || /^#lesson-/.test(x); };
      if (strip(h)) {
        var fig = document.querySelector('section[data-view="home"] figure.paint'), so = fig && fig.querySelector('source'), im = fig && fig.querySelector('img');
        if (so && im) {
          var ss = so.getAttribute('srcset'), src = im.getAttribute('src');
          so.removeAttribute('srcset'); im.removeAttribute('src');
          var done = false, back = function () { if (done) return; done = true; window.removeEventListener('hashchange', onHash); so.setAttribute('srcset', ss); im.setAttribute('src', src); };
          var onHash = function () { if (!strip(location.hash || '#home')) back(); };
          window.addEventListener('hashchange', onHash);
          window.addEventListener('load', function () { setTimeout(back, 6000); });
        }
      }
    } catch (e) {}
  })();
  /* Pictures load only when they come near the screen. Pictures in a view that is not shown (display:none) never intersect,
     so they never load until that view opens. Without IntersectionObserver they load at once, as before. */
  var suIO = ('IntersectionObserver' in window) ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { suIO.unobserve(e.target); suLoadImg(e.target, e.target.getAttribute('data-su-src')); } });
  }, { rootMargin: '1200px 0px' }) : null;
  function suLoadImg(im, src) {   /* lighter copy first (img/lite/<name>.webp), the original if it is missing */
    im.removeAttribute('data-su-src');
    var m = /^img\/([a-z0-9-]+)\.jpg$/i.exec(src || '');
    if (m) { im.onerror = function () { im.onerror = null; im.src = src; }; im.src = 'img/lite/' + m[1] + '.webp'; } else im.src = src;
  }
  window.suSetImg = function (im, src) {
    if (!suIO) return suLoadImg(im, src);
    im.setAttribute('data-su-src', src || ''); suIO.observe(im);
  };
  /* U06: every request gives up after SU_WAIT ms with no progress (no answer, or no new bytes while the body arrives), so a stalled
     network ends in a calm message with a Try again button instead of "Loading..." forever. A slow but moving download is not cut off.
     This only reads files; nothing here touches localStorage or sessionStorage. */
  var SU_WAIT = 12000;
  function suGet(url, opt) {   // -> Promise<ArrayBuffer>; err.suTimeout / err.suOffline / err.suStatus tell the message what went wrong
    return new Promise(function (res, rej) {
      var ac = typeof AbortController === 'function' ? new AbortController() : null, t = null, over = false;
      function fail(e) { if (over) return; over = true; clearTimeout(t); if (!e || typeof e !== 'object') e = new Error(String(e)); if (!e.suTimeout && !e.suStatus && navigator.onLine === false) e.suOffline = true; rej(e); }
      function arm() { clearTimeout(t); t = setTimeout(function () { var e = new Error(url + ' timed out'); e.suTimeout = true; fail(e); try { if (ac) ac.abort(); } catch (x) {} }, SU_WAIT); }
      var o = {}; if (opt) for (var k in opt) if (Object.prototype.hasOwnProperty.call(opt, k)) o[k] = opt[k]; if (ac) o.signal = ac.signal;
      arm();
      fetch(url, o).then(function (r) {
        if (!r.ok) { var e = new Error(url + ' ' + r.status); e.suStatus = r.status; throw e; }
        if (over) return null; arm();
        if (!(r.body && typeof r.body.getReader === 'function')) return r.arrayBuffer();
        var rd = r.body.getReader(), parts = [], n = 0;
        return (function pump() {
          return rd.read().then(function (x) {
            if (over) { try { rd.cancel(); } catch (y) {} return null; }
            if (x.done) { var u = new Uint8Array(n), at = 0; parts.forEach(function (p) { u.set(p, at); at += p.byteLength; }); return u.buffer; }
            arm(); parts.push(x.value); n += x.value.byteLength; return pump();
          });
        })();
      }).then(function (buf) { if (over) return; over = true; clearTimeout(t); res(buf); }, fail);
    });
  }
  window.suFetchBytes = suGet;
  /* One fetch per JSON file, shared by every script that asks for it (the course files were fetched twice). A failed or timed-out fetch is forgotten, so Try again asks again. */
  var suJSONCache = {};
  window.suFetchJSON = function (url) {
    if (!suJSONCache[url]) { suJSONCache[url] = suGet(url).then(function (b) { return new TextDecoder('utf-8').decode(b); }); suJSONCache[url].catch(function () { delete suJSONCache[url]; }); }
    return suJSONCache[url].then(function (t) { return JSON.parse(t); });
  };
  /* U06: the words for a failed load. what = 'This lesson', 'The courses'... It always says saved work is safe, because it is: a failed load never writes storage. */
  window.suFailWords = function (e, what) {
    var w = what || 'This page', lw = w.charAt(0).toLowerCase() + w.slice(1);
    var why = (e && e.suOffline) || navigator.onLine === false ? 'You seem to be offline, so ' + lw + ' could not load.'
      : e && e.suTimeout ? w + ' is taking too long to load. The connection may be slow.'
      : e && e.suStatus === 404 ? w + ' could not be found.'
      : w + ' did not load. The connection may have dropped.';
    return why + ' Nothing you saved is lost.';
  };
  /* U06: a loading line that turns into a calm message with a real Try again button. One live region (role=status) from start to end,
     so a screen reader hears the slow-network line, the failure and each retry. opts: loading, what, run() -> Promise, done(data, retried),
     words(e), failed (an error: start in the failed state without a first request), cls / pCls / btnCls (all optional).
     If the box has left the page when the answer comes, nothing happens.
     Focus: a failure on first load does not move focus (the message is announced); after Try again, focus stays on the button while it works,
     a second failure keeps it there, and a success hands focus to done(..., true). */
  window.suLoader = function (opts) {
    var box = document.createElement('div'); box.className = 'su-load' + (opts.cls ? ' ' + opts.cls : ''); box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite');
    var p = document.createElement('p'); p.className = opts.pCls == null ? 'muted' : opts.pCls; box.appendChild(p);
    var b = null, slow = null, tries = 0, busy = false;
    function go(fromBtn) {
      tries++; busy = true;
      p.textContent = tries > 1 ? 'Trying again…' : opts.loading;
      if (b) { b.textContent = 'Trying again…'; b.setAttribute('aria-disabled', 'true'); }
      clearTimeout(slow); slow = setTimeout(function () { if (busy && box.isConnected) p.textContent = 'Still loading. The connection seems slow.'; }, 5000);
      Promise.resolve().then(opts.run).then(function (d) {
        busy = false; clearTimeout(slow); if (!box.isConnected) return;
        opts.done(d, fromBtn);
      }, function (e) { busy = false; clearTimeout(slow); if (box.isConnected) failed(e, fromBtn); });
    }
    function failed(e, fromBtn) {
      box.classList.add('su-failed');
      p.textContent = (tries > 1 ? 'Still not loading. ' : '') + (opts.words ? opts.words(e) : window.suFailWords(e, opts.what));
      if (!b) { b = document.createElement('button'); b.type = 'button'; b.className = opts.btnCls || 'btn ghost su-retry'; b.addEventListener('click', function () { if (!busy) go(true); }); box.appendChild(b); }
      b.textContent = 'Try again'; b.removeAttribute('aria-disabled');
      if (fromBtn) { try { b.focus(); } catch (x) {} }
    }
    if (opts.failed) { tries = 1; failed(opts.failed, false); } else go(false);
    return box;
  };
  var META = function (n) { var m = document.querySelector('meta[name="' + n + '"]'); return m ? m.getAttribute('content') : ''; };
  var SET = META('su-data-set') || 'placeholder';
  var PUB = META('su-public') === '1';
  var MODE = META('su-mode') || 'public';
  var BASE = 'data/' + SET + '/';
  var KEY = 'stepup.v1.courses';
  var courses = [], lessons = {}, root = null, ready = null, current = 'courses', forceFk = null;
  var showing = false;   // v5: true only while the courses view is the one on screen; set by show(), cleared by leave()

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function link(href, text, cls) { var a = el('a', cls, text); a.href = href; return a; }
  function touchDay() {
    S.days = S.days || {}; S.days[todayISO()] = 1;
    var ks = Object.keys(S.days); if (ks.length > 400) { ks.sort(); ks.slice(0, ks.length - 400).forEach(function (k) { delete S.days[k]; }); }
  }
  function streakNow() {
    var days = S.days || {}, d = parseISO(todayISO()), n = 0;
    function key(x) { return x.getFullYear() + '-' + ('0' + (x.getMonth() + 1)).slice(-2) + '-' + ('0' + x.getDate()).slice(-2); }
    if (!days[key(d)]) d = addDays(d, -1);
    while (days[key(d)]) { n++; d = addDays(d, -1); }
    return n;
  }
  function videoKey(src) { var m = /standup-(video\d|v\d+)-/.exec(src || ''); return m ? m[1] : null; }
  function isWatched(key) { return !!(key && S.watched && S.watched[key]); }
  function markWatched(key) { if (!key) return; S.watched = S.watched || {}; if (S.watched[key]) return; S.watched[key] = 1; save(); window.dispatchEvent(new Event('su-progress')); }
  function watchTrack(vid, key, onDone) {
    var seen = {}, count = 0, last = null;
    function chk() {
      var cur = vid.currentTime, dur = vid.duration;
      if (!(dur > 0)) return;
      if (!vid.paused && !vid.seeking && last !== null && cur >= last && cur - last < 1.5) { var sec = Math.floor(cur); if (!seen[sec]) { seen[sec] = 1; count++; } }
      last = cur;
      if (count >= 0.9 * Math.floor(dur)) { markWatched(key); if (onDone) onDone(); }
    }
    vid.addEventListener('timeupdate', chk);
    vid.addEventListener('seeked', function () { last = vid.currentTime; });
  }
  function pct(d, n) { var p = Math.round(100 * d / Math.max(1, n)); return (d > 0 && p < 2 ? 2 : p) + '%'; }
  function copyLink(url) {
    function fallback() { var ta = document.createElement('textarea'); ta.value = url; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(ta); ta.select(); var ok = false; try { ok = document.execCommand('copy'); } catch (e) {} document.body.removeChild(ta); toast(ok ? 'Link copied.' : 'Copy this link: ' + url); }
    try { if (navigator.clipboard && navigator.clipboard.writeText) { navigator.clipboard.writeText(url).then(function () { toast('Link copied.'); }, fallback); return; } } catch (e) {}
    fallback();
  }
  function btn(text, cls, fn) { var b = el('button', 'btn ' + (cls || ''), text); b.type = 'button'; b.addEventListener('click', fn); return b; }
  function getData(p) {
    if (window.SU_EMBED && window.SU_EMBED[BASE + p]) return Promise.resolve(JSON.parse(JSON.stringify(window.SU_EMBED[BASE + p])));
    return window.suFetchJSON(BASE + p);
  }
  function toast(m) { var t = document.getElementById('toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('on'); }, 2800); }

  /* ---------- state, browser only ---------- */
  // Quick-check choices are shown in a shuffled order. The radio value stays the ORIGINAL index, so scoring (value === q.answer),
  // saved progress (S.check holds only score and count) and the lesson data are unchanged. The order is fixed for this page load
  // (so a re-render does not move choices under the reader) and differs between loads. Choices like "Neither" or "All of it" stay last.
  var QUIZ_SALT = Math.floor(Math.random() * 4294967296);
  function quizOrder(lid, qi, choices) {
    var idx = choices.map(function (_, i) { return i; });
    var pin = /^(neither|none|none of the above|all of it|all of the above|both|both of the above)\.?$/i;
    var pinned = idx.filter(function (i) { return pin.test(String(choices[i]).trim()); });
    var free = idx.filter(function (i) { return pinned.indexOf(i) < 0; });
    var h = QUIZ_SALT; for (var k = 0; k < lid.length; k++) h = (Math.imul(h ^ lid.charCodeAt(k), 2654435761) + qi) >>> 0;
    function rnd() { h = (h + 0x6D2B79F5) >>> 0; var t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    for (var i = free.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)); var tmp = free[i]; free[i] = free[j]; free[j] = tmp; }
    return free.concat(pinned);
  }
  function fresh() { return { schema: 1, start: null, items: {}, ex: {}, check: {}, lc: {}, last: null, watched: {}, days: {} }; }
  function load() { try { var r = JSON.parse(localStorage.getItem(KEY) || 'null'); if (r && r.schema === 1) { r.watched = (r.watched && typeof r.watched === 'object') ? r.watched : {}; r.days = (r.days && typeof r.days === 'object') ? r.days : {}; return r; } } catch (e) {} return fresh(); }
  var S = load();
  var storageOK = (function () { try { localStorage.setItem('su.t', '1'); localStorage.removeItem('su.t'); return true; } catch (e) { return false; } })();
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }
  var EKEY = 'stepup.v2.engage';   // daily goal, daily lesson counts, badge dates (app.js)
  var APPKEY = 'stepup.v1.progress';   // the class-page progress key used by app.js

  /* ---------- "Your business plan" (preview v4) ----------
     One short page of prompts at the end of each course, applied to the student's own business.
     Answers live under their own key (stepup.v3.plan = { v: 1, a: { "<slug>:<promptId>": "text" } }),
     separate from stepup.v1.courses and stepup.v2.engage. Prompt texts are fixed; do not reword. */
  var PKEY = 'stepup.v3.plan', PLAN_MAX = 1200;
  var LKEY = 'standup.v1.loop';   // North Star: Reality Loop records (living.js). Exported, imported through SULoop.clean, deleted with everything else.
  var CKEY = 'standup.v1.context';   // I02: what the Lens may use (living.js). Exported; imported through SULoop.cleanCtx with every item back to not included; deleted with everything else.
  var PLAN = [
    { slug: 'book-1', title: 'Your starting point and your risk', prompts: [
      { id: 'p1', q: 'Name one moment in your life that shapes how you take risk. How does it show up in the business you want to build?', from: ['m-a1'], ex: 'The owner watched a relative\'s shop close after one big expansion nobody had tested. Now every big idea gets tried small first.' },
      { id: 'p2', q: 'What problem does your business fix, and for whom?', from: ['m-a3'], ex: 'People nearby want fresh bread before work, but the closest bakery opens at 9 and sells mostly pre-packed loaves.' },
      { id: 'p3', q: 'What is the biggest risk you are taking? What evidence would turn it from a bold bet into a calculated one?', from: ['m-a8'], ex: 'Risk: signing a lease for a bigger kitchen. Evidence first: 30 neighbors pre-ordering a month of weekly bread boxes before signing anything.' },
      { id: 'p4', q: 'Where is your line: your risk tolerance or your mission? If this fails, what will you write down so the failure becomes tuition?', from: ['m-a9'], ex: 'The line is the mission: stay a neighborhood bakery and never chase supermarket deals. If the bigger kitchen fails, write down what the pre-orders and the first three months of sales showed, and what to test smaller next time. That note is the tuition.' }] },
    { slug: 'book-2', title: 'Your conviction and your line', builds: [{ k: 'book-1:p2', label: 'Part 1, the problem you fix' }, { k: 'book-1:p3', label: 'Part 1, the biggest risk you named' }], prompts: [
      { id: 'p1', q: 'Write a first draft of your mission statement.', from: ['m-b14'], ex: 'Corner Loaf bakes fresh bread every morning so neighbors start their day with something made nearby.' },
      { id: 'p2', q: 'What is your conviction about this business, and what evidence separates it from fantasy?', from: ['m-b3', 'm-b6'], ex: 'Conviction: people will pay a little more for bread baked that morning. Evidence: ask 20 customers, work out the cost of each loaf, and compare prices with the shops nearby.' },
      { id: 'p3', q: 'What would smart money look like for you, and what money would you turn down?', from: ['m-b2b'], ex: 'Smart money: a local flour supplier who offers credit and introduces other cafes. Turned down: a lender who wants a say in the recipes and the menu.' },
      { id: 'p4', q: 'Who will you hold accountable this month, and how? What are your top three priorities, and what will you say no to?', from: ['m-b9', 'm-b11'], ex: 'The owner will hold the second baker, and themselves, to this month\'s goals, checked together every Friday after closing. Top three: open at 6 every day, reach 30 bread-box pre-orders, train the second baker. Say no to: a catering order that would break the morning routine.' }] },
    { slug: 'book-3', title: 'Your core habit', builds: [{ k: 'book-2:p1', label: 'Part 2, your mission' }], prompts: [
      { id: 'p1', q: 'Which one daily habit does your business need most? Describe the process, not just the goal.', from: ['m-c1'], ex: 'A 15-minute close-down each evening: check tomorrow\'s orders, set out the ingredients, and note what sold out.' },
      { id: 'p2', q: 'What cue will start it, and which habit you already do will you stack it on?', from: ['m-c2'], ex: 'Cue: turning the sign from Open to Closed. Stack it on a habit already done every night: counting the till.' },
      { id: 'p3', q: 'Who will watch, and what will it cost you if you skip it?', from: ['m-c13'], ex: 'The business partner reads the close-down sheet each morning. If it is skipped, the owner buys the team\'s coffee that day.' },
      { id: 'p4', q: 'Finish this sentence: I am the kind of founder who ...', from: ['m-c11'], ex: 'I am the kind of founder who gets ready the night before.' }] },
    { slug: 'book-4', title: 'How people see you', builds: [{ k: 'book-1:p2', label: 'Part 1, the problem you fix' }, { k: 'book-3:p4', label: 'Part 3, the kind of founder you are becoming' }], prompts: [
      { id: 'p1', q: 'Who do you serve, and what narrow niche do you want to be known for?', from: ['m-d1'], ex: 'Working neighbors within a ten-minute walk, known for sourdough that is fresh before 7 a.m.' },
      { id: 'p2', q: 'People form an image of you before they meet you. What three words do you want that image to hold?', from: ['m-d4', 'm-d5'], ex: 'Warm, reliable, local.' },
      { id: 'p3', q: 'What moment in your business would make a customer want to refer you to someone else?', from: ['m-d6'], ex: 'A regular\'s order is ready and labeled with their name before they walk in.' },
      { id: 'p4', q: 'What is one asset (a guide, a page, a recorded talk) that could educate people without you in the room?', from: ['m-d14'], ex: 'A one-page guide, \'How to keep sourdough fresh for a week\', kept at the counter and on the shop\'s page.' }] },
    { slug: 'book-5', title: 'Your toughest deal', builds: [{ k: 'book-1:p3', label: 'Part 1, the biggest risk you named' }, { k: 'book-2:p1', label: 'Part 2, your mission' }], prompts: [
      { id: 'p1', q: 'Think of the toughest deal ahead of you: a customer, a supplier, a partner or an investor. What is your real aim before any offer arrives?', from: ['m-e3'], ex: 'A cafe down the road wants 40 loaves a day at a low price. The real aim: steady weekly orders that do not squeeze the shop\'s own customers, not the biggest order.' },
      { id: 'p2', q: 'What will you prepare that the other side will not, and which of your assumptions do you need to check?', from: ['m-e5'], ex: 'Prepare the real cost per loaf, the oven\'s daily limit, and what the cafe pays now. Assumption to check: that the cafe wants one supplier.' },
      { id: 'p3', q: 'When the talk gets tense, how will you slow down and name what the other person is feeling?', from: ['m-e1', 'm-e2'], ex: 'Pause before replying, repeat their last words back, then say: It sounds like you are worried about cost.' },
      { id: 'p4', q: 'Which of your values will you not trade, even for a good offer?', from: ['m-e9'], ex: 'Will not trade: baking fresh every morning, and never selling day-old bread as fresh.' }] },
    { slug: 'book-6', title: 'Your state and your anchors', builds: [{ k: 'book-1:p3', label: 'Part 1, the biggest risk you named' }, { k: 'book-3:p1', label: 'Part 3, your core habit' }], prompts: [
      { id: 'p1', q: 'Which state do you need on a hard business day (calm, confident, focused)? Describe it.', from: ['m-f1', 'm-f7'], ex: 'Calm and focused at 5 a.m. when the first batch is running late: slow breaths, one task at a time, a low and even voice with the team.' },
      { id: 'p2', q: 'Which cue (a word, an object, a place, a gesture) will you attach to that feeling as an anchor?', from: ['m-f3'], ex: 'The word steady, said while pressing thumb and finger together, practiced on quiet mornings first to see whether it helps.' },
      { id: 'p3', q: 'Name one thing in your business you cannot control. What response will you choose?', from: ['m-f4'], ex: 'A supplier\'s delivery arrives late. Response: switch to the backup recipe and tell customers plainly.' },
      { id: 'p4', q: 'Which words do you want to repeat to yourself and your team until you believe them?', from: ['m-f5'], ex: 'We fix it today. Small steps, every morning.' }] },
    { slug: 'book-7', title: 'Your value', builds: [{ k: 'book-4:p1', label: 'Part 4, who you serve and your niche' }, { k: 'book-2:p1', label: 'Part 2, your mission' }], prompts: [
      { id: 'p1', q: 'In one sentence, what value does your business create, and for whom?', from: ['m-g1'], ex: 'Corner Loaf gives neighbors fresh bread and a friendly start to the day, so they do not have to hunt for it.' },
      { id: 'p2', q: 'How will you make that value recognized? What can people see that proves it?', from: ['m-g1'], ex: 'Bake times posted at the counter, a handwritten \'baked at 5:40\' tag on each loaf, and a customer comment board.' },
      { id: 'p3', q: 'How will you capture it: what will you ask to be paid, and what will you refuse, even for security?', from: ['m-g1'], ex: 'Ask a price that covers ingredients, wages, rent and fair pay for the owner. Refuse to drop below it, even for a guaranteed contract that would keep the ovens busy.' },
      { id: 'p4', q: 'On what day each month will you write down what you contributed?', from: ['m-g1'], ex: 'The first Monday of each month: write down what was baked, which new regulars came, and what was learned.' }] },
    { slug: 'book-8', title: 'Your brand on one page', builds: [{ k: 'book-1:p2', label: 'Part 1, the problem you fix' }, { k: 'book-2:p1', label: 'Part 2, your mission' }, { k: 'book-4:p2', label: 'Part 4, the three words you want people to see' }, { k: 'book-7:p1', label: 'Part 7, the value you create' }], prompts: [
      { id: 'p1', q: 'What does your business represent? What purpose would remain if your profession disappeared?', from: ['m-h1'], ex: 'Corner Loaf stands for care for the neighborhood. If baking disappeared, the purpose would remain: giving people a good start to the day.' },
      { id: 'p2', q: 'Where is your business going? Write the direction in one sentence: the problem you fix and what no one else can truthfully claim.', from: ['m-h1'], ex: 'Corner Loaf is becoming the street\'s trusted morning stop for people who need fresh bread before work, and it is the only bakery on the street with loaves out of the oven before 7.' },
      { id: 'p3', q: 'What will you do again and again so that people see your values, not just hear them?', from: ['m-h1'], ex: 'Open on time, bake fresh every day, and remember the regulars\' names.' },
      { id: 'p4', q: 'In one sentence, describe the voice you want people to remember: its pace, its pauses, its tone.', from: ['m-h1'], ex: 'Unhurried and warm: a slow, friendly pace, a short pause before answering, and plain words.' }] }
  ];
  var PLAN_KEYS = {}; PLAN.forEach(function (p) { p.prompts.forEach(function (q) { PLAN_KEYS[p.slug + ':' + q.id] = 1; }); });
  function planFresh() { return { v: 1, a: {} }; }
  // strict cleaner, used on load and on import: known keys only, strings only, capped length, empty answers dropped
  function planClean(o) {
    var c = planFresh(); if (!o || typeof o !== 'object' || o.v !== 1 || !o.a || typeof o.a !== 'object' || Array.isArray(o.a)) return c;
    Object.keys(o.a).forEach(function (k) { var v = o.a[k]; if (PLAN_KEYS.hasOwnProperty(k) && typeof v === 'string' && v.trim()) c.a[k] = v.slice(0, PLAN_MAX); });
    return c;
  }
  function planLoad() { try { return planClean(JSON.parse(localStorage.getItem(PKEY) || 'null')); } catch (e) { return planFresh(); } }
  var P = planLoad();
  function planSave() { try { localStorage.setItem(PKEY, JSON.stringify(P)); return true; } catch (e) { return false; } }
  function planGet(slug, id) { return P.a[slug + ':' + id] || ''; }
  function planPart(slug) { for (var x = 0; x < PLAN.length; x++) if (PLAN[x].slug === slug) return PLAN[x]; return null; }
  function planAnswered(part) { return part.prompts.filter(function (q) { return !!planGet(part.slug, q.id).trim(); }).length; }
  function planStarted() { return PLAN.filter(function (p) { return planAnswered(p) > 0; }).length; }
  // v5: "Your plan on one page" (#plan): one key answer per part, keys are "<slug>:<promptId>"
  var PLAN_ONEPAGE = [
    { k: 'book-1:p2', label: 'The problem you fix' },
    { k: 'book-2:p1', label: 'Your mission' },
    { k: 'book-3:p1', label: 'Your core habit' },
    { k: 'book-4:p2', label: 'How you want to be seen (three words)' },
    { k: 'book-5:p1', label: 'Your real aim in a tough deal' },
    { k: 'book-6:p1', label: 'The state you need on a hard day' },
    { k: 'book-7:p1', label: 'The value you create' },
    { k: 'book-8:p4', label: 'Your voice' }
  ];
  // v5: shorten a saved answer to about n characters (cut at a word break when one is close), with an ellipsis
  function planShort(t, n) {
    t = String(t || '').trim(); if (t.length <= n) return t;
    var c = t.slice(0, n), sp = c.lastIndexOf(' '); if (sp > n - 40) c = c.slice(0, sp);
    c = c.replace(/[\uD800-\uDBFF]$/, '');
    return c.replace(/[\s.,;:]+$/, '') + '…';
  }
  // Public site: an item is READY when it has a lesson file (or a video). Others show as "Coming soon", greyed, not clickable.
  // Items with no lesson file show "Coming soon" when unbuilt. Level checks and workshops have content but no lesson file;
  // set SOON_INTERACTIVE = false to show them as ready again (one-line switch).
  var SOON_INTERACTIVE = false;
  function isReady(i) { if (!PUB) return true; if (i.lesson || i.video || i.video_soon) return true; if (!SOON_INTERACTIVE && (i.kind === 'level_check' || i.kind === 'workshop')) return true; return false; }
  function readyItems(m) { return m.items.filter(isReady); }
  function seq(c) { var a = []; c.modules.forEach(function (m) { m.items.forEach(function (i) { if (isReady(i)) a.push({ m: m, i: i }); }); }); return a; }
  function soonCount(c) { var n = 0; c.modules.forEach(function (m) { m.items.forEach(function (i) { if (!isReady(i)) n++; }); }); return n; }
  function around(c, i) { var s = seq(c), k = -1; for (var x = 0; x < s.length; x++) if (s[x].i === i) { k = x; break; } return { prev: s[k - 1] || null, next: s[k + 1] || null }; }
  function courseCounts(c) { var n = 0, d = 0, k = 0; seq(c).forEach(function (x) { n++; var st = state(x.i); if (st === 'done') d++; else if (st === 'skipped') k++; }); return { n: n, done: d, skipped: k, left: n - d - k }; }
  function firstOpen(c) { var s = seq(c); for (var x = 0; x < s.length; x++) { var st = state(s[x].i); if (st !== 'done' && st !== 'skipped') return s[x]; } return s[0] || null; }
  // same Continue rule as app.js targetIn(): the last-opened item in this course if it is not done, else the next not-done item after it, else the first not-done item
  function contIn(c) { var s = seq(c), at = -1; function open(x) { var st = state(x.i); return st !== 'done' && st !== 'skipped'; } if (S.last && S.last.course === c.slug) for (var k = 0; k < s.length; k++) if (s[k].i.id === S.last.item) { at = k; break; } if (at >= 0 && open(s[at])) return s[at]; for (var j = at + 1; j < s.length; j++) if (open(s[j])) return s[j]; return firstOpen(c); }
  function lessonItems(c) { return seq(c).filter(function (x) { return x.i.lesson; }); }
  function saveNote() { var p = el('p', 'muted small', storageOK ? 'Your progress is saved on this device, in this browser. Nothing is sent anywhere.' : 'Your browser is blocking storage, so your progress, notes and answers will not be kept when you close this page.'); if (!storageOK) p.className = 'note'; return p; }
  function stepTick(id, on) {   // keeps the lesson stepper ticks live without a redraw
    var a = root && root.querySelector('.stepper a[data-jump="' + id + '"]'); if (!a) return;
    var li = a.parentNode, n = Array.prototype.indexOf.call(li.parentNode.children, li) + 1, lab = a.querySelector('.stept b');
    li.className = on ? 'ok' : ''; a.querySelector('.stepn').textContent = on ? '\u2713' : String(n);
    if (on && lab) a.setAttribute('aria-label', lab.textContent + ', done'); else a.removeAttribute('aria-label');
  }
  function exportProgress() {
    var o = { app: 'Stand Up Founders', exported: new Date().toISOString(), data: {} };
    [KEY, EKEY, PKEY, LKEY, CKEY].forEach(function (k) { try { var v = localStorage.getItem(k); if (v) o.data[k] = JSON.parse(v); } catch (e) {} });
    var blob = new Blob([JSON.stringify(o, null, 1)], { type: 'application/json' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = 'stand-up-progress.json'; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  function importProgress(file, msg) {
    var r = new FileReader();
    r.onload = function () {
      try {
        var o = JSON.parse(r.result); if (!o || o.app !== 'Stand Up Founders' || !o.data) throw new Error('not a Stand Up progress file');
        // I05: refuse a file that holds keys or values a Stand Up export never writes, instead of importing it with those parts dropped. Nothing is changed when refused.
        (function () {
          var FILE_MAX = 20000000, TEXT_MAX = 100000;
          if (String(r.result).length > FILE_MAX) throw new Error('the file is too large to be a Stand Up progress file');
          function own(x, k) { return Object.prototype.hasOwnProperty.call(x, k); }
          function scan(x, depth) {
            if (depth > 12) throw new Error('the file is nested too deeply');
            if (typeof x === 'string') { if (x.length > TEXT_MAX) throw new Error('the file holds a text longer than 100,000 characters');
              return; }
            if (!x || typeof x !== 'object') return;
            if (own(x, '__proto__') || own(x, 'constructor') || own(x, 'prototype')) throw new Error('the file holds a key a Stand Up progress file never has');
            (Array.isArray(x) ? x : Object.keys(x).map(function (k) { return x[k]; })).forEach(function (v) { scan(v, depth + 1); });
          }
          scan(o, 0);
          if (typeof o.data !== 'object' || Array.isArray(o.data)) throw new Error('not a Stand Up progress file');
          var isObj = function (v) { return !!v && typeof v === 'object' && !Array.isArray(v); };
          var idOk = /^[A-Za-z0-9_-]+$/;
          var cd = o.data[KEY];
          if (cd !== undefined) {
            if (!isObj(cd)) throw new Error('the course progress in the file has the wrong shape');
            ['items', 'ex', 'check', 'lc', 'watched', 'days'].forEach(function (f) { if (cd[f] !== undefined && !isObj(cd[f])) throw new Error('the course progress in the file has the wrong shape (' + f + ')'); });
            if (isObj(cd.items)) Object.keys(cd.items).forEach(function (id) { if (typeof cd.items[id] !== 'string') throw new Error('a lesson state in the file is not text'); });
            if (isObj(cd.ex)) Object.keys(cd.ex).forEach(function (id) { if (typeof cd.ex[id] !== 'string') throw new Error('an exercise answer in the file is not text'); });
            if (isObj(cd.lc)) Object.keys(cd.lc).forEach(function (id) { if (!isObj(cd.lc[id])) throw new Error('a saved place in the file has the wrong shape'); });
            if (cd.last !== undefined && cd.last !== null && !isObj(cd.last)) throw new Error('the last lesson in the file has the wrong shape');
            if (cd.start !== undefined && cd.start !== null && typeof cd.start !== 'string') throw new Error('the start date in the file is not text');
          }
          var ed = o.data[EKEY];
          if (ed !== undefined) {
            if (!isObj(ed)) throw new Error('the daily goal and badges in the file have the wrong shape');
            ['daily', 'badges', 'seen'].forEach(function (f) { if (ed[f] !== undefined && !isObj(ed[f])) throw new Error('the daily goal and badges in the file have the wrong shape (' + f + ')'); });
          }
          var pd2 = o.data[PKEY];
          if (pd2 !== undefined && !isObj(pd2)) throw new Error('the business plan answers in the file have the wrong shape');
          var ld2 = o.data[LKEY];
          if (ld2 !== undefined) {
            if (!isObj(ld2)) throw new Error('the Journal in the file has the wrong shape');
            ['records', 'trash'].forEach(function (f) { if (ld2[f] !== undefined && !Array.isArray(ld2[f])) throw new Error('the Journal in the file has the wrong shape (' + f + ')'); });
          }
          var xd = o.data[CKEY];
          if (xd !== undefined && !isObj(xd)) throw new Error('the Lens choices in the file have the wrong shape');
        })();
        // fix round 1: a file is accepted if it holds at least one known key (courses progress, engage, plan).
        // Everything is checked first, so a refused file changes nothing. A key that is absent (or fails its check) is kept as it is in this browser.
        var cd = o.data[KEY], hasC = !!(cd && cd.schema === 1 && typeof cd === 'object');
        var e = o.data[EKEY], hasE = !!(e && typeof e === 'object' && e.v === 1);
        var pd = o.data[PKEY], pj = ''; try { pj = pd ? JSON.stringify(pd) : ''; } catch (x) { pj = ''; }
        // fix round 2: the plan key counts only if planClean() leaves at least one valid answer (empty a, unknown keys, __proto__ do not count)
        var pc = (pd && typeof pd === 'object' && pj && pj.length < 200000) ? planClean(pd) : planFresh();
        var hasP = Object.keys(pc.a).length > 0;
        var ld = o.data[LKEY], lc = (ld && window.SULoop && window.SULoop.clean) ? window.SULoop.clean(ld) : null;
        var hasL = !!(lc && (lc.records.length || lc.trash.length));
        var cxd = o.data[CKEY], cxc = (hasL && cxd && window.SULoop && window.SULoop.cleanCtx) ? window.SULoop.cleanCtx(cxd, true) : null;   // I02: an import never puts anything in the Lens context; the student includes it again
        if (!hasC && !hasE && !hasP && !hasL) throw new Error('nothing to import in that file');
        // fix round 2: collect every value first, then write them all in one try block (below)
        var cVal = null, eVal = null;
        [KEY].forEach(function (k) {   // only the courses key is imported; the old class-page key is ignored
          var d = o.data[k]; if (!d || d.schema !== 1 || typeof d !== 'object') return;
          if (k === KEY) {   // keep only plain data of the right shape; links must be in-page routes
            var okRoute = /^#[a-z0-9-]+$/;
            var clean = fresh();
            if (typeof d.start === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.start)) clean.start = d.start;
            ['items', 'ex', 'check', 'lc'].forEach(function (f) { if (d[f] && typeof d[f] === 'object' && !Array.isArray(d[f])) clean[f] = d[f]; });
            Object.keys(clean.items).forEach(function (id) { if (['open', 'done', 'skipped'].indexOf(clean.items[id]) < 0 || !/^[A-Za-z0-9_-]+$/.test(id)) delete clean.items[id]; });
            Object.keys(clean.ex).forEach(function (id) { if (typeof clean.ex[id] !== 'string' || !/^[A-Za-z0-9_-]+$/.test(id)) delete clean.ex[id]; });
            Object.keys(clean.lc).forEach(function (id) { var v = clean.lc[id]; if (!v || typeof v.text !== 'string' || typeof v.href !== 'string' || !okRoute.test(v.href)) delete clean.lc[id]; });
            if (d.last && typeof d.last === 'object' && okRoute.test('#lesson-' + String(d.last.course) + '-' + String(d.last.module) + '-' + String(d.last.item))) clean.last = { course: String(d.last.course), module: String(d.last.module), item: String(d.last.item), ts: +d.last.ts || 0 };
            clean.watched = {}; if (d.watched && typeof d.watched === 'object') Object.keys(d.watched).forEach(function (k) { if (/^(video\d|v\d+)$/.test(k) && d.watched[k]) clean.watched[k] = 1; });
            clean.days = {}; if (d.days && typeof d.days === 'object') Object.keys(d.days).slice(0, 800).forEach(function (k) { if (/^\d{4}-\d{2}-\d{2}$/.test(k) && d.days[k]) clean.days[k] = 1; });
            d = clean;
          }
          cVal = JSON.stringify(d);
        });
        var n = cVal !== null ? 1 : 0, eRep = false;
        if (hasE) {   // engagement data: goal, per-day lesson counts, badge dates
          eRep = true; var ce = { v: 1, goal: [1, 2, 3].indexOf(e.goal) >= 0 ? e.goal : 1, daily: {}, badges: {}, seen: {}, init: true }, okD = /^\d{4}-\d{2}-\d{2}$/;
          if (e.daily && typeof e.daily === 'object') Object.keys(e.daily).slice(-120).forEach(function (k) { var v = +e.daily[k]; if (okD.test(k) && v > 0 && v < 1000) ce.daily[k] = Math.floor(v); });
          if (e.badges && typeof e.badges === 'object') ['first-lesson', 'first-module', 'first-course', 'streak-7', 'lessons-25', 'lessons-100', 'plan-builder'].forEach(function (k) { if (okD.test(String(e.badges[k]))) ce.badges[k] = String(e.badges[k]); });
          eVal = JSON.stringify(ce);
        } else if (n) { eRep = 'reset'; }   // old behaviour: a file with course progress but no engage data clears it
        // business plan answers: imported only through the strict cleaner (known keys, strings, 1200 chars, size cap).
        // Older export files have no plan key, or one with no valid answer: then the answers already in this browser are kept as they are.
        // fix round 2: all writes in one try block. If any write fails (e.g. storage full), the earlier values are put back and nothing is reported as replaced.
        var prev = {}, prevP = P, wrote = [];   // wrote: keys actually changed so far; only these are put back
        [KEY, EKEY, PKEY, LKEY, CKEY].forEach(function (k) { prev[k] = localStorage.getItem(k); });
        try {
          if (n) { localStorage.setItem(KEY, cVal); wrote.push(KEY); }
          if (eVal !== null) { localStorage.setItem(EKEY, eVal); wrote.push(EKEY); } else if (eRep === 'reset') { localStorage.removeItem(EKEY); wrote.push(EKEY); }
          if (hasP) { P = pc; if (!planSave()) throw new Error('this browser could not save it'); wrote.push(PKEY); }
          if (hasL) { lc.epoch = ('i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 8)).replace(/[^a-z0-9]/g, '').slice(0, 20); localStorage.setItem(LKEY, JSON.stringify(lc)); wrote.push(LKEY); if (cxc && Object.keys(cxc.items).length) localStorage.setItem(CKEY, JSON.stringify(cxc)); else localStorage.removeItem(CKEY); wrote.push(CKEY); }
        } catch (we) {
          P = prevP; var back = true;
          wrote.forEach(function (k) { try { if (prev[k] === null) localStorage.removeItem(k); else localStorage.setItem(k, prev[k]); } catch (x) { back = false; } });
          if (!back) { msg.textContent = 'That file could not be imported (' + (we && we.message || 'storage error') + '), and the earlier data in this browser could not be fully put back.'; toast('That file could not be imported.'); return; }
          throw (we && we.message ? we : new Error('storage error'));
        }
        // confirmation: say plainly what was replaced, reset and kept. The general sentence only when all three were replaced.
        var rep = [], kept = [];
        (n ? rep : kept).push('Course progress');
        (eRep ? rep : kept).push('Daily goal and badges');
        (hasP ? rep : kept).push('Business plan answers');
        (hasL ? rep : kept).push('Journal and practice');
        var tmsg = 'Progress imported. ' + (!kept.length && eRep !== 'reset' ? 'It replaced what this browser had.' : rep.map(function (s) { return s + (s === 'Daily goal and badges' && eRep === 'reset' ? ' reset.' : ' replaced.'); }).concat(kept.map(function (s) { return s + ' kept.'; })).join(' '));
        msg.textContent = tmsg;
        S = load(); window.dispatchEvent(new Event('su-engage-reset')); if (hasL) window.dispatchEvent(new Event('su-loop-reload')); toast(tmsg); render();
      } catch (e) { msg.textContent = 'That file could not be imported (' + e.message + '). Nothing was changed.'; toast('That file could not be imported. Nothing was changed.'); }
    };
    r.onerror = function () { msg.textContent = 'That file could not be read. Nothing was changed.'; };
    r.readAsText(file);
  }
  function movePanel() {
    var b = el('div', 'box'); b.style.marginTop = '36px'; b.appendChild(el('span', 'label', 'Your progress'));
    b.appendChild(el('p', null, 'There are no accounts. Your progress, notes and answers stay in this browser on this device. To move to another device, export them here and import them there.'));
    var row = el('div', 'ctas'); row.style.marginTop = '12px';
    row.appendChild(btn('Export my progress', 'ghost', exportProgress));
    var lb = el('label', 'btn ghost', 'Import my progress'); lb.setAttribute('for', 'imp-file'); lb.style.cursor = 'pointer';
    var inp = el('input'); inp.type = 'file'; inp.id = 'imp-file'; inp.accept = 'application/json,.json'; inp.style.cssText = 'position:absolute;left:-9999px';
    var msg = el('p', 'muted small', ''); msg.setAttribute('role', 'status'); msg.style.marginTop = '10px';
    inp.addEventListener('change', function () { if (inp.files && inp.files[0]) importProgress(inp.files[0], msg); });
    var del = el('button', 'btn ghost', 'Delete all my data on this device'); del.type = 'button'; var armed = false;
    del.addEventListener('click', function () {
      if (!armed) { armed = true; del.textContent = 'Press again to delete everything'; return; }
      try { [KEY, APPKEY, 'stepup.v1.community', EKEY, PKEY, LKEY, LKEY + '.unreadable', CKEY].forEach(function (k) { localStorage.removeItem(k); }); } catch (e) {}
      try { sessionStorage.removeItem('lp-reflect-draft'); } catch (e) {}
      window.dispatchEvent(new Event('su-loop-reload'));
      S = fresh(); P = planFresh(); window.dispatchEvent(new Event('su-engage-reset')); toast('All your progress, notes and answers on this device were deleted.'); render();
    });
    row.appendChild(inp); row.appendChild(lb); row.appendChild(del); b.appendChild(row); b.appendChild(msg); return b;
  }

  /* ---------- lookups ---------- */
  function allItems(c) { var a = []; c.modules.forEach(function (m) { m.items.forEach(function (i) { a.push({ c: c, m: m, i: i }); }); }); return a; }
  function find(h) {
    for (var a = 0; a < courses.length; a++) {
      var c = courses[a];
      if (h === 'course-' + c.slug) return { kind: 'course', c: c };
      for (var b = 0; b < c.modules.length; b++) {
        var m = c.modules[b];
        if (h === 'module-' + c.slug + '-' + m.id) return { kind: 'module', c: c, m: m };
        for (var d = 0; d < m.items.length; d++) {
          if (h === 'lesson-' + c.slug + '-' + m.id + '-' + m.items[d].id) return { kind: 'item', c: c, m: m, i: m.items[d] };
        }
      }
    }
    return null;
  }
  function itemHref(c, m, i) { return '#lesson-' + c.slug + '-' + m.id + '-' + i.id; }
  function state(i) { return S.items[i.id] || ''; }
  function stateLabel(s) { return s === 'done' ? 'Done' : s === 'skipped' ? 'Skipped' : s === 'open' ? 'In progress' : 'Not started'; }
  function moduleCounts(m) {
    var its = readyItems(m), n = its.length, d = 0, k = 0, o = 0;
    its.forEach(function (i) { var s = state(i); if (s === 'done') d++; else if (s === 'skipped') k++; else if (s === 'open') o++; });
    return { n: n, done: d, skipped: k, open: o, complete: d + k === n };
  }

  /* ---------- suggested dates (counted from the student's own start date) ---------- */
  function parseISO(s) { var p = (s || '').split('-'); if (p.length !== 3) return null; var d = new Date(+p[0], +p[1] - 1, +p[2]); return isNaN(d) ? null : d; }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function fmtDate(d) { try { return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }); } catch (e) { return d.toDateString(); } }
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function moduleDue(m) { var s = parseISO(S.start); return s ? addDays(s, m.week_to * 7 - 1) : null; }
  function pace(c) {
    var s = parseISO(S.start); if (!s) return null;
    if (s.getTime() > parseISO(todayISO()).getTime()) return null;
    var today = parseISO(todayISO()), expected = 0, actual = 0;
    c.modules.forEach(function (m) { var due = moduleDue(m); if (due && due.getTime() <= today.getTime()) expected++; if (moduleCounts(m).complete) actual++; });
    if (actual > expected) return 'ahead';
    if (actual === expected) return 'on track';
    return 'a bit behind';
  }

  /* ---------- shared pieces ---------- */
  function head(label, title, lede, crumbs) {
    if (PUB) crumbs = crumbs ? [['Home', '#home']].concat(crumbs) : [['Home', '#home'], [label]];
    var e = el('div', 'eyebrow'); e.className = 'eyebrow crumb';
    if (crumbs) { var l = el('span', 'label'); crumbs.forEach(function (c, ix) { if (ix) l.appendChild(document.createTextNode(' / ')); if (c[1]) l.appendChild(link(c[1], c[0])); else l.appendChild(document.createTextNode(c[0])); }); e.appendChild(l); }
    else e.appendChild(el('span', 'label', label));
    root.appendChild(e);
    root.appendChild(el('h1', 'h1', title));
    if (lede) { var p = el('p', 'lede small', lede); p.style.marginTop = '14px'; root.appendChild(p); }
  }
  function headerLine(c, lesson) { var n = el('div', lesson ? 'note disclaim' : 'note'); n.style.marginTop = '18px'; if (!PUB) n.appendChild(el('span', 'ph', 'Course header')); n.appendChild(document.createTextNode((PUB ? '' : ' ') + c.header_line)); if (c.page_text && !lesson) n.appendChild(el('p', 'small muted', PUB ? c.page_text.replace(/Stand Up is not affiliated with or endorsed by the authors or publishers\.\s*/, '') : c.page_text)); return n; }
  function badge(s) { var b = el('span', 'badge ' + (s || 'none'), stateLabel(s)); return b; }
  function rhythm(c) {
    var wrap = el('div', 'rhythm'); wrap.setAttribute('role', 'list'); wrap.setAttribute('aria-label', PUB ? 'Suggested weekly rhythm' : 'Suggested twelve-week rhythm');
    var s = parseISO(S.start), nowWeek = 0;
    if (s && s.getTime() <= parseISO(todayISO()).getTime()) { var diff = Math.floor((parseISO(todayISO()).getTime() - s.getTime()) / 86400000); nowWeek = Math.floor(diff / 7) + 1; }
    for (var w = 1; w <= (c.weeks || 12); w++) {
      var mods = c.modules.filter(function (m) { return w >= m.week_from && w <= m.week_to; });
      var b = el('div', 'wk' + (mods.length ? ' on' : '') + (w === nowWeek ? ' now' : '')); b.setAttribute('role', 'listitem');
      b.appendChild(el('span', 'label', 'Week ' + w));
      b.appendChild(el('span', 'wkt', mods.length ? mods.map(function (m) { return m.title; }).join(', ') : 'To come'));
      if (s) b.appendChild(el('span', 'wkd muted', 'by ' + fmtDate(addDays(s, w * 7 - 1))));
      wrap.appendChild(b);
    }
    return wrap;
  }

  /* ---------- pages ---------- */
  var searchIdx = null, searchLoading = null, searchN = 0;
  function loadSearch() {
    if (searchIdx) return Promise.resolve(searchIdx);
    /* U06: through the shared fetch (12 s stall timeout, one request shared with Today); a failure is forgotten so the next try asks again */
    if (!searchLoading) searchLoading = window.suFetchJSON('search-index.json').then(function (a) { a.forEach(function (e) { e._t = e.t.toLowerCase(); e._l = (e.t + ' ' + e.m + ' ' + e.c + ' ' + e.x).toLowerCase(); }); searchIdx = a; return a; }, function (e) { searchLoading = null; throw e; });
    return searchLoading;
  }
  function searchBox() {
    var id = 'su-search-' + (++searchN), wrap = el('div', 'searchbox');
    var lab = el('label', 'label', 'Search the lessons'); lab.setAttribute('for', id); wrap.appendChild(lab);
    var inp = el('input'); inp.type = 'search'; inp.id = id; inp.autocomplete = 'off'; inp.placeholder = 'Search lesson titles and text'; wrap.appendChild(inp);
    var st = el('p', 'muted small'); st.setAttribute('role', 'status'); st.setAttribute('aria-live', 'polite'); wrap.appendChild(st);
    /* U06: when the index cannot load, a real Try again button; it puts focus back in the box and runs the same search again */
    var again = el('button', 'btn ghost su-retry', 'Try again'); again.type = 'button'; again.hidden = true; wrap.appendChild(again);
    again.addEventListener('click', function () { again.hidden = true; inp.focus(); st.textContent = 'Trying again\u2026'; show(inp.value); });
    var list = el('ol', 'results'); wrap.appendChild(list);
    var timer = null;
    function esc(s) { return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
    function show(q) {
      while (list.firstChild) list.removeChild(list.firstChild);
      var terms = q.toLowerCase().split(/\s+/).filter(function (t) { return t.length > 0; });
      if (q.replace(/\s+/g, '').length < 2) { st.textContent = ''; again.hidden = true; return; }
      loadSearch().then(function (idx) {
        if (inp.value !== q) return;
        again.hidden = true;
        var hits = [];
        idx.forEach(function (e) { var sc = 0; for (var k = 0; k < terms.length; k++) { if (e._l.indexOf(terms[k]) < 0) return; sc += (e._t.indexOf(terms[k]) >= 0 ? 5 : 0) + 1; } hits.push({ e: e, sc: sc }); });
        hits.sort(function (a, b) { return b.sc - a.sc || (a.e.t < b.e.t ? -1 : 1); });
        st.textContent = hits.length ? (hits.length + (hits.length === 1 ? ' lesson matches' : ' lessons match') + (hits.length > 25 ? ', showing the first 25' : '') + '.') : 'No lesson matches. Try fewer or simpler words.';
        var rx = new RegExp('(' + terms.map(esc).join('|') + ')', 'ig');
        hits.slice(0, 25).forEach(function (h) {
          var li = el('li'), a = link(h.e.h, h.e.t); a.className = 'itname'; li.appendChild(a);
          li.appendChild(el('p', 'muted small', h.e.c + ' · ' + h.e.m));
          var low = h.e.x.toLowerCase(), at = -1; for (var k = 0; k < terms.length; k++) { var p = low.indexOf(terms[k]); if (p >= 0 && (at < 0 || p < at)) at = p; }
          if (at >= 0) { var s0 = Math.max(0, at - 60), snip = (s0 > 0 ? '…' : '') + h.e.x.slice(s0, at + 110) + '…'; var sp = el('p', 'small'); snip.split(rx).forEach(function (part, n) { if (n % 2) sp.appendChild(el('mark', null, part)); else if (part) sp.appendChild(document.createTextNode(part)); }); li.appendChild(sp); }
          list.appendChild(li);
        });
      }).catch(function (e) { if (inp.value !== q) return; st.textContent = window.suFailWords(e, 'Search'); again.hidden = false; });
    }
    inp.addEventListener('input', function () { clearTimeout(timer); var q = inp.value; timer = setTimeout(function () { show(q); }, 150); });
    return wrap;
  }
  function pageCourses() {
    head('Courses', 'Courses', 'Most courses follow one book I taught, in the book\u2019s order, and two short ones are built from my class slides. Each lesson is my reading of the ideas: what I agree with, what I add, my stories and my questions.');
    root.appendChild(searchBox());
    var g = el('div', 'cards4'); g.style.marginTop = '28px';
    courses.forEach(function (c) {
      if (PUB) {
        var firstL = lessonItems(c)[0] || null, nL = lessonItems(c).length, cc0 = courseCounts(c);
        var pc = el('div', 'card wide');
        if (c.cover_image) { var pi = el('img'); suSetImg(pi, c.cover_image); pi.alt = c.cover_alt || ''; pi.loading = 'lazy'; pc.appendChild(pi); }
        var pb = el('div', 'body'); pb.appendChild(el('span', 'label', c.label));
        var ph3 = el('h2'); ph3.appendChild(link('#course-' + c.slug, c.title)); pb.appendChild(ph3);
        pb.appendChild(el('p', null, c.outcome));
        var pbar = el('div', 'prog'), pbi = el('b'), pdn = cc0.done + cc0.skipped; pbi.style.width = pct(pdn, cc0.n); pbar.appendChild(pbi); pbar.setAttribute('role', 'progressbar'); pbar.setAttribute('aria-label', c.label + ': ' + pdn + ' of ' + cc0.n + ' parts done'); pbar.setAttribute('aria-valuemin', '0'); pbar.setAttribute('aria-valuemax', String(cc0.n)); pbar.setAttribute('aria-valuenow', String(pdn)); pb.appendChild(pbar);
        var pf = el('div', 'foot'); pf.appendChild(el('span', 'ph', seq(c).length + ' parts' + (soonCount(c) ? ' \u00b7 ' + soonCount(c) + ' coming soon' : '') + ' \u00b7 ' + c.modules.length + ' modules'));
        var started = cc0.done + cc0.skipped > 0 || (S.last && S.last.course === c.slug);
        if (started) pf.appendChild(el('span', 'ph', cc0.done + cc0.skipped + ' of ' + cc0.n + ' parts done'));
        if (started && cc0.left > 0) { var fo0 = contIn(c), tgt = fo0 ? itemHref(c, fo0.m, fo0.i) : '#course-' + c.slug; var ca = link(tgt, 'Continue', 'btn'); pf.appendChild(ca); }
        else if (started && cc0.left === 0) pf.appendChild(link('#done-' + c.slug, 'Finished: see summary', 'btn ghost'));
        else if (firstL) { var fa = link(itemHref(c, firstL.m, firstL.i), 'Open first lesson', 'btn ghost'); pf.appendChild(fa); }
        pb.appendChild(pf); pc.appendChild(pb); g.appendChild(pc); return;
      }
      var a = el('a', 'card wide'); a.href = '#course-' + c.slug;
      if (c.cover_image) { var ai = el('img'); suSetImg(ai, c.cover_image); ai.alt = c.cover_alt || ''; ai.loading = 'lazy'; a.appendChild(ai); }
      var b = el('div', 'body'); b.appendChild(el('span', 'label', c.label)); b.appendChild(el('h3', null, c.title));
      b.appendChild(el('p', null, c.outcome));
      var cnt = 0, done = 0; allItems(c).forEach(function (x) { cnt++; var s = state(x.i); if (s === 'done' || s === 'skipped') done++; });
      var f = el('div', 'foot'); f.appendChild(el('span', 'ph', done + ' of ' + cnt + ' parts done')); f.appendChild(el('span', 'ph', c.modules.length + ' modules so far')); b.appendChild(f);
      a.appendChild(b); g.appendChild(a);
    });
    root.appendChild(g);
    var h = el('h2', 'h2', 'A suggested rhythm'); h.style.cssText = 'font-size:1.6rem;margin:36px 0 8px'; root.appendChild(h);
    root.appendChild(el('p', 'muted', (PUB && courses[0] ? 'About ' + (courses[0].weeks || 12) + ' weeks for a first run through Course 1.' : 'About twelve weeks for a first run through.') + ' Suggested dates only: nothing locks, there are no weekly deadlines, and you can stop and pick up where you left off.'));
    if (courses[0]) { var r = rhythm(courses[0]); r.style.marginTop = '16px'; root.appendChild(r); }
    if (PUB) root.appendChild(movePanel());
  }
  function pageCourse(c) {
    head('Course', c.title, c.outcome, [['Courses', '#courses'], [c.label]]);
    root.appendChild(headerLine(c));
    var pq = planLinkLine(c); if (pq) root.appendChild(pq);
    if (PUB) {
      var cc1 = courseCounts(c), ct = el('div', 'ctas'); ct.style.marginTop = '20px';
      var started1 = cc1.done + cc1.skipped > 0 || (S.last && S.last.course === c.slug), fo1 = firstOpen(c), l1 = lessonItems(c)[0];
      if (started1 && cc1.left > 0 && fo1) { var tc1 = contIn(c) || fo1; ct.appendChild(link(itemHref(c, tc1.m, tc1.i), 'Continue where you left off', 'btn')); }
      else if (started1) ct.appendChild(link('#done-' + c.slug, 'Course summary', 'btn'));
      else if (l1) ct.appendChild(link(itemHref(c, l1.m, l1.i), 'Start with lesson 1', 'btn'));
      ct.appendChild(btn('Copy link', 'ghost', function () { copyLink(location.origin + '/course/' + c.slug + '/'); }));
      root.appendChild(ct); root.appendChild(saveNote());
    }
    var _r0 = root, _pd = null;
    if (PUB) { _pd = el('details', 'paceinfo'); _pd.appendChild(el('summary', null, 'Your pace and suggested weeks')); root = _pd; }
    // start date and pace
    var box = el('div', 'box'); box.style.marginTop = '24px';
    box.appendChild(el('span', 'label', 'Your pace'));
    var s = parseISO(S.start), p = pace(c);
    var future = s && s.getTime() > parseISO(todayISO()).getTime();
    var pp = el('p', null, s ? (future ? ('You start on ' + fmtDate(s) + '. Suggested dates count from then.') : ('You started on ' + fmtDate(s) + '. ' + (p ? 'Right now you are ' + p + '.' : ''))) : 'Pick a start date to see suggested dates. They count from your own start, not from a calendar.');
    pp.setAttribute('data-fk', 'pace'); pp.setAttribute('tabindex', '-1'); box.appendChild(pp);
    var f = el('form', 'inline'); f.setAttribute('novalidate', '');
    var l = el('label', null, 'Start date'); l.setAttribute('for', 'start-date'); f.appendChild(l);
    var inp = el('input'); inp.type = 'date'; inp.id = 'start-date'; inp.value = S.start || ''; f.appendChild(inp);
    var sv = el('button', 'btn ghost', 'Set start date'); sv.type = 'submit'; f.appendChild(sv);
    var today = el('button', 'btn ghost', 'Start today'); today.type = 'button'; f.appendChild(today);
    f.addEventListener('submit', function (e) { e.preventDefault(); if (!inp.value) return; S.start = inp.value; save(); forceFk = 'pace'; render(); });
    today.addEventListener('click', function () { S.start = todayISO(); save(); forceFk = 'pace'; render(); });
    box.appendChild(f);
    if (S.start) { var cl = el('button', 'linkbtn', 'Clear start date'); cl.type = 'button'; cl.addEventListener('click', function () { S.start = null; save(); forceFk = 'pace'; render(); }); box.appendChild(cl); }
    box.appendChild(el('p', 'muted small', 'Words used: ahead, on track, a bit behind. Saved only in this browser.'));
    root.appendChild(box);
    var h = el('h2', 'h2', PUB ? 'A suggested run of about ' + (c.weeks || 12) + ' weeks' : 'The suggested twelve weeks'); h.style.cssText = 'font-size:1.6rem;margin:34px 0 4px'; root.appendChild(h);
    root.appendChild(el('p', 'muted small', c.season_note));
    var r = rhythm(c); r.style.marginTop = '14px'; root.appendChild(r);
    if (_pd) { root = _r0; _pd.style.marginTop = '24px'; root.appendChild(_pd); }
    var h2 = el('h2', 'h2', 'Modules'); h2.style.cssText = 'font-size:1.6rem;margin:34px 0 10px'; root.appendChild(h2);
    function modLi(m) {
      var li = el('li', 'mod'); var cnt = moduleCounts(m);
      var top = el('div', 'modtop'); var a = link('#module-' + c.slug + '-' + m.id, m.title); a.className = 'modname'; top.appendChild(a);
      top.appendChild(el('span', 'ph', 'about ' + m.minutes + ' min')); li.appendChild(top);
      var due = moduleDue(m);
      li.appendChild(el('p', 'muted small', 'Weeks ' + m.week_from + (m.week_to !== m.week_from ? ' to ' + m.week_to : '') + ' \u00b7 ' + (due ? 'suggested by ' + fmtDate(due) : 'suggested dates appear after you set a start date') + ' \u00b7 ' + cnt.done + ' done, ' + cnt.skipped + ' skipped, ' + cnt.n + ' parts' + (PUB && m.items.length > cnt.n ? ', ' + (m.items.length - cnt.n) + ' coming soon' : '')));
      var bar = el('div', 'prog'); var bb = el('b'); bb.style.width = pct(cnt.done + cnt.skipped, cnt.n); bar.appendChild(bb); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', m.title + ': ' + (cnt.done + cnt.skipped) + ' of ' + cnt.n + ' parts done'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(cnt.n)); bar.setAttribute('aria-valuenow', String(cnt.done + cnt.skipped)); li.appendChild(bar);
      return li;
    }
    var curMod = (S.last && S.last.course === c.slug) ? S.last.module : null;
    if (!(PUB && c.modules.length > 12)) {
      var ul = el('ol', 'mods'); c.modules.forEach(function (m) { ul.appendChild(modLi(m)); });
        root.appendChild(ul);
    } else {
      if (!curMod) { for (var q = 0; q < c.modules.length; q++) if (!moduleCounts(c.modules[q]).complete) { curMod = c.modules[q].id; break; } }
      for (var s0 = 0; s0 < c.modules.length; s0 += 10) {
        var part = c.modules.slice(s0, s0 + 10), dn = 0, tt = 0, hasCur = false;
        part.forEach(function (m) { var k = moduleCounts(m); dn += k.done + k.skipped; tt += k.n; if (m.id === curMod) hasCur = true; });
        var gd = el('details', 'modpart'); if (hasCur || (window.matchMedia && window.matchMedia('(max-width: 700px)').matches)) gd.open = true;
        gd.appendChild(el('summary', null, 'Modules ' + (s0 + 1) + ' to ' + (s0 + part.length) + ' \u00b7 ' + dn + ' of ' + tt + ' done'));
        var gl = el('ol', 'mods'); gl.start = s0 + 1; part.forEach(function (m) { gl.appendChild(modLi(m)); }); gd.appendChild(gl); root.appendChild(gd);
      }
    }
  }
  function crumbsFor(c, m) { return [['Courses', '#courses'], [c.label, '#course-' + c.slug], [m.title, '#module-' + c.slug + '-' + m.id]]; }
  function pageModule(c, m) {
    head('Module', m.title, 'About ' + m.minutes + ' minutes in short parts. Do a few, stop, and pick up where you left off. Skip anything you already know.', [['Courses', '#courses'], [c.label, '#course-' + c.slug], [m.title]]);
    if (m.image) { var mbn = el('img', 'modbanner'); suSetImg(mbn, m.image); mbn.alt = m.image_alt || ''; mbn.width = 1400; mbn.height = 787; root.appendChild(mbn); }
    if (PUB && !storageOK) root.appendChild(saveNote());
    var due = moduleDue(m);
    var info = el('p', 'muted small', 'Weeks ' + m.week_from + (m.week_to !== m.week_from ? ' to ' + m.week_to : '') + ' \u00b7 ' + (due ? 'suggested by ' + fmtDate(due) : 'no start date set')); info.style.marginTop = '12px'; root.appendChild(info);
    if (S.lc[m.id]) { var sug = el('div', 'note'); sug.style.marginTop = '14px'; sug.appendChild(document.createTextNode('Your last check suggested: ' + S.lc[m.id].text + ' ')); sug.appendChild(link(S.lc[m.id].href, 'Go there')); root.appendChild(sug); }
    m.items.filter(function (x) { return x.video && isReady(x); }).forEach(function (x) { var vb = videoBlock(x.video); vb.style.marginTop = '22px'; var vp = el('p', 'muted small'); vp.style.marginTop = '8px'; vp.appendChild(document.createTextNode('In: ')); vp.appendChild(link(itemHref(c, m, x), x.title)); vb.appendChild(vp); root.appendChild(vb); });
    var mc = moduleCounts(m); var pl = el('p', 'muted small', mc.done + ' done, ' + mc.skipped + ' skipped, ' + mc.n + ' parts' + (PUB && m.items.length > mc.n ? ', ' + (m.items.length - mc.n) + ' coming soon' : '')); pl.style.marginTop = '6px'; root.appendChild(pl);
    var pb = el('div', 'prog'); var pbb = el('b'); pbb.style.width = pct(mc.done + mc.skipped, mc.n); pb.appendChild(pbb); pb.setAttribute('role', 'progressbar'); pb.setAttribute('aria-label', m.title + ': ' + (mc.done + mc.skipped) + ' of ' + mc.n + ' parts done'); pb.setAttribute('aria-valuemin', '0'); pb.setAttribute('aria-valuemax', String(mc.n)); pb.setAttribute('aria-valuenow', String(mc.done + mc.skipped)); root.appendChild(pb);
    var ol = el('ol', 'items'); ol.style.marginTop = '22px';
    m.items.forEach(function (i, ix) {
      if (!isReady(i)) {
        var sli = el('li', 'itemrow soon'); sli.setAttribute('aria-disabled', 'true');
        var stop = el('div', 'modtop'); stop.appendChild(el('span', 'itname', i.title)); stop.appendChild(el('span', 'badge none', 'Coming soon')); sli.appendChild(stop);
        sli.appendChild(el('p', 'muted small', (i.kind === 'level_check' ? 'Check your level' : i.kind === 'workshop' ? 'Workshop' : 'Section') + ' \u00b7 coming soon')); ol.appendChild(sli); return;
      }
      var li = el('li', 'itemrow'); var s = state(i);
      var a = link(itemHref(c, m, i), i.title); a.className = 'itname';
      var top = el('div', 'modtop'); top.appendChild(a); top.appendChild(badge(s)); li.appendChild(top);
      var kind = i.kind === 'level_check' ? 'Check your level' : i.kind === 'journey' ? 'Journey' : i.kind === 'workshop' ? 'Workshop' : 'Section';
      li.appendChild(el('p', 'muted small', kind + ' \u00b7 about ' + i.minutes + ' min'));
      ol.appendChild(li);
    });
    root.appendChild(ol);
    if (m.recap_ideas && m.recap_ideas.length === 3) { var rc = el('section', 'recapcard'); rc.appendChild(el('span', 'label', 'Key ideas from this module')); var ro = el('ol'); m.recap_ideas.forEach(function (t) { ro.appendChild(el('li', null, t)); }); rc.appendChild(ro); root.appendChild(rc); }
  }
  function pullText(L) { var p = L.pull_quote; if (!p) return ''; if (typeof p.text === 'string') return p.text; var g = L.groups && L.groups[p.g], ln = g && g.lines && g.lines[p.l]; return ln ? ln.text : ''; }
  function controls(c, m, i) {
    var bar = el('div', 'ctrl'); var s = state(i);
    var st = el('span', 'badge ' + (s || 'none'), stateLabel(s)); st.setAttribute('role', 'status'); st.setAttribute('data-fk', 'stat'); st.setAttribute('tabindex', '-1'); bar.appendChild(st);
    if (s === 'done') bar.appendChild(btn('Mark not done', 'ghost', function () { S.items[i.id] = 'open'; save(); forceFk = 'stat'; render(); }));
    else bar.appendChild(btn('Mark done', '', function () { S.items[i.id] = 'done'; save(); if (PUB && courseCounts(c).left === 0) { location.hash = '#done-' + c.slug; return; } forceFk = PUB ? 'next' : 'stat'; render(); }));
    if (s === 'skipped') bar.appendChild(btn('Undo skip', 'ghost', function () { S.items[i.id] = 'open'; save(); forceFk = 'stat'; render(); }));
    else if (s !== 'done') bar.appendChild(btn('Skip for now', 'ghost', function () { S.items[i.id] = 'skipped'; save(); toast('Skipped. It stays in your list; you can come back.'); forceFk = PUB ? 'next' : 'stat'; render(); }));
    return bar;
  }
  function stepBar(c, m, i) {   /* v12 redesign 2: course links step down under the lesson's closing section: text links with arrows, no boxes */
    var a = around(c, i), bar = el('nav', 'ctrl stepnav stepl'); bar.setAttribute('aria-label', 'Previous and next');
    if (a.prev) bar.appendChild(link(itemHref(c, a.prev.m, a.prev.i), '\u2190 ' + (a.prev.m !== m ? 'Previous module: ' : 'Previous: ') + a.prev.i.title, 'stepl-a stepl-prev'));
    else bar.appendChild(el('span', 'stepl-a stepl-prev stepl-none'));
    bar.appendChild(link('#module-' + c.slug + '-' + m.id, 'This module', 'stepl-a stepl-mod'));
    var nx = a.next ? link(itemHref(c, a.next.m, a.next.i), (a.next.m !== m ? 'Next module: ' + a.next.m.title : (a.next.i.lesson ? 'Next lesson' : 'Next: ' + a.next.i.title)) + ' \u2192', 'stepl-a stepl-next') : link('#done-' + c.slug, 'Finish this course \u2192', 'stepl-a stepl-next');
    nx.setAttribute('data-fk', 'next'); if (a.next && a.next.m === m && a.next.i.lesson) nx.setAttribute('aria-label', 'Next lesson: ' + a.next.i.title); bar.appendChild(nx);
    return bar;
  }
  function areaSave(id, ta) { ta.value = S.ex[id] || ''; ta.addEventListener('input', function () { S.ex[id] = ta.value; save(); }); }
  function lessonBody(c, m, i, L) {
    root.appendChild(headerLine(c, true));
    if (PUB && i.idea) { var il = el('p', 'lede small', i.idea); il.style.marginTop = '14px'; root.appendChild(il); }
    if (L.chapter_note) { var cn = el('p', 'muted small', L.chapter_note); cn.style.marginTop = '8px'; root.appendChild(cn); }
    var credit = (L.quote_log && L.quote_log[0] && L.quote_log[0].book) || '[title] by [author]';
    if (PUB) {
      var ob = []; ob.push('Read it, about ' + (i.minutes || 9) + ' minutes'); if (L.exercise) ob.push('write for five minutes'); if (L.check && L.check.length) ob.push('check yourself with ' + L.check.length + ' question' + (L.check.length > 1 ? 's' : ''));
      var op = el('p', 'muted small sr-only', 'In this lesson: ' + ob.join(', then ') + '.'); root.appendChild(op);
      var stp = el('ol', 'stepper'); stp.setAttribute('aria-label', 'Lesson steps');
      var steps = [['sec-read', 'Read', (i.minutes || 9) + ' min', S.items[i.id] === 'done']];
      if (L.exercise) steps.push(['sec-write', 'Write', '5 min', !!(S.ex['ex-' + L.id] && S.ex['ex-' + L.id].trim())]);
      if (L.check && L.check.length) steps.push(['sec-check', 'Check', L.check.length + (L.check.length > 1 ? ' questions' : ' question'), !!S.check[L.id]]);
      steps.forEach(function (x, n) { var li = el('li', x[3] ? 'ok' : ''), a = link('#' + x[0], ''); a.setAttribute('data-jump', x[0]); a.appendChild(el('span', 'stepn', x[3] ? '\u2713' : String(n + 1))); var tx = el('span', 'stept'); tx.appendChild(el('b', null, x[1])); tx.appendChild(el('span', null, x[2])); a.appendChild(tx); if (x[3]) a.setAttribute('aria-label', x[1] + ', done'); li.appendChild(a); stp.appendChild(li); });
      root.appendChild(stp);
    }
    var pqt = pullText(L);
    if (pqt) { var pq = el('blockquote', 'pullq'); pq.appendChild(el('p', null, pqt)); root.appendChild(pq); }
    L.groups.forEach(function (g, gi) {
      var sec = el('section', 'lgroup'); if (gi === 0) sec.id = 'sec-read';
      if (g.heading) sec.appendChild(el('h2', 'h2', g.heading));
      g.lines.forEach(function (ln) {
        if (ln.kind === 'quote') {
          var q = el('blockquote', 'lquote'); q.appendChild(el('p', null, ln.text)); q.appendChild(el('cite', null, 'The author\u2019s words, as I read them in class. From ' + credit + '.')); sec.appendChild(q);
        } else {
          var lp = el('p', ln.kind === 'student' ? 'lstu' : 'lp');
          if (ln.tag === 'Student' || ln.tag === 'Book idea') lp.appendChild(el('span', 'ltag', ln.tag));
          lp.appendChild(document.createTextNode((ln.tag === 'Student' || ln.tag === 'Book idea' ? ' ' : '') + ln.text)); sec.appendChild(lp);
        }
      });
      root.appendChild(sec);
    });
    if (L.exercise) {
      var ex = el('section', 'lgroup box'); ex.id = 'sec-write'; ex.appendChild(el('span', 'label', 'Exercise \u00b7 ' + L.exercise.title));
      var ol = el('ol', 'steps'); L.exercise.steps.forEach(function (t) { ol.appendChild(el('li', null, t)); }); ex.appendChild(ol);
      var lab = el('label', null, 'Write here. It is saved only in this browser.'); lab.setAttribute('for', 'ex-' + L.id); ex.appendChild(lab);
      var ta = el('textarea'); ta.maxLength = 100000; ta.id = 'ex-' + L.id; areaSave('ex-' + L.id, ta); ex.appendChild(ta); root.appendChild(ex);
      ta.addEventListener('input', function () { stepTick('sec-write', !!ta.value.trim()); });
    }
    if (L.check && L.check.length) {
      var ck = el('form', 'lgroup quiz'); ck.id = 'sec-check'; ck.setAttribute('novalidate', ''); ck.appendChild(el('span', 'label', 'Quick check \u00b7 a study aid, not a test'));
      L.check.forEach(function (q, qi) {
        var fs = el('fieldset'); fs.appendChild(el('legend', null, q.q));
        quizOrder(L.id, qi, q.choices).forEach(function (ci) { var ch = q.choices[ci]; var lb = el('label', 'opt'); var r = el('input'); r.type = 'radio'; r.name = 'ck' + qi; r.value = String(ci); lb.appendChild(r); lb.appendChild(el('span', null, ch)); fs.appendChild(lb); });
        ck.appendChild(fs);
      });
      var res = el('p', 'res', ''); res.setAttribute('role', 'status');
      var prev = S.check[L.id]; if (prev) res.textContent = 'Last time: ' + prev.score + ' of ' + prev.of + '.';
      var sb = el('button', 'btn ghost', 'Check my answers'); sb.type = 'submit'; ck.appendChild(sb); ck.appendChild(res);
      var again = btn('Try again', 'ghost', function () {
        ck.classList.remove('checked'); ck.querySelectorAll('label.opt').forEach(function (lb) { lb.classList.remove('right', 'wrong', 'answer'); var mk = lb.querySelector('.qmark'); if (mk) lb.removeChild(mk); });
        ck.querySelectorAll('input[type=radio]').forEach(function (r) { r.checked = false; r.disabled = false; });
        ck.querySelectorAll('fieldset').forEach(function (fs) { fs.classList.remove('ok', 'no'); });
        res.textContent = ''; again.hidden = true; sb.hidden = false; var f0 = ck.querySelector('input[type=radio]'); if (f0) f0.focus();
      });
      again.hidden = true; ck.appendChild(again);
      ck.addEventListener('submit', function (e) {
        e.preventDefault(); var score = 0, miss = [];
        L.check.forEach(function (q, qi) {
          var sel = ck.querySelector('input[name=ck' + qi + ']:checked'), ok = !!(sel && +sel.value === q.answer); if (ok) score++; else miss.push(qi + 1);
          var fs = ck.querySelectorAll('fieldset')[qi]; fs.classList.add(ok ? 'ok' : 'no');
          fs.querySelectorAll('label.opt').forEach(function (lb) {
            var r = lb.querySelector('input'), v = +r.value, mk = null; r.disabled = true;
            if (v === q.answer) { lb.classList.add(ok ? 'right' : 'answer'); mk = el('span', 'qmark', ok ? '\u2713 Right' : '\u2713 Correct answer'); }
            else if (r.checked) { lb.classList.add('wrong'); mk = el('span', 'qmark', '\u2717 Not this one'); }
            if (mk) lb.appendChild(mk);
          });
        });
        S.check[L.id] = { score: score, of: L.check.length }; save();
        ck.classList.add('checked'); again.hidden = false; try { again.focus({ preventScroll: true }); } catch (x) {} sb.hidden = true;
        res.textContent = score + ' of ' + L.check.length + ' right.' + (miss.length ? ' The correct answers are marked.' : ' Nicely done.');
        stepTick('sec-check', true);
        window.dispatchEvent(new Event('su-check'));
      });
      root.appendChild(ck);
    }
    if (L.recap) { var rc = el('div', 'note lrecap'); rc.appendChild(el('span', 'label', PUB ? 'Takeaway' : 'In one line')); rc.appendChild(el('p', null, L.recap)); root.appendChild(rc); }
  }
  function levelCheckBody(c, m, i) {
    var f = el('form', 'lgroup quiz'); f.setAttribute('novalidate', '');
    i.questions.forEach(function (q, qi) {
      var fs = el('fieldset'); fs.appendChild(el('legend', null, q.q));
      q.options.forEach(function (o, oi) { var lb = el('label', 'opt'); var r = el('input'); r.type = 'radio'; r.name = 'lc' + qi; r.value = String(oi); lb.appendChild(r); lb.appendChild(el('span', null, o)); fs.appendChild(lb); });
      f.appendChild(fs);
    });
    var out = el('div', 'note'); out.hidden = true; out.setAttribute('role', 'status');
    var sb = el('button', 'btn', 'Show my suggestion'); sb.type = 'submit'; f.appendChild(sb); f.appendChild(out);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var top = 0, weak = null, answered = 0;
      i.questions.forEach(function (q, qi) { var sel = f.querySelector('input[name=lc' + qi + ']:checked'); if (!sel) return; answered++; var v = +sel.value; if (v === q.options.length - 1) top++; else if (v === 0 && weak === null) weak = q; });
      if (!answered) { out.hidden = false; out.textContent = 'Pick an answer for at least one question.'; return; }
      var target, text;
      if (top >= i.questions.length - 1) { target = m.items[m.items.length - 1]; text = 'You do much of this already. Jump to the Workshop, or open any section you want.'; }
      else if (weak) { m.items.forEach(function (x) { if (x.id === weak.item) target = x; }); text = 'Start with \u201c' + (target ? target.title : 'the first section') + '\u201d.'; }
      else { target = m.items[1]; text = 'Start at the first section.'; }
      if (!target) target = m.items[1];
      S.lc[m.id] = { text: text, href: itemHref(c, m, target) }; save();
      out.hidden = false; clear(out); out.appendChild(document.createTextNode(text + ' You can go anywhere: nothing is locked. ')); out.appendChild(link(itemHref(c, m, target), 'Go there')); out.setAttribute('tabindex', '-1'); out.focus();
    });
    root.appendChild(f);
  }
  function workshopBody(c, m, i) {
    var b = el('section', 'lgroup box'); b.appendChild(el('span', 'label', 'Write one line for each'));
    var ol = el('ol', 'steps'); i.steps.forEach(function (t) { ol.appendChild(el('li', null, t)); }); b.appendChild(ol);
    var lab = el('label', null, 'Write here. It is saved only in this browser.'); lab.setAttribute('for', 'ws-' + i.id); b.appendChild(lab);
    var ta = el('textarea'); ta.maxLength = 100000; ta.id = 'ws-' + i.id; areaSave('ws-' + i.id, ta); b.appendChild(ta); root.appendChild(b);
    if (i.worksheet) { var wp = el('p'); wp.style.marginTop = '14px'; var wa = el('a', 'btn ghost', 'Download worksheet (PDF)'); wa.href = i.worksheet; wa.download = i.id + '.pdf'; wp.appendChild(wa); root.appendChild(wp); }
  }
  /* A narrated video on an item. Data field i.video = {src, label, captions?, transcript?, poster?}. With a poster it shows a thumbnail card that opens the player (captions on); without one the player shows at once. */
  function videoPlayer(v) {
    var vid = document.createElement('video');
    vid.controls = true; vid.preload = 'metadata'; vid.setAttribute('playsinline', '');
    vid.style.cssText = 'display:block;width:100%;max-width:720px;margin-top:8px;background:#000';
    vid.setAttribute('aria-label', v.label);
    var s = document.createElement('source'); s.src = v.src; s.type = 'video/mp4'; vid.appendChild(s);
    if (v.captions) { var tk = document.createElement('track'); tk.kind = 'captions'; tk.srclang = 'en'; tk.label = 'English'; tk.src = v.captions; tk.default = true; vid.appendChild(tk); }
    watchTrack(vid, videoKey(v.src));
    return vid;
  }
  function videoBlock(v, first) {   /* first: the lesson's own video, the page's main picture on phones (O01) */
    var box = el('div', 'box'); box.style.marginTop = '20px';
    box.appendChild(el('span', 'label', 'Video'));
    var mount = el('div'); box.appendChild(mount);
    if (v.poster) {
      var btn = el('button', 'vcard'); btn.type = 'button'; btn.setAttribute('aria-label', 'Play video: ' + v.label);
      var fig = el('span', 'vfig'), im = el('img'); if (first) { im.setAttribute('fetchpriority', 'high'); suLoadImg(im, v.poster); } else { suSetImg(im, v.poster); im.loading = 'lazy'; } im.alt = ''; fig.appendChild(im); fig.appendChild(el('span', 'vbadge', 'Play')); btn.appendChild(fig);
      btn.appendChild(el('span', 'vtitle', v.label));
      btn.addEventListener('click', function () { var vid = videoPlayer(v); mount.removeChild(btn); mount.appendChild(vid); vid.setAttribute('tabindex', '-1'); vid.focus(); var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {}); });
      mount.appendChild(btn);
    } else mount.appendChild(videoPlayer(v));
    if (v.transcript) { var dt = document.createElement('details'); dt.style.marginTop = '8px'; var sm = document.createElement('summary'); sm.textContent = 'Transcript'; dt.appendChild(sm); dt.appendChild(el('p', 'muted small', v.transcript)); box.appendChild(dt); }
    return box;
  }
  function pageItem(c, m, i) {
    if (PUB && !isReady(i)) {
      head('Coming soon', i.title, 'This part is not open yet.', crumbsFor(c, m).concat([[i.title]]));
      root.appendChild(el('p', 'lede small', 'It will appear here when it is ready. Nothing is lost: everything that is open is open now.'));
      var sc = el('div', 'ctas'); sc.style.marginTop = '24px'; sc.appendChild(link('#module-' + c.slug + '-' + m.id, 'Back to this module', 'btn'));
      var fo2 = firstOpen(c); if (fo2) sc.appendChild(link(itemHref(c, fo2.m, fo2.i), 'Continue: ' + fo2.i.title, 'btn ghost')); root.appendChild(sc); return;
    }
    var kind = i.kind === 'level_check' ? 'Check your level' : i.kind === 'journey' ? 'Journey' : i.kind === 'workshop' ? 'Workshop' : 'Section';
    head(kind, i.title, 'About ' + i.minutes + ' minutes.', crumbsFor(c, m).concat([[i.title]]));
    if (!S.items[i.id]) { S.items[i.id] = 'open'; }
    S.last = { course: c.slug, module: m.id, item: i.id, ts: Date.now() }; touchDay(); save();
    var mr = readyItems(m), pos = mr.indexOf(i) + 1;
    if (PUB && pos > 0 && !window.SU_WHEREBAR) { var pp = el('p', 'muted small position', 'Part ' + pos + ' of ' + mr.length + ' in ' + m.title); pp.style.marginTop = '8px'; root.appendChild(pp); }
    var bar = controls(c, m, i); bar.style.marginTop = '20px'; root.appendChild(bar);
    if (PUB && i.lesson) bar.appendChild(btn('Copy link', 'ghost', function () { copyLink(location.origin + '/lesson/' + i.lesson + '/'); }));
    if (!storageOK) root.appendChild(saveNote());
    if (i.video) root.appendChild(videoBlock(i.video, true));
    if (i.video_soon) {
      var vs = el('div', 'box'); vs.style.marginTop = '20px'; vs.appendChild(el('span', 'label', 'Video'));
      vs.appendChild(el('p', null, 'Video coming soon. The words are below.'));
      if (i.video_soon.transcript) { var vdt = document.createElement('details'); vdt.open = true; vdt.style.marginTop = '8px'; var vsm = document.createElement('summary'); vsm.textContent = 'Transcript'; vdt.appendChild(vsm); vdt.appendChild(el('p', 'muted small', i.video_soon.transcript)); vs.appendChild(vdt); }
      root.appendChild(vs);
    }
    if (i.kind === 'level_check') { root.appendChild(el('p', 'lede small', i.idea)); levelCheckBody(c, m, i); }
    else if (i.lesson) {
      if (lessons[i.lesson]) lessonBody(c, m, i, lessons[i.lesson]);
      else {   /* U06: times out after 12 s of no progress, then a calm line and a Try again button (window.suLoader); a success after Try again puts focus on the lesson's heading */
        root.appendChild(window.suLoader({ loading: 'Loading the lesson...', what: 'This lesson', cls: 'su-load-lesson',
          run: function () { var p = preL[i.lesson]; if (p) { delete preL[i.lesson]; return p; } return getData('lessons/' + i.lesson + '.json'); },
          done: function (L, retried) { lessons[i.lesson] = L; if (retried) forceFk = 'su-none'; render(); } }));
      }
    } else {
      if (PUB && (i.kind === 'workshop' || i.video || i.video_soon)) { var wl = el('p', 'lede small', i.idea || ''); wl.style.marginTop = '24px'; root.appendChild(wl); }
      else {
      var nt = el('div', 'box dash'); nt.style.marginTop = '24px'; nt.appendChild(el('span', 'ph', 'Coming soon'));
      nt.appendChild(el('p', null, i.idea || 'The idea for this part is not written yet.'));
      nt.appendChild(el('p', 'muted small', 'The full lesson text for this part is not written yet.'));
      root.appendChild(nt); }
      if (i.kind === 'workshop') workshopBody(c, m, i);
    }
    if (PUB && window.SULoop && window.SULoop.applyPanel && (i.lesson ? lessons[i.lesson] : i.kind === 'workshop')) root.appendChild(window.SULoop.applyPanel({ href: itemHref(c, m, i), title: i.title, course: c.label }));   // North Star: lesson -> practice
    var sb = stepBar(c, m, i); sb.style.marginTop = '64px'; root.appendChild(sb);
    if (PUB) {
      var bb2 = el('nav', 'bottombar'); bb2.setAttribute('aria-label', 'Previous, mark done and next'); var ar = around(c, i);
      if (ar.prev) { var pl = link(itemHref(c, ar.prev.m, ar.prev.i), '\u2190 Previous', 'bb'); pl.setAttribute('aria-label', 'Previous: ' + ar.prev.i.title); bb2.appendChild(pl); } else bb2.appendChild(el('span', 'bb off', '\u2190 Previous'));
      var dn2 = state(i) === 'done'; var mb = el('button', 'bb mid', dn2 ? 'Done \u2713' : 'Mark done'); mb.type = 'button'; mb.setAttribute('data-fk', 'bbmid');
      mb.addEventListener('click', function () { if (state(i) === 'done') { S.items[i.id] = 'open'; save(); forceFk = 'bbmid'; render(); return; } S.items[i.id] = 'done'; save(); if (courseCounts(c).left === 0) { location.hash = '#done-' + c.slug; return; } forceFk = 'bbmid'; render(); });
      bb2.appendChild(mb);
      if (ar.next) { var nl = link(itemHref(c, ar.next.m, ar.next.i), 'Next \u2192', 'bb'); nl.setAttribute('aria-label', 'Next: ' + ar.next.i.title); bb2.appendChild(nl); } else { bb2.appendChild(link('#done-' + c.slug, 'Finish \u2192', 'bb')); }
      root.appendChild(el('div', 'bbspace')); root.appendChild(bb2);
    }
    var sn = saveNote(); sn.style.marginTop = '14px'; if (storageOK) root.appendChild(sn);
  }
  function pageProgress() {
    head('My progress', 'My progress', 'Everything you have done across the courses. It is saved in this browser, on this device. There are no accounts.');
    var sm = window.SUCourses.summary(), any = sm.some(function (x) { return x.done > 0 || x.started; });
    if (!any) { var em = el('div', 'box'); em.style.marginTop = '24px'; em.appendChild(el('p', null, 'You have not started yet. Start with lesson 1 and your progress will show here.')); var l1 = lessonItems(courses[0])[0]; if (l1) { var a0 = link(itemHref(courses[0], l1.m, l1.i), 'Start with lesson 1', 'btn'); a0.style.marginTop = '8px'; em.appendChild(a0); } root.appendChild(em); }
    var tot = 0, dn = 0; sm.forEach(function (x) { tot += x.n; dn += x.done; });
    if (any) { var ov = el('p', 'lede small', dn + ' of ' + tot + ' parts done across all courses.'); ov.style.marginTop = '18px'; root.appendChild(ov); }
    if (any) {
      var lessonsDone = 0; courses.forEach(function (c0) { c0.modules.forEach(function (m0) { m0.items.forEach(function (i0) { if (i0.lesson && state(i0) === 'done') lessonsDone++; }); }); });
      var nDays = Object.keys(S.days || {}).length, stk = streakNow();
      var ms = el('div', 'box milestones'); ms.style.marginTop = '22px'; ms.appendChild(el('span', 'label', 'Milestones'));
      var row = el('div', 'stats');
      [[lessonsDone, lessonsDone === 1 ? 'lesson done' : 'lessons done'], [nDays, nDays === 1 ? 'day shown up' : 'days shown up'], [stk, stk === 1 ? 'day streak' : 'day streak']].forEach(function (p) { var s = el('div', 'stat'); s.appendChild(el('span', 'num', String(p[0]))); s.appendChild(el('span', 'lab', p[1])); row.appendChild(s); });
      ms.appendChild(row); ms.appendChild(el('p', 'muted small', 'Counted in this browser only. A day counts when you open a lesson. The streak is the run of days in a row up to today or yesterday.')); root.appendChild(ms);
    }
    var g = el('div', 'cards4'); g.style.marginTop = '24px';
    courses.forEach(function (c, ci) {
      var x = sm[ci]; if (!x) return;
      var cd = el('div', 'card wide');
      if (c.cover_image) { var pi = el('img'); suSetImg(pi, c.cover_image); pi.alt = c.cover_alt || ''; pi.loading = 'lazy'; cd.appendChild(pi); }
      var bd = el('div', 'body'); bd.appendChild(el('span', 'label', x.label));
      var h = el('h2'); h.appendChild(link(x.courseHref, x.title)); bd.appendChild(h);
      var bar = el('div', 'prog'); var bb = el('b'); bb.style.width = pct(x.done, x.n); bar.appendChild(bb); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', x.label + ': ' + x.done + ' of ' + x.n + ' parts done'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(x.n)); bar.setAttribute('aria-valuenow', String(x.done)); bd.appendChild(bar);
      bd.appendChild(el('p', null, x.done + ' of ' + x.n + ' parts done'));
      var f = el('div', 'foot'), fo = (x.started || x.done > 0 ? contIn(c) : null) || lessonItems(c).filter(function (z) { var st = state(z.i); return st !== 'done' && st !== 'skipped'; })[0] || firstOpen(c);   // the next lesson still open; any open item if no lesson is left
      if (x.finished) f.appendChild(link(x.href, 'Finished: see summary', 'btn ghost'));
      else if (fo) f.appendChild(link(itemHref(c, fo.m, fo.i), 'Next up: ' + fo.i.title, 'btn'));
      else f.appendChild(link(x.href, 'Continue', 'btn'));
      bd.appendChild(f); cd.appendChild(bd); g.appendChild(cd);
    });
    root.appendChild(g);
    var fin = PUB ? courses.filter(function (c1) { var cc1 = courseCounts(c1); return cc1.n > 0 && cc1.left === 0; }) : [];
    if (fin.length) {
      var ch = el('h2', 'h2', 'Your certificates'); ch.style.cssText = 'font-size:1.6rem;margin:38px 0 6px'; root.appendChild(ch);
      root.appendChild(el('p', 'muted small', 'One for each course you have finished. Type your name each time you print one: it is not saved or sent anywhere.'));
      fin.forEach(function (c2) {
        var cb = el('div', 'box'); cb.style.marginTop = '14px'; cb.appendChild(el('span', 'label', c2.label)); cb.appendChild(el('p', null, c2.title));
        var cf = el('form', 'inline'); cf.setAttribute('novalidate', '');
        var cl = el('label', null, 'Your name'); var cid = 'cert-name-' + c2.slug; cl.setAttribute('for', cid); cf.appendChild(cl);
        var ci = el('input'); ci.type = 'text'; ci.id = cid; ci.maxLength = 80; ci.autocomplete = 'off'; cf.appendChild(ci);
        var cs = el('button', 'btn', 'Print certificate'); cs.type = 'submit'; cf.appendChild(cs);
        cf.addEventListener('submit', function (ev) { ev.preventDefault(); var nm = ci.value.replace(/\s+/g, ' ').trim(); if (!nm) { toast('Type your name first.'); return; } certState = { slug: c2.slug, name: nm }; location.hash = '#certificate-' + c2.slug; });
        cb.appendChild(cf); root.appendChild(cb);
      });
    }
    root.appendChild(planProgress());
    root.appendChild(movePanel());
  }

  /* ---------- "Your business plan" pages (preview v4) ---------- */
  function planCourse(slug) { for (var x = 0; x < courses.length; x++) if (courses[x].slug === slug) return courses[x]; return null; }
  function planNum(part) { return PLAN.indexOf(part) + 1; }
  // "Draws on: <module titles>" from the loaded course data; null if no module is found
  function planFrom(part, q) {
    var c = planCourse(part.slug); if (!c) return null;
    var t = []; q.from.forEach(function (id) { c.modules.forEach(function (m) { if (m.id === id && m.title) t.push(m.title); }); });
    return t.length ? t.join('; ') : null;
  }
  function planStatus(part) { var n = planAnswered(part); return n ? 'Written · ' + n + ' of ' + part.prompts.length + ' answered' : 'Not started yet'; }
  // quiet link in the course page header area
  function planLinkLine(c) {
    var part = planPart(c.slug); if (!part) return null;
    var p = el('p', 'muted small planline'); p.appendChild(document.createTextNode('At the end of this course: '));
    p.appendChild(link('#plan-' + part.slug, 'Your business plan, part ' + planNum(part) + ': ' + part.title)); return p;
  }
  // card on the course-finish page (done-<slug>)
  function planCard(c) {
    var part = planPart(c.slug); if (!part) return null;
    var b = el('section', 'box plancard'); b.style.marginTop = '18px'; b.setAttribute('aria-labelledby', 'h-plancard');
    b.appendChild(el('span', 'label', 'Apply it to your business'));
    var h = el('h2', 'h3', 'Your business plan, part ' + planNum(part) + ': ' + part.title); h.id = 'h-plancard'; b.appendChild(h);
    b.appendChild(el('p', null, 'A few questions about your own business, from what this course taught. ' + planStatus(part) + '.'));
    var ct = el('div', 'ctas'); ct.style.marginTop = '12px'; ct.appendChild(link('#plan-' + part.slug, 'Write it now', 'btn')); b.appendChild(ct);
    return b;
  }
  // "My business plan" section near the end of My progress
  function planProgress() {
    var s = el('section', 'planprog'); s.setAttribute('aria-labelledby', 'h-planprog');
    var h = el('h2', 'h2', 'My business plan'); h.id = 'h-planprog'; s.appendChild(h);
    s.appendChild(el('p', 'muted small', 'One part at the end of each course. ' + planStarted() + ' of ' + PLAN.length + ' parts started.'));
    var ul = el('ul', 'planlist');
    PLAN.forEach(function (part) {
      var c = planCourse(part.slug), li = el('li'), a = link('#plan-' + part.slug, '');
      a.appendChild(el('span', 'label', 'Part ' + planNum(part) + (c ? ' · ' + c.label : '')));
      a.appendChild(el('b', null, c ? c.title : part.title));
      a.appendChild(el('span', 'muted small', planStatus(part)));
      li.appendChild(a); ul.appendChild(li);
    });
    s.appendChild(ul);
    var ct = el('div', 'ctas'); ct.style.marginTop = '16px'; ct.appendChild(link('#plan', 'Open my whole plan', 'btn ghost')); s.appendChild(ct);
    return s;
  }
  var planOff = null;   // removes the plan part page's pagehide/visibilitychange listeners; called by render()
  // one part: plan-<slug>
  function pagePlanPart(part) {
    var c = planCourse(part.slug), n = planNum(part);
    head('Business plan', 'Your business plan, part ' + n + ' of ' + PLAN.length, part.title, [['My progress', '#progress'], ['My business plan', '#plan'], ['Part ' + n]]);
    var cl = el('p', 'muted planc'); if (c) { cl.appendChild(document.createTextNode(c.label + ': ')); cl.appendChild(link('#course-' + c.slug, c.title)); root.appendChild(cl); }
    root.appendChild(el('p', 'planintro', 'A few questions about your own business, from what this course taught. Your answers stay in this browser.'));
    root.appendChild(el('p', 'muted small planexnote', 'The examples come from one made-up business, Corner Loaf, a small neighborhood bakery. It is not a real business.'));   // v5
    // v5: "From your plan so far": the student's own earlier answers this part builds on (only those that exist; no box if none)
    var bl = (part.builds || []).filter(function (b) { return !!(P.a[b.k] || '').trim(); });
    if (bl.length) {
      var fb = el('section', 'planfrom'); fb.setAttribute('aria-labelledby', 'h-planfrom');
      var fh = el('h2', 'planfromh', 'From your plan so far'); fh.id = 'h-planfrom'; fb.appendChild(fh);
      bl.forEach(function (b) { var it = el('div', 'planfromi'); it.appendChild(el('p', 'muted small planfroml', b.label)); it.appendChild(el('p', 'planfroma', planShort(P.a[b.k], 280))); fb.appendChild(it); });
      root.appendChild(fb);
    }
    var wrap = el('div', 'planqs'), commits = [];
    part.prompts.forEach(function (q) {
      var id = 'plan-' + part.slug + '-' + q.id, box = el('div', 'planq');
      var lb = el('label', null, q.q); lb.setAttribute('for', id); box.appendChild(lb);
      var ta = el('textarea'); ta.id = id; ta.maxLength = PLAN_MAX; ta.rows = 4; ta.value = planGet(part.slug, q.id); ta.setAttribute('data-fk', id);
      var desc = [], fr = planFrom(part, q);
      if (fr) { var dl = el('p', 'muted small plandraw', 'Draws on: ' + fr); dl.id = id + '-from'; desc.push(dl.id); }
      var stt = el('p', 'muted small plansaved', ''); stt.id = id + '-saved'; stt.setAttribute('aria-live', 'polite');
      if (planGet(part.slug, q.id)) stt.textContent = 'Saved in this browser';   // fix round 1: an answer saved earlier shows its status at once (set before the line is in the page, so it is not announced)
      if (desc.length) ta.setAttribute('aria-describedby', desc.join(' '));
      var timer = null;
      function commit() {   // autosave: debounced on input, at once on blur
        clearTimeout(timer); timer = null;
        var k = part.slug + ':' + q.id, v = ta.value.slice(0, PLAN_MAX);
        if ((P.a[k] || '') === v || (!P.a[k] && !v.trim())) return;
        if (v.trim()) P.a[k] = v; else delete P.a[k];
        stt.textContent = planSave() ? 'Saved in this browser' : 'Not saved: this browser is blocking storage.';
        window.dispatchEvent(new Event('su-plan'));
      }
      ta.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(commit, 400); });
      ta.addEventListener('blur', commit);
      commits.push(commit);
      box.appendChild(ta); if (fr) box.appendChild(dl); box.appendChild(stt);
      if (q.ex) {   // v5: example from the made-up business; native details, collapsed, never put into the textarea or saved
        var xd = el('details', 'planex'); xd.appendChild(el('summary', null, 'See an example (made-up business)'));
        xd.appendChild(el('p', 'muted small planext', 'Example (made-up business): ' + q.ex)); box.appendChild(xd);
      }
      wrap.appendChild(box);
    });
    root.appendChild(wrap);
    // fix round 1: also save pending text when the page is hidden or left, so keystrokes inside the 400 ms wait are not lost.
    // render() removes these two listeners before it draws the next page (no leaks, no duplicates).
    function planFlush() { commits.forEach(function (f) { f(); }); }
    function planVis() { if (document.visibilityState === 'hidden') planFlush(); }
    window.addEventListener('pagehide', planFlush); document.addEventListener('visibilitychange', planVis);
    planOff = function () { window.removeEventListener('pagehide', planFlush); document.removeEventListener('visibilitychange', planVis); };
    var ct = el('div', 'ctas'); ct.style.marginTop = '24px';
    ct.appendChild(link('#course-' + part.slug, 'Back to the course', 'btn ghost'));
    ct.appendChild(link('#plan', 'Next: my business plan', 'btn'));
    root.appendChild(ct);
  }
  // the whole plan: plan (printable; answers are plain text via textContent)
  function pagePlan() {
    head('Business plan', 'My business plan', 'All eight parts, in course order. Your answers stay in this browser.', [['My progress', '#progress'], ['My business plan']]);
    // print-only heading (display:none on screen, so the screen h1 above stays the page's first and only visible h1)
    var top = el('div', 'printonly plantop'); top.appendChild(el('h1', null, 'Your business plan')); top.appendChild(el('p', null, 'Made on Stand Up Founders')); root.appendChild(top);
    var sm = el('p', 'plansum', planStarted() + ' of ' + PLAN.length + ' parts started.'); root.appendChild(sm);
    var tools = el('div', 'ctas plantools'); tools.style.marginTop = '16px';
    var pb = btn('Print / Save as PDF', '', function () { window.print(); }); pb.setAttribute('data-fk', 'planprint'); tools.appendChild(pb); root.appendChild(tools);
    root.appendChild(el('p', 'muted small plantools', 'Choose Save as PDF in the print window.'));
    // v5: "Your plan on one page": prints as page 1 (break-after: page in the print stylesheet)
    var op = el('section', 'planone'); op.setAttribute('aria-labelledby', 'h-planone');
    var oh = el('h2', 'h3', 'Your plan on one page'); oh.id = 'h-planone'; op.appendChild(oh);
    op.appendChild(el('p', 'muted small planonenote', 'Full answers follow.'));
    var odl = el('dl', 'planonel');
    PLAN_ONEPAGE.forEach(function (o) {
      var slug = o.k.split(':')[0], part = planPart(slug), n = planNum(part), v = (P.a[o.k] || '').trim();
      var dt = el('dt'); var pa = link('#plan-' + slug, 'Part ' + n, 'muted small planonep'); pa.setAttribute('aria-label', 'Part ' + n + ': ' + part.title); dt.appendChild(pa);
      dt.appendChild(el('span', 'planonek', o.label)); odl.appendChild(dt);
      odl.appendChild(v ? el('dd', 'planonea', planShort(v, 240)) : el('dd', 'muted small planempty', 'Not answered yet'));
    });
    op.appendChild(odl); root.appendChild(op);
    PLAN.forEach(function (part) {
      var c = planCourse(part.slug), n = planNum(part), s = el('section', 'planpart'); s.setAttribute('aria-labelledby', 'h-plan-' + part.slug);
      var h = el('h2', 'h3', 'Part ' + n + ': ' + part.title); h.id = 'h-plan-' + part.slug; s.appendChild(h);
      if (c) s.appendChild(el('p', 'muted small', c.label + ': ' + c.title));
      part.prompts.forEach(function (q) {
        s.appendChild(el('h3', 'planqh', q.q));
        var v = planGet(part.slug, q.id);
        if (v.trim()) s.appendChild(el('p', 'planans', v));
        else s.appendChild(el('p', 'muted small planempty', 'Not answered yet'));
      });
      var wl = el('p', 'planedit'); var wa = link('#plan-' + part.slug, planAnswered(part) ? 'Edit this part' : 'Write this part'); wa.setAttribute('aria-label', (planAnswered(part) ? 'Edit' : 'Write') + ' part ' + n + ': ' + part.title); wl.appendChild(wa); s.appendChild(wl);
      root.appendChild(s);
    });
  }
  function pageNotFound() {
    head('Not found', 'We could not find that page', 'The link may be old or mistyped. Nothing is lost: your progress is still saved on this device.', [['Courses', '#courses'], ['Not found']]);
    var fh = window.SUFlow && window.SUFlow.contHref ? window.SUFlow.contHref() : null, r = fh ? { href: fh } : null; if (!r && S.last) { var lc = null; courses.forEach(function (c0) { if (c0.slug === S.last.course) lc = c0; }); var tn = lc ? contIn(lc) : null; if (tn) { var st0 = state(tn.i); if (st0 !== 'done' && st0 !== 'skipped') r = { href: itemHref(lc, tn.m, tn.i) }; } if (!r) r = resume(); }   // same rule as the Home Continue
    var ctas = el('div', 'ctas'); ctas.style.marginTop = '24px';
    if (r) ctas.appendChild(link(r.href, 'Continue where you left off', 'btn'));
    ctas.appendChild(link('#courses', 'All courses', r ? 'btn ghost' : 'btn')); root.appendChild(ctas);
  }
  var certState = { slug: null, name: '' };
  function pageCertificate(c) {
    var d = new Date(), ds = d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' });
    var cert = el('div', 'cert');
    cert.appendChild(el('p', 'cert-mark', 'Stand Up Founders'));
    cert.appendChild(el('p', 'cert-kicker', 'Certificate of completion'));
    cert.appendChild(el('p', 'cert-line', 'Awarded to'));
    cert.appendChild(el('h1', 'cert-name', certState.name));
    cert.appendChild(el('p', 'cert-line', 'for completing'));
    cert.appendChild(el('h2', 'cert-course', c.title));
    cert.appendChild(el('p', 'cert-line', c.label + ' · ' + ds));
    cert.appendChild(el('p', 'cert-small', 'Completion is recorded by the learner in their own browser.'));
    root.appendChild(cert);
    var tools = el('div', 'ctas certtools'); tools.style.marginTop = '24px';
    var pb = btn('Print or save as PDF', '', function () { window.print(); }); pb.setAttribute('data-fk', 'cert'); tools.appendChild(pb);
    tools.appendChild(link('#done-' + c.slug, 'Back to your summary', 'btn ghost'));
    root.appendChild(tools);
    root.appendChild(el('p', 'muted small certtools', 'Your name is not saved or sent anywhere. It stays on this page until you close or reload it.'));
  }
  function pageComplete(c) {
    var cc = courseCounts(c), idx = courses.indexOf(c), nextC = courses[idx + 1] || null, all = cc.left === 0;
    head('Course', all ? 'You finished ' + c.label : c.label + ': ' + cc.left + ' part' + (cc.left === 1 ? '' : 's') + ' to go',
      all ? 'You worked through every part that is open in this course. Well done. Nothing here is graded; what counts is what you do with it.' : 'You have handled ' + (cc.done + cc.skipped) + ' of ' + cc.n + ' parts. Pick up where you stopped, or open any part you skipped.',
      [['Courses', '#courses'], [c.label, '#course-' + c.slug], ['Finish']]);
    var box = el('div', 'box'); box.style.marginTop = '24px'; box.appendChild(el('span', 'label', 'Your course'));
    box.appendChild(el('p', null, cc.done + ' done, ' + cc.skipped + ' skipped, ' + cc.left + ' not started, out of ' + cc.n + ' parts.' + (soonCount(c) ? ' ' + soonCount(c) + ' more are coming soon.' : '')));
    var bar = el('div', 'prog'); var bb = el('b'); bb.style.width = pct(cc.done + cc.skipped, cc.n); bar.appendChild(bb); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', c.label + ': ' + (cc.done + cc.skipped) + ' of ' + cc.n + ' parts done'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(cc.n)); bar.setAttribute('aria-valuenow', String(cc.done + cc.skipped)); box.appendChild(bar);
    root.appendChild(box);
    var pc = planCard(c); if (pc) root.appendChild(pc);
    if (all && PUB) {
      var cb = el('div', 'box'); cb.style.marginTop = '18px'; cb.appendChild(el('span', 'label', 'Certificate'));
      var cf = el('form', 'inline'); cf.setAttribute('novalidate', '');
      var cl = el('label', null, 'Your name'); cl.setAttribute('for', 'cert-name'); cf.appendChild(cl);
      var ci = el('input'); ci.type = 'text'; ci.id = 'cert-name'; ci.maxLength = 80; ci.autocomplete = 'off'; cf.appendChild(ci);
      var cs = el('button', 'btn', 'Download your certificate'); cs.type = 'submit'; cf.appendChild(cs);
      cf.addEventListener('submit', function (ev) { ev.preventDefault(); var nm = ci.value.replace(/\s+/g, ' ').trim(); if (!nm) { toast('Type your name first.'); return; } certState = { slug: c.slug, name: nm }; location.hash = '#certificate-' + c.slug; });
      cb.appendChild(cf); cb.appendChild(el('p', 'muted small', 'Your name is used only to draw the certificate on your screen. It is not saved, stored or sent anywhere.')); root.appendChild(cb);
    }
    var skipped = seq(c).filter(function (x) { return state(x.i) === 'skipped'; });
    if (skipped.length) {
      var h2 = el('h2', 'h2', 'Skipped parts'); h2.style.cssText = 'font-size:1.4rem;margin:30px 0 8px'; root.appendChild(h2);
      var ul = el('ul', 'list'); skipped.slice(0, 40).forEach(function (x) { var li = el('li'); li.appendChild(link(itemHref(c, x.m, x.i), x.i.title)); li.appendChild(document.createTextNode(' \u00b7 ' + x.m.title)); ul.appendChild(li); }); root.appendChild(ul);
      if (skipped.length > 40) root.appendChild(el('p', 'muted small', 'and ' + (skipped.length - 40) + ' more.'));
    }
    var ctas = el('div', 'ctas'); ctas.style.marginTop = '28px';
    if (!all) { var fo = firstOpen(c); if (fo) ctas.appendChild(link(itemHref(c, fo.m, fo.i), 'Continue: ' + fo.i.title, 'btn')); }
    else if (nextC) { var nl = lessonItems(nextC)[0] || seq(nextC)[0]; ctas.appendChild(link('#course-' + nextC.slug, 'Next course: ' + nextC.label, 'btn')); if (nl) ctas.appendChild(link(itemHref(nextC, nl.m, nl.i), 'Open its first lesson', 'btn ghost')); }
    else { var nb = el('p', 'lede small', 'That was the last course so far. More will be added.'); root.appendChild(nb); }
    ctas.appendChild(link('#course-' + c.slug, 'Back to ' + c.label, 'btn ghost')); ctas.appendChild(link('#courses', 'All courses', 'btn ghost')); root.appendChild(ctas);
    root.appendChild(movePanel());
  }
  function render() {
    if (!root) return;
    // v5: a late render (course data or a lesson arriving after the student moved to another view) does nothing:
    // no page drawn, no pagehide/visibilitychange listeners added, no planmode class set.
    if (!showing) return;
    var ae = document.activeElement, fk = ae && ae.getAttribute ? ae.getAttribute('data-fk') : null, had = !!(ae && root.contains(ae));
    if (forceFk) { fk = forceFk; had = true; forceFk = null; }
    if (planOff) { planOff(); planOff = null; }
    clear(root);
    var h = current, f, pp;
    document.body.classList.toggle('planmode', h === 'plan');   // the plan print stylesheet applies only on #plan
    document.documentElement.classList.toggle('planmode', h === 'plan');   // fix round 1: lets print turn the page margins (html) white too
    if (h === 'courses') pageCourses();
    else if (h === 'plan') pagePlan();
    else if (/^plan-/.test(h)) { if ((pp = planPart(h.slice(5)))) pagePlanPart(pp); else pageNotFound(); }
    else if (/^review-/.test(h)) pageNotFound();
    else if (h === 'progress') pageProgress();
    else if (/^certificate-/.test(h)) { var cc9 = null; courses.forEach(function (x) { if ('certificate-' + x.slug === h) cc9 = x; }); if (cc9 && PUB && courseCounts(cc9).left === 0 && certState.slug === cc9.slug && certState.name) pageCertificate(cc9); else if (cc9) location.hash = '#done-' + cc9.slug; else pageNotFound(); }
    else if (/^done-/.test(h)) { var dc = null; courses.forEach(function (x) { if ('done-' + x.slug === h) dc = x; }); if (dc) pageComplete(dc); else pageNotFound(); }
    else if ((f = find(h))) { if (f.kind === 'course') pageCourse(f.c); else if (f.kind === 'module') pageModule(f.c, f.m); else pageItem(f.c, f.m, f.i); }
    else if (PUB) pageNotFound();
    else pageCourses();
    if (had) { var t = fk ? root.querySelector('[data-fk="' + fk + '"]') : null; if (!t) { t = root.querySelector('h1'); if (t) t.setAttribute('tabindex', '-1'); } if (t) { try { t.focus({ preventScroll: true }); } catch (e) {} } }
    window.dispatchEvent(new Event('su-progress'));
  }
  function resume() {
    var L = S.last; if (!L) return null;
    for (var a = 0; a < courses.length; a++) { var c = courses[a]; if (c.slug !== L.course) continue;
      for (var b = 0; b < c.modules.length; b++) { var m = c.modules[b]; if (m.id !== L.module) continue;
        for (var d = 0; d < m.items.length; d++) if (m.items[d].id === L.item) return { ts: L.ts || 0, title: m.items[d].title, text: c.label + ' \u00b7 ' + m.title + ' \u00b7 ' + m.items[d].title, href: itemHref(c, m, m.items[d]) }; } }
    return null;
  }
  /* O01 speed: on a lesson page, the lesson file is asked for next to site.json, not after all 8 course files and a first render.
     The name is read from the address, only for item ids like i-b13-1 (-> lessons/lesson-b13-1.json). Stored under its own file name, so it is never misfiled. */
  var preL = {};
  function preLesson() {
    var h = location.hash || '', k = h.lastIndexOf('-i-'); if (h.indexOf('#lesson-') !== 0 || k < 0) return;
    var rest = h.slice(k + 3); if (!/^[a-z]\d+-\d+$/.test(rest)) return;   /* only ids like i-b13-1 (478 of 491 lessons); sections, journeys, workshops and level checks load the usual way, with no wasted request */
    var name = 'lesson-' + rest; if (lessons[name] || preL[name]) return;
    var p = getData('lessons/' + name + '.json').then(function (L) { lessons[name] = L; return L; });
    preL[name] = p; p.catch(function () { if (preL[name] === p) delete preL[name]; });
  }
  function boot() {
    try { preLesson(); } catch (e) {}
    return getData('site.json').then(function (site) {
      return Promise.all((site.courses || []).map(function (id) { return getData('courses/' + id + '.json'); }));
    }).then(function (cs) { courses = cs; window.dispatchEvent(new Event('su-courses-ready')); });
  }
  window.SUCourses = {
    show: function (h) {
      current = h; showing = true; root = document.getElementById('courses-root');
      /* U06: a failed boot is not kept: the next visit, or Try again, loads the course files again. While they load (or after they fail)
         the view shows one loader line with a Try again button instead of an empty page. */
      if (!ready || readySt === 'fail') startBoot();
      if (readySt === 'ok' || !root) { ready.then(render).catch(function () {}); return; }
      clear(root);
      root.appendChild(window.suLoader({ loading: 'Loading the courses...', what: 'The courses',
        words: PUB ? null : function (e) { return 'The courses did not load (' + ((e && e.message) || e) + ').'; },
        run: function () { if (readySt === 'fail') startBoot(); return ready; },
        done: function (x, retried) { if (retried) forceFk = 'su-none'; render(); } }));
    },
    leave: function () { showing = false; if (planOff) { planOff(); planOff = null; } },   // v5: also marks the courses view as not showing, so a late render() does nothing   // fix round 2: app.js calls this when the new view is not the courses view
    resume: resume,
    exportAll: function () { exportProgress(); },
    whenReady: function () { return ready; },
    isReady: isReady,
    streak: function () { return streakNow(); },
    daysShown: function () { return Object.keys(S.days || {}).length; },
    last: function () { return S.last ? { course: S.last.course, module: S.last.module, item: S.last.item } : null; },
    checks: function () { return S.check || {}; },
    isWatched: isWatched,
    watch: watchTrack,
    searchBox: searchBox,
    planAllStarted: function () { return planStarted() === PLAN.length; },   // for the "Plan builder" badge (app.js)
    summary: function () { return courses.map(function (c) { var cc = courseCounts(c), fo = firstOpen(c), l1 = lessonItems(c)[0], started = cc.done + cc.skipped > 0 || !!(S.last && S.last.course === c.slug); var rs = resume(); var href = started && cc.left > 0 ? ((S.last && S.last.course === c.slug && rs) ? rs.href : (fo ? itemHref(c, fo.m, fo.i) : '#course-' + c.slug)) : (started ? '#done-' + c.slug : (l1 ? itemHref(c, l1.m, l1.i) : '#course-' + c.slug)); return { slug: c.slug, label: c.label, title: c.title, outcome: c.outcome, n: cc.n, done: cc.done + cc.skipped, left: cc.left, soon: soonCount(c), started: started, finished: started && cc.left === 0, href: href, courseHref: '#course-' + c.slug, cover: c.cover_image || '', coverAlt: c.cover_alt || '' }; }); },
    locate: function (id, isLesson) {
      for (var a = 0; a < courses.length; a++) { var c = courses[a];
        for (var b = 0; b < c.modules.length; b++) { var m = c.modules[b];
          for (var d = 0; d < m.items.length; d++) { var i = m.items[d]; if ((isLesson ? i.lesson : i.id) === id) return { href: itemHref(c, m, i), title: i.title, course: c.label }; } } }
      return null;
    }
  };
  function startBoot() {   // U06: remembers whether the last boot worked, so a failed one can be run again
    readySt = 'wait'; var r = boot(); ready = r;
    r.then(function () { if (ready === r) readySt = 'ok'; }, function () { if (ready === r) readySt = 'fail'; });
    return r;
  }
  var readySt = 'wait';
  startBoot();
})();

