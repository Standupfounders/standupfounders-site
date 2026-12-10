/* Stand Up Founders: the public page script. Home, Courses (courses.js), Videos, About and the Coming soon page.
   Plain JS, text is written with textContent. Progress stays in this browser (courses.js). Used only by the public build. */
(function () {
  'use strict';
  var BASE = 'data/placeholder/';
  var D = { site: null };
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); }
  function getJSON(p) { return fetch(BASE + p).then(function (r) { if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); }); }

  var SOON = {
    'stories': ['Stories', 'Short stories from the calls, grouped by topic. Not open yet.'],
    'daily-call': ['Daily call', 'A short call to get going. Not open yet.'],
    'community': ['Community', 'A place to talk it through with other people who are building. Not open yet.']
  };
  var VIEWS = ['home', 'about-jose', 'videos'];

  function setTitle() {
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
    h1.setAttribute('tabindex', '-1'); try { h1.focus({ preventScroll: true }); } catch (e) {}
  }
  var routedOnce = false;
  function pct(d, n) { var p = Math.round(100 * d / Math.max(1, n)); return (d > 0 && p < 2 ? 2 : p) + '%'; }
  var aboutData = null, aboutTried = false;
  function renderAbout() {
    var road = $('about-road'), qs = $('about-quotes'); if (!road || !qs) return;
    if (aboutData === null) { if (aboutTried) return; aboutTried = true; getJSON('about-jose.json').then(function (a) { aboutData = a; renderAbout(); }).catch(function () { aboutData = { road: [], quotes: [] }; }); return; }
    if (road.getAttribute('data-done')) return; road.setAttribute('data-done', '1');
    if (aboutData.road && aboutData.road.length) {
      road.hidden = false; var h = el('h2', 'h2', 'His road'); h.style.cssText = 'font-size:1.7rem;margin:42px 0 6px'; road.appendChild(h);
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
    } else if (SOON[soonKey]) {
      view = 'soon';
      $('h-soon').textContent = SOON[soonKey][0] + ': coming soon'; $('soon-text').textContent = SOON[soonKey][1];
      var pb = $('soon-preview'); if (pb) pb.href = '#preview-' + soonKey;
    } else if (h === 'courses' || h === 'progress' || /^(course|module|lesson|done|certificate)-/.test(h)) {
      view = 'courses'; if (window.SUCourses) window.SUCourses.show(h);
    } else if (VIEWS.indexOf(h) < 0) { view = 'home'; }
    var CR = { videos: 'Videos', 'about-jose': 'About Jose', soon: null };
    setPreviewMode(view === 'preview');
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
    var navKey = view === 'soon' ? soonKey : (view === 'courses' && h === 'progress' ? 'progress' : view);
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
      var cont = rs && sm.some(function (x) { return x.started && !x.finished; });
      if (cont) { cta.textContent = 'Continue: ' + (rs.title || 'where you left off'); cta.href = rs.href; } else { cta.textContent = 'Start here'; cta.href = '#lesson-book-1-m-a1-i-a1-1'; }
      if (note) { clear(note); if (cont) note.textContent = 'Your place is saved in this browser.'; else ['Read one lesson.', 'Write for five minutes.', 'Pick up where you left off.'].forEach(function (t) { var ln = el('span', null, t); ln.style.display = 'block'; note.appendChild(ln); }); }
    }
    if (!storageOK && !$('storage-warn')) { var w = el('div', 'note', 'Your browser is blocking storage, so your progress, notes and answers will not be kept when you close this page.'); w.id = 'storage-warn'; w.style.margin = '0 0 24px'; var hc = $('course-cards'); if (hc && hc.parentNode) hc.parentNode.insertBefore(w, hc); }
    var box = $('course-cards'); if (!box) return; clear(box);
    if (!$('home-search') && window.SUCourses && window.SUCourses.searchBox && box.parentNode && box.parentNode.parentNode) { var hs = el('div', 'sec'); hs.id = 'home-search'; hs.appendChild(window.SUCourses.searchBox()); box.parentNode.parentNode.insertBefore(hs, box.parentNode.nextSibling); }
    sm.forEach(function (x) {
      var cd = el('div', 'card wide'), bd = el('div', 'body');
      if (x.cover) { var ci = el('img'); suSetImg(ci, x.cover); ci.alt = x.coverAlt || ''; ci.loading = 'lazy'; cd.appendChild(ci); }
      bd.appendChild(el('span', 'label', x.label));
      var h = el('h2'); var ha = el('a', null, x.title); ha.href = x.courseHref; h.appendChild(ha); bd.appendChild(h);
      bd.appendChild(el('p', null, x.outcome));
      var bar = el('div', 'prog'); var bb = el('b'); bb.style.width = pct(x.done, x.n); bar.appendChild(bb); bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-label', x.label + ': ' + x.done + ' of ' + x.n + ' items done'); bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', String(x.n)); bar.setAttribute('aria-valuenow', String(x.done)); bd.appendChild(bar);
      var f = el('div', 'foot'); f.appendChild(el('span', 'ph', x.done + ' of ' + x.n + ' done'));
      var go = el('a', x.started && !x.finished ? 'btn' : 'btn ghost', x.finished ? 'Finished: see summary' : (x.started ? 'Continue' : 'Start the course')); go.href = x.href; f.appendChild(go); bd.appendChild(f);
      cd.appendChild(bd); box.appendChild(cd);
    });
    renderToday();
    renderStrip();
  }
  var todayQs = null, todayTried = false;
  function renderToday() {
    var box = $('course-cards'); if (!box || !box.parentNode || !box.parentNode.parentNode || $('today-standup')) return;
    if (todayQs === null) { if (todayTried) return; todayTried = true; getJSON('daily-questions.json').then(function (a) { todayQs = a; renderToday(); }).catch(function () { todayQs = []; }); return; }
    if (!todayQs.length) return;
    var d = new Date(), day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000), q = todayQs[((day % todayQs.length) + todayQs.length) % todayQs.length];
    var sec = el('div', 'sec'); sec.id = 'today-standup'; sec.appendChild(el('span', 'label', 'Today\u2019s Stand-Up'));
    sec.appendChild(el('p', 'today-q', q.t));
    var go = el('a', 'btn ghost', 'Open the lesson'); go.href = q.h; var gp = el('p'); gp.appendChild(go); sec.appendChild(gp);
    var host = box.parentNode.parentNode; host.insertBefore(sec, $('home-search') || box.parentNode.nextSibling);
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

  function boot() {
    getJSON('site.json').then(function (site) {
      D.site = site;
      renderWatch('videos-wrap', 'videos-list'); renderHome();
      window.addEventListener('hashchange', route);
      window.addEventListener('su-courses-ready', function () { renderHome(); renderWatch('videos-wrap', 'videos-list'); });
      window.addEventListener('su-progress', renderHome);
      route();
    }).catch(function () {
      var m = $('main'); clear(m);
      var n = el('div', 'note'); n.appendChild(el('p', null, 'We could not load Stand Up Founders. Check your connection and reload this page.')); m.appendChild(n);
    });
  }
  boot();
})();

