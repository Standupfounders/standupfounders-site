/* Stand Up Founders: the public page script. Home, Courses (courses.js), Videos, About and the Coming soon page.
   Plain JS, text is written with textContent. Progress stays in this browser (courses.js). Used only by the public build. */
(function () {
  'use strict';
  var BASE = 'data/placeholder/';
  var D = { site: null };
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function getJSON(p) { if (window.suFetchJSON) return window.suFetchJSON(BASE + p); return fetch(BASE + p).then(function (r) { if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); }); }

  var SOON = {
    'stories': ['Stories', 'Short stories from the calls, grouped by topic. Not open yet.'],
    'daily-call': ['Daily call', 'A short call to get going. Not open yet.'],
    'community': ['Community', 'A place to talk it through with other people who are building. Not open yet.']
  };
  var VIEWS = ['home', 'about-jose', 'videos'];

  function setTitle() {
    var on = document.querySelector('[data-view].on'), dt = on && on.getAttribute('data-view') === 'loop' ? on.getAttribute('data-title') : '';
    if (dt) { document.title = dt + ' \u00b7 Stand Up Founders'; return; }
    var h = document.querySelector('[data-view].on h1'), t = h ? h.textContent.replace(/\s+/g, ' ').trim() : '';
    document.title = t && t !== 'Get up.Make the call.Decide on purpose.' ? t + ' · Stand Up Founders' : 'Stand Up Founders | Courses for Entrepreneurs';
  }
  window.addEventListener('su-progress', function () { setTimeout(setTitle, 30); });
  document.addEventListener('click', function (e) {
    var s = e.target.closest && e.target.closest('a.skip');
    if (s) { e.preventDefault(); var m = $('main'); if (m) { m.setAttribute('tabindex', '-1'); m.focus(); } }
  });
  function focusHeading() {
    var h1 = document.querySelector('[data-view].on h1'); if (!h1) return;
    var ae = document.activeElement; if (ae && ['INPUT', 'TEXTAREA', 'SELECT'].indexOf(ae.tagName) >= 0) return;
    if (ae && ae.tagName !== 'H1' && (ae.getAttribute('tabindex') === '-1' || ae.hasAttribute('data-su-placed')) && ae.closest('[data-view].on')) return;   /* a room that already placed focus inside itself (e.g. the Journal count line) keeps it */
    h1.setAttribute('tabindex', '-1'); try { h1.focus({ preventScroll: true }); } catch (e) {}
  }
  var routedOnce = false;
  function pct(d, n) { var p = Math.round(100 * d / Math.max(1, n)); return (d > 0 && p < 2 ? 2 : p) + '%'; }
  var aboutData = null, aboutTried = false;
  function renderAbout() {
    var road = $('about-road'), qs = $('about-quotes'); if (!road || !qs) return;
    if (aboutData === null) { if (aboutTried) return; aboutTried = true; getJSON('about-jose.json').then(function (a) { aboutData = a; renderAbout(); }).catch(function () { aboutTried = false; }); return; }   /* U06: a failed load leaves the page's two parts hidden (no empty heading) and the next visit asks again */
    if (road.getAttribute('data-done')) return; road.setAttribute('data-done', '1');
    if (aboutData.road && aboutData.road.length) {
      road.hidden = false; var h = el('h2', 'h2', 'His path'); h.style.cssText = 'font-size:1.7rem;margin:42px 0 6px'; road.appendChild(h);
      var ol = el('ol', 'road'); aboutData.road.forEach(function (m) { var li = el('li'), fg = el('figure'), im = el('img'); suSetImg(im, m.img); im.alt = m.alt || ''; im.loading = 'lazy'; fg.appendChild(im); li.appendChild(fg); li.appendChild(el('p', null, m.s)); ol.appendChild(li); }); road.appendChild(ol);
    }
    if (aboutData.quotes && aboutData.quotes.length) {
      qs.hidden = false;
      aboutData.quotes.forEach(function (q) { var bq = el('blockquote', 'pullq'); bq.appendChild(el('p', null, q.t)); qs.appendChild(bq); var src = el('p', 'muted small'); src.style.margin = '-14px 0 26px'; src.appendChild(document.createTextNode('From the lesson: ')); var a = el('a', null, q.title); a.href = q.h; src.appendChild(a); qs.appendChild(src); });
    }
  }
  function route() {
    var h = (location.hash || '#home').slice(1), view = h;
    var soonKey = h.indexOf('community') === 0 ? 'community' : h;
    var pvm = /^preview-(stories|daily-call|community)$/.exec(h);
    if (pvm) {
      view = 'preview'; soonKey = pvm[1]; renderPreview(soonKey);
    } else if (window.SULoop && window.SULoop.handles(h)) {
      view = 'loop'; window.SULoop.show(h);   // North Star: Today, Practice, Journal, About Standup (living.js)
    } else if (SOON[soonKey]) {
      view = 'soon';
      $('h-soon').textContent = SOON[soonKey][0] + ': coming soon'; $('soon-text').textContent = SOON[soonKey][1];
      var pb = $('soon-preview'); if (pb) pb.href = '#preview-' + soonKey;
    } else if (h === 'courses' || h === 'progress' || h === 'plan' || /^(course|module|lesson|done|certificate|plan)-/.test(h)) {
      view = 'courses'; if (window.SUCourses) window.SUCourses.show(h);
    } else if (VIEWS.indexOf(h) < 0) { view = 'home'; }
    if (view !== 'courses' && window.SUCourses && window.SUCourses.leave) window.SUCourses.leave();
    if (view !== 'loop' && window.SULoop && window.SULoop.leave) window.SULoop.leave();   // fix round 2: plan page listeners never outlive the plan page
    var CR = { videos: 'Videos', 'about-jose': 'About Jose', soon: null };
    setPreviewMode(view === 'preview');
    document.body.classList.toggle('planmode', h === 'plan');   // plan print styles only on #plan
    document.documentElement.classList.toggle('planmode', h === 'plan');   // fix round 1: html too, so the printed page margins are white
    if (view === 'videos' || view === 'about-jose' || view === 'soon') {
      var sec = document.querySelector('[data-view="' + view + '"]'), cr = sec.querySelector('nav.crumb');
      if (!cr) { cr = document.createElement('nav'); cr.className = 'crumb eyebrow'; cr.setAttribute('aria-label', 'Breadcrumb'); sec.insertBefore(cr, sec.firstChild); }
      clear(cr); var l = el('span', 'label'); var ha = el('a', null, 'Home'); ha.href = '#home'; l.appendChild(ha);
      l.appendChild(document.createTextNode(' / ' + (view === 'soon' ? SOON[soonKey][0] : CR[view]))); cr.appendChild(l);
    }
    if (view === 'about-jose') renderAbout();
    document.querySelectorAll('[data-view]').forEach(function (s) { s.classList.toggle('on', s.getAttribute('data-view') === view); });
    setTimeout(setTitle, 60);
    if (routedOnce) setTimeout(focusHeading, 150);
    routedOnce = true;
    var navKey = view === 'soon' ? soonKey : view === 'loop' ? window.SULoop.navKey(h) : (view === 'courses' && (h === 'progress' || h === 'plan' || /^plan-/.test(h)) ? 'progress' : view);
    document.querySelectorAll('nav.main a').forEach(function (a) {
      if (a.getAttribute('href') === '#' + navKey) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    window.scrollTo(0, 0);
  }

  /* concept previews: static sample pages. No forms, no storage, no network, no real content. */
  var robotsMeta = document.querySelector('meta[name="robots"]'), robotsWas = robotsMeta ? robotsMeta.getAttribute('content') : null;
  function setPreviewMode(on) {
    document.body.classList.toggle('pv', !!on);
    if (robotsMeta) robotsMeta.setAttribute('content', on ? 'noindex, nofollow' : (robotsWas || 'index, follow'));
  }
  function pvBox(label, title, text, cls) {
    var b = el('div', 'box' + (cls ? ' ' + cls : '')); if (label) b.appendChild(el('span', 'label', label));
    b.appendChild(el('h3', null, title)); if (text) b.appendChild(el('p', null, text)); return b;
  }
  function pvField(box, id, label, type) {
    var l = el('label', null, label); l.setAttribute('for', id); box.appendChild(l);
    var i; if (type === 'select') { i = document.createElement('select'); var o = document.createElement('option'); o.textContent = 'Sample choice'; i.appendChild(o); } else { i = document.createElement('input'); i.type = 'text'; i.placeholder = 'Example'; }
    i.id = id; i.disabled = true; box.appendChild(i);
  }
  function pvBtn(label, ghost) { var b = el('button', ghost ? 'btn ghost' : 'btn', label); b.type = 'button'; b.disabled = true; return b; }
  function pvH2(text, tag) { var h = el('h2', 'h2', text + ' '); h.style.cssText = 'font-size:1.5rem;margin:0 0 14px'; if (tag) h.appendChild(el('span', 'ph', tag)); return h; }
  function pvChips(list) { var c = el('div', 'chips'); list.forEach(function (t, i) { var x = el('span', 'chip', t); if (i === 0) x.setAttribute('aria-pressed', 'true'); c.appendChild(x); }); return c; }
  function pvStories(box) {
    box.appendChild(pvChips(['All', 'Sample topic one', 'Sample topic two']));
    for (var n = 0; n < 3; n++) {
      var b = pvBox(n === 1 ? 'Sample topic two' : 'Sample topic one', 'Sample story title', 'Sample summary. A short description of the story goes here.');
      var pull = el('div', 'pull'); pull.style.margin = '16px 0 0'; pull.appendChild(el('p', 'q', 'Sample excerpt. A short line from the story goes here.')); b.appendChild(pull); b.style.marginBottom = '18px'; box.appendChild(b);
    }
  }
  function pvDaily(box) {
    var two = el('div', 'two sec'); two.style.paddingTop = '8px';
    two.appendChild(pvBox('How it runs', 'Sample schedule', 'Sample text. The days, the time and how the call runs appear here.'));
    var t = pvBox('Today', 'Sample call title', 'Sample time. Sample note about the call.', 'dash');
    var c = el('div', 'ctas'); c.style.marginTop = '16px'; c.appendChild(pvBtn('Join the call')); c.appendChild(pvBtn('Read the digest', true)); t.appendChild(c); two.appendChild(t); box.appendChild(two);
  }
  function pvCommunity(box) {
    box.appendChild(pvChips(['Boards', 'Messages', 'Rules and safety', 'Join']));
    var boards = el('div', 'sec'); boards.style.paddingTop = '8px'; boards.appendChild(pvH2('Boards'));
    var g = el('div', 'two'); g.appendChild(pvBox('Sample board', 'Sample board name', 'Sample description of what this board is for.'));
    var th = pvBox('Sample question', 'Sample question title', 'Sample question text. A question would be written here.');
    var r = el('div', 'pull'); r.style.margin = '14px 0 0'; r.appendChild(el('p', 'muted', 'Sample reply. An answer would appear here.')); th.appendChild(r); g.appendChild(th); boards.appendChild(g); box.appendChild(boards);
    var rules = el('div', 'sec'); rules.style.paddingTop = '32px'; rules.appendChild(pvH2('Rules and safety', 'Draft'));
    var ul = el('ul', 'list rules'); ['Sample rule one. Rule text appears here.', 'Sample rule two. Rule text appears here.', 'Sample rule three. Rule text appears here.'].forEach(function (x) { ul.appendChild(el('li', null, x)); }); rules.appendChild(ul);
    rules.appendChild(el('p', 'muted small', 'Draft. These are not the rules. The real rules are written before this opens.')); box.appendChild(rules);
    var jn = el('div', 'sec'); jn.style.paddingTop = '32px'; jn.appendChild(pvH2('Join', 'Example only'));
    var f = el('div', 'form'); f.setAttribute('role', 'group'); f.setAttribute('aria-label', 'Example join form, switched off');
    pvField(f, 'pv-name', 'First name'); pvField(f, 'pv-email', 'Email'); pvField(f, 'pv-goal', 'What are you building?', 'select');
    var ck = el('label', 'check'); ck.setAttribute('for', 'pv-18'); var cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 'pv-18'; cb.disabled = true; ck.appendChild(cb); ck.appendChild(el('span', null, ' Sample agreement text.')); f.appendChild(ck);
    var jb = pvBtn('Join'); jb.style.marginTop = '18px'; f.appendChild(jb); f.appendChild(el('p', 'muted small', 'This is an example. The form is switched off and nothing is collected or saved.')); jn.appendChild(f); box.appendChild(jn);
  }
  var PV = { 'stories': ['Stories', 'Stories grouped by topic', pvStories], 'daily-call': ['Daily call', 'The daily call', pvDaily], 'community': ['Community', 'Community', pvCommunity] };
  function renderPreview(key) {
    var sec = document.querySelector('[data-view="preview"]'), body = $('pv-body'), spec = PV[key]; clear(body);
    $('pv-back').href = '#' + key; $('pv-back').textContent = 'Back to ' + spec[0];
    $('h-pv').textContent = spec[0] + ': sample layout'; $('pv-lede').textContent = spec[1] + '. Everything below is a sample.';
    spec[2](body);
    var cr = sec.querySelector('nav.crumb'); if (!cr) { cr = document.createElement('nav'); cr.className = 'crumb eyebrow'; cr.setAttribute('aria-label', 'Breadcrumb'); sec.insertBefore(cr, $('h-pv')); }
    clear(cr); var l = el('span', 'label'); var ha = el('a', null, 'Home'); ha.href = '#home'; l.appendChild(ha); l.appendChild(document.createTextNode(' / ')); var sa = el('a', null, spec[0]); sa.href = '#' + key; l.appendChild(sa); l.appendChild(document.createTextNode(' / Preview')); cr.appendChild(l);
  }

  function card(href, img, alt, label, title, text) {
    var a = el('a', 'card'); a.href = href;
    if (img) { var i = el('img'); suSetImg(i, img); i.alt = alt || ''; i.loading = 'lazy'; a.appendChild(i); }
    var b = el('div', 'body'); b.appendChild(el('span', 'label', label)); b.appendChild(el('h2', null, title));
    if (text) b.appendChild(el('p', null, text));
    a.appendChild(b); return a;
  }
  function vidTime(s) { var m = Math.floor(s / 60), x = s % 60; return m + ':' + (x < 10 ? '0' : '') + x; }
  function isWatched(v) { return !!(window.SUCourses && window.SUCourses.isWatched && window.SUCourses.isWatched(v.key)); }
  function playerFor(v, big) {
    var vid = document.createElement('video'); vid.controls = true; vid.preload = 'metadata'; vid.playsInline = true;
    vid.setAttribute('aria-label', v.title); vid.src = v.src; vid.style.cssText = 'display:block;width:100%;max-width:' + (big ? '960' : '720') + 'px;background:#000';
    if (v.captions) { var tk = document.createElement('track'); tk.kind = 'captions'; tk.srclang = 'en'; tk.label = 'English'; tk.src = v.captions; tk.default = true; vid.appendChild(tk); }
    return vid;
  }
  function openVideo(v, host, ticker, big) {
    var vid = playerFor(v, big); host.appendChild(vid);
    if (window.SUCourses && window.SUCourses.watch) window.SUCourses.watch(vid, v.key, function () { if (ticker) ticker.hidden = false; });
    if (v.transcript) { var dt = document.createElement('details'); dt.style.marginTop = '8px'; var sm = document.createElement('summary'); sm.textContent = 'Transcript'; dt.appendChild(sm); dt.appendChild(el('p', 'muted small', v.transcript)); host.appendChild(dt); }
    vid.setAttribute('tabindex', '-1'); vid.focus(); var pr = vid.play(); if (pr && pr.catch) pr.catch(function () {});
  }
  function videoCardX(v) {
    var card = el('div', 'vc'), btn = el('button', 'vc-open'); btn.type = 'button'; btn.setAttribute('aria-label', 'Play video: ' + v.title + (v.dur ? ', ' + vidTime(v.dur) : ''));
    var fig = el('span', 'vfig');
    if (v.poster) { var im = el('img'); suSetImg(im, v.poster); im.alt = ''; im.loading = 'lazy'; fig.appendChild(im); }
    fig.appendChild(el('span', 'vbadge', 'Play'));
    if (v.dur) fig.appendChild(el('span', 'vdur', vidTime(v.dur)));
    var tick = el('span', 'vtick', '✓ Watched'); tick.hidden = !isWatched(v); fig.appendChild(tick);
    btn.appendChild(fig); btn.appendChild(el('span', 'vtitle', v.title)); card.appendChild(btn);
    btn.addEventListener('click', function () { card.classList.add('open'); card.removeChild(btn); var head = el('p', 'vtitle'); head.textContent = v.title; var host = el('div'); host.appendChild(head); var t2 = el('span', 'vtick on', '✓ Watched'); t2.hidden = !isWatched(v); host.appendChild(t2); card.appendChild(host); openVideo(v, host, t2, false); });
    return card;
  }
  function renderWatch(wid, lid) {
    var w = $(wid); if (!w) return;
    var vids = ((D.site && D.site.videos) || []).filter(function (v) { return !v.soon; });
    var list = $(lid); clear(list);
    if (!vids.length) { w.hidden = true; return; }
    w.hidden = false;
    var feat = vids.filter(function (v) { return v.key === 'video1'; })[0] || vids[0];
    var fe = el('div', 'vfeat'), bg = el('img', 'vfeat-bg'); suSetImg(bg, 'img/module-m-start.jpg'); bg.alt = ''; fe.appendChild(bg);
    var fb = el('div', 'vfeat-body'); fb.appendChild(el('span', 'label', 'Start here')); var fh = el('h2'); fh.textContent = feat.title; fb.appendChild(fh);
    if (feat.desc) fb.appendChild(el('p', null, feat.desc));
    if (isWatched(feat)) { var ft = el('span', 'vtick on', '\u2713 Watched'); fb.appendChild(ft); }
    var fp = el('button', 'btn', 'Play' + (feat.dur ? ' (' + vidTime(feat.dur) + ')' : '')); fp.type = 'button'; fb.appendChild(fp); fe.appendChild(fb);
    fp.addEventListener('click', function () { clear(fe); fe.classList.add('open'); var host = el('div', 'vfeat-player'); var ft2 = el('span', 'vtick on', '\u2713 Watched'); ft2.hidden = !isWatched(feat); host.appendChild(ft2); fe.appendChild(host); openVideo(feat, host, ft2, true); });
    list.appendChild(fe);
    var groups = [], seen = {};
    vids.forEach(function (v) { if (v === feat) return; var k = v.cs || 'other'; if (!seen[k]) { seen[k] = { cs: k, v0: v, items: [] }; groups.push(seen[k]); } seen[k].items.push(v); });
    groups.forEach(function (gp) {
      var head = el('div', 'vgroup-head'); var v0 = gp.v0;
      if (v0.cc) { var ci = el('img'); suSetImg(ci, v0.cc); ci.alt = v0.ca || ''; ci.loading = 'lazy'; head.appendChild(ci); }
      var ht = el('div'); ht.appendChild(el('span', 'label', v0.cl || 'Videos')); var h2 = el('h2'); if (v0.cs) { var ha = el('a'); ha.href = '#course-' + v0.cs; ha.textContent = v0.ct || v0.cl; h2.appendChild(ha); } else h2.textContent = 'More videos'; ht.appendChild(h2); ht.appendChild(el('p', 'muted small', gp.items.length + (gp.items.length === 1 ? ' video' : ' videos'))); head.appendChild(ht); list.appendChild(head);
      var grid = el('div', 'vgrid'); gp.items.forEach(function (v) { grid.appendChild(videoCardX(v)); }); list.appendChild(grid);
    });
  }
  var storageOK = (function () { try { localStorage.setItem('su.t', '1'); localStorage.removeItem('su.t'); return true; } catch (e) { return false; } })();
  function renderHome() {
    var sm = window.SUCourses && window.SUCourses.summary ? window.SUCourses.summary() : [];
    var rs = window.SUCourses && window.SUCourses.resume ? window.SUCourses.resume() : null;
    var cta = $('hero-cta'), note = $('hero-note');
    if (cta) {
      var cont = rs && sm.some(function (x) { return x.started && !x.finished; }), ctg = FC ? contTarget(flowState()) : null;
      if (cont) { cta.textContent = 'Continue: ' + (ctg ? ctg.i.title : (rs.title || 'where you left off')); cta.href = ctg ? fHref(ctg.c, ctg.m, ctg.i) : rs.href; } else { cta.textContent = 'Start here'; cta.href = '#lesson-book-1-m-a1-i-a1-1'; }
      if (note) { clear(note); if (cont) note.textContent = 'Your place is saved in this browser.'; else ['Read one lesson.', 'Write for five minutes.', 'Pick up where you left off.'].forEach(function (t) { var ln = el('span', null, t); ln.style.display = 'block'; note.appendChild(ln); }); }
    }
    if (!storageOK && !$('storage-warn')) { var w = el('div', 'note', 'Your browser is blocking storage, so your progress, notes and answers will not be kept when you close this page.'); w.id = 'storage-warn'; w.style.margin = '0 0 24px'; var hc = $('course-cards'); if (hc && hc.parentNode) hc.parentNode.insertBefore(w, hc); }
    var box = $('course-cards'); if (!box) return; clear(box);
    if (!$('home-search') && window.SUCourses && window.SUCourses.searchBox && box.parentNode && box.parentNode.parentNode) { var hs = el('div', 'sec'); hs.id = 'home-search'; hs.appendChild(window.SUCourses.searchBox()); box.parentNode.parentNode.insertBefore(hs, box.parentNode); }
    sm.forEach(function (x) {
      var cd = el('div', 'card wide'), bd = el('div', 'body');
      if (x.cover) { var ci = el('img'); suSetImg(ci, x.cover); ci.alt = x.coverAlt || ''; ci.loading = 'lazy'; cd.appendChild(ci); }
      bd.appendChild(el('span', 'label', x.label));
      var h = el('h2'); var ha = el('a', null, x.title); ha.href = x.courseHref; h.appendChild(ha); bd.appendChild(h);
      bd.appendChild(el('p', null, x.outcome));
      var bar = el('div', 'prog'); var bb = el('b'); bb.style.width = pct(x.done, x.n); bar.appendChild(bb); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', x.label + ': ' + x.done + ' of ' + x.n + ' parts done'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(x.n)); bar.setAttribute('aria-valuenow', String(x.done)); bd.appendChild(bar);
      var f = el('div', 'foot'); f.appendChild(el('span', 'ph', x.done + ' of ' + x.n + ' parts done'));
      var go = el('a', 'btn ghost', x.finished ? 'Finished: see summary' : (x.started ? 'Continue' : 'Start the course')); go.href = x.href;
      if (FC && x.started && !x.finished) { for (var q = 0; q < FC.length; q++) if (FC[q].slug === x.slug) { var tq = targetIn(FC[q], flowState()); if (tq) go.href = fHref(tq.c, tq.m, tq.i); } }
      f.appendChild(go); bd.appendChild(f);
      cd.appendChild(bd); box.appendChild(cd);
    });
    renderToday();
    renderStrip();
    renderPath();
    renderDash();
  }

  /* ---------- student flow (preview 2026-12-12) ----------
     Your path on Home, the where-you-are bar on lessons, the next step after Mark done, and the module and course checkpoints.
     Reads the same browser-only progress courses.js keeps (localStorage 'stepup.v1.courses'). It never writes it. */
  var FKEY = 'stepup.v1.courses', FC = null, fcLoading = false, justDone = null;
  function flowState() { try { var r = JSON.parse(localStorage.getItem(FKEY) || 'null'); return (r && r.schema === 1 && r.items && typeof r.items === 'object') ? r.items : {}; } catch (e) { return {}; } }
  window.SU_WHEREBAR = true;
  function fReady(i) { return window.SUCourses && window.SUCourses.isReady ? window.SUCourses.isReady(i) : !!(i.lesson || i.video || i.video_soon || i.kind === 'level_check' || i.kind === 'workshop'); }   // one rule: isReady() from courses.js
  function fHref(c, m, i) { return '#lesson-' + c.slug + '-' + m.id + '-' + i.id; }
  function fSeq(c) { var a = []; c.modules.forEach(function (m) { m.items.forEach(function (i) { if (fReady(i)) a.push({ c: c, m: m, i: i }); }); }); return a; }
  function fHandled(st, i) { return st[i.id] === 'done' || st[i.id] === 'skipped'; }
  function fCount(c, st) { var s = fSeq(c), d = 0, k = 0; s.forEach(function (x) { if (st[x.i.id] === 'done') d++; else if (st[x.i.id] === 'skipped') k++; }); return { n: s.length, done: d, skipped: k, left: s.length - d - k }; }
  function fModDone(m, st) { var r = m.items.filter(fReady); return r.length > 0 && r.every(function (i) { return fHandled(st, i); }); }
  function fModCount(c, st) { var n = 0, d = 0; c.modules.forEach(function (m) { if (!m.items.some(fReady)) return; n++; if (fModDone(m, st)) d++; }); return { n: n, done: d }; }
  function fFirstOpen(c, st) { var s = fSeq(c); for (var x = 0; x < s.length; x++) if (!fHandled(st, s[x].i)) return s[x]; return null; }
  function fFirstLesson(c) { var s = fSeq(c); for (var x = 0; x < s.length; x++) if (s[x].i.lesson) return s[x]; return s[0] || null; }
  function fFind(h) {
    if (!FC) return null;
    for (var a = 0; a < FC.length; a++) {
      var c = FC[a]; if (h === 'done-' + c.slug) return { kind: 'done', c: c, ci: a }; if (h === 'course-' + c.slug) return { kind: 'course', c: c, ci: a };
      for (var b = 0; b < c.modules.length; b++) {
        var m = c.modules[b]; if (h === 'module-' + c.slug + '-' + m.id) return { kind: 'module', c: c, ci: a, m: m, mi: b };
        for (var d = 0; d < m.items.length; d++) if (h === 'lesson-' + c.slug + '-' + m.id + '-' + m.items[d].id) return { kind: 'item', c: c, ci: a, m: m, mi: b, i: m.items[d] };
      }
    }
    return null;
  }
  function fBar(done, n, label) {
    var bar = el('div', 'prog'), b = el('b'); b.style.width = pct(done, n); bar.appendChild(b);
    bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', label); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(n)); bar.setAttribute('aria-valuenow', String(done));
    return bar;
  }
  function fLink(href, text, cls) { var a = el('a', cls, text); a.href = href; return a; }
  function flowLoad() {
    if (FC || fcLoading) return; fcLoading = true;
    var ids = (D.site && D.site.courses) || [];
    Promise.all(ids.map(function (id) { return getJSON('courses/' + id + '.json'); })).then(function (cs) { FC = cs; engInit(); renderHome(); flowDecorate(); }).catch(function () { fcLoading = false; });
  }

  /* 1. Home: Your path */
  function renderPath() {
    var home = document.querySelector('[data-view="home"]'), hero = home && home.querySelector('.hero'); if (!hero) return;
    if (!FC) { flowLoad(); return; }
    var st = flowState(), sec = $('your-path');
    if (!sec) { sec = el('section', 'sec flowpath'); sec.id = 'your-path'; sec.setAttribute('aria-labelledby', 'h-path'); hero.parentNode.insertBefore(sec, hero.nextSibling); }
    clear(sec);
    var counts = FC.map(function (c) { return fCount(c, st); }), anyDone = counts.some(function (k) { return k.done + k.skipped > 0; }) || !!(window.SUCourses && window.SUCourses.last && window.SUCourses.last()), here = -1;
    for (var x = 0; x < counts.length; x++) if (counts[x].left > 0) { here = x; break; }
    var ctH = anyDone ? contTarget(st) : null; if (ctH) { for (var z = 0; z < FC.length; z++) if (FC[z] === ctH.c) here = z; }
    var top = el('div', 'pathhead'), ht = el('div'); ht.appendChild(el('span', 'label', 'Your path')); var h2 = el('h2', 'h2', FC.length + ' courses'); h2.id = 'h-path'; ht.appendChild(h2); top.appendChild(ht);
    var go;
    if (!anyDone) { var l1 = fFirstLesson(FC[0]); go = fLink(l1 ? fHref(FC[0], l1.m, l1.i) : '#course-' + FC[0].slug, 'Start ' + FC[0].label, 'btn'); }
    else if (here >= 0) { var ct0 = contTarget(st); go = ct0 ? fLink(fHref(ct0.c, ct0.m, ct0.i), 'Continue: ' + ct0.i.title, 'btn') : fLink('#course-' + FC[here].slug, 'Continue ' + FC[here].label, 'btn'); if (ct0) { for (var y = 0; y < FC.length; y++) if (FC[y] === ct0.c) here = y; } }
    else go = fLink('#progress', 'All courses complete: see your progress', 'btn ghost');
    go.classList.add('pathgo'); if (anyDone) { go.className = 'pathgo quiet'; if (here >= 0) { go.textContent = 'See ' + FC[here].label; go.href = '#course-' + FC[here].slug; } } top.appendChild(go); sec.appendChild(top);
    var ol = el('ol', 'pathlist');
    FC.forEach(function (c, ci) {
      var k = counts[ci], dn = k.done + k.skipped, li = el('li', 'pathstep' + (ci === here ? ' here' : '') + (k.n > 0 && k.left === 0 ? ' fin' : ''));
      if (ci === here) li.setAttribute('aria-current', 'step');
      var row = el('div', 'pathtop'); var num = el('span', 'pathnum', k.n > 0 && k.left === 0 ? '✓' : String(ci + 1)); num.setAttribute('aria-hidden', 'true'); row.appendChild(num);
      if (ci === here) row.appendChild(el('span', 'pathhere', 'You are here'));
      if (c.cover_image) { var pim = el('img', 'pathimg'); suSetImg(pim, c.cover_image); pim.alt = ''; pim.loading = 'lazy'; li.insertBefore(pim, li.firstChild); }
      li.appendChild(row);
      li.appendChild(el('span', 'label', c.label));
      li.appendChild(fLink('#course-' + c.slug, c.title, 'pathname'));
      li.appendChild(fBar(dn, k.n, c.label + ': ' + dn + ' of ' + k.n + ' parts done'));
      li.appendChild(el('span', 'muted small', dn + ' of ' + k.n + ' parts done'));
      ol.appendChild(li);
    });
    sec.appendChild(ol);
  }

  /* 2 to 5: course views, added after courses.js draws each page (it fires su-progress at the end of every render) */
  function flowDecorate() {
    var root = $('courses-root'); if (!root || !root.firstChild) return;
    if (!FC) { flowLoad(); return; }
    var h = (location.hash || '').slice(1), jd = justDone; justDone = null;
    if (h === 'progress') { var h1p = root.querySelector('h1'); if (h1p && h1p.textContent === 'My progress') progressDash(root, flowState()); return; }
    var f = fFind(h); if (!f) return;
    var h1 = root.querySelector('h1'), t = h1 ? h1.textContent : '';
    var st = flowState();
    if (f.kind === 'item' && t === f.i.title) { whereBar(root, f, st); if (jd && jd.h === h) nextPanel(root, f, st, jd); }
    else if (f.kind === 'module' && t === f.m.title) moduleCard(root, f, st);
    else if (f.kind === 'done' && t.indexOf(f.c.label) >= 0) courseCard(root, f, st);
    else if (f.kind === 'course' && t === f.c.title) courseHero(root, f, st);
  }

  /* 2. Lesson: where you are */
  function whereBar(root, f, st) {
    var old = $('where-bar'); if (old) old.parentNode.removeChild(old);
    var c = f.c, m = f.m, k = fCount(c, st), dn = k.done + k.skipped, rd = m.items.filter(fReady), pos = rd.indexOf(f.i) + 1;
    var wb = el('div', 'wherebar'); wb.id = 'where-bar'; wb.setAttribute('role', 'group'); wb.setAttribute('aria-label', 'Where you are');
    var line = el('p', 'whereline'), txt = c.label + ' · Module ' + (f.mi + 1) + ' of ' + c.modules.length + (pos > 0 ? ' · Part ' + pos + ' of ' + rd.length : '');
    line.appendChild(el('span', 'label', txt)); line.appendChild(el('span', 'label wherepct', pct(dn, k.n).replace('%', '') + '% of ' + c.label));
    wb.appendChild(line); wb.appendChild(fBar(dn, k.n, c.label + ' progress: ' + dn + ' of ' + k.n + ' parts done'));
    root.insertBefore(wb, root.firstChild);
  }

  /* 3. Next step after Mark done */
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('#courses-root .ctrl button, #courses-root .bottombar button.mid');
    if (b && b.textContent.trim() === 'Mark done') justDone = { h: (location.hash || '').slice(1), bottom: !!b.closest('.bottombar') };
  }, true);
  function nextPanel(root, f, st, jd) {
    var c = f.c, m = f.m, s = fSeq(c), k = -1; for (var x = 0; x < s.length; x++) if (s[x].i === f.i) { k = x; break; }
    if (k < 0) return;
    var nx = s[k + 1] || null, lastInMod = !nx || nx.m !== m, modDone = fModDone(m, st);
    var msg = lastInMod ? (modDone ? 'Module complete.' : 'Done. That was the last part of this module.') : 'Done.';
    var p = el('p'); p.setAttribute('role', 'status');
    var pan = el('div', 'nextpanel'); pan.id = 'next-panel'; pan.appendChild(p);
    var go = nx ? fLink(fHref(c, nx.m, nx.i), (lastInMod ? 'Start next module' : 'Next') + ' →', 'btn') : fLink('#done-' + c.slug, 'Finish this course →', 'btn');
    if (nx) go.setAttribute('aria-label', (lastInMod ? 'Start next module: ' : 'Next: ') + nx.i.title);
    pan.appendChild(go);
    var anchor = jd.bottom ? root.querySelector('nav.stepnav') : root.querySelector('.ctrl:not(.stepnav)');
    if (!anchor) return;
    if (jd.bottom) anchor.parentNode.insertBefore(pan, anchor); else anchor.parentNode.insertBefore(pan, anchor.nextSibling);
    setTimeout(function () {   // filled after insertion so screen readers announce it
      p.appendChild(document.createTextNode(msg + ' '));
      if (nx) { p.appendChild(document.createTextNode('Up next: ')); p.appendChild(el('b', null, nx.i.title)); }
      else p.appendChild(document.createTextNode('That was the last part of this course.'));
    }, 60);
    if (!jd.bottom) { try { go.focus({ preventScroll: true }); } catch (e) {} }
  }

  /* 4. Module complete checkpoint */
  function moduleCard(root, f, st) {
    var old = $('mod-done'); if (old) old.parentNode.removeChild(old);
    var c = f.c, m = f.m; if (!fModDone(m, st)) return;
    var mc = fModCount(c, st), card = el('section', 'flowcard'); card.id = 'mod-done'; card.setAttribute('aria-labelledby', 'h-mod-done');
    var h2 = el('h2', 'h2'); h2.id = 'h-mod-done'; var ck = el('span', 'flowcheck', '✓'); ck.setAttribute('aria-hidden', 'true'); h2.appendChild(ck); h2.appendChild(document.createTextNode('Module complete')); card.appendChild(h2);
    card.appendChild(el('p', null, 'Modules complete in ' + c.label + ': ' + mc.done + ' of ' + mc.n + '.'));
    card.appendChild(fBar(mc.done, mc.n, c.label + ': ' + mc.done + ' of ' + mc.n + ' modules complete'));
    if (m.recap_ideas && m.recap_ideas.length) { card.appendChild(el('span', 'label', 'Key ideas from this module')); var ro = el('ol'); m.recap_ideas.forEach(function (t) { ro.appendChild(el('li', null, t)); }); card.appendChild(ro); }
    var nm = null; for (var b = f.mi + 1; b < c.modules.length && !nm; b++) { var r = c.modules[b].items.filter(fReady); if (r.length) nm = { m: c.modules[b], i: r[0] }; }
    var ct = el('div', 'ctas');
    if (nm) { var a = fLink(fHref(c, nm.m, nm.i), 'Start next module', 'btn'); a.setAttribute('aria-label', 'Start next module: ' + nm.m.title); ct.appendChild(a); }
    else ct.appendChild(fLink('#done-' + c.slug, 'Finish this course', 'btn'));
    card.appendChild(ct);
    var lede = root.querySelector('p.lede'), h1 = root.querySelector('h1'), after = lede || h1; if (!after) return;
    after.parentNode.insertBefore(card, after.nextSibling);
  }

  /* 5. Course complete, or keep going */
  function courseCard(root, f, st) {
    var old = $('course-done'); if (old) old.parentNode.removeChild(old);
    var c = f.c, k = fCount(c, st), mc = fModCount(c, st), card = el('section', 'flowcard'); card.id = 'course-done'; card.setAttribute('aria-labelledby', 'h-course-done');
    var h2 = el('h2', 'h2'); h2.id = 'h-course-done'; var ct = el('div', 'ctas');
    if (k.n > 0 && k.left === 0) {
      var ck = el('span', 'flowcheck', '✓'); ck.setAttribute('aria-hidden', 'true'); h2.appendChild(ck); h2.appendChild(document.createTextNode('Course complete')); card.appendChild(h2);
      card.appendChild(el('p', null, k.done + (k.done === 1 ? ' part' : ' parts') + ' done' + (k.skipped ? ', ' + k.skipped + ' skipped' : '') + ' · ' + mc.done + ' of ' + mc.n + ' modules complete.'));
      var nextC = FC[f.ci + 1] || null;
      if (nextC) { var nl = fFirstLesson(nextC); ct.appendChild(fLink(nl ? fHref(nextC, nl.m, nl.i) : '#course-' + nextC.slug, 'Start ' + nextC.label, 'btn')); }
      else {
        var open = -1; for (var x = 0; x < FC.length; x++) if (fCount(FC[x], st).left > 0) { open = x; break; }
        if (open < 0) { card.appendChild(el('p', 'lede small', 'All courses complete.')); ct.appendChild(fLink('#progress', 'See your progress', 'btn ghost')); }
        else { var fo = fFirstOpen(FC[open], st); ct.appendChild(fLink(fo ? fHref(FC[open], fo.m, fo.i) : '#course-' + FC[open].slug, 'Continue ' + FC[open].label, 'btn')); }
      }
    } else {
      h2.appendChild(document.createTextNode('Keep going')); card.appendChild(h2);
      card.appendChild(el('p', null, 'Modules complete in ' + c.label + ': ' + mc.done + ' of ' + mc.n + '.'));
      card.appendChild(fBar(mc.done, mc.n, c.label + ': ' + mc.done + ' of ' + mc.n + ' modules complete'));
      var fo2 = targetIn(c, st) || fFirstOpen(c, st); if (fo2) { Array.prototype.forEach.call(root.querySelectorAll('a.btn'), function (a) { if (/^Continue/.test(a.textContent.trim()) && !card.contains(a)) { var pp = a.parentNode; pp.removeChild(a); if (pp.classList && pp.classList.contains('ctas') && !pp.children.length) pp.parentNode.removeChild(pp); } }); ct.appendChild(fLink(fHref(c, fo2.m, fo2.i), 'Continue: ' + fo2.i.title, 'btn')); }
    }
    card.appendChild(ct);
    var lede = root.querySelector('p.lede'), h1 = root.querySelector('h1'), after = lede || h1; if (!after) return;
    after.parentNode.insertBefore(card, after.nextSibling);
  }
  /* ---------- design pass v2 (preview 2026-12-12-v2) ----------
     One Continue target everywhere, the learner dashboard, the richer course page, the progress dashboard,
     daily goal, badges and celebrations. Engagement data lives under its own key (stepup.v2.engage);
     the progress format in stepup.v1.courses is read, never written, from here. */
  var EKEY = 'stepup.v2.engage', E = null, prevDone = null;
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function eFresh() { return { v: 1, goal: 1, daily: {}, badges: {}, seen: {}, init: false }; }
  function eLoad() { try { var r = JSON.parse(localStorage.getItem(EKEY) || 'null'); if (r && r.v === 1) { r.daily = r.daily || {}; r.badges = r.badges || {}; if (!r.seen || typeof r.seen !== 'object' || Array.isArray(r.seen)) r.seen = {}; if ([1, 2, 3].indexOf(r.goal) < 0) r.goal = 1; return r; } } catch (e) {} return eFresh(); }
  function eSave() { try { var ks = Object.keys(E.daily).sort(); if (ks.length > 120) ks.slice(0, ks.length - 120).forEach(function (k) { delete E.daily[k]; }); localStorage.setItem(EKEY, JSON.stringify(E)); } catch (e) {} }
  function doneSet(st) { var o = {}; Object.keys(st).forEach(function (k) { if (st[k] === 'done') o[k] = 1; }); return o; }
  function findItem(id) { if (!FC) return null; for (var a = 0; a < FC.length; a++) { var c = FC[a]; for (var b = 0; b < c.modules.length; b++) { var m = c.modules[b]; for (var d = 0; d < m.items.length; d++) if (m.items[d].id === id) return { c: c, ci: a, m: m, mi: b, i: m.items[d] }; } } return null; }
  function lessonsDone(st) { var n = 0; (FC || []).forEach(function (c) { c.modules.forEach(function (m) { m.items.forEach(function (i) { if (i.lesson && st[i.id] === 'done') n++; }); }); }); return n; }
  function streak() { return window.SUCourses && window.SUCourses.streak ? window.SUCourses.streak() : 0; }
  var BADGES = [
    ['first-lesson', 'First lesson', 'Finish one lesson', function (st) { return lessonsDone(st) >= 1; }],
    ['first-module', 'First module', 'Complete a whole module', function (st) { return FC.some(function (c) { return c.modules.some(function (m) { return fModDone(m, st) && m.items.some(function (i) { return st[i.id] === 'done'; }); }); }); }],
    ['first-course', 'First course', 'Complete a whole course', function (st) { return FC.some(function (c) { var k = fCount(c, st); return k.n > 0 && k.left === 0 && k.done > 0; }); }],
    ['streak-7', '7-day streak', 'Open a lesson 7 days in a row', function () { return streak() >= 7; }],
    ['lessons-25', '25 lessons', 'Finish 25 lessons', function (st) { return lessonsDone(st) >= 25; }],
    ['lessons-100', '100 lessons', 'Finish 100 lessons', function (st) { return lessonsDone(st) >= 100; }],
    // preview v4: every one of the 8 business plan parts has at least one non-empty answer (stepup.v3.plan, kept by courses.js)
    ['plan-builder', 'Plan builder', 'Write something in all 8 parts of your business plan', function () { return !!(window.SUCourses && window.SUCourses.planAllStarted && window.SUCourses.planAllStarted()); }]
  ];
  function badgeCheck(st, quiet) {
    var got = [];
    BADGES.forEach(function (b) { if (!E.badges[b[0]] && b[3](st)) { E.badges[b[0]] = todayKey(); got.push(b[1]); } });
    if (got.length) { eSave(); if (!quiet) toast2('Badge earned: ' + got.join(', ')); }
  }
  function engInit() {
    if (E || !FC) return; E = eLoad(); var st = flowState(); prevDone = doneSet(st);
    if (!E.init) E.init = true;
    badgeCheck(st, true); eSave();
    window.addEventListener('su-progress', engTick);
  }
  // after Delete or Import: reload engage data, re-check badges quietly (no toasts for ones already earned), drop any pending pop-ups
  window.addEventListener('su-engage-reset', function () { pendToast = null; var tt = $('toast'); if (tt) tt.classList.remove('on'); var cb = $('celebrate'); if (cb && cb.parentNode) cb.parentNode.removeChild(cb); if (!FC) { E = null; return; } E = eLoad(); var st = flowState(); prevDone = doneSet(st); badgeCheck(st, true); eSave(); });
  // preview v4: a business plan answer was saved; check badges (one toast at most, held back while a celebration shows)
  window.addEventListener('su-plan', function () { if (!E || !FC) return; badgeCheck(flowState(), !!$('celebrate')); });
  function engTick() {
    if (!E || !FC) return; var st = flowState(), now = doneSet(st), fresh = Object.keys(now).filter(function (k) { return !prevDone[k]; });
    prevDone = now; if (!fresh.length) { badgeCheck(st, !!$('celebrate')); return; }
    var tk = todayKey(), before = E.daily[tk] || 0; if (!E.seen[tk]) E.seen = {}; if (!E.seen[tk]) E.seen[tk] = {};
    fresh.forEach(function (id) { var fi = findItem(id); if (fi && fi.i.lesson && !E.seen[tk][id]) { E.seen[tk][id] = 1; E.daily[tk] = (E.daily[tk] || 0) + 1; } }); eSave();
    var cel = null;
    fresh.forEach(function (id) {
      var f = findItem(id); if (!f) return; var k = fCount(f.c, st);
      if (k.n > 0 && k.left === 0) cel = { kind: 'course', title: 'Course complete', text: f.c.label + ': ' + f.c.title, href: '#done-' + f.c.slug, go: 'See your summary' };
      else if (!cel && fModDone(f.m, st)) { var mc = fModCount(f.c, st); cel = { kind: 'module', title: 'Module complete', text: f.m.title + ' · ' + mc.done + ' of ' + mc.n + ' modules in ' + f.c.label, href: '#module-' + f.c.slug + '-' + f.m.id, go: 'See key ideas' }; }
    });
    if (cel) celebrate(cel);
    if (before < E.goal && (E.daily[tk] || 0) >= E.goal) toast2('Daily goal met: ' + E.goal + ' of ' + E.goal + ' today');
    badgeCheck(st, !!cel || !!$('celebrate'));
    if (location.hash === '#home' || !location.hash) renderDash();
  }
  var pendToast = null;   // a toast that arrives while a celebration is on screen waits until it closes
  function celGone() { if (pendToast && !$('celebrate')) { var p = pendToast; pendToast = null; setTimeout(function () { toast2(p); }, 250); } }
  function toast2(m) { if ($('celebrate')) { pendToast = m; return; } var t = $('toast'); if (!t) return; t.textContent = m; t.classList.add('on'); clearTimeout(toast2.t); toast2.t = setTimeout(function () { t.classList.remove('on'); }, 3400); }
  function celebrate(o) {
    var old = $('celebrate'); if (old) old.parentNode.removeChild(old);
    var c = el('div', 'celebrate ' + o.kind); c.id = 'celebrate'; c.setAttribute('role', 'status'); c.setAttribute('aria-live', 'polite');
    var burst = el('span', 'burst'); burst.setAttribute('aria-hidden', 'true'); for (var n = 0; n < 6; n++) { var r = el('i'); r.style.setProperty('--a', (n * 60) + 'deg'); burst.appendChild(r); } burst.appendChild(el('span', 'burstck', '✓')); c.appendChild(burst);
    var tx = el('div', 'celtext'); tx.appendChild(el('b', null, o.title)); tx.appendChild(el('span', null, o.text)); c.appendChild(tx);
    c.appendChild(fLink(o.href, o.go, 'btn ghost'));
    var x = el('button', 'celx', '×'); x.type = 'button'; x.setAttribute('aria-label', 'Close'); x.addEventListener('click', function () { c.classList.remove('on'); setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); celGone(); }, 300); }); c.appendChild(x);
    document.body.appendChild(c); requestAnimationFrame(function () { c.classList.add('on'); });
    clearTimeout(celebrate.t); celebrate.t = setTimeout(function () { c.classList.remove('on'); setTimeout(function () { c.hidden = true; if (c.parentNode) c.parentNode.removeChild(c); celGone(); }, 600); }, 7000);
  }

  /* one Continue target: the last-opened item if it is not done, else the next not-done item after it */
  function contTarget(st) {
    if (!FC) return null; var L = window.SUCourses && window.SUCourses.last ? window.SUCourses.last() : null;
    var all = []; FC.forEach(function (c) { fSeq(c).forEach(function (x) { all.push(x); }); });
    var at = -1; if (L) for (var k = 0; k < all.length; k++) if (all[k].c.slug === L.course && all[k].i.id === L.item) { at = k; break; }
    if (at >= 0 && !fHandled(st, all[at].i)) return all[at];
    for (var j = at + 1; j < all.length; j++) if (!fHandled(st, all[j].i)) return all[j];
    for (var q = 0; q < all.length; q++) if (!fHandled(st, all[q].i)) return all[q];
    return null;
  }
  window.SUFlow = { contHref: function () { if (!FC) return null; var st = flowState(), any = Object.keys(st).some(function (k) { return st[k] === 'done' || st[k] === 'skipped'; }) || !!(window.SUCourses && window.SUCourses.last && window.SUCourses.last()); if (!any) return null; var t = contTarget(st); return t ? fHref(t.c, t.m, t.i) : null; } };
  function targetIn(c, st) {
    var L = window.SUCourses && window.SUCourses.last ? window.SUCourses.last() : null, s = fSeq(c), at = -1;
    if (L && L.course === c.slug) for (var k = 0; k < s.length; k++) if (s[k].i.id === L.item) { at = k; break; }
    if (at >= 0 && !fHandled(st, s[at].i)) return s[at];
    for (var j = at + 1; j < s.length; j++) if (!fHandled(st, s[j].i)) return s[j];
    return fFirstOpen(c, st);
  }
  function ring(done, n, size, label) {
    var p = n ? done / n : 0, r = 42, C = 2 * Math.PI * r, w = el('div', 'ring'); w.style.width = w.style.height = size + 'px';
    w.setAttribute('role', 'img'); w.setAttribute('aria-label', label);
    var C1 = C.toFixed(1), O1 = (C * (1 - p)).toFixed(1);
    w.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 100 100" aria-hidden="true"><circle class="ringbg" cx="50" cy="50" r="' + r + '"></circle><circle class="ringfg" cx="50" cy="50" r="' + r + '" stroke-dasharray="' + C1 + '" stroke-dashoffset="' + O1 + '"></circle></svg>');
    w.appendChild(el('span', 'ringnum', Math.round(100 * p) + '%')); return w;
  }
  function overall(st) { var n = 0, d = 0; (FC || []).forEach(function (c) { var k = fCount(c, st); n += k.n; d += k.done + k.skipped; }); return { n: n, d: d }; }
  function goalBox() {
    var tk = todayKey(), got = E ? (E.daily[tk] || 0) : 0, goal = E ? E.goal : 1;
    var b = el('div', 'stat goal'); b.appendChild(el('span', 'label', 'Your daily goal'));
    var dots = el('div', 'goaldots'); dots.setAttribute('role', 'img'); dots.setAttribute('aria-label', Math.min(got, goal) + ' of ' + goal + ' lessons today' + (got >= goal ? ', goal met' : ''));
    for (var n = 0; n < goal; n++) dots.appendChild(el('i', n < got ? 'on' : ''));
    b.appendChild(dots); b.appendChild(el('span', 'statnum', Math.min(got, goal) + ' of ' + goal)); b.appendChild(el('span', 'statlab', got >= goal ? 'Goal met' : (goal === 1 ? 'lesson today' : 'lessons today')));
    var pk = el('div', 'goalpick'); pk.setAttribute('role', 'group'); pk.setAttribute('aria-label', 'Lessons a day');
    [1, 2, 3].forEach(function (g) { var x = el('button', 'chip', String(g)); x.type = 'button'; x.setAttribute('aria-pressed', g === goal ? 'true' : 'false'); x.setAttribute('aria-label', g + (g === 1 ? ' lesson' : ' lessons') + ' a day'); x.addEventListener('click', function () { if (!E) return; E.goal = g; eSave(); var nb = goalBox(); b.parentNode.replaceChild(nb, b); var f = nb.querySelector('[aria-pressed="true"]'); if (f) f.focus(); }); pk.appendChild(x); });
    pk.appendChild(el('span', 'statlab', 'a day')); b.appendChild(pk); return b;
  }
  function streakBox() { var s = streak(), b = el('div', 'stat'); b.appendChild(el('span', 'label', 'Streak')); var fl = el('span', 'streakmark' + (s > 0 ? ' on' : ''), '▲'); fl.setAttribute('aria-hidden', 'true'); b.appendChild(fl); b.appendChild(el('span', 'statnum', String(s))); b.appendChild(el('span', 'statlab', s === 1 ? 'day in a row' : 'days in a row')); return b; }
  function ringBox(st) { var o = overall(st), b = el('div', 'stat ringstat'); b.appendChild(ring(o.d, o.n, 96, 'Overall progress: ' + o.d + ' of ' + o.n + ' parts done')); var t = el('div'); t.appendChild(el('span', 'label', 'All courses')); t.appendChild(el('span', 'statnum', o.d + ' of ' + o.n)); t.appendChild(el('span', 'statlab', 'parts done')); b.appendChild(t); return b; }

  /* B. Learner dashboard on Home */
  function renderDash() {
    var home = document.querySelector('[data-view="home"]'), hero = home && home.querySelector('.hero'); if (!hero || !FC) return;
    var st = flowState(), L = window.SUCourses && window.SUCourses.last ? window.SUCourses.last() : null, any = Object.keys(st).some(function (k) { return st[k] === 'done' || st[k] === 'skipped'; }) || !!L;
    var d = $('dash'); home.classList.toggle('returning', any);
    if (!any) { if (d) d.parentNode.removeChild(d); return; }
    if (!d) { d = el('section', 'dash'); d.id = 'dash'; d.setAttribute('aria-labelledby', 'h-dash'); home.insertBefore(d, home.firstChild); }
    clear(d);
    var hd = el('div', 'dashhead'); hd.appendChild(el('span', 'label', 'Your dashboard')); var h1 = el('h1', 'h1 dashh1', 'Welcome back'); h1.id = 'h-dash'; hd.appendChild(h1); d.appendChild(hd);
    var t = contTarget(st);
    if (t) {
      var cc = el('div', 'contcard'), img = t.m.image || t.c.cover_image;
      if (img) { var iw = el('div', 'contimg'), im = el('img'); suSetImg(im, img); im.alt = ''; iw.appendChild(im); cc.appendChild(iw); }
      var bd = el('div', 'contbody'); bd.appendChild(el('span', 'label', 'Continue · ' + t.c.label + ' · Module ' + (t.c.modules.indexOf(t.m) + 1) + ' of ' + t.c.modules.length));
      bd.appendChild(el('h2', 'h2', t.i.title)); bd.appendChild(el('p', 'muted', t.m.title + (t.i.minutes ? ' · about ' + t.i.minutes + ' min' : '')));
      var k = fCount(t.c, st); bd.appendChild(fBar(k.done + k.skipped, k.n, t.c.label + ': ' + (k.done + k.skipped) + ' of ' + k.n + ' parts done'));
      var go = fLink(fHref(t.c, t.m, t.i), 'Continue', 'btn'); go.setAttribute('aria-label', 'Continue: ' + t.i.title); bd.appendChild(go);
      cc.appendChild(bd); d.appendChild(cc);
    } else { var fin = el('div', 'contcard'), fb = el('div', 'contbody'); fb.appendChild(el('h2', 'h2', 'All open parts are done')); fb.appendChild(fLink('#progress', 'See your progress', 'btn')); fin.appendChild(fb); d.appendChild(fin); }
    var row = el('div', 'statrow'); row.appendChild(goalBox()); row.appendChild(streakBox()); row.appendChild(ringBox(st)); d.appendChild(row);
  }

  /* C. Richer course page */
  function courseHero(root, f, st) {
    var old = $('course-hero'); if (old) old.parentNode.removeChild(old); var oldL = $('course-learn'); if (oldL) oldL.parentNode.removeChild(oldL);
    var c = f.c, k = fCount(c, st), mins = 0, nl = 0; c.modules.forEach(function (m) { mins += +m.minutes || 0; m.items.forEach(function (i) { if (i.lesson && fReady(i)) nl++; }); });
    var hrs = Math.max(0.5, Math.round(mins / 30) / 2), sec = el('section', 'coursehero'); sec.id = 'course-hero'; sec.setAttribute('aria-label', 'About this course');
    if (c.cover_image) { var im = el('img', 'chimg'); suSetImg(im, c.cover_image); im.alt = c.cover_alt || ''; sec.appendChild(im); }
    var body = el('div', 'chbody'), facts = el('ul', 'chfacts');
    [[c.modules.length, c.modules.length === 1 ? 'module' : 'modules'], [k.n, k.n === 1 ? 'part' : 'parts'], ['About ' + hrs, hrs === 1 ? 'hour' : 'hours']].forEach(function (x) { var li = el('li'); li.appendChild(el('b', null, String(x[0]))); li.appendChild(el('span', null, ' ' + x[1])); facts.appendChild(li); });
    body.appendChild(facts);
    var pr = el('div', 'chprog'); pr.appendChild(ring(k.done + k.skipped, k.n, 64, c.label + ': ' + (k.done + k.skipped) + ' of ' + k.n + ' parts done')); pr.appendChild(el('span', 'muted small', (k.done + k.skipped) + ' of ' + k.n + ' parts done')); body.appendChild(pr);
    sec.appendChild(body);
    var wl = el('section', 'learn'); wl.id = 'course-learn'; wl.appendChild(el('h2', 'h3', 'What you will learn')); var ul = el('ul', 'learnlist');
    var mods = c.modules.filter(function (m) { return m.items.some(fReady); });
    mods.slice(0, 8).forEach(function (m) { ul.appendChild(el('li', null, m.title)); }); wl.appendChild(ul);
    if (mods.length > 8) wl.appendChild(el('p', 'muted small', 'And ' + (mods.length - 8) + ' more modules in the syllabus below.'));
    var lede = root.querySelector('p.lede'), h1 = root.querySelector('h1'), after = lede || h1; if (!after) return;
    after.parentNode.insertBefore(sec, after.nextSibling);
    var prim = root.querySelector('.ctas a.btn:not(.ghost)'), t = targetIn(c, st), L = window.SUCourses && window.SUCourses.last ? window.SUCourses.last() : null;
    if (prim && t && (k.done + k.skipped > 0 || (L && L.course === c.slug)) && k.left > 0) { prim.href = fHref(c, t.m, t.i); prim.textContent = 'Continue: ' + t.i.title; }
    if (prim) sec.parentNode.insertBefore(prim.parentNode, sec.nextSibling);
    var hm = Array.prototype.filter.call(root.querySelectorAll('h2'), function (x) { return x.textContent === 'Modules'; })[0];
    if (hm) { hm.textContent = 'Syllabus'; hm.parentNode.insertBefore(wl, hm); } else root.appendChild(wl);
  }

  /* G. My progress as a dashboard */
  function progressDash(root, st) {
    var old = $('pdash'); if (old) old.parentNode.removeChild(old);
    var ms = root.querySelector('.milestones'); if (ms) ms.parentNode.removeChild(ms);
    var d = el('section', 'pdash'); d.id = 'pdash'; d.setAttribute('aria-label', 'Your stats');
    var row = el('div', 'statrow four'); row.appendChild(ringBox(st)); row.appendChild(streakBox()); row.appendChild(goalBox());
    var ln = lessonsDone(st), dy = window.SUCourses && window.SUCourses.daysShown ? window.SUCourses.daysShown() : 0, sb = el('div', 'stat'); sb.appendChild(el('span', 'label', 'Lessons')); sb.appendChild(el('span', 'statnum', String(ln))); sb.appendChild(el('span', 'statlab', (ln === 1 ? 'lesson done' : 'lessons done') + ' · ' + dy + (dy === 1 ? ' day' : ' days') + ' shown up')); row.appendChild(sb);
    d.appendChild(row);
    var bh = el('h2', 'h3', 'Badges'); bh.style.marginTop = '32px'; d.appendChild(bh);
    var g = el('ul', 'badges'); BADGES.forEach(function (b) { var on = !!(E && E.badges[b[0]]), li = el('li', on ? 'earned' : ''); var ic = el('span', 'bico', on ? '\u2713' : '\u2013'); ic.setAttribute('aria-hidden', 'true'); li.appendChild(ic); li.appendChild(el('b', null, b[1])); li.appendChild(el('span', 'muted small', on ? 'Earned' : b[2])); g.appendChild(li); }); d.appendChild(g);
    d.appendChild(el('p', 'muted small', 'Counted in this browser only. A day counts when you open a lesson.'));
    var lede = root.querySelector('p.lede'), h1 = root.querySelector('h1'), after = lede || h1; if (!after) return;
    after.parentNode.insertBefore(d, after.nextSibling);
  }
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[data-jump]'); if (!a) return;
    var t = $(a.getAttribute('data-jump')); if (!t) return; e.preventDefault();
    var rm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; t.scrollIntoView({ behavior: rm ? 'auto' : 'smooth', block: 'start' });
    t.setAttribute('tabindex', '-1'); try { t.focus({ preventScroll: true }); } catch (x) {}
  });
  function lessonMode() { document.body.classList.toggle('inlesson', /^#lesson-/.test(location.hash)); }
  window.addEventListener('hashchange', lessonMode); lessonMode();
  var todayQs = null, todayTried = false;
  function renderToday() {
    var box = $('course-cards'); if (!box || !box.parentNode || !box.parentNode.parentNode || $('today-standup')) return;
    if (todayQs === null) { if (todayTried) return; todayTried = true; getJSON('daily-questions.json').then(function (a) { todayQs = a; renderToday(); }).catch(function () { todayQs = []; }); return; }
    if (!todayQs.length) return;
    var d = new Date(), day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000), q = todayQs[((day % todayQs.length) + todayQs.length) % todayQs.length];
    var sec = el('div', 'sec'); sec.id = 'today-standup'; sec.appendChild(el('span', 'label', 'Today\u2019s Stand-Up'));
    sec.appendChild(el('p', 'today-q', q.t));
    var go = el('a', 'btn ghost', 'Open the lesson'); go.href = q.h; var gp = el('p'); gp.appendChild(go); sec.appendChild(gp);
    var host = box.parentNode.parentNode; host.insertBefore(sec, $('home-search') || box.parentNode);
  }
  function renderStrip() {
    var w = $('watch'), list = $('watch-list'); if (!w || !list) return; clear(list);
    var vids = ((D.site && D.site.videos) || []).filter(function (v) { return !v.soon; }).slice(0, 4);
    if (!vids.length) { w.hidden = true; return; }
    w.hidden = false;
    var g = el('div', 'cards4');
    vids.forEach(function (v) { var c = el('a', 'card'); c.href = '#videos'; var b = el('div', 'body'); b.appendChild(el('span', 'label', v.group || 'Video')); b.appendChild(el('h3', null, v.title)); b.appendChild(el('p', null, 'Watch, with a written transcript.')); c.appendChild(b); g.appendChild(c); });
    list.appendChild(g);
  }

  var listening = false;
  function boot() {
    return getJSON('site.json').then(function (site) {
      D.site = site;
      renderWatch('videos-wrap', 'videos-list'); renderHome();
      if (!listening) {   // U06: Try again can run boot() a second time; the listeners are added once
        listening = true;
        window.addEventListener('hashchange', route);
        window.addEventListener('su-courses-ready', function () { renderHome(); renderWatch('videos-wrap', 'videos-list'); });
        window.addEventListener('su-progress', renderHome);
        window.addEventListener('su-progress', flowDecorate);
      }
      flowLoad();
      route();
    });
  }
  /* U06: if the site data cannot load (offline with only the page cached, a stalled network, a server error), the page parts are hidden, not removed,
     and one calm line with a Try again button takes their place. Try again loads it in place, with no reload, so an offline reload cannot
     replace the page with the browser's error page. Saved work is never read or written here. */
  boot().catch(function (e) {
    var m = $('main'); if (!m) return;
    if (!window.suLoader) { clear(m); var n = el('div', 'note'); n.appendChild(el('p', null, 'We could not load Stand Up Founders. Check your connection and reload this page.')); m.appendChild(n); return; }
    var shown = Array.prototype.filter.call(m.children, function (k) { return !k.hidden; }); shown.forEach(function (k) { k.hidden = true; });
    var box = window.suLoader({ failed: e, loading: 'Loading Stand Up Founders...', what: 'This page', cls: 'su-load-site', pCls: '',
      run: boot,
      done: function (x, retried) { if (box.parentNode) box.parentNode.removeChild(box); shown.forEach(function (k) { k.hidden = false; }); setTitle(); if (retried) setTimeout(focusHeading, 0); } });
    m.insertBefore(box, m.firstChild);
  });
})();

