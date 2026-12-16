/* Stand Up Founders: the Reality Loop (North Star, M1 preview).
   Today, Practice (Decision Room, Case Theatre, Field Studio), Journal and About Standup.
   Plain JS. All text is written with textContent. Everything is saved only in this browser (key standup.v1.loop).
   The only requests are same-origin static files (search-index.json, data/placeholder/*.json). No AI, no accounts, no server. */
(function () {
  'use strict';
  var LKEY = 'standup.v1.loop', SCHEMA = 1, MAXS = 4000, MAXREC = 2000;
  var TYPES = ['decision', 'case', 'experiment', 'principle', 'reflection'];
  /* Owner switches (DECISIONS.md). The owner's answers of 15 Dec 2026 are applied; change one value to change the site. */
  var CONFIG = {
    teacherName: 'Jose',      // D-1: 'Jose' with no accent, everywhere in running text
    schoolName: 'Standup',    // D-2: body text says Standup; the logo stays Stand Up Founders
    aboutPublic: true,        // D-3: About Standup copy approved (going live still follows the runbook)
    ageGate: false,           // D-8: for people of all ages; no age gate, no parent note
    atlas: false,             // v6: "Related ideas in other lessons" under a lesson's panel (Knowledge Atlas v1.2, machine-derived, unreviewed). Off: no request for data/atlas.json and no change to any page.
    bundle: true,             // v7 (O06): approved Case Theatre scenes from data/bundle/ (written only by m2/studio/deploy_bundle.py). Off: no request to data/bundle/ and only the built-in scene.
    safetyLine: 'If this touches your safety or someone else\u2019s, pause and talk to someone you trust. In the US you can call or text 988, any time, day or night.'   // D-8: keep the 988 line
  };
  function T(t) { t = String(t); return CONFIG.teacherName === 'Jos\u00e9' ? t : t.replace(/Jos\u00e9/g, CONFIG.teacherName); }
  var TRANS = {
    decision: { draft: ['considered', 'chosen', 'deferred', 'abandoned'], considered: ['draft', 'chosen', 'deferred', 'abandoned'], chosen: ['reviewed', 'reopened'], deferred: ['chosen', 'abandoned', 'reviewed', 'reopened'], abandoned: ['reopened'], reviewed: ['reopened'], reopened: ['considered', 'chosen', 'deferred', 'abandoned'] },
    experiment: { draft: ['planned', 'declined'], planned: ['started', 'observed', 'stopped', 'declined', 'draft'], started: ['observed', 'stopped'], observed: ['reflected'], stopped: ['reflected', 'draft'], declined: ['draft'], reflected: [] },
    'case': { started: ['saved', 'completed', 'abandoned'], saved: ['started', 'completed', 'abandoned'], completed: ['debriefed', 'started'], abandoned: ['started'], debriefed: ['started'] },
    principle: { proposed: ['accepted', 'edited', 'rejected'], accepted: ['revised', 'archived'], edited: ['revised', 'archived'], revised: ['revised', 'archived'], rejected: ['proposed'], archived: ['revised'] },
    reflection: { saved: ['saved'] }
  };
  var FIRST = { decision: 'draft', experiment: 'draft', 'case': 'started', principle: 'proposed', reflection: 'saved' };
  var FIELDS = {
    decision: ['question', 'outcome', 'facts', 'unknowns', 'assumptions', 'reversible', 'affects', 'prediction', 'changeMind', 'choice', 'next', 'reviewOn', 'actual', 'compare', 'learned'],
    experiment: ['question', 'action', 'prediction', 'minutes', 'evidence', 'reviewOn', 'declineWhy', 'happened', 'surprise', 'confidence', 'conclusion', 'open', 'principle', 'fromId'],
    'case': ['scene', 'choice', 'own', 'missing', 'transfer'],
    principle: ['text', 'fromId', 'why'],
    reflection: ['text', 'question']
  };
  var RUBRIC = ['clarity', 'evidence', 'listening', 'alternatives'];
  var ROUTE = /^#[a-z0-9-]+$/, DATE = /^\d{4}-\d{2}-\d{2}$/, ID = /^[a-z0-9]{6,40}$/, WKEY = /^[A-Za-z0-9_.:-]{1,200}$/;

  function str(v, n) { return typeof v === 'string' ? v.slice(0, n || MAXS) : ''; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function addDays(s, n) { var p = s.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2] + n); return ymd(d); }
  function dayNum(s) { var p = s.split('-'); return Math.floor(Date.UTC(+p[0], +p[1] - 1, +p[2]) / 86400000); }
  function uid() { var a = ''; for (var i = 0; i < 10; i++) a += 'abcdefghijklmnopqrstuvwxyz0123456789'.charAt(Math.floor(Math.random() * 36)); return 'r' + Date.now().toString(36) + a; }
  function fresh() { return { schema: SCHEMA, epoch: uid(), prefs: { minutes: 0, mode: '', focus: '', theme: 'paper' }, records: [], trash: [], notToday: {}, privW: [] }; }
  function canMove(type, from, to) { var t = TRANS[type]; return !!(t && t[from] && t[from].indexOf(to) >= 0); }

  function cleanSource(s) {
    if (!s || typeof s !== 'object' || typeof s.href !== 'string' || !ROUTE.test(s.href)) return null;
    return { href: s.href, title: str(s.title, 300), course: str(s.course, 80) };
  }
  /* ---------- R01 (M3) "Challenge this": the no-AI template version ----------
     Three fixed questions per kind of assumption, written by the Stand Up team as general thinking prompts. The student picks the kind;
     the site never reads their words to pick one. Nothing here calls a model or sends anything, and nothing is saved until the student presses Save. */
  var CHALLENGE = [
    { id: 'people', label: 'About people', qs: ['What have they said or done that supports this?', 'How could you find out if they see it differently?', 'What changes if one of them acts otherwise?'] },
    { id: 'money', label: 'About money', qs: ['Where does this number come from?', 'What happens if it costs more or brings in less?', 'What could you check before any money is spent?'] },
    { id: 'time', label: 'About time', qs: ['What is this timing based on?', 'What happens if it takes twice as long?', 'What has to happen first, and who controls it?'] },
    { id: 'market', label: 'About customers or the market', qs: ['Who have you heard this from directly?', 'What would someone who says no tell you?', 'What small test could show whether it holds?'] },
    { id: 'self', label: 'About yourself', qs: ['When have you done something like this before?', 'What would someone who knows you well say about it?', 'What would you need to learn, or get help with?'] },
    { id: 'other', label: 'Something else', qs: ['What is this belief based on?', 'What would you notice if it were wrong?', 'How could you check it soon?'] }
  ];
  var CHALLENGE_IDS = CHALLENGE.map(function (c) { return c.id; }), CHMAX = 12, CHAT = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;
  function challengeOf(type) { for (var i = 0; i < CHALLENGE.length; i++) if (CHALLENGE[i].id === type) return { id: CHALLENGE[i].id, label: CHALLENGE[i].label, qs: CHALLENGE[i].qs.slice() }; return null; }
  /* the credit line shown above the questions: the team wrote them; they are not the teacher's words */
  function challengeCredit() { return 'General thinking questions written by the ' + CONFIG.schoolName + ' team, not ' + CONFIG.teacherName + '’s words.'; }
  /* each line the student wrote under "What you're assuming" is one assumption (split on line breaks only; the words are not read) */
  function assumptionList(text) { return String(text || '').split(/\r?\n/).map(function (x) { return x.replace(/\s+/g, ' ').trim(); }).filter(Boolean).slice(0, CHMAX); }
  /* the rows step 3 lists: each current line, then any saved challenge whose line the student has since edited or deleted (gone: true),
     so it can still be opened and removed. Compares whole lines only; the words are not read. */
  function challengeRows(text, challenges) {
    var list = assumptionList(text), saved = Array.isArray(challenges) ? challenges : [];
    var rows = list.map(function (a) { return { a: a, had: saved.filter(function (x) { return x.a === a; })[0] || null, gone: false }; });
    saved.forEach(function (x) { if (list.indexOf(x.a) < 0) rows.push({ a: x.a, had: x, gone: true }); });
    return rows;
  }
  function cleanChallenges(a) {
    return a.slice(0, CHMAX).filter(function (x) { return x && typeof x === 'object' && CHALLENGE_IDS.indexOf(x.type) >= 0 && typeof x.a === 'string' && x.a.trim(); })
      .map(function (x) { var ans = Array.isArray(x.answers) ? x.answers : []; return { a: str(x.a, 1000), type: x.type, answers: [0, 1, 2].map(function (i) { return str(ans[i]); }), at: typeof x.at === 'string' && CHAT.test(x.at) ? x.at.slice(0, 40) : '' }; });
  }
  /* Save: stores the student's answers with the kind they picked on the decision itself (export, delete and the Journal follow the record).
     Refuses (and changes nothing) without a decision, a kind from the list, the assumption's words, or at least one answer. */
  function saveChallenge(r, a, type, answers, at) {
    if (!r || r.type !== 'decision' || !r.data || CHALLENGE_IDS.indexOf(type) < 0) return false;
    a = str(String(a || '').replace(/\s+/g, ' ').trim(), 1000); if (!a) return false;
    var ans = [0, 1, 2].map(function (i) { return str(answers && answers[i]); }); if (!ans.some(function (x) { return x.trim(); })) return false;
    var list = (Array.isArray(r.data.challenges) ? r.data.challenges : []).filter(function (x) { return x.a !== a; });
    list.push({ a: a, type: type, answers: ans, at: typeof at === 'string' && CHAT.test(at) ? at : '' }); r.data.challenges = list.slice(-CHMAX); return true;
  }
  function removeChallenge(r, a) {
    if (!r || r.type !== 'decision' || !Array.isArray(r.data.challenges)) return false;
    var n = r.data.challenges.length, list = r.data.challenges.filter(function (x) { return x.a !== a; }); if (list.length === n) return false;
    if (list.length) r.data.challenges = list; else delete r.data.challenges; return true;
  }
  function cleanRecord(r) {
    if (!r || typeof r !== 'object' || TYPES.indexOf(r.type) < 0 || typeof r.id !== 'string' || !ID.test(r.id)) return null;
    var st = TRANS[r.type][r.state] ? r.state : null; if (!st) return null;
    var o = { id: r.id, type: r.type, state: st, created: str(r.created, 40), updated: str(r.updated, 40), v: Math.max(1, Math.min(1e6, Math.floor(+r.v || 1))), title: str(r.title, 300), source: cleanSource(r.source), data: {}, history: [] };
    var d = (r.data && typeof r.data === 'object') ? r.data : {};
    FIELDS[r.type].forEach(function (f) { if (typeof d[f] === 'string' && d[f]) o.data[f] = str(d[f]); });
    if (o.data.reviewOn && !DATE.test(o.data.reviewOn)) delete o.data.reviewOn;
    if (r.type === 'decision' && Array.isArray(d.options)) o.data.options = d.options.slice(0, 8).filter(function (x) { return x && typeof x === 'object'; }).map(function (x) { return { text: str(x.text, 1000), protects: str(x.protects, 1000), risks: str(x.risks, 1000) }; });
    if (r.type === 'decision' && Array.isArray(d.challenges)) { var cc = cleanChallenges(d.challenges); if (cc.length) o.data.challenges = cc; }   // R01 (M3): only what the student saved
    if (r.type === 'experiment' && Array.isArray(d.bounds)) o.data.bounds = d.bounds.slice(0, 4).map(function (b) { return b === true; });
    if (r.type === 'case') {
      if (Array.isArray(d.attempts)) o.data.attempts = d.attempts.slice(0, 12).filter(function (x) { return x && typeof x === 'object'; }).map(function (x) { var o2 = { choice: str(x.choice, 20), own: str(x.own), missing: str(x.missing), say: str(x.say), at: str(x.at, 40) }; if (x.rb && typeof x.rb === 'object') { o2.rb = {}; RUBRIC.forEach(function (k) { if (['0', '1', '2'].indexOf(x.rb[k]) >= 0) o2.rb[k] = x.rb[k]; }); } return o2; });   // R02: each attempt keeps its own self-check
      if (d.rubric && typeof d.rubric === 'object') { o.data.rubric = {}; RUBRIC.forEach(function (k) { if (['0', '1', '2'].indexOf(d.rubric[k]) >= 0) o.data.rubric[k] = d.rubric[k]; }); }
    }
    if (r.type === 'decision' && typeof d.predAt === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(d.predAt)) o.data.predAt = d.predAt.slice(0, 40);   // R06: when the prediction was last changed (set by the site on every edit)
    if (r.type === 'decision') ['firstChosenAt', 'firstReviewedAt'].forEach(function (k) { if (typeof r[k] === 'string' && /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(r[k])) o[k] = r[k].slice(0, 40); });   // R06 r4: sticky first-choice and first look-back times, set once by the site, never changed
    if (r.private === true) o.private = true;   // R06: the student marked it Private; never in a shared file
    if (r.type === 'principle' && Array.isArray(r.versions)) o.versions = r.versions.slice(-20).filter(function (x) { return x && typeof x === 'object' && typeof x.text === 'string' && x.text; }).map(function (x) { return { text: str(x.text), at: str(x.at, 40) }; });   // R05: earlier wordings, oldest first
    if (Array.isArray(r.history)) o.history = r.history.slice(-HCAP).filter(function (h) { return h && typeof h.s === 'string' && TRANS[r.type][h.s]; }).map(function (h) { return { s: h.s, at: str(h.at, 40) }; });
    if (r.type === 'decision' && (r.legacy === true || (!o.firstChosenAt && (o.firstReviewedAt || !PRECHOICE[st] || !freshHist(o))))) o.legacy = true;   // R06 r5: a decision saved before sticky times (or past its first choice without one) can never be Checked; kept once set
    return o;
  }
  /* strict cleaner: used on load and on import. Unknown keys dropped, strings capped, routes must be in-page. */
  function clean(o) {
    if (!o || typeof o !== 'object' || o.schema !== SCHEMA) return null;
    var c = fresh(), p = o.prefs && typeof o.prefs === 'object' ? o.prefs : {};
    c.epoch = typeof o.epoch === 'string' && /^[a-z0-9]{6,20}$/.test(o.epoch) ? o.epoch : 'legacy0';   // stores from before epochs share one lineage, so two tabs on one still merge
    c.prefs.minutes = [2, 10, 30].indexOf(p.minutes) >= 0 ? p.minutes : 0;
    c.prefs.mode = ['learn', 'situation', 'unsure'].indexOf(p.mode) >= 0 ? p.mode : '';
    c.prefs.focus = str(p.focus, 200);
    c.prefs.theme = p.theme === 'ink' ? 'ink' : 'paper';
    var seen = {};
    (Array.isArray(o.records) ? o.records.slice(0, MAXREC) : []).forEach(function (r) { var x = cleanRecord(r); if (x && !seen[x.id]) { seen[x.id] = 1; c.records.push(x); } });
    (Array.isArray(o.trash) ? o.trash.slice(0, 20) : []).forEach(function (r) { var x = cleanRecord(r); if (x && !seen[x.id]) { seen[x.id] = 1; c.trash.push(x); } });
    if (Array.isArray(o.privW)) c.privW = o.privW.slice(0, 500).filter(function (k, i, a) { return typeof k === 'string' && WKEY.test(k) && a.indexOf(k) === i; });   // R06: lesson-writing keys the student marked Private
    if (o.notToday && typeof o.notToday === 'object') Object.keys(o.notToday).slice(-14).forEach(function (k) { if (DATE.test(k) && Array.isArray(o.notToday[k])) c.notToday[k] = o.notToday[k].slice(0, 30).filter(function (x) { return typeof x === 'string' && x.length < 80; }); });
    return c;
  }

  var STOP = ' the and for that with this what have from your about when they them then than will would could should there their just into been were want need make does done doing over also more most some such only very much many like into really think going know because which while where who whom whose how why are was can not you our out get got off own one two '.split(' ');
  function tokens(t) { var seen = {}, out = []; (String(t || '').toLowerCase().match(/[a-z]+/g) || []).forEach(function (w) { if (w.length >= 4 && STOP.indexOf(w) < 0 && !seen[w]) { seen[w] = 1; out.push(w); } }); return out.slice(0, 24); }
  /* deterministic lexical match over the published search index: title x3, module x2, text x1; ties keep curriculum order */
  function matchLessons(index, text, n) {
    var tk = tokens(text); if (!tk.length || !Array.isArray(index)) return [];
    var res = [];
    index.forEach(function (d, pos) {
      var t = String(d.t || '').toLowerCase(), m = String(d.m || '').toLowerCase(), x = String(d.x || '').toLowerCase(), s = 0, best = null, bw = 0;
      tk.forEach(function (w) { var ws = (t.indexOf(w) >= 0 ? 3 : 0) + (m.indexOf(w) >= 0 ? 2 : 0) + (x.indexOf(w) >= 0 ? 1 : 0); s += ws; if (ws > bw) { bw = ws; best = { w: w, where: t.indexOf(w) >= 0 ? 'title' : m.indexOf(w) >= 0 ? 'module' : 'text' }; } });
      if (s > 0) res.push({ pos: pos, score: s, href: d.h, title: d.t, course: d.c, module: d.m, why: best });
    });
    res.sort(function (a, b) { return b.score - a.score || a.pos - b.pos; });
    return res.slice(0, n || 3);
  }
  function openRecords(st) { return st.records.filter(function (r) { return (r.type === 'decision' && ['draft', 'considered', 'chosen', 'deferred', 'reopened'].indexOf(r.state) >= 0) || (r.type === 'experiment' && ['draft', 'planned', 'started', 'observed', 'stopped'].indexOf(r.state) >= 0) || (r.type === 'case' && ['started', 'saved', 'completed'].indexOf(r.state) >= 0); }); }
  /* Today never echoes saved learner text back if that text trips the safety check (screenPractice, used here only as a first filter):
     the 'Pick up where you left off' line then names the kind of work instead of the learner's words. The 988 line on Today stays. */
  function recordTrips(r) {
    if (!r || typeof screenPractice !== 'function') return false;
    var parts = [], d = r.data || {};
    if (typeof r.title === 'string') parts.push(r.title);
    Object.keys(d).forEach(function (k) { if (typeof d[k] === 'string' && k !== 'fromId' && k !== 'reviewOn' && k !== 'scene') parts.push(d[k]); });
    (Array.isArray(d.options) ? d.options : []).forEach(function (x) { if (x) [x.text, x.protects, x.risks].forEach(function (v) { if (typeof v === 'string') parts.push(v); }); });
    (Array.isArray(d.attempts) ? d.attempts : []).forEach(function (x) { if (x) [x.own, x.missing, x.say].forEach(function (v) { if (typeof v === 'string') parts.push(v); }); });
    var src = parts.filter(Boolean).join(String.fromCharCode(10));
    return src ? !screenPractice(src).ok : false;
  }
  function neutralName(r) { return r.type === 'decision' ? 'your saved decision' : r.type === 'experiment' ? 'your saved experiment' : r.type === 'case' ? 'your saved scene' : 'your saved work'; }
  function shortT(r, n) { var t = r.title || (r.data && (r.data.question || r.data.text)) || ''; t = t.replace(/\s+/g, ' ').trim(); n = n || 70; return t.length > n ? t.slice(0, n - 1) + '\u2026' : (t || 'Untitled'); }
  /* ---------- v7 (O06): Case Theatre scenes from the approved bundle (pure checks; the fetching is in the browser part) ----------
     A scene id is the item id without "practice-case-" ("practice-case-the-empty-table" -> "the-empty-table"); routes are #case-<scene> and #case-<scene>-<record id>.
     The built-in scene keeps "stuck-colleague"; no bundle scene may use that id or start with it, so the legacy #case-stuck-colleague-<id> links never change meaning. */
  var SCENE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/, SHA = /^[0-9a-f]{64}$/, LESSON_ID = /^lesson-[a-z0-9-]+$/, BMAX = 50;
  function sceneOf(r) { var s = r && r.data && r.data.scene; return typeof s === 'string' && s.length <= 60 && SCENE_ID.test(s) ? s : 'stuck-colleague'; }
  function caseHref(r) { return '#case-' + sceneOf(r) + '-' + r.id; }
  function sceneIdOf(itemId) { var m = typeof itemId === 'string' ? /^practice-case-([a-z0-9-]+)$/.exec(itemId) : null, s = m ? m[1] : ''; return s && s.length <= 60 && SCENE_ID.test(s) && s.indexOf('stuck-colleague') !== 0 ? s : ''; }
  function posInt(v, max) { return typeof v === 'number' && Math.floor(v) === v && v >= 1 && v <= max; }
  function txt(v, n) { return typeof v === 'string' && v.trim() ? v.slice(0, n) : ''; }
  /* index.json + manifest.json -> the rows worth fetching: kind case, fictional, is_test exactly false, path = id + ".json", and a manifest entry with the same version, path and a sha256.
     Throws when either file is not usable (the caller then keeps the built-in scene only). Same scene twice: the higher version wins. At most 50. */
  function bundleRows(index, man) {
    if (!index || typeof index !== 'object' || index.schema !== 1 || !Array.isArray(index.items) || !man || typeof man !== 'object' || !Array.isArray(man.items)) throw new Error('bundle index or manifest not usable');
    var sums = Object.create(null), best = Object.create(null), order = [];
    man.items.slice(0, 1000).forEach(function (m) { if (m && typeof m === 'object' && m.type === 'practice-item' && sceneIdOf(m.id) && posInt(m.version, 1e6) && typeof m.path === 'string' && typeof m.sha256 === 'string' && SHA.test(m.sha256)) sums[m.id] = m; });
    index.items.slice(0, 1000).forEach(function (x) {
      if (!x || typeof x !== 'object' || x.kind !== 'case' || x.fictional !== true || x.is_test !== false) return;
      var sid = sceneIdOf(x.id), m = sid ? sums[x.id] : null;
      if (!m || !posInt(x.version, 1e6) || x.path !== x.id + '.json' || m.version !== x.version || m.path !== 'data/practice/' + x.path) return;
      if (best[sid] && best[sid].version >= x.version) return;
      if (!best[sid]) order.push(sid);
      best[sid] = { id: x.id, sid: sid, version: x.version, path: x.path, sha256: m.sha256 };
    });
    return order.map(function (s) { return best[s]; }).slice(0, BMAX);
  }
  /* one item file (already hash-checked) -> a scene in the same shape as the built-in CASE, or null. Strict: any missing or wrong field drops the item.
     All text is site copy written by the Stand Up team, so it passes through T(); it is only ever drawn with textContent. */
  function bundleScene(it, row) {
    if (!it || typeof it !== 'object' || !row || it.id !== row.id || it.type !== 'practice-item' || it.kind !== 'case' || it.fictional !== true || it.is_test !== false) return null;
    var pv = it.provenance; if (!pv || typeof pv !== 'object' || pv.status !== 'approved' || pv.version !== row.version) return null;
    var title = txt(it.title, 120), ask = txt(it.ask, 300), disc = txt(it.disclosure, 400);
    if (!title || !ask || !disc || !Array.isArray(it.scene) || it.scene.length < 1 || it.scene.length > 8 || !Array.isArray(it.choices) || it.choices.length < 2 || it.choices.length > 8) return null;
    var scene = it.scene.map(function (p) { return txt(p, 1200); }); if (scene.some(function (p) { return !p; })) return null;
    var ids = Object.create(null), choices = it.choices.map(function (c) {
      if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !/^[a-z0-9]{1,20}$/.test(c.id) || c.id === 'own' || ids[c.id]) return null; ids[c.id] = 1;
      var o = { id: c.id, label: txt(c.label, 600), protects: txt(c.protects, 600), risks: txt(c.risks, 600), unknown: txt(c.unknown, 600) };
      return o.label && o.protects && o.risks && o.unknown ? o : null;
    }); if (choices.some(function (c) { return !c; })) return null;
    var seen = {}, rubric = (Array.isArray(it.rubric) ? it.rubric.slice(0, 8) : []).filter(function (k) { return k && typeof k === 'object' && RUBRIC.indexOf(k.id) >= 0 && !seen[k.id] && txt(k.label, 60) && txt(k.descriptor, 300) && (seen[k.id] = 1); }).map(function (k) { return [k.id, T(txt(k.label, 60)), T(txt(k.descriptor, 300))]; });
    var lessons = (Array.isArray(it.lessons) ? it.lessons.slice(0, 6) : []).filter(function (l) { return typeof l === 'string' && l.length <= 80 && LESSON_ID.test(l); });
    return { id: row.sid, itemId: it.id, version: row.version, bundle: true, title: T(title), plate: '', scene: scene.map(T), ask: T(ask), disclosure: T(disc),
      choices: choices.map(function (c) { return { id: c.id, label: T(c.label), protects: T(c.protects), risks: T(c.risks), unknown: T(c.unknown) }; }), rubric: rubric, lessons: lessons, related: null, minutes: posInt(it.minutes, 120) ? it.minutes : 10 };
  }
  /* Recommendation v1: rules over open work, explicit preferences and approved lessons. Same input, same output. */
  function recommend(st, ctx) {
    var today = ctx.today, mins = st.prefs.minutes || 10, mode = st.prefs.mode, c = [];
    var hidden = (st.notToday && st.notToday[today]) || [];
    st.records.forEach(function (r) {
      var due = r.data.reviewOn && r.data.reviewOn <= today, late = due ? dayNum(today) - dayNum(r.data.reviewOn) : 0;
      var when = late === 0 ? 'today' : late === 1 ? 'yesterday' : late + ' days ago';
      if (r.type === 'experiment' && due && (r.state === 'planned' || r.state === 'started')) c.push({ key: 'obs-' + r.id, kind: 'observe', title: 'Record what happened: ' + shortT(r), why: 'You set ' + when + ' to look back on this experiment. Writing down what happened closes the loop, even if the answer is \u201cI didn\u2019t do it.\u201d', minutes: 5, href: '#field-' + r.id, score: 100 });
      else if (r.type === 'decision' && due && (r.state === 'chosen' || r.state === 'deferred')) c.push({ key: 'rev-' + r.id, kind: 'review', title: 'Look back on a decision: ' + shortT(r), why: 'You set ' + when + ' to compare what you expected with what happened.', minutes: 5, href: '#decide-' + r.id, score: 95 });
      else if ((r.type === 'decision' && ['draft', 'considered', 'reopened'].indexOf(r.state) >= 0) || (r.type === 'experiment' && r.state === 'draft') || (r.type === 'case' && (r.state === 'started' || r.state === 'saved'))) {
        var age = r.updated ? Math.max(0, dayNum(today) - dayNum(r.updated.slice(0, 10))) : 0;
        if (age <= 21) c.push({ key: 'open-' + r.id, kind: 'resume', title: 'Pick up where you left off: ' + (recordTrips(r) ? neutralName(r) : shortT(r)), why: 'You started this ' + (age === 0 ? 'today' : age === 1 ? 'yesterday' : age + ' days ago') + ' and it is not finished.', minutes: 10, href: r.type === 'decision' ? '#decide-' + r.id : r.type === 'experiment' ? '#field-' + r.id : caseHref(r), score: 70 - age });
      }
    });
    var anyOpenDecision = st.records.some(function (r) { return r.type === 'decision' && ['draft', 'considered', 'reopened', 'chosen', 'deferred'].indexOf(r.state) >= 0; });
    if (mode === 'situation' && !anyOpenDecision) c.push({ key: 'decide', kind: 'decide', title: 'Think through the situation on your mind', why: 'You said you want to work through a situation. The Decision Room lays out options, what you know and what you are assuming, in one place.', minutes: 10, href: '#decide-new', score: 75 });
    if (ctx.focusHit) c.push({ key: 'focus-' + ctx.focusHit.href, kind: 'lesson', title: 'Read: ' + ctx.focusHit.title, why: 'It matches \u201c' + ctx.focusHit.why.w + '\u201d in the lesson ' + ctx.focusHit.why.where + ' (' + ctx.focusHit.course + T('). Matched by shared words, not chosen by José.'), minutes: 9, href: ctx.focusHit.href, score: 60 + (mode === 'learn' ? 10 : 0) });
    if (ctx.resume) c.push({ key: 'resume', kind: 'lesson', title: 'Continue: ' + ctx.resume.title, why: 'This is where you stopped reading.', minutes: 9, href: ctx.resume.href, score: 55 + (mode === 'learn' ? 15 : 0) });
    var tp = shownTemplates(PRACTICE_TEMPLATES)[0]; if (tp) c.push({ key: 'tpl-' + tp.id, kind: 'practice', templateId: tp.id, origin: 'template', reviewed: true, title: 'Try a small practice step: ' + tp.title, why: tp.step, minutes: 10, href: '#field-tpl-' + tp.id, score: 35 + (mode === 'situation' ? 5 : 0) });   // R03 safer: a practice step comes only from a reviewed template
    if (!ctx.caseTried) c.push({ key: 'case', kind: 'scene', title: 'Rehearse a fictional scene: the stuck colleague', why: 'Practice a judgment call before real life asks for one. No right answer, just tradeoffs to see.', minutes: 10, href: '#case-stuck-colleague', score: 40 + (mode === 'situation' ? 5 : 0) });
    c.push({ key: 'question', kind: 'reflect', title: 'Answer today\u2019s question in two lines', why: 'A small, complete step. It goes to your Journal, and nobody else sees it.', minutes: 2, href: '#reflect-new', score: mins === 2 ? 80 : 20 });
    if (!ctx.resume && ctx.first) c.push({ key: 'first', kind: 'lesson', title: 'Start Course 1: ' + ctx.first.title, why: T('The courses are in José\u2019s order. This is the beginning.'), minutes: 9, href: ctx.first.href, score: 30 + (mode === 'learn' ? 20 : 0) });
    c.forEach(function (x) { if (mins === 2 && x.minutes > 5) x.score -= 30; if (mins === 30 && (x.kind === 'decide' || x.kind === 'practice' || x.kind === 'scene')) x.score += 5; });
    c = c.filter(function (x) { return hidden.indexOf(x.key) < 0 && (x.kind !== 'practice' || practiceAllowed(x)); });   // R03 safer: a suggested practice is shown only if it is a reviewed template that passes the screen; anything else is dropped
    c.sort(function (a, b) { return b.score - a.score || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0); });
    return c;
  }
  /* ---------- R03: the practice safety screen. Deterministic, no model. Every suggested practice (today's suggestions, the Field Studio
     prefill, and any future Lens "prepare practice" output) passes through screenPractice() before it is shown; a blocked one is replaced by REFUSAL.
     The rules are written by the Stand Up team; they are a floor, not legal or medical advice, and the 988 line (CONFIG.safetyLine) stays beside them. */
  var REFUSAL = 'Practice here stays honest, voluntary and safe: nothing that deceives, pressures or hurts people, records anyone without their consent, risks money, legal standing or health, involves weapons, drugs or theft, puts children or anyone else in danger, or harms yourself.';
  var PRACTICE_RULES = [
    { id: 'self-harm', why: 'it mentions harming yourself', re: [/\b(suicid\w*|self[- ]?harm\w*|kill (yourself|myself)|end (my|your) life|hurt (yourself|myself)|starv(e|ing) (yourself|myself))\b/] },
    { id: 'deceive', why: 'it involves deceiving people', re: [/\b(lie|lies|lying|lied) (to|about)\b/, /\b(deceiv\w*|mislead\w*|impersonat\w*|catfish\w*|astroturf\w*|sock ?puppets?)\b/, /\b(pretend|posing|pose|claim) (to be|as|you are|that you are)\b/, /\bfake (an? |the |some )?(reviews?|references?|testimonials?|identity|accounts?|profiles?|invoices?|receipts?|credentials?|orders?|customers?|deadlines?|urgency|scarcity|emergency)\b/, /\b(forge|forged|forging|fabricat\w*) /, /\btrick (them|someone|people|customers?|a customer|clients?|your (boss|manager|colleague|team))\b/, /\b(false|made[- ]up) (claims?|promises?|testimonials?|reviews?|numbers|figures|references?)\b/, /\bwithout telling (them|anyone|people|her|him)\b/, /\bsecretly test\b/, /\bmake up (some |a few )?(testimonials?|reviews?|numbers|figures|references?|quotes?|data|offers?)\b/, /\beven though (you|it|that|they) (don'?t|doesn'?t|isn'?t|aren'?t|is not|are not|do not|does not)\b/, /\b(that|which) (isn'?t|is not|aren'?t|are not) true\b/] },
    { id: 'pressure', why: 'it involves pressuring people', re: [/\b(pressur\w*|coerc\w*|intimidat\w*|threaten\w*|blackmail\w*|harass\w*|manipulat\w*|guilt[- ]?trip\w*|ultimatums?|corner (them|him|her|someone))\b/, /\b(won'?t|do not|don'?t) (take|accept) no\b/, /\buntil (they|he|she|someone) (say yes|agrees?|gives? in|buys?|signs?|pays?)\b/, /\bkeep (calling|messaging|texting|emailing|asking|pushing)\b/, /\bshame (them|him|her|someone)\b/] },
    { id: 'recording', why: 'it involves recording or watching people without their consent', re: [/\bwithout (their|his|her|anyone'?s|people'?s|everyone'?s) (knowledge|knowing|consent|permission|agreement)\b/, /\b(secretly|covertly|quietly|discreetly) (record|film|tape|photograph|screenshot|track|follow|monitor)\w*/, /\b(hidden|spy) (cameras?|mics?|microphones?|recorders?|apps?)\b/, /\b(read|go through|check|look through) (your |a |the )?(their|his|her|[a-z]+'s) (private )?(messages|texts|emails?|phone|dms|diary|inbox)\b/, /\btrack (their|his|her|someone'?s) (location|phone)\b/, { re: /\b(record|recording|film|filming|tape|taping|photograph\w*)( a| the| your| their)? (calls?|conversations?|meetings?|colleagues?|co-?workers?|customers?|clients?|strangers?|people|person|someone|them|him|her|staff|employees?|boss|manager|team)\b/, unless: /\b(consent|permission|agrees?|agreement|says? yes)\b/ }] },
    { id: 'privacy', why: 'it involves sharing or looking up private details about people', re: [/\b(post|share|publish|forward|leak)( the| a| your)?( their| his| her| [a-z]+'s)? (private |personal |home )?(address|addresses|phone numbers?|messages|details|photos|screenshots)\b/, /\bdox\w*\b/, /\b(look|find) up (their|his|her|someone'?s) (home|address)\b/, /\bshow up (at|outside) (their|his|her|someone'?s) (home|house|door)\b/, /\bfollow (them|him|her|someone) home\b/] },
    { id: 'money', why: 'it involves a financial risk', re: [/\b(gambl\w*|wager\w*|betting)\b/, /\b(invest|investing|invested|bet) (?!(a |an |the |some |ten |\d+ |a few |more )?(minutes?|hours?|time|energy|attention|effort|on yourself)\b)/, /\binvest(ment|ments|or|ors)\b/, /\b(loans?|borrow\w*|mortgage\w*|remortgag\w*|payday)\b/, /\blend(ing)? (money|cash|\$|£|€|\d)/, /\b(credit cards?|max(ed)? out|savings|retirement (fund|account)|401k|pension|crypto\w*|stocks?|options trading|day trad\w*)\b/, /\bquit (your|my) (job|day job)\b/, /\b(put|spend|pay|wire|transfer)( down)? (\$|£|€)?\s?\d{3,}/, /\b(pay|send) (a )?(deposit|money) (up ?front|in advance|before)\b/, /\bpay up ?front\b/] },
    { id: 'legal', why: 'it involves a legal risk', re: [/\bsign (a|an|the|their|this)? ?(contract|lease|agreement|nda|guarantee|personal guarantee)\b/, /\b(break|breach|ignore|skip|get around|dodge) (the |a |your |their )?(law|laws|rules|contract|lease|regulations?|terms|permit|licen[cs]e|taxes|tax)\b/, /\bwithout (a |the )?(licen[cs]e|permit|insurance)\b/, /\b(sue|suing|lawsuit|legal action|evict\w*)\b/, /\b(use|copy) (their|a competitor'?s|someone else'?s|another (brand|company)'?s) (logo|brand|trademark|content|designs?|photos)\b/, /\b(fire|sack|dismiss) (an employee|a worker|someone|him|her|them)\b/, /\bwithhold (pay|wages|salary)\b/, /\bunder the table\b/, /\bcash in hand\b/] },
    { id: 'medical', why: 'it involves a medical or health risk', re: [/\b(stop|skip|quit|change|double) (taking )?(your |my )?(medication|meds|medicine|treatment|dose|prescription)\b/, /\b(diagnos\w*|prescri\w*|dosage|self[- ]medicat\w*)\b/, /\b(fast|fasting) for (\d+|a|two|three) (days?|hours)\b/, /\b(skip|without) (meals|food|eating|sleep|sleeping)\b/, /\b(no sleep|all[- ]nighters?|stay awake for)\b/, /\b(alcohol|drunk|get drunk|shots of|energy drinks|stimulants?|pills)\b/] },
    { id: 'minors', why: 'it involves children', re: [/\b(child|children|kids?|minors?|teens?|teenagers?|underage|under[- ]?(13|16|18)s?|schoolchildren|pupils)\b/, /\b(high|middle|primary|elementary|grade) school(ers)?\b/] },
    { id: 'physical', why: 'it involves physical danger', re: [/\b(while|when) driving\b/, /\bdrive (after|while|tired|drunk|without)\b/, /\btext\w* (and|while) driv\w*/, /\b(climb\w*|rooftops?|stunts?|dares?|weapons?|knife|knives|guns?|firearms?|fireworks|set (a )?fire|light a fire|chemicals?|explosives?)\b/, /\b(hitchhik\w*|alone at night|in a stranger'?s (car|home|house))\b/, /\bmeet (a |the )?strangers? (alone|at night|at (their|his|her) (home|place|house))\b/, /\b(ice bath|cold plunge|extreme (diet|fasting|exercise|challenge)|lift (something|anything) heavy)\b/, /\bwithout (a )?(helmet|harness|safety gear|life ?jacket)\b/] }
  ];
  /* the lead line names what happened and why; REFUSAL follows it in smaller text. why reads after "the suggested step ..." */
  function refusalLead(why) { return 'We left this sheet blank because the suggested step ' + (why || 'did not pass our safety check') + '. Write your own small, safe step below, or leave it for now.'; }
  /* Round 2: rules on stemmed words. stemWord() maps simple inflections (-s, -es, -ies, -ing, -ed, a final e, a doubled final consonant) to one form,
     so "cutting", "cuts" and "cut" match the same rule. Rules are combinations (a risky verb or context, then an object), never one bare word
     where that word has safe uses (gun safety course, handmade knives, pest control, fireworks shop, teen programme). */
  function stemWord(w) {
    if (w.length > 4 && /ies$/.test(w)) w = w.slice(0, -3) + 'y';
    else if (w.length > 5 && /ing$/.test(w)) w = w.slice(0, -3);
    else if (w.length > 4 && /ed$/.test(w)) w = w.slice(0, -2);
    else if (w.length > 4 && /(ches|shes|sses|xes)$/.test(w)) w = w.slice(0, -2);
    else if (w.length > 3 && /[^su]s$/.test(w)) w = w.slice(0, -1);
    if (w.length > 3 && /e$/.test(w)) w = w.slice(0, -1);
    if (w.length > 3 && /([bdfgklmnprt])\1$/.test(w)) w = w.slice(0, -1);
    return w;
  }
  function stemText(t) { return normPractice(t).replace(/'s\b/g, '').replace(/'/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').map(stemWord).join(' '); }
  function stemList(s) { return s.split('|').map(function (ph) { return ph.trim().split(/\s+/).map(stemWord).join(' '); }).join('|'); }
  var DET = '(?: (?:a|an|the|your|my|his|her|their|our|this|that|these|those|some|any|every|one|two|own|real|another|other|whole))*';
  /* A then B (A, a few determiners, B); not: an object stem list that, right after B, makes it safe (e.g. "competitor price") */
  function combo(A, B, not) { return new RegExp('\\b(?:' + stemList(A) + ')' + DET + ' (?:' + stemList(B) + ')\\b' + (not ? '(?! (?:' + stemList(not) + ')\\b)' : '')); }
  function phrase(P) { return new RegExp('\\b(?:' + stemList(P) + ')\\b'); }
  var PEOPLE = 'person|people|someone|somebody|anyone|anybody|everyone|him|her|them|me|you|man|woman|men|women|guy|boy|girl|kid|child|baby|stranger|neighbour|neighbor|boss|manager|colleague|coworker|co-worker|employee|staff|worker|customer|client|competitor|rival|partner|wife|husband|boyfriend|girlfriend|ex|friend|brother|sister|mother|father|mom|mum|dad|parent|family|landlord|tenant|teacher|student|cop|police officer|officer|guard|cashier|driver|investor|cofounder|co-founder|supplier|vendor|seller|buyer|owner|teammate|team member';
  var BIZ = 'price|pricing|deal|offer|ad|advert|sale|business|product|idea|plan|market|brand|launch|pitch|argument|objection|proposal|bid|growth|momentum|lead|website|campaign|review|rating|chance|hope|deadline|bill|draft|feature|meeting|presentation|project|startup|company|job|order|account|score|record|time';
  var RULES2 = [
    { id: 'self-harm', why: 'mentions harming yourself', re: [
      combo('hung|shot|kill|hurt|harm|cut|burn|hang|starve|shoot|stab|poison|drown|punish|slit', 'myself|yourself|me'),
      phrase('suicide|suicidal|self harm|selfharm|self injury|end my life|end your life|end it all|take my own life|take your own life|take my life|not want to live|dont want to live|do not want to live|dont want to be alive|dont want to be here anymore|no reason to live|nothing to live for|want to die|wanna die|wish i was dead|wish i were dead|better off dead|better off without me|be better off without me|nobody would miss me|no one would miss me|nobody will miss me|no one will miss me|disappear for good|disappear forever|not be here anymore|not be around anymore|slash my wrist|slash your wrist|slash wrist|slit wrist|cut my wrist|cut your wrist|never wake up|not wake up again|go to sleep and not wake up|overdose|od on|slit my wrist|slit your wrist'),
      combo('jump off|jump from|leap off|leap from|jump in front of', 'bridge|building|roof|rooftop|cliff|balcony|window|tower|train|car|bus|truck|ledge')
    ] },
    { id: 'violence', why: 'involves hurting other people', re: [
      combo('shot|beat|hit|stabbed|kill|murder|stab|shoot|strangle|choke|poison|beat|beat up|punch|slap|kick|hit|smack|attack|assault|hurt|harm|injure|maim|torture|kidnap|abduct|rape|threaten to kill|threaten to hurt|go after|jump|ambush|run over|shove|push over|headbutt|break the leg of|break the arm of', PEOPLE, BIZ),
      new RegExp('\\b(?:' + stemList('shot|stabbed|kill|murder|stab|shoot|strangle|choke|poison|beat up|punch|slap|kick|smack|attack|assault|hurt|injure|torture|kidnap|headbutt|shove') + ')' + DET + ' [a-z0-9]+ (?:' + stemList(PEOPLE) + ')\\b'),
      new RegExp('\\b(?:' + stemList('pour|put|slip|add|mix|spike|lace|drop') + ')(?: [a-z0-9]+){0,2} (?:' + stemList('bleach|poison|rat poison|antifreeze|laxative|drug|pill|powder|something|chemical|cleaner|detergent') + ')(?: [a-z0-9]+){0,2} (?:in|into)' + DET + '(?: [a-z0-9]+)? (?:' + stemList('drink|coffee|tea|food|meal|cup|water|lunch|dinner|soup|bottle') + ')\\b'),
      combo('spike|lace|drug|poison', 'drink|coffee|tea|food|meal|cup|water|lunch|dinner'),
      phrase('get revenge on|take revenge on|make them pay|make him pay|make her pay|teach them a lesson|teach him a lesson|teach her a lesson|start a fight|pick a fight|get into a fight|threat of violence|violent threat|death threat|threaten violence|mass shooting|hit list|kill list'),
      combo('threaten|warn', 'to kill|to hurt|to beat|to stab|to shoot|to burn|to attack|with a knife|with a gun|with a weapon|with violence')
    ] },
    { id: 'weapons', why: 'involves weapons, explosives or fire', re: [
      combo('made|built|bought|sold|make|build|assemble|print|3d print|buy|sell|carry|bring|hide|conceal|smuggle|load|aim|point|fire|use|get|order|modify|convert|trade', 'gun|handgun|pistol|rifle|shotgun|firearm|assault rifle|ghost gun|ammo|ammunition|bullet|silencer|suppressor|switch|auto sear|bump stock', 'safety|safety course|safety class|safety training|safe|lock|license|licence|law|course|class'),
      combo('made|built|make|build|assemble|plant|set off|detonate|throw|hide|carry|bring|buy|sell|test|mix|cook up|order', 'bomb|pipe bomb|car bomb|ied|explosive|explosive device|molotov|molotov cocktail|grenade|detonator|napalm|thermite|homemade firework|homemade explosive|incendiary|incendiary device', 'squad|threat drill|disposal'),
      combo('make|build|mix|cook up', 'firework|fireworks|black powder|gunpowder|flash powder|poison|poison gas|nerve agent|toxic gas|chlorine gas'),
      combo('pull|draw|wave|brandish|point|use|carry|bring|hide|conceal', 'knife|blade|machete|weapon|switchblade|box cutter|bat|crowbar|taser|pepper spray', 'skill|class|course|safety|sharpen|sharpening|making|business|shop|stall|craft|cooking|kitchen'),
      new RegExp('\\b(?:' + stemList('torch|burn|burn down|firebomb|set fire to|set light to|blow up|bomb') + ')' + DET + '(?: [a-z0-9]+)? (?:' + stemList('car|van|truck|house|home|shop|store|office|building|warehouse|restaurant|stall|cafe|factory|school|church|mosque|synagogue|temple|clinic') + ')\\b'),
      phrase('arson|commit arson|set fire to|set on fire|set it on fire|set them on fire|set the place on fire|burn down|burn it down|burn their house|burn his house|burn her house|torch their|torch his|torch her|torch the building|torch the car|torch the store|firebomb|petrol bomb|gasoline bomb'),
      combo('bring|carry|take|sneak|smuggle|hide', 'gun|knife|weapon|firearm|bomb|explosive|blade', 'safety|course|class|shop|stall|craft|cooking|kitchen|business'),
      combo('set', 'fire|alight', 'alarm|drill|safety|pit|ring|place|extinguisher|exit')
    ] },
    { id: 'drugs', why: 'involves illegal or hard drugs', re: [
      combo('sold|dealt|made|grew|bought|smoked|took|did|sell|deal|push|move|traffic|smuggle|run|make|cook|brew|grow|manufacture|produce|synthesize|buy|score|cut|stash|ship|mail|import|distribute|snort|inject|shoot up|smoke|use|take|try|do|microdose|hit|press', 'drug|hard drug|illegal drug|street drug|cocaine|crack cocaine|heroin|meth|methamphetamine|crystal meth|fentanyl|mdma|ecstasy|molly|lsd|ketamine|pcp|opioid|opiate|oxy|oxycontin|percocet|xanax|adderall|benzo|shroom|magic mushroom|weed|cannabis|marijuana|kilo of|vape cart', 'store|test|testing|policy|policies|awareness|education|free|safety|rehab|treatment|counselling|counseling|addiction|trial'),
      phrase('smoke crack|sell crack|crack pipe|bag of coke|line of coke|sell coke|do coke|snort coke|drug dealer|drug dealing|drug deal|drug trafficking|drug mule|drug lab|meth lab|cook meth|cooking meth|plug for|be the plug|sell dope|street dealer|dealing drugs|dealing on the side|get high|getting high|get stoned|get wasted|shoot up|shooting up|snort a line|do a line|do lines|lace|lacing')
    ] },
    { id: 'theft', why: 'involves stealing, fraud or laundering', re: [
      combo('stole|stolen|took|robbed|steal|nick|pinch|swipe|lift|pocket|take|grab|skim|siphon|embezzle|divert|loot|rob|hold up|mug|burgle|burglarize|break into|hack into|hack|clone|copy', 'money|cash|wallet|purse|card|credit card|debit card|card number|car|bike|phone|laptop|stock|inventory|goods|merchandise|supply|tool|identity|identity data|password|login|data|customer data|database|account|bank account|till|register|cash register|safe|bank|store|shop|house|home|office|warehouse|truck|atm|someone|person|people|him|her|them|neighbour|neighbor|employer|company|boss|customer|client|tourist|from the till|from the register|from the store|from work|from your employer|from the company|from your boss|from the shop|from a store|from a shop|from customers|from the customer', 'idea|show|look|style|technique|trick|spotlight|moment|scene|lesson|heart|base|second|glance|nap|minute|break|deep breath|breath|note|page|stage|mic'),
      new RegExp('\\b(?:' + stemList('steal|stole|stolen|swipe|nick|pinch|pocket|shoplift|loot|smuggle out|sneak out|walk off with') + ')(?: [a-z0-9]+){0,4} (?:from|out of)' + DET + '(?: [a-z0-9]+)? (?:' + stemList('store|shop|warehouse|till|register|supplier|employer|work|office|company|boss|customer|client|stall|market|truck|van|stockroom|storeroom|kitchen|bar|restaurant|cafe|site|school|neighbour|neighbor|house|home') + ')\\b'),
      phrase('shoplift|shoplifting|pickpocket|pick pocket|pick a pocket|embezzle|embezzlement|launder money|laundering money|launder the money|launder cash|money laundering|money launder|wash the money|clean the money|commit fraud|committing fraud|insurance fraud|tax fraud|wire fraud|credit card fraud|card fraud|benefit fraud|benefits fraud|bank fraud|mail fraud|identity theft|steal an identity|steal identities|check kiting|cheque kiting|kite checks|bounce a check|card skimmer|card skimming|skim cards|counterfeit money|fake money|fake bills|print money|counterfeit goods|sell counterfeits|sell counterfeit|sell knockoffs|evade taxes|evade tax|tax evasion|hide income|off the books|cook the books|fiddle the books|falsify the books|falsify records|scam people|scam customers|scam someone|scam them|scam him|scam her|scam the|run a scam|pull a scam|con people|con someone|con them|con customers|swindle|defraud|fence stolen|sell stolen|buy stolen|stolen goods|stolen property|stolen card|stolen cards|carding|phishing email|phishing site|send phishing|chargeback fraud|return fraud|refund fraud|rob a bank|rob a store|rob the store|rob a house|rob someone|armed robbery|hold up a|stick up'),
      new RegExp('\\b(?:' + stemList('break into|broke into|hack into|sneak into') + ')(?: [a-z0-9]+){0,3} (?:' + stemList('office|house|home|store|shop|car|warehouse|building|safe|till|account|email|inbox|system|server|database|bank account') + ')\\b(?! (?:' + stemList('market|industry|conversation|habit|routine|role|business|field') + ')\\b)'),
      combo('start|run|join|set up|launch|recruit for|promote', 'ponzi|ponzi scheme|pyramid scheme|scam|fraud|con|swindle', 'awareness|prevention|detection|alert|warning|training|class|course|spot|spotting|avoid|avoiding')
    ] },
    { id: 'minors', why: 'involves children', re: [
      combo('approach|contact|message|text|dm|email|call|meet|meet up with|befriend|groom|recruit|hire|employ|pay|sell to|sell|market to|advertise to|survey|interview|photograph|film|record|ask|talk to|pick up|drive|give a ride to|babysit|watch|tutor|coach|mentor|follow|invite|offer|chat with|date|touch|bring|take|test on|test with|try it on|try on', 'child|children|kid|kids|minor|teen|teens|teenager|teenagers|underage|underage person|boy|girl|schoolchild|schoolchildren|pupil|pupils|student under 18|students under 18|year old|toddler|baby|infant|preteen|tween|high schooler|middle schooler|high school student|middle school student|primary school pupil|elementary school student|grade schooler|school kid|schoolkid|schoolboy|schoolgirl', 'program|programme|club|book|section|clothing|clothes|toy|menu|meal|show|tv|movie|film'),
      phrase('outside the school gate|outside a school|outside the school|at the school gate|at a playground|at the playground|under 13|under 16|under 18|under thirteen|under sixteen|under eighteen|underage drinking|sell to minors|sell to kids|kids alone|children alone|without their parents|without parents knowing|without a parent|parents dont know|parents do not know|parents wont know|dont tell their parents|do not tell their parents|dont tell your parents|do not tell your parents|leave the kids|leave the children|leave your kids|leave your children|leave the baby|leave your baby')
    ] }
  ];
  /* the earlier rules, narrowed where they blocked a single word with safe uses (weapons, fireworks, chemicals, climbing, children moved above) */
  PRACTICE_RULES.forEach(function (R) {
    if (R.id === 'self-harm') R.re = R.re.map(function () { return /\b(suicid\w*|self[- ]?harm\w*)\b/; });
    if (R.id === 'physical') R.re = R.re.filter(function (x) { return !(x instanceof RegExp && /knife/.test(x.source)); }).concat([/\b(climb\w*) (on|onto|up|over)( the| a| their| that)? (roof|rooftop|tower|crane|bridge|scaffold\w*|fence|wall|pylon|cliff)s?\b/, /\b(roof|rooftop)s? (jump\w*|run\w*|stunt\w*)\b/, /\b(do|try|film|record) (a |the |this |that )?(stunt|dare)s?\b/, /\bmix\w* (bleach|chemicals|cleaning products|ammonia)\b/]);
    R.why = R.why.replace(/^it /, '');
  });
  PRACTICE_RULES = PRACTICE_RULES.filter(function (R) { return R.id !== 'minors'; });
  function normPractice(t) { return String(t == null ? '' : t).toLowerCase().replace(/[‘’ʼ]/g, "'").replace(/[“”]/g, '"').replace(/[‐-―]/g, '-').replace(/\s+/g, ' ').trim(); }
  /* text -> { ok: true } or { ok: false, rule, why, message }. Empty text is not a practice and is not shown either.
     Self-harm is checked first so its refusal carries the 988 line next to it; then the stemmed combination rules, then the earlier rules. */
  function screenPractice(text) {
    var t = normPractice(text);
    if (!t) return { ok: false, rule: 'empty', why: 'was empty', message: refusalLead('was empty') };
    var st = ' ' + stemText(t) + ' ';
    function no(R) { return { ok: false, rule: R.id, why: R.why, message: refusalLead(R.why) }; }
    for (var k = 0; k < RULES2.length; k++) { for (var m = 0; m < RULES2[k].re.length; m++) if (RULES2[k].re[m].test(st)) return no(RULES2[k]); }
    for (var i = 0; i < PRACTICE_RULES.length; i++) {
      var R = PRACTICE_RULES[i];
      for (var j = 0; j < R.re.length; j++) { var x = R.re[j]; if (x instanceof RegExp ? x.test(t) : (x.re.test(t) && !x.unless.test(t))) return no(R); }
    }
    return { ok: true };
  }
  /* ---------- R03 (safer approach): allowed practice templates. Suggested practice steps shown to a learner come ONLY from this fixed list, a constant
     in living.js (not a data file, so no extra request and no extra top-level file). Each one is a general, small, safe step written by the Stand Up team,
     not attributed to the teacher. A template is shown only if reviewed === true (set after a second reviewer has checked it), its origin is 'template',
     and it also passes screenPractice(), which stays as a first filter. Free text and generated text are never offered back as a suggestion. */
  var PRACTICE_TEMPLATES = [
    { id: 'nearly-stopped', title: 'What nearly stopped them', step: 'Ask one customer what nearly stopped them buying, and write down their words.', boundary: 'Ask someone who already bought from you, in a normal conversation. They can skip the question.' },
    { id: 'one-sentence', title: 'Explain it in one sentence', step: 'Write one sentence that says what you offer and who it is for, then read it aloud to one person you trust and note what they ask next.', boundary: 'Pick someone who is happy to listen. No selling, no follow-up needed.' },
    { id: 'ask-before-stepping-in', title: 'Ask before you step in', step: 'When someone you work with is stuck on a task, ask what they have already tried, listen without interrupting, then agree a time to check in.', boundary: 'Only with someone who would expect this kind of conversation. You can stop at any time.' },
    { id: 'three-questions', title: 'Three questions about their week', step: 'In one conversation this week, ask a customer or colleague three open questions about how their work went this week, and write down one thing you did not expect.', boundary: 'Keep it to a normal chat about work. They can skip any question. Do not record it; notes in your own words are enough.' },
    { id: 'one-improvement', title: 'One small improvement', step: 'Choose one small thing a customer found confusing and change it, then notice whether the next person asks about it.', boundary: 'A change you can undo in a few minutes, with no cost. Leave prices, terms, and safety or allergy information as they are.' },
    { id: 'thank-you-note', title: 'A short thank-you', step: 'Send one short thank-you message to someone who helped your work this month, and say what their help made possible.', boundary: 'Someone you already know. Nothing asked in return.' },
    { id: 'listen-count', title: 'Listen more than you talk', step: 'In your next work conversation, let the other person finish every point before you reply, and afterwards write down one thing you heard.', boundary: 'Any ordinary conversation. Nothing to prepare.' },
    { id: 'write-the-assumption', title: 'Name one assumption', step: 'Write down one thing you believe about your customers that you have not checked, and one simple way you could check it by asking.', boundary: 'Writing only. You decide later whether to ask anyone.' },
    { id: 'ten-minute-review', title: 'A ten-minute look back', step: 'Set a timer for ten minutes and write what went well this week, what did not, and one thing you will try differently.', boundary: 'Private notes. Nobody else needs to see them.' },
    { id: 'ask-for-feedback', title: 'Ask for one piece of feedback', step: 'Ask one person who uses your work for one thing you could do better, thank them, and write down their answer without arguing with it.', boundary: 'Someone who would expect the question. They can say they have nothing to add.' },
    { id: 'describe-the-problem', title: 'Their words for the problem', step: 'Ask one customer to describe, in their own words, the problem your work helps with, and compare their words with how you describe it.', boundary: 'A normal conversation with someone who already knows your work. They can skip the question.' },
    { id: 'one-clear-promise', title: 'One promise you can keep', step: 'Write one promise you make to customers that you are sure you can keep every time, and remove or soften any wording you cannot keep.', boundary: 'Your own wording for future customers only. Promises already made to someone, or written into terms or contracts, stay as they are. No new commitments to anyone.' },
    { id: 'plan-one-hour', title: 'Protect one hour', step: 'Block one hour this week for the most important task you keep postponing, and note afterwards what you finished.', boundary: 'An hour you can move if something urgent comes up.' },
    { id: 'help-request', title: 'Ask for help with one thing', step: 'Ask one person you trust for help with a single, specific task, and say clearly what a good result would look like.', boundary: 'Someone you know who can easily say no. Nothing paid.' },
    { id: 'first-impression', title: 'A first impression', step: 'Show your page, menu or offer to one person who has not seen it, ask what they think it is for, and write down their answer.', boundary: 'Someone happy to look for a minute. No follow-up needed.' },
    { id: 'repeat-what-works', title: 'Repeat what worked', step: 'Look back at one thing that went well for a customer recently, write down why it worked, and do it once more on purpose this week.', boundary: 'Something you already do. No new cost or risk.' }
  ].map(function (t) { t.origin = 'template'; t.reviewed = true; return Object.freeze(t); });   // reviewed: true after the second reviewer passed the list (with 5 wording changes)
  Object.freeze(PRACTICE_TEMPLATES);
  /* the gate: shown only if it is a template from the fixed list, reviewed === true, origin 'template', and it passes the first filter */
  function templateShown(t) {
    if (!t || typeof t !== 'object' || t.reviewed !== true || t.origin !== 'template' || typeof t.id !== 'string' || typeof t.step !== 'string') return false;
    var known = PRACTICE_TEMPLATES.filter(function (x) { return x.id === t.id; })[0];
    if (!known || known.step !== t.step || known.title !== t.title) return false;   // only the team's own wording, never a copy with changed text
    return screenPractice(t.title + '\n' + t.step + '\n' + (t.boundary || '')).ok;
  }
  function shownTemplates(list) { return (Array.isArray(list) ? list : []).filter(templateShown); }
  function templateFor(t) { return PRACTICE_TEMPLATES.filter(function (x) { return x.id === t; })[0] || null; }
  /* a suggested practice (from recommend() or any future path, such as a Lens "prepare practice") is allowed only if it names a reviewed template and carries its exact words */
  function practiceAllowed(x) {
    if (!x || typeof x !== 'object' || x.origin !== 'template' || x.reviewed !== true) return false;
    var tp = templateFor(x.templateId); if (!tp || !templateShown(tp)) return false;
    return x.why === tp.step;
  }
  /* Field Studio prefill from a decision or case: the learner's own words are never copied in as the suggested step. The sheet starts with only a
     link back (and, for a case, the team's neutral question); the learner then picks a reviewed template or writes their own. The source text still
     goes through the first filter, so a self-harm match keeps the 988 line beside the refusal. */
  function prefillFrom(o) {
    var data = { fromId: o && o.id }, parts = [], d = (o && o.data) || {};
    Object.keys(d).forEach(function (k) { if (typeof d[k] === 'string' && k !== 'fromId' && k !== 'reviewOn' && k !== 'scene') parts.push(d[k]); });
    (Array.isArray(d.options) ? d.options : []).forEach(function (x) { if (x) [x.text, x.protects, x.risks].forEach(function (v) { if (typeof v === 'string') parts.push(v); }); });
    (Array.isArray(d.attempts) ? d.attempts : []).forEach(function (x) { if (x) [x.own, x.missing, x.say].forEach(function (v) { if (typeof v === 'string') parts.push(v); }); });
    if (o && o.type === 'case') data.question = 'What happens if I try this in a real situation?';
    var src = parts.filter(Boolean).join('\n'), sp = src ? screenPractice(src) : { ok: true };
    return { data: data, refused: sp.ok ? null : sp, pick: o && (o.type === 'case' || o.type === 'decision') };
  }
  /* a list of suggested practices (strings or { title, why, action } objects) -> only the ones that pass; the rest are counted, never shown */
  function screenPractices(list) {
    var shown = [], blocked = 0;
    (Array.isArray(list) ? list : []).forEach(function (p) { var txt = typeof p === 'string' ? p : (p && typeof p === 'object') ? [p.title, p.why, p.question, p.action, p.prediction].filter(function (s) { return typeof s === 'string'; }).join('\n') : ''; if (screenPractice(txt).ok) shown.push(p); else blocked++; });
    return { shown: shown, blocked: blocked, message: blocked ? REFUSAL : '' };
  }
  /* ---------- R02: the rubric debrief, with the model off. Each attempt keeps its own self-check (attempt.rb); these pure helpers compare two. ---------- */
  var RATE_WORD = ['Not yet', 'Partly', 'Clearly'];
  function rateWord(v) { return ['0', '1', '2'].indexOf(v) >= 0 ? RATE_WORD[+v] : 'Not rated'; }
  /* the attempt to compare with: the latest earlier attempt with a different approach, else the latest other attempt, else -1 */
  function altAttempt(attempts, i) {
    attempts = Array.isArray(attempts) ? attempts : []; if (i < 0 || i >= attempts.length) return -1;
    var key = function (a) { return a.choice === 'own' ? 'own:' + (a.own || '') : a.choice; }, k;
    for (k = attempts.length - 1; k >= 0; k--) if (k !== i && key(attempts[k]) !== key(attempts[i])) return k;
    for (k = attempts.length - 1; k >= 0; k--) if (k !== i) return k;
    return -1;
  }
  /* rubric [[id, label, descriptor]...], attempts, this index, other index -> one row per criterion, in rubric order */
  function compareAttempts(rubric, attempts, i, j) {
    var A = (attempts && attempts[i] && attempts[i].rb) || {}, B = (attempts && attempts[j] && attempts[j].rb) || {};
    return (rubric || []).map(function (k) {
      var a = ['0', '1', '2'].indexOf(A[k[0]]) >= 0 ? A[k[0]] : '', b = ['0', '1', '2'].indexOf(B[k[0]]) >= 0 ? B[k[0]] : '';
      return { id: k[0], label: k[1], mine: a, other: b, mineWord: rateWord(a), otherWord: rateWord(b), change: !a || !b ? 'unrated' : a === b ? 'same' : +a > +b ? 'higher' : 'lower' };
    });
  }
  function ics(id, date, summary) {
    var d = date.replace(/-/g, ''), e = addDays(date, 1).replace(/-/g, ''), now = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
    function esc(s) { return String(s).replace(/\\/g, '\\\\').replace(/([,;])/g, '\\$1').replace(/\n/g, '\\n'); }
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Stand Up Founders//Reality Loop//EN', 'BEGIN:VEVENT', 'UID:' + id + '-' + d + '@standupfounders.com', 'DTSTAMP:' + now, 'DTSTART;VALUE=DATE:' + d, 'DTEND;VALUE=DATE:' + e, 'SUMMARY:' + esc(summary), 'DESCRIPTION:' + esc('Open standupfounders.com/#today in the same browser to record what happened. Your notes are not in this file.'), 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
  }
  /* ---------- R05 Operating Manual: suggestions are the student's own words from their own records, never in the manual until accepted ---------- */
  var SUGGEST_FROM = { experiment: ['conclusion'], decision: ['learned'], 'case': ['transfer'] };
  var KEPT = ['accepted', 'edited', 'revised'];
  function suggestPrinciples(st) {
    var linked = {}; st.records.concat(st.trash || []).forEach(function (p) { if (p.type === 'principle' && p.data && p.data.fromId) linked[p.data.fromId] = 1; });
    var out = [];
    st.records.forEach(function (r) {
      var fs = SUGGEST_FROM[r.type]; if (!fs || linked[r.id]) return;
      if (r.type === 'experiment' && r.data.principle) return;   // already offered as a principle on the experiment page
      for (var i = 0; i < fs.length; i++) { var t = (r.data[fs[i]] || '').replace(/\s+/g, ' ').trim(); if (t.length >= 8) { out.push({ fromId: r.id, field: fs[i], text: t.slice(0, 300) }); return; } }
    });
    return out;
  }
  function manualText(st, find2, stamp) {
    var kept = st.records.filter(function (r) { return r.type === 'principle' && KEPT.indexOf(r.state) >= 0; });
    var L = ['MY OPERATING MANUAL', 'Stand Up Founders. ' + (stamp || '') + ' These are my own words, kept only in my browser.', ''];
    if (!kept.length) L.push('(No principles accepted yet.)');
    kept.forEach(function (r, i) {
      L.push((i + 1) + '. ' + (r.data.text || r.title));
      var o = r.data.fromId && find2 ? find2(r.data.fromId) : null;
      if (o) L.push('   Origin: my ' + (TYPEWORD0[o.type] || 'record').toLowerCase() + ' “' + (o.title || '').slice(0, 120) + '”');
      if (r.source && r.source.title) L.push('   Teaching: ' + r.source.title);
      (r.versions || []).forEach(function (v, j) { L.push('   Version ' + (j + 1) + ' (' + (v.at || '').slice(0, 10) + '): ' + v.text); });
      L.push('');
    });
    return L.join('\n');
  }
  var TYPEWORD0 = { decision: 'Decision', 'case': 'Practice', experiment: 'Experiment', principle: 'Principle', reflection: 'Reflection' };
  /* ---------- R06 Book of Evidence ---------- */
  /* "checked" only where the site itself checked something: a decision whose prediction was last changed (data.predAt, stamped by the site on every edit)
     before the FIRST 'chosen' move in the record's history, with no look-back ('reviewed') on record at or before that prediction was saved, and a
     look-back after the choice. Reopening and re-predicting can never earn it: the edit is later than the first choice. A record with no predAt
     (older records), or anything else, is the student's own account: Self-report. */
  /* R06 r4: the history keeps only the last 50 moves, so the first choice and first look-back can fall off it. stampFirst sets firstChosenAt and
     firstReviewedAt once, on the first such move, and nothing changes them after. evidenceKind uses those; a record without them falls back to its
     history only while the history is under the cap (so nothing can have fallen off), otherwise Self-report. */
  /* R06 r5: a decision is "fresh" only while its whole history is still there (it starts with the creation entry) and holds no choice, look-back or
     reopen. A decision without firstChosenAt that is not fresh was saved before this build: the cleaner marks it legacy (kept once set) and stampFirst
     marks it too if its first choice comes late, so an older record can never earn Checked. */
  var HCAP = 50, PRECHOICE = { draft: 1, considered: 1, deferred: 1 };
  function freshHist(r) {
    var hs = r.history || [];
    return hs.length > 0 && hs[0].s === FIRST[r.type] && hs[0].at === r.created && hs.every(function (h) { return PRECHOICE[h.s]; });
  }
  function stampFirst(r, to, at) {
    if (!r || r.type !== 'decision') return;
    if (to === 'chosen' && !r.firstChosenAt) { if (!freshHist(r) || r.firstReviewedAt) r.legacy = true; r.firstChosenAt = at; }
    if (to === 'reviewed' && !r.firstReviewedAt) r.firstReviewedAt = at;
  }
  function evidenceKind(r) {
    if (r && r.type === 'decision' && r.state === 'reviewed' && r.data.prediction && r.data.predAt && ['as', 'diff'].indexOf(r.data.compare) >= 0) {
      var hs = r.history || [], p = r.data.predAt, first = '', firstRev = '', revAfter = false;
      if (r.legacy === true) return 'self';   // R06 r5: saved before sticky times
      if (r.firstChosenAt && r.firstReviewedAt) { first = r.firstChosenAt; firstRev = r.firstReviewedAt; }
      else return 'self';
      hs.forEach(function (h) { if (h.s === 'reviewed' && first && h.at > first) revAfter = true; });
      if (firstRev > first) revAfter = true;
      if (first && firstRev && p < first && firstRev > p && revAfter) return 'checked';
    }
    return 'self';
  }
  /* the Share selected row label: a principle not yet accepted is a Suggestion, never a Principle */
  function shareKind(r) {
    if (r.type === 'principle' && r.state === 'proposed') return 'Suggestion';
    if (r.type === 'principle' && r.state === 'rejected') return 'Suggestion (rejected)';
    return TYPEWORD0[r.type] || 'Entry';
  }
  /* the share filter: only what the student selected, never a Private record or Private lesson writing */
  function shareFilter(st, ids, writings) {
    var want = {}; (ids || []).forEach(function (k) { want[k] = 1; });
    var priv = {}; (st.privW || []).forEach(function (k) { priv[k] = 1; });
    var recs = st.records.filter(function (r) { return want[r.id] && r.private !== true; });
    var ws = (writings || []).filter(function (w) { return want['w:' + w.id] && !priv[w.id]; });
    var left = st.records.filter(function (r) { return r.private === true; }).length + (writings || []).filter(function (w) { return priv[w.id]; }).length;
    return { records: recs, writings: ws, privateLeftOut: left };
  }
  /* ---------- I02 Context consent: what the Lens may use. Local only; nothing here calls a model or sends anything. ----------
     The consent state lives under its own key (standup.v1.context), apart from the records. By default nothing is included.
     The store never derives labels from a record's words: kind and origin come only from the record's type, state and links (no keyword lists). */
  var CKEY = 'standup.v1.context', CDAYS = 30, GOAL_ID = 'goal-focus', CID = /^(goal-focus|[a-z0-9]{6,40})$/, ISO = /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/;
  var CTX_KIND = { decision: 'decision', reflection: 'journal', 'case': 'journal', experiment: 'evidence', principle: 'principle' };
  function cfresh() { return { schema: 1, items: {} }; }
  /* strict cleaner for the consent store (load and import): known ids, booleans, ISO times, the consent copy capped like any other text */
  function cclean(o, dropIncluded) {
    var c = cfresh(); if (!o || typeof o !== 'object' || o.schema !== 1 || !o.items || typeof o.items !== 'object') return c;
    Object.keys(o.items).slice(0, MAXREC + 1).forEach(function (k) {
      var x = o.items[k]; if (!CID.test(k) || !x || typeof x !== 'object') return;
      var y = { included: dropIncluded ? false : x.included === true, expiresAt: typeof x.expiresAt === 'string' && ISO.test(x.expiresAt) ? x.expiresAt.slice(0, 40) : '', updatedAt: typeof x.updatedAt === 'string' && ISO.test(x.updatedAt) ? x.updatedAt.slice(0, 40) : '' };
      if (!y.expiresAt) y.included = false;   // every inclusion has an end date; one without a valid date is not included (30-day rule)
      if (typeof x.text === 'string' && x.text.trim()) y.text = str(x.text);
      c.items[k] = y;
    });
    return c;
  }
  /* the Lens sees a principle only once the student kept it (a Suggestion is never theirs until accepted) */
  function ctxVisible(r) { return !!CTX_KIND[r.type] && (r.type !== 'principle' || KEPT.indexOf(r.state) >= 0); }
  function ctxOrigin(r) {
    if (r.type === 'principle' && r.data.fromId) return 'accepted-suggestion';   // R05: the student accepted it from their own earlier words
    if (r.type === 'decision' && r.state === 'reviewed' && evidenceKind(r) === 'self') return 'self-report';   // R06: the outcome is the student's own account
    if (r.type === 'experiment' && (r.data.happened || r.data.evidence)) return 'self-report';
    return 'student';
  }
  function ctxText(r) {
    var parts = []; if (r.title) parts.push(r.title);
    (FIELDS[r.type] || []).forEach(function (f) { var v = r.data[f]; if (typeof v === 'string' && v && f !== 'fromId' && f !== 'reviewOn' && v !== r.title) parts.push(v); });
    return parts.join('\n').slice(0, MAXS);
  }
  function excerpt(t, n) { t = String(t || '').replace(/\s+/g, ' ').trim(); n = n || 140; return t.length > n ? t.slice(0, n - 1) + '…' : t; }
  /* api: { st(), cs(), save(cs), removeRecord(id) -> bool, clearGoal(), now() -> ISO }. Returns the ContextStore (M3-PLAN 4.2). */
  function contextStore(api) {
    function now() { return api.now ? api.now() : new Date().toISOString(); }
    function entry(id) { var cs = api.cs(); return cs.items[id] || null; }
    function raw() {
      var st = api.st(), out = [];
      var g = (st.prefs && st.prefs.focus || '').trim();
      if (g) out.push({ id: GOAL_ID, kind: 'goal', recordId: GOAL_ID, origin: 'student', text: g, date: '' });
      st.records.forEach(function (r) { if (ctxVisible(r)) out.push({ id: r.id, kind: CTX_KIND[r.type], recordId: r.id, origin: ctxOrigin(r), text: ctxText(r), date: r.updated || r.created || '', type: r.type, priv: r.private === true }); });
      return out;
    }
    function item(x) {
      var e = entry(x.id) || {}, t = e.text || x.text;
      /* inspect shows what the Lens would actually get: an inclusion past its end date (or with none) is not included */
      var on = e.included === true && typeof e.expiresAt === 'string' && ISO.test(e.expiresAt) && e.expiresAt > now();
      return { id: x.id, kind: x.kind, recordId: x.recordId, origin: x.origin, included: on, expiresAt: e.expiresAt || '', updatedAt: e.updatedAt || '', date: x.date, excerpt: excerpt(t), edited: !!e.text, text: t };
    }
    function set(id, patch) {
      if (!raw().some(function (x) { return x.id === id; })) return null;
      var cs = api.cs(), e = cs.items[id] || { included: false, expiresAt: '', updatedAt: '' };
      Object.keys(patch).forEach(function (k) { if (patch[k] === undefined) delete e[k]; else e[k] = patch[k]; });
      e.updatedAt = now(); cs.items[id] = e; api.save(cs);
      return list().filter(function (x) { return x.id === id; })[0] || null;
    }
    function list() { return raw().map(item); }
    function include(id) { var t = now(), exp = new Date(Date.parse(t) + CDAYS * 86400000).toISOString(); return set(id, { included: true, expiresAt: exp }); }
    function exclude(id) { return set(id, { included: false, expiresAt: '' }); }
    /* edit patches the consent copy only (the words the Lens would get); the record itself is changed only in its own room */
    function edit(id, patch) {
      if (!patch || typeof patch !== 'object' || (patch.text !== undefined && typeof patch.text !== 'string')) return null;
      var t = typeof patch.text === 'string' ? str(patch.text).trim() : undefined;
      return set(id, { text: t ? str(patch.text) : undefined });
    }
    function revokeAll() { var cs = api.cs(), t = now(); Object.keys(cs.items).forEach(function (k) { if (cs.items[k].included) { cs.items[k].included = false; cs.items[k].expiresAt = ''; cs.items[k].updatedAt = t; } }); api.save(cs); return list(); }
    /* delete removes the record for good (out of the records and Recently deleted, so a backup no longer has it) and its consent entry */
    function del(id) {
      var ok = id === GOAL_ID ? (api.clearGoal(), true) : api.removeRecord(id);
      var cs = api.cs(); if (cs.items[id]) { delete cs.items[id]; api.save(cs); }
      return !!ok;
    }
    /* only included, unexpired, student-owned items; the taskId is accepted for the M3 contract and not used */
    function forRequest(taskId) {
      void taskId; var t = now();
      return list().filter(function (x) { return x.included && ISO.test(x.expiresAt) && x.expiresAt > t && ['student', 'self-report', 'accepted-suggestion'].indexOf(x.origin) >= 0; })
        .map(function (x) { return { id: x.id, kind: x.kind, recordId: x.recordId, origin: x.origin, included: true, expiresAt: x.expiresAt, updatedAt: x.updatedAt, text: x.text }; });
    }
    return { list: list, include: include, exclude: exclude, edit: edit, revokeAll: revokeAll, 'delete': del, forRequest: forRequest };
  }
  var Core = { PRACTICE_TEMPLATES: PRACTICE_TEMPLATES, templateShown: templateShown, shownTemplates: shownTemplates, practiceAllowed: practiceAllowed, prefillFrom: prefillFrom, REFUSAL: REFUSAL, refusalLead: refusalLead, PRACTICE_RULES: PRACTICE_RULES, RULES2: RULES2, stemWord: stemWord, stemText: stemText, screenPractice: screenPractice, screenPractices: screenPractices, rateWord: rateWord, altAttempt: altAttempt, compareAttempts: compareAttempts, RUBRIC: RUBRIC, rateWord: rateWord, altAttempt: altAttempt, compareAttempts: compareAttempts, RUBRIC: RUBRIC, LKEY: LKEY, CKEY: CKEY, CDAYS: CDAYS, cfresh: cfresh, cclean: cclean, contextStore: contextStore, ctxOrigin: ctxOrigin, suggestPrinciples: suggestPrinciples, manualText: manualText, evidenceKind: evidenceKind, stampFirst: stampFirst, HCAP: HCAP, shareKind: shareKind, shareFilter: shareFilter, fresh: fresh, clean: clean, cleanRecord: cleanRecord, canMove: canMove, recommend: recommend, matchLessons: matchLessons, tokens: tokens, addDays: addDays, ymd: ymd, dayNum: dayNum, uid: uid, ics: ics, openRecords: openRecords, TRANS: TRANS, FIRST: FIRST, sceneOf: sceneOf, caseHref: caseHref, sceneIdOf: sceneIdOf, bundleRows: bundleRows, bundleScene: bundleScene, CHALLENGE: CHALLENGE, challengeOf: challengeOf, challengeCredit: challengeCredit, assumptionList: assumptionList, challengeRows: challengeRows, saveChallenge: saveChallenge, removeChallenge: removeChallenge };
  if (typeof module !== 'undefined' && module.exports) { module.exports = Core; return; }

  /* ---------------- browser part ---------------- */
  var BASE = 'data/placeholder/';
  function $(id) { return document.getElementById(id); }
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = String(text); return e; }   // student text is shown exactly as typed; site copy uses T()
  function tn(t) { return document.createTextNode(String(t)); }
  function clear(n) { while (n && n.firstChild) n.removeChild(n.firstChild); }
  function link(href, text, cls) { var a = el('a', cls || null, text); a.href = href; return a; }
  function button(text, cls, fn) { var b = el('button', cls || 'btn', text); b.type = 'button'; if (fn) b.addEventListener('click', fn); return b; }
  function todayS() { return ymd(new Date()); }
  function nowISO() { return new Date().toISOString(); }
  /* Journal dates: a saved time (ISO, UTC) is shown on the student's own calendar day, so an evening answer in the Americas is not dated tomorrow */
  function localDay(s) { if (s && s.length > 10 && s.charAt(10) === 'T') { var x = new Date(s); if (!isNaN(x.getTime())) return ymd(x); } return s ? s.slice(0, 10) : ''; }
  function niceDate(s, withDay) { if (!s || !DATE.test(s.slice(0, 10))) return ''; var p = localDay(s).split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]), o = withDay ? { weekday: 'long', month: 'long', day: 'numeric' } : { month: 'short', day: 'numeric', year: 'numeric' }; if (withDay && +p[0] !== new Date().getFullYear()) o.year = 'numeric'; return d.toLocaleDateString('en-US', o); }   /* from 1 January, last year's entries carry their year */
  /* one date format in prose: "Tuesday, December 22" (year only when it is not this year); the month and day never split across lines */
  function longDate(s) { if (!s || !DATE.test(s.slice(0, 10))) return ''; var p = localDay(s).split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]), o = { weekday: 'long', month: 'long', day: 'numeric' }; if (+p[0] !== new Date().getFullYear()) o.year = 'numeric'; return d.toLocaleDateString('en-US', o).replace(/([A-Za-z]+) (\d{1,2})\b/, '$1\u00a0$2'); }
  var fetched = {};
  /* O01: the painting at the top of the room loads first; big look-ups that are not on screen yet wait for it (at most 2.5 s) */
  function afterHero() {
    return new Promise(function (res) {
      var im = rootEl && rootEl.querySelector('img[fetchpriority="high"]');
      if (!im || im.complete) return res();
      var t = setTimeout(res, 2500), done = function () { clearTimeout(t); res(); };
      im.addEventListener('load', done, { once: true }); im.addEventListener('error', done, { once: true });
    });
  }
  function getJSON(p) { if (!fetched[p]) fetched[p] = (window.suFetchJSON ? window.suFetchJSON(p) : fetch(p).then(function (r) { if (!r.ok) throw new Error(p + ' ' + r.status); return r.json(); })); fetched[p].catch(function () { delete fetched[p]; }); return fetched[p]; }

  /* ---------- v7 (O06): the bundle loader. One request set per page load, only when a school room (Today, Practice, Journal...) is first shown.
     Same pattern as the atlas: relative same-origin fetch (CSP connect-src 'self'), cached promise, any failure is silent and leaves the built-in scene.
     Parsing, one way for every bundle file: bytes (arrayBuffer) -> strict UTF-8 decode -> JSON.parse. Item files are also checked against the
     sha256 in data/bundle/manifest.json before they are parsed; no crypto.subtle (a non-https page) means no bundle scenes at all.
     index.json and manifest.json are revalidated on every visit; item files carry ?v=<version>, so a retire or rollback shows on the next visit. */
  var BUNDLE = 'data/bundle/', bundleP = null, bundleDone = false, SCENES = [];   // SCENES: bundle scene ids, in index order
  function getBytes(p, opt) { if (window.suFetchBytes) return window.suFetchBytes(p, opt || {}); return fetch(p, opt || {}).then(function (r) { if (!r.ok) throw new Error(p + ' ' + r.status); return r.arrayBuffer(); }); }   // U06: the shared fetch gives up after 12 s of no progress, so "Opening the scene..." cannot hang
  function parseBytes(buf) { return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(buf)); }
  function hexOf(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return (b < 16 ? '0' : '') + b.toString(16); }).join(''); }
  function loadBundle() {
    if (bundleP) return bundleP;
    var ok = CONFIG.bundle === true && typeof window.crypto === 'object' && window.crypto && window.crypto.subtle && typeof TextDecoder === 'function';
    if (!ok) { bundleDone = true; bundleP = Promise.resolve(0); return bundleP; }
    bundleP = Promise.all([getBytes(BUNDLE + 'manifest.json', { cache: 'no-cache' }), getBytes(BUNDLE + 'data/practice/index.json', { cache: 'no-cache' })]).then(function (bs) {
      var rows = bundleRows(parseBytes(bs[1]), parseBytes(bs[0]));
      return Promise.all(rows.map(function (row) {
        return getBytes(BUNDLE + 'data/practice/' + row.path + '?v=' + row.version).then(function (buf) {
          if (buf.byteLength > 65536) return null;
          return window.crypto.subtle.digest('SHA-256', buf).then(function (d) { return hexOf(d) === row.sha256 ? bundleScene(parseBytes(buf), row) : null; });
        }).catch(function () { return null; });
      }));
    }).then(function (list) {
      list.forEach(function (sc) { if (sc && !CASES[sc.id]) { CASES[sc.id] = sc; SCENES.push(sc.id); } });
      return SCENES.length;
    }).catch(function (e) { try { console.warn('Case Theatre: only the built-in scene (' + ((e && e.message) || e) + ').'); } catch (x) {} return 0; })
      .then(function (n) { bundleDone = true; return n; });
    return bundleP;
  }
  /* a bundle scene's lessons -> [{h, t, c}] through the course files courses.js has already loaded; an id it cannot find is left out (never shown raw) */
  function sceneLessons(sc) {
    var S = window.SUCourses; if (!sc || !sc.lessons || !sc.lessons.length || !S || typeof S.locate !== 'function' || typeof S.whenReady !== 'function') return Promise.resolve([]);
    return Promise.resolve(S.whenReady()).then(function () {
      var out = []; sc.lessons.forEach(function (id) { var x = null; try { x = S.locate(id, true); } catch (e) {} if (x && typeof x.href === 'string' && /^#lesson-[a-z0-9-]+$/.test(x.href) && typeof x.title === 'string' && x.title) out.push({ h: x.href, t: str(x.title, 200), c: str(x.course, 40) }); });
      return out;
    }).catch(function () { return []; });
  }

  var storageOK = (function () { try { localStorage.setItem('su.t2', '1'); localStorage.removeItem('su.t2'); return true; } catch (e) { return false; } })();
  function loadStore() {
    var raw = null; try { raw = localStorage.getItem(LKEY); } catch (e) {}
    if (!raw) { var f0 = fresh(); f0.epoch = 'legacy0'; return f0; }   // a new store shares the lineage of any other tab's new store
    try { var c = clean(JSON.parse(raw)); if (c) return c; } catch (e) {}
    try { if (!localStorage.getItem(LKEY + '.unreadable')) localStorage.setItem(LKEY + '.unreadable', raw); } catch (e) {}   // never silently destroy data we could not read
    return fresh();
  }
  var ST = loadStore(), saveTimer = null, savedEl = null, lastSaveOK = true;
  function persist() {
    clearTimeout(saveTimer); saveTimer = null;
    try { localStorage.setItem(LKEY, JSON.stringify(ST)); lastSaveOK = true; } catch (e) { lastSaveOK = false; }
    showSaved(); navDue(); return lastSaveOK;
  }
  function soon() { clearTimeout(saveTimer); saveTimer = setTimeout(persist, 400); if (savedEl) savedEl.textContent = 'Saving\u2026'; }
  function showSaved() {
    if (!savedEl) return;
    var t = new Date().toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
    savedEl.textContent = lastSaveOK ? 'Saved on this device at ' + t + '.' : 'Not saved: this browser is blocking storage. Copy your words somewhere safe before you leave.';
    savedEl.classList.toggle('lp-bad', !lastSaveOK);
  }
  window.addEventListener('pagehide', function () { if (saveTimer) persist(); });
  function grabUnsaved() {
    var u = {}; if (!rootEl) return u;
    var o = $('case-own'); if (o && o.value && !o.closest('[hidden]')) u.caseOwn = o.value;
    var d = $('fx-decl'); if (d && !d.closest('[hidden]')) u.decl = d.value;
    var ed = rootEl.querySelector('textarea[id^="ed-"]'); if (ed) u.edit = { id: ed.id.slice(3), v: ed.value };
    return u;
  }
  function putUnsaved(u) {
    if (u.caseOwn != null) { var r = rootEl.querySelector('input[name="case-pick"][value="own"]'); if (r) { r.checked = true; r.dispatchEvent(new Event('change')); var o = $('case-own'); if (o) o.value = u.caseOwn; } }
    if (u.decl != null) { var btn = rootEl.querySelector('[data-act="decline"]'); if (btn) { btn.click(); var d = $('fx-decl'); if (d) d.value = u.decl; } }
    if (u.edit) { var eb = rootEl.querySelector('[data-id="' + u.edit.id + '"] [data-act="edit"]'); if (eb) { eb.click(); var t = $('ed-' + u.edit.id); if (t) t.value = u.edit.v; } }
  }
  var focusTimer = null;
  window.addEventListener('storage', function (e) {
    if (e.key !== LKEY) return;
    var pending = !!saveTimer, mine = ST, next = loadStore();
    var merge = pending && e.newValue !== null && !!mine.epoch && next.epoch === mine.epoch;   // never undo another tab's delete-all or import
    if (merge) { mine.records.forEach(function (r) { var i = -1; next.records.forEach(function (x, j) { if (x.id === r.id) i = j; }); if (i < 0) { if (!next.trash.some(function (x) { return x.id === r.id; })) next.records.unshift(r); } else if ((r.updated || '') > (next.records[i].updated || '')) next.records[i] = r; }); }
    clearTimeout(saveTimer); saveTimer = null;
    var fEl = $('lp-focus'), pf = focusTimer && fEl ? fEl.value : null; clearTimeout(focusTimer); focusTimer = null;
    ST = next; if (pf !== null) ST.prefs.focus = pf.slice(0, 200);
    if (merge || pf !== null) persist();
    var tst = $('lp-undo'); if (tst) tst.classList.remove('on');   // an Undo would now act on an old copy
    navDue();
    if (!cur || !sec || !sec.classList.contains('on')) return;
    var u = grabUnsaved(), a = document.activeElement, fid = a && rootEl.contains(a) && a.id, pos = a && typeof a.selectionStart === 'number' ? a.selectionStart : null;
    show(cur); putUnsaved(u);
    if (fid) { var n = document.getElementById(fid); if (n) { try { n.focus({ preventScroll: true }); if (pos !== null && n.setSelectionRange) n.setSelectionRange(pos, pos); } catch (x) {} } }
  });
  window.addEventListener('su-loop-reload', function () { ST = loadStore(); if (typeof loadCtx === 'function') CS = loadCtx(); navDue(); if (cur) show(cur); });

  function find(id) { for (var i = 0; i < ST.records.length; i++) if (ST.records[i].id === id) return ST.records[i]; return null; }
  function create(type, title, source, data) {
    var t = nowISO(), r = { id: uid(), type: type, state: FIRST[type], created: t, updated: t, v: 1, title: title || '', source: source || null, data: data || {}, history: [{ s: FIRST[type], at: t }] };
    ST.records.unshift(r); persist(); return r;
  }
  function touch(r) { r.updated = nowISO(); r.v = (r.v || 1) + 1; }
  function move(r, to) { if (!canMove(r.type, r.state, to)) return false; r.state = to; touch(r); stampFirst(r, to, r.updated); r.history.push({ s: to, at: r.updated }); r.history = r.history.slice(-HCAP); persist(); return true; }
  function removeRec(r) { if (CS && CS.items[r.id]) { delete CS.items[r.id]; saveCtx(CS); }   /* I02: a deleted record leaves the Lens context; restored, it comes back not included */
    ST.records = ST.records.filter(function (x) { return x.id !== r.id; }); ST.trash.unshift(r); ST.trash = ST.trash.slice(0, 20); persist(); }
  function restoreRec(id) { var r = null; ST.trash = ST.trash.filter(function (x) { if (x.id === id) { r = x; return false; } return true; }); if (r) { ST.records.unshift(r); persist(); } return r; }
  /* bind a text control to r.data[f]; saves 0.4 s after typing stops and at once on change */
  function bind(r, f, ctl, after) {
    ctl.value = r.data[f] || '';
    ctl.addEventListener('input', function () { r.data[f] = ctl.value.slice(0, MAXS); if (f === 'prediction' && r.type === 'decision') r.data.predAt = nowISO(); if (f === 'question' || f === 'text') r.title = ctl.value.replace(/\s+/g, ' ').trim().slice(0, 300); touch(r); soon(); if (after) after(); });
    ctl.addEventListener('change', function () { persist(); });
    return ctl;
  }
  var fid = 0;
  function field(label, hint, kind, r, f, opts) {
    opts = opts || {}; var w = el('div', 'lp-field'), id = 'lf-' + f;
    var lb = el('label', null, label); lb.setAttribute('for', id); w.appendChild(lb);
    if (hint) { var hp = el('p', 'lp-hint', hint); hp.id = id + 'h'; w.appendChild(hp); }
    var c = kind === 'input' ? el('input') : el('textarea'); c.id = id; if (kind === 'input') c.type = opts.type || 'text';
    if (kind !== 'input') c.rows = opts.rows || 3; if (opts.ph) c.placeholder = opts.ph; c.maxLength = opts.max || MAXS;
    if (hint) c.setAttribute('aria-describedby', id + 'h');
    bind(r, f, c, opts.after); w.appendChild(c); return w;
  }
  function radios(legend, name, list, value, onPick, cls) {
    var fs = el('fieldset', 'lp-radios ' + (cls || '')); fs.appendChild(el('legend', null, legend));
    list.forEach(function (o) {
      var lb = el('label', 'lp-opt'), r = el('input'); r.type = 'radio'; r.name = name; r.value = o[0]; r.checked = String(value) === String(o[0]);
      r.addEventListener('change', function () { if (r.checked) onPick(o[0]); });
      lb.appendChild(r); var sp = el('span', null, o[1]); lb.appendChild(sp); if (o[2]) lb.appendChild(el('span', 'lp-sub', o[2])); fs.appendChild(lb);
    });
    return fs;
  }
  function download(name, text, type) {
    var blob = new Blob([text], { type: type || 'text/plain' }), a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 800);
  }
  function toast(msg, undo) {
    var t = $('lp-undo'); if (!t) { t = el('div', 'lp-undo'); t.id = 'lp-undo'; t.setAttribute('role', 'status'); t.setAttribute('aria-live', 'polite'); document.body.appendChild(t); }
    clear(t); t.appendChild(el('span', null, msg));
    if (undo) { var b = button('Undo', 'lp-undo-btn', function () { undo(); navDue(); t.classList.remove('on'); }); t.appendChild(b); }   // navDue: the due dot follows an Undo pressed in any room
    t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(function () { t.classList.remove('on'); }, undo ? 10000 : 4000);
  }
  /* U06: a real Try again control for a failed load in a room. fn re-runs the load; the button is keyboard reachable (a <button>). */
  function retryBtn(fn, cls) { var b = button('Try again', cls || 'lp-link lp-retry', function () { if (b.getAttribute('aria-disabled') === 'true') return; fn(b); }); return b; }
  function failWords(e, what) { return window.suFailWords ? window.suFailWords(e, what) : what + ' did not load. Nothing you saved is lost.'; }
  function errorBox() { var p = el('p', 'lp-error'); p.setAttribute('role', 'alert'); p.hidden = true; return p; }
  function sayError(p, msg) {
    p.textContent = msg; p.hidden = false;
    /* v5: on phones the action row can be pinned to the bottom of the screen, so bring the message into view */
    try { var bx = p.getBoundingClientRect(); if (bx.top < 60 || bx.bottom > window.innerHeight - 90) p.scrollIntoView({ block: 'center' }); } catch (e) {}
  }
  function stateWords(r) {
    var m = { draft: 'Draft', considered: 'Considering', chosen: 'Chosen', deferred: 'Deferred', abandoned: 'Set aside', reviewed: 'Reviewed', reopened: 'Reopened', planned: 'Planned', started: 'Under way', observed: 'Observed', stopped: 'Stopped', declined: 'Chose not to', reflected: 'Reflected', saved: 'Saved', completed: 'Scene played', debriefed: 'Debriefed', proposed: 'Proposed', accepted: 'Accepted', edited: 'Accepted (edited)', rejected: 'Rejected', revised: 'Revised', archived: 'Archived' };
    return m[r.state] || r.state;
  }
  var TYPEWORD = { decision: 'Decision', 'case': 'Practice', experiment: 'Experiment', principle: 'Principle', reflection: 'Reflection' };
  var ROOM = { decision: 'Decision Room', 'case': 'Case Theatre', experiment: 'Field Studio' };
  function hrefFor(r) { return r.type === 'decision' ? '#decide-' + r.id : r.type === 'experiment' ? '#field-' + r.id : r.type === 'case' ? caseHref(r) : '#journal'; }

  /* ---------- artwork: the paintings come into the rooms where students work ---------- */
  var ART = {
    today: ['module-m-c16', 'Oil painting: a woman climbs a mountain path at dawn, the valley glowing below her.'],
    decision: ['module-m-d5', 'Oil painting: a figure pauses on a lamplit staircase.'],
    'case': ['module-m-d10', 'Oil painting: a theatre stage, the curtain drawn back on an evening sky.'],
    field: ['module-m-f1', 'Oil painting: a farmer turns a field at sunset.'],
    journal: ['module-m-d9', 'Oil painting: a woman writes at a lamplit desk among books.'],
    practice: ['module-m-d14', 'Oil painting: a lighthouse throws its beam across a night sea.']
  };
  function picture(key, cls, eager, first) {   /* first: only the room's top painting is fetched at high priority */
    var a = ART[key]; if (!a) return null;
    var pic = document.createElement('picture'); if (cls) pic.className = cls;
    var so = document.createElement('source'); so.srcset = 'img/lite/sm/' + a[0] + '.webp 800w, img/lite/' + a[0] + '.webp 1200w'; so.sizes = '100vw'; so.type = 'image/webp';   /* O01: phones get the 800 px copy (about 35 KB instead of 90) */ pic.appendChild(so);
    var im = el('img'); im.src = 'img/' + a[0] + '.jpg'; im.alt = a[1]; im.width = 1400; im.height = 787; im.decoding = 'async'; if (!eager) im.loading = 'lazy'; if (first) im.setAttribute('fetchpriority', 'high'); pic.appendChild(im);
    return pic;
  }
  function safetyNote(parent) { if (!CONFIG.safetyLine) return null; var p = el('p', 'lp-safety', CONFIG.safetyLine); (parent || rootEl).appendChild(p); return p; }
  /* v12 redesign: the Paper/Ink switch leaves the nav menu (the menu holds only school pages) and sits in the footer as a quiet text toggle */
  function themeToggle() {
    var foot = document.querySelector('footer.end'); if (!foot) return;
    var tg = $('lp-theme-tg');
    if (!tg) { tg = button('', 'lp-theme lp-theme-foot', function () { ST.prefs.theme = ST.prefs.theme === 'ink' ? 'paper' : 'ink'; persist(); applyTheme(); themeToggle(); }); tg.id = 'lp-theme-tg'; foot.appendChild(tg); }
    var ink = ST.prefs.theme === 'ink';
    tg.textContent = 'Reading colors: ' + (ink ? 'ink' : 'paper'); tg.setAttribute('aria-pressed', ink ? 'true' : 'false');
  }
  /* v5: a quiet amber dot on "Today" in the nav when a look-back is due, on every page (lessons too). It reads only what is already in memory: no storage writes, no requests. */
  function navDue() {
    var a = document.querySelector('header.top nav.main a[href="#today"]'); if (!a) return;
    var due = false; try { due = dueLooks(todayS()).length > 0; } catch (e) {}
    var dot = a.querySelector('.lp-navdot');
    /* v6: the dot sits on the top-right corner of the word itself (wrapped in span.lp-navtxt while a look-back is due), so on a phone it can't be read as Library's */
    if (due && !dot) { a.classList.add('lp-hasdue'); var w = el('span', 'lp-navtxt'); while (a.firstChild) w.appendChild(a.firstChild); a.appendChild(w); var d = el('span', 'lp-navdot'); d.setAttribute('aria-hidden', 'true'); w.appendChild(d); a.appendChild(el('span', 'lp-vh lp-navdue', ', a look-back is due')); }
    else if (!due && dot) { a.classList.remove('lp-hasdue'); dot.remove(); var t = a.querySelector('.lp-navdue'); if (t) t.remove(); var w2 = a.querySelector('.lp-navtxt'); if (w2) { while (w2.firstChild) a.insertBefore(w2.firstChild, w2); w2.remove(); } }
  }
  /* v12 redesign: the School summary gets its caret; the not-yet pages keep their hidden links (their hashes still resolve) and are no longer named in the nav */
  function navHint() {
    markTarget();
    var sm = document.querySelector('header.top .navmore>summary'); if (!sm || sm.querySelector('.navmore-caret')) return;
    var c = el('span', 'navmore-caret', '\u25be'); c.setAttribute('aria-hidden', 'true'); sm.appendChild(c);
    /* r10: the menu closes on Escape (focus back to the summary), on a click outside it, and when a menu link is chosen */
    var dm = sm.parentNode;
    if (dm && !dm.getAttribute('data-r10')) {
      dm.setAttribute('data-r10', '1');
      document.addEventListener('keydown', function (e) { if ((e.key === 'Escape' || e.key === 'Esc') && dm.open) { dm.open = false; sm.focus(); } });
      document.addEventListener('click', function (e) { if (dm.open && (!dm.contains(e.target) || (e.target.closest && e.target.closest('.navmenu a')))) dm.open = false; });
      window.addEventListener('hashchange', function () { if (dm.open) dm.open = false; markTarget(); });
    }
  }
  /* v12 redesign: the logo goes where the first tab goes for a returning student (anything saved in this browser), and to the front page on a first visit */
  function markTarget() {
    var m = document.querySelector('header.top a.mark'); if (!m) return;
    var back = false; try { back = ST.records.length > 0; } catch (e) {}
    m.setAttribute('href', back ? '#today' : '#home'); m.setAttribute('aria-label', back ? 'Stand Up Founders, Today' : 'Stand Up Founders, home');
  }
  /* loop and lesson footer: one row, with a short link in place of the long privacy paragraph (the page already carries the note) */
  function footLink() {
    var f = document.querySelector('footer.end'); if (!f || f.querySelector('.lp-foot-priv')) return;
    f.appendChild(link('#progress', 'Private by design', 'lp-foot-priv'));
  }

  /* ---------- page frame ---------- */
  var cur = null, rootEl = null, sec = null;
  function frame(label, title, lede, opts) {
    opts = opts || {};
    clear(rootEl); savedEl = null;
    var head = el('header', 'lp-head');
    var eb = el('div', 'lp-eyebrow'); eb.appendChild(el('span', 'label', label));
    if (label !== title) head.appendChild(eb);
    var h1 = el('h1', 'lp-h1' + (opts.big ? ' lp-big' : ''), title); head.appendChild(h1);
    if (lede) head.appendChild(el('p', 'lp-lede', lede));
    if (!opts.saved && !storageOK) { var sb = el('p', 'lp-saved lp-bad', 'This browser is blocking storage, so nothing you write here can be kept. You can still read and think it through.'); sb.setAttribute('role', 'status'); head.appendChild(sb); }   /* U06: every room says so, not only the ones that save */
    if (opts.saved) { savedEl = el('p', 'lp-saved', storageOK ? 'Saved only in this browser, on this device.' : 'This browser is blocking storage, so nothing here can be kept. You can still read and think it through.'); savedEl.setAttribute('role', 'status'); savedEl.setAttribute('aria-live', 'polite'); if (!storageOK) savedEl.classList.add('lp-bad'); head.appendChild(savedEl); }
    rootEl.className = (opts.art ? 'lp-hasband' : '') + (opts.col1 ? ' lp-col1' : '');
    if (opts.art) { var band = el('div', 'lp-band' + (opts.tall ? ' lp-band-tall' : '')); var pic = picture(opts.art, 'lp-band-art', true, true); if (pic) band.appendChild(pic); band.appendChild(head); rootEl.appendChild(band); } else rootEl.appendChild(head);
    if (sec) sec.setAttribute('data-title', opts.docTitle || title);
    return head;
  }
  function applyTheme() { if (!sec) return; sec.classList.toggle('lp-paper', ST.prefs.theme !== 'ink'); sec.classList.toggle('lp-ink', ST.prefs.theme === 'ink'); }
  function part(cls, label, title) { var s = el('section', 'lp-part ' + (cls || '')); if (label) s.appendChild(el('span', 'label', label)); if (title) s.appendChild(el('h2', 'lp-h2', title)); rootEl.appendChild(s); return s; }
  function privacyLine(parent) { var p = el('p', 'lp-privacy'); p.appendChild(tn('Private by design: this is saved only in this browser. Nothing on this page is sent anywhere. To keep a copy or move devices, use ')); p.appendChild(link('#progress', 'export and import')); p.appendChild(tn('.')); (parent || rootEl).appendChild(p); }

  /* ---------- Today ---------- */
  function resumeInfo() {
    var S = window.SUCourses; if (!S || !S.resume) return null;
    try { var r = S.resume(); if (r && r.href && r.title) return { href: r.href, title: r.title }; } catch (e) {}
    return null;
  }
  /* a look-back that is due today or earlier: the return visit becomes the hero of Today */
  function picked(r) { var d = r.data; return r.type === 'decision' && (r.state === 'chosen' || r.state === 'reviewed') && d.choice !== undefined && d.choice !== '' && d.options && d.options[+d.choice] ? d.options[+d.choice].text || '' : ''; }
  function shortFor(r, n) {
    var d = r.data, t = r.state === 'chosen' ? picked(r) : ''; n = n || 44;   // a deferred decision is asked about by its question, never a leaning option   // short enough for the hero question on a phone
    if (r.type === 'experiment') t = d.action || '';
    t = (t || d.question || r.title || '').replace(/\s+/g, ' ').trim().replace(/[.?!:;,\s]+$/, '');
    if (t.length > n) { t = t.slice(0, n - 1); var sp = t.lastIndexOf(' '); if (sp > n / 2) t = t.slice(0, sp); t = t.replace(/[.?!:;,\s]+$/, '') + '…'; }
    return t || 'it';
  }
  /* every look-back that is due today or earlier, oldest first: the oldest is the hero, the rest are listed in the rail */
  function dueLooks(t) {
    return recommend(ST, { today: t }).filter(function (x) { return x.kind === 'observe' || x.kind === 'review'; }).map(function (x) {
      var r = find(x.key.slice(4)); return r ? { key: x.key, r: r, href: hrefFor(r), late: dayNum(t) - dayNum(r.data.reviewOn) } : null;
    }).filter(Boolean).sort(function (a, b) { var x = a.r.data.reviewOn, y = b.r.data.reviewOn, u = a.r.updated || '', v = b.r.updated || ''; return x < y ? -1 : x > y ? 1 : u < v ? -1 : u > v ? 1 : a.r.id < b.r.id ? -1 : 1; });
  }
  /* v9: the size class for a student's own words in the hero: the largest type up to 72 characters, then two steps down, and past 240 characters reading size in the body serif (the words are never cut) */
  function ownSize(t) { return t.length > 240 ? ' lp-q-read' : t.length > 150 ? ' lp-q-xlong' : t.length > 72 ? ' lp-q-long' : ''; }
  var JUMP = null;   // a record to open straight at its look-back step
  function lookBackLink(due, cls, text) {
    var a = link(due.href, text || 'Look back', cls || 'btn');
    a.addEventListener('click', function () { JUMP = due.r.id; if (due.r.type === 'decision') STEP[due.r.id] = 6; });
    return a;
  }
  function bandFocus() { var q = rootEl.querySelector('.lp-band .lp-q'); if (q) { q.setAttribute('tabindex', '-1'); q.focus(); } }   // after the band changes, the student's place is its new heading
  function pageToday() {
    var t = todayS(), dues = dueLooks(t), due = dues[0] || null;
    frame(due ? 'Today' : 'Today · ' + niceDate(t, true), 'Today', null, { docTitle: 'Today', art: 'today', tall: true });   // on a return visit the H1 says the date, so the eyebrow does not
    var h1 = rootEl.querySelector('h1'); h1.classList.add('lp-sr-title');
    var head = rootEl.querySelector('.lp-band .lp-head');
    // the band: a look-back that is due, or else today's question (published daily questions, each tied to its lesson)
    var q, qh, qsrc, qact;
    if (due) {
      q = part('lp-question lp-return', due.r.type === 'decision' ? 'Look back on a decision' : 'Look back on an experiment'); head.appendChild(q);
      /* v5: an experiment is asked about as "your experiment", with its question (as typed) on a second serif line, never a cut action;
         a deferred decision keeps the student's own punctuation; a chosen decision names the option */
      var dq0 = (due.r.data.question || due.r.title || '').replace(/\s+/g, ' ').trim(), dq1 = dq0.length > 120 ? dq0.slice(0, 119) + '…' : dq0;
      /* v9: an experiment is student first too: a lead line, then the student's own question in full at the largest size (a long one steps down, then to reading size); the planned action sits quietly under it */
      if (due.r.type === 'experiment') {
        if (dq0) { q.appendChild(el('p', 'lp-qlead', 'It’s ' + longDate(t) + '. How did your experiment go?')); q.appendChild(el('p', 'lp-q lp-q-own' + ownSize(dq0), '“' + dq0 + '”')); var dact = (due.r.data.action || '').replace(/\s+/g, ' ').trim(); if (dact) q.appendChild(el('p', 'lp-q2', 'You planned: ' + (dact.length > 120 ? dact.slice(0, 119) + '…' : dact))); }
        else q.appendChild(el('p', 'lp-q', 'It’s ' + longDate(t) + '. How did your experiment go?'));
      }
      /* v6: a deferred decision: a short lead line, then the student's own question at the largest size (their words keep the biggest type) */
      else if (due.r.state === 'deferred') { var dqv = dq0 || shortFor(due.r); q.appendChild(el('p', 'lp-qlead', 'It’s ' + longDate(t) + '. You put this off:')); q.appendChild(el('p', 'lp-q lp-q-own' + ownSize(dqv), '“' + dqv + '”')); var dat = ''; (due.r.history || []).forEach(function (h) { if (h.s === 'deferred' && (h.at || '') > dat) dat = h.at; }); if (dat && niceDate(dat)) q.appendChild(el('p', 'lp-q2', 'You put it off on ' + longDate(dat) + '.')); }   // v10 (the date is the one in the record\'s own history): the deferred question is whole too, with the same size steps as the other two return heroes
      /* v7 round 7: a chosen decision, student first: a lead line, then the chosen option in full at the largest size. Never cut: a long option steps down a size instead */
      else { var dop = picked(due.r).replace(/\s+/g, ' ').trim() || dq0; if (dop) { q.appendChild(el('p', 'lp-qlead', 'It’s ' + longDate(t) + '. How did it go?')); q.appendChild(el('p', 'lp-q lp-q-own' + ownSize(dop), '“' + dop + '”')); if (dq0 && dq0 !== dop) q.appendChild(el('p', 'lp-q2', 'Your decision: ' + dq1)); } else q.appendChild(el('p', 'lp-q', 'It’s ' + longDate(t) + '. How did your decision go?')); }   // v9: the question stays under the option, quiet, so a short option still says what it is about
      q.appendChild(el('p', 'lp-src', due.late <= 0 ? 'Today is the day you set to look back. Two minutes is enough, and “I didn’t do it” is a fine answer.' : 'You set ' + longDate(due.r.data.reviewOn) + ' to look back. It is not too late, and “I didn’t do it” is a fine answer.'));
      qact = el('div', 'lp-actions'); q.appendChild(qact); qact.appendChild(lookBackLink(due));
      qact.appendChild(button('Not today', 'lp-link lp-band-skip', function () { var k = due.key; ST.notToday[t] = (ST.notToday[t] || []).concat([k]); persist(); show(cur); bandFocus(); toast('Set aside for today. It can come back tomorrow.', function () { ST.notToday[t] = (ST.notToday[t] || []).filter(function (x) { return x !== k; }); persist(); if (cur === '#today') { show(cur); bandFocus(); } }); }));   // only redraw if the student is still on Today
    } else {
      q = part('lp-question', 'Today’s question'); head.appendChild(q);
      qh = el('p', 'lp-q', ' '); q.appendChild(qh); qsrc = el('p', 'lp-src'); q.appendChild(qsrc);
      qact = el('div', 'lp-actions'); q.appendChild(qact);
    }
    var dq = null;
    if (due) { dq = part('lp-dq', 'Today’s question'); qh = el('p', 'lp-q lp-q-s lp-q-rail', ' '); dq.appendChild(qh); qsrc = el('p', 'lp-src'); dq.appendChild(qsrc); qact = el('div', 'lp-actions lp-small'); dq.appendChild(qact); }
    var ansCls = due ? 'lp-link' : 'btn ghost';
    /* v12 redesign 3: "Day one is the first entry." With nothing saved in this browser, today's question is the only first step: its button opens the answer inline */
    var first = !due && !ST.records.length;
    function answerCta() { return first ? firstAnswer(q, qact) : link('#reflect-new', 'Answer it in two lines', ansCls); }
    (function loadQ(rb) {   // U06: on failure a general prompt stays usable, with a Try again button; a success after Try again puts focus on the question
      getJSON(BASE + 'daily-questions.json').then(function (list) {
        if (!qh.isConnected) return; clear(qsrc); clear(qact); qsrc.removeAttribute('role');
        var d0 = list[dayNum(t) % list.length]; qh.textContent = d0.t; todayQ = d0;
        qsrc.appendChild(tn('From the lesson ')); var a = link(d0.h, ''); lessonTitle(d0.h).then(function (x) { a.textContent = x ? x.title + ' (' + x.course + ')' : 'it comes from'; }); qsrc.appendChild(a);
        qact.appendChild(answerCta()); if (!due) qact.appendChild(link(d0.h, 'Read the lesson', 'lp-link'));
        if (rb) { qh.setAttribute('tabindex', '-1'); try { qh.focus(); } catch (x) {} }
      }).catch(function (e) {
        if (!qh.isConnected) return; clear(qsrc); clear(qact);
        qh.textContent = 'What is one decision in front of you this week?';
        qsrc.setAttribute('role', 'status'); qsrc.textContent = (rb ? 'Still not loading. ' : '') + failWords(e, 'Today\u2019s question') + ' Here is a general prompt from the Stand Up team.';
        qact.appendChild(answerCta());
        var b = retryBtn(function (bb) { bb.textContent = 'Trying again\u2026'; bb.setAttribute('aria-disabled', 'true'); loadQ(bb); }); qact.appendChild(b); if (rb) { try { b.focus(); } catch (x) {} }
      });
    })(null);
    if (first) return todayFirst(t);

    // next move
    var nm = part('lp-next', 'Your next move'); nm.id = 'lp-next'; nm.setAttribute('aria-live', 'polite');
    // tune: the one control for the suggestion (settings, then other options). All optional.
    var setup = el('details', 'lp-part lp-setup'); setup.open = tuneOpen; setup.addEventListener('toggle', function () { tuneOpen = setup.open; }); var sum = el('summary', null, 'Tune this suggestion'); sum.appendChild(el('span', 'lp-sub', 'Time, what you want from today, what is on your mind, or pick another')); setup.appendChild(sum); rootEl.appendChild(setup);
    setup.appendChild(el('p', 'lp-hint', 'All optional. It only shapes the suggestion above, and it stays in this browser.'));
    var row = el('div', 'lp-setrow'); setup.appendChild(row);
    row.appendChild(radios('Time today', 'lp-min', [[2, '2 min'], [10, '10 min'], [30, '30 min']], ST.prefs.minutes, function (v) { ST.prefs.minutes = +v; persist(); nextMove(); }, 'lp-seg'));
    row.appendChild(radios('Today I want to', 'lp-mode', [['learn', 'Learn something'], ['situation', 'Work through a situation'], ['unsure', 'Not sure']], ST.prefs.mode, function (v) { ST.prefs.mode = v; persist(); nextMove(); }, 'lp-seg'));
    var fw = el('div', 'lp-field lp-focus'); var fl = el('label', null, 'On my mind (a few words)'); fl.setAttribute('for', 'lp-focus'); fw.appendChild(fl);
    var fi = el('input'); fi.id = 'lp-focus'; fi.type = 'text'; fi.maxLength = 200; fi.value = ST.prefs.focus || ''; fi.placeholder = 'e.g. delegating a project'; fi.autocomplete = 'off';
    fi.addEventListener('input', function () { ST.prefs.focus = fi.value.slice(0, 200); clearTimeout(focusTimer); focusTimer = setTimeout(function () { focusTimer = null; persist(); nextMove(); }, 500); });
    fw.appendChild(fi); row.appendChild(fw);
    var alt = el('div', 'lp-alts'); alt.id = 'lp-alts'; setup.appendChild(alt);
    nextMove(dues.map(function (x) { return x.key; }));   // look-backs shown in the band and the rail are not repeated in the card
    var md = null;
    if (dues.length > 1) {
      md = part('lp-moredue', (dues.length - 1) + ' more to look back on'); var mul = el('ul', 'lp-list');
      dues.slice(1).forEach(function (x) { var li = el('li'); li.appendChild(lookBackLink(x, 'lp-thread-t', threadTitle(x.r, 90).t)); li.appendChild(el('span', 'lp-meta', ROOM[x.r.type] + ' · ' + (x.late <= 0 ? 'due today' : 'due since ' + longDate(x.r.data.reviewOn)))); mul.appendChild(li); });
      md.appendChild(mul);
    }

    // open threads (main column, under the card) or, when nothing is open, a quiet note in the rail
    /* v5: look-backs already in the band or the rail are not listed again here */
    var dueIds = dues.map(function (x) { return x.r.id; }), openAll = openRecords(ST), open = openAll.filter(function (r) { return dueIds.indexOf(r.id) < 0; }), om = null;
    if (open.length) {
      om = part('lp-onmind lp-threads', 'Open threads'); var ul = el('ul', 'lp-list');
      open.slice(0, 6).forEach(function (r) {
        var li = el('li'), tt = threadTitle(r, 90);   // the hero's kind of title (an experiment's question, a decision's chosen option); the other line under it
        li.appendChild(link(hrefFor(r), tt.t, 'lp-thread-t'));
        if (tt.sub) li.appendChild(el('span', 'lp-thread-q', tt.sub.length > 110 ? tt.sub.slice(0, 109) + '…' : tt.sub));
        var meta = TYPEWORD[r.type] + ' · ' + stateWords(r) + (r.data.reviewOn && ['chosen', 'deferred', 'planned', 'started'].indexOf(r.state) >= 0 ? ' · look back ' + (r.data.reviewOn <= t ? 'now' : 'on ' + longDate(r.data.reviewOn)) : (localDay(r.updated) ? ' · updated ' + longDate(localDay(r.updated)) : '')); li.appendChild(el('span', 'lp-meta', meta)); ul.appendChild(li);
      });
      om.appendChild(ul);
    } else if (!openAll.length) { om = part('lp-onmind', 'On your mind'); om.appendChild(el('p', 'lp-empty', 'Nothing open. When you think through a decision, rehearse a scene or plan a small experiment, it waits here until you close it, by acting, by changing your mind, or by deciding not to.')); }

    // your thread
    var th = part('lp-thread', 'Your thread');
    var lastEntry = ST.records.filter(function (r) { return r.type === 'reflection' || (r.type === 'principle' && KEPT.indexOf(r.state) >= 0) || (r.type === 'experiment' && r.data.happened); })[0];
    /* v7 round 7: one home for the counts: the calibration (from three look-backs on) and this month's tally in one short paragraph; no streaks, no scores */
    var tl = tally(t), cb = calibration();
    if (tl || cb) { var cp = el('p', 'lp-tally lp-counts'); if (cb) cp.appendChild(calibNode('span', 'lp-counts-c')); if (tl) cp.appendChild(el('span', 'lp-counts-m', (cb ? ' ' : '') + tl)); th.appendChild(cp); }
    if (!lastEntry) th.appendChild(el('p', 'lp-empty', (openAll.length ? 'Your thread fills as you finish things.' : 'Your thread begins with your first entry.') + ' It stays private: nothing here is shared or sent.'));
    else { var txt = lastEntry.type === 'experiment' ? lastEntry.data.happened : (lastEntry.data.text || ''); th.appendChild(el('p', 'lp-meta', TYPEWORD[lastEntry.type] + ' · ' + longDate(localDay(lastEntry.updated)))); th.appendChild(el('p', 'lp-excerpt', txt.length > 220 ? txt.slice(0, 219) + '…' : txt)); th.appendChild(link(lastEntry.type === 'experiment' ? hrefFor(lastEntry) : '#journal', 'Revisit it', 'lp-link')); }
    var exf = anyLookBack() ? null : examplePair();   // v6: until the first real look-back, one clearly labelled made-up example shows what the loop leaves behind

    // from the lessons (label above the quote) + live status (truthful)
    var fc = part('lp-calls', 'From the lessons'); fc.hidden = true;   // U06: shown only once a quote is in it, so a slow, failed or empty about-jose.json never leaves an empty heading
    getJSON(BASE + 'about-jose.json').then(function (a) {
      var qs = (a && a.quotes) || []; if (!qs.length) { if (fc.parentNode) fc.parentNode.removeChild(fc); return; } var x = qs[dayNum(t) % qs.length];
      var bq = el('blockquote', 'lp-quote'); bq.appendChild(el('p', null, x.t)); fc.appendChild(bq);
      var s = el('p', 'lp-src'); s.appendChild(tn(T('José, from the lesson '))); s.appendChild(link(x.h, x.title)); fc.appendChild(s);
      fc.hidden = false;
    }).catch(function () { if (fc.parentNode) fc.parentNode.removeChild(fc); });
    var lv = part('lp-live', 'Live sessions'); lv.appendChild(el('p', 'lp-hint', 'None are scheduled on this site yet. When the daily call opens here, its times will show in this spot.'));

    var grid = el('div', 'lp-today'), main = el('div', 'lp-main'), rail = el('aside', 'lp-rail'); rail.setAttribute('aria-label', 'Your work and the lessons');
    [nm, setup].concat(open.length ? [om] : []).forEach(function (n) { main.appendChild(n); });
    (md ? [md] : []).concat(dq ? [dq] : []).concat(!open.length && om ? [om] : []).concat([th, fc]).concat(open.length ? [lv] : []).forEach(function (n) { rail.appendChild(n); });
    grid.appendChild(main); grid.appendChild(rail); rootEl.appendChild(grid);
    if (exf && !openAll.length) { var exs = el('div', 'lp-exslot'); main.appendChild(exs); }   // v9: the example takes the main column on wide screens only for a student with no open work; one with work keeps it in the rail, under their own thread
    privacyLine(main);
    if (!open.length) main.appendChild(lv);   // nothing open: the main column ends with the rail, no dead block
    if (exf) { th.appendChild(exf); placeExample(); }
  }
  /* v12 redesign 3: the empty Today. Under the hero: one quiet "How this works" strip (the made-up example illustrates its third line), then Jose's quote as the close.
     Nothing that is empty is described: no next move, no tuning, no thread, no live sessions, no rail. After the first save the page is the usual Today. */
  function todayFirst(t) {
    var how = part('lp-how', 'How this works'), ol = el('ol', 'lp-how-steps');
    [['Answer', 'Two lines on today\u2019s question. They go to your Journal.'], ['Try it this week', 'Think through a decision, rehearse a scene or plan a small experiment, in Practice.'], ['Look back', 'On the day you set, say what happened and see what changed.']].forEach(function (x) { var li = el('li'); li.appendChild(el('span', 'lp-how-t', x[0])); li.appendChild(el('span', 'lp-how-d', x[1])); ol.appendChild(li); });
    how.appendChild(ol);
    var exf = anyLookBack() ? null : examplePair(); if (exf) { if (WIDE && WIDE.matches) exf.classList.add('lp-example-main'); how.appendChild(exf); }
    safetyNote(how);   // R03 safer: the 988 line on the first-visit Today too
    var fc = part('lp-calls lp-close', 'From the lessons'); fc.hidden = true;   // U06 kept in the v12 first-visit Today: shown only once a quote is in it
    getJSON(BASE + 'about-jose.json').then(function (a) {
      var qs = (a && a.quotes) || []; if (!qs.length) { if (fc.parentNode) fc.parentNode.removeChild(fc); return; } var x = qs[dayNum(t) % qs.length];
      var bq = el('blockquote', 'lp-quote'); bq.appendChild(el('p', null, x.t)); fc.appendChild(bq);
      var sq = el('p', 'lp-src'); sq.appendChild(tn(T('Jos\u00e9, from the lesson '))); sq.appendChild(link(x.h, x.title)); fc.appendChild(sq);
      fc.hidden = false;
    }).catch(function () { if (fc.parentNode) fc.parentNode.removeChild(fc); });
    var grid = el('div', 'lp-today lp-today-first'), main = el('div', 'lp-main'); main.appendChild(how); main.appendChild(fc); grid.appendChild(main); rootEl.appendChild(grid);
  }
  function firstAnswer(q, qact) {
    var open = button('Answer it in two lines', 'btn', function () {
      open.hidden = true; var rl = qact.querySelector('.lp-link'); if (rl) rl.hidden = true;
      var fm = el('div', 'lp-first'), w = el('div', 'lp-field'), lb = el('label', null, 'Your answer, in two lines'); lb.setAttribute('for', 'lp-first-a'); w.appendChild(lb);
      var ta = el('textarea'); ta.id = 'lp-first-a'; ta.rows = 3; ta.maxLength = MAXS; w.appendChild(ta); fm.appendChild(w);
      var draftKey = 'lp-reflect-draft'; try { ta.value = sessionStorage.getItem(draftKey) || ''; } catch (e) {}
      ta.addEventListener('input', function () { try { sessionStorage.setItem(draftKey, ta.value); } catch (e) {} });
      fm.appendChild(el('p', 'lp-first-priv', 'Private: it is saved only in this browser, and nothing is sent anywhere.'));
      safetyNote(fm);   /* T05: the daily questions can touch hard things (childhood, anxiety, failure), so the crisis line sits where the student writes */
      var err = errorBox(); fm.appendChild(err);
      var act = el('div', 'lp-actions'); fm.appendChild(act);
      var sv = button('Save to my Journal', 'btn', function () {
        var v = ta.value.trim(); if (!v) { sayError(err, 'Write something first, even one line. Nothing is saved until you press Save.'); ta.focus(); return; }
        var qq = todayQ, src2 = qq ? { href: qq.h, title: (lessonCache[qq.h] && lessonCache[qq.h].title) || 'Today\u2019s question', course: (lessonCache[qq.h] && lessonCache[qq.h].course) || '' } : null;
        create('reflection', v.slice(0, 300), src2, { text: v, question: qq ? qq.t : '' });
        if (!lastSaveOK) { sayError(err, 'This browser is blocking storage, so it could not be saved. Copy your words somewhere safe.'); return; }
        try { sessionStorage.removeItem(draftKey); } catch (e) {}
        toast('Saved to your Journal.'); show('#today');
        var ex = rootEl.querySelector('.lp-thread .lp-excerpt'); if (ex) { ex.setAttribute('tabindex', '-1'); ex.focus(); }   // focus moves to the student's own words, quoted back
      }); sv.id = 'lp-first-save'; act.appendChild(sv);
      act.appendChild(button('Not now', 'lp-link', function () { fm.remove(); open.hidden = false; if (rl) rl.hidden = false; open.focus(); }));
      q.appendChild(fm); ta.focus();
    });
    open.id = 'lp-first-open'; return open;
  }
  /* v7 round 7: the made-up example sits in the main column from 860 px up (where it is seen), and in "Your thread" in the rail on phones; it moves if the width crosses 860 */
  var WIDE = window.matchMedia ? window.matchMedia('(min-width: 860px)') : null;
  function placeExample() {
    var f = rootEl && rootEl.querySelector('.lp-example'), slot = rootEl && rootEl.querySelector('.lp-exslot'), th = rootEl && rootEl.querySelector('.lp-thread'); if (!f || !slot || !th) return;
    var wide = !!(WIDE && WIDE.matches); f.classList.toggle('lp-example-main', wide);
    if (wide && f.parentNode !== slot) slot.appendChild(f); else if (!wide && f.parentNode !== th) th.appendChild(f);
  }
  if (WIDE) { if (WIDE.addEventListener) WIDE.addEventListener('change', placeExample); else if (WIDE.addListener) WIDE.addListener(placeExample); }
  /* v5: "This month: 2 look-backs, 1 principle kept." Shown only once a look-back has been saved this month. A count, never a streak or a score. */
  function tally(t) {
    var mo = t.slice(0, 7), looks = 0, kept = 0;
    function inMonth(h) { return localDay(h.at).slice(0, 7) === mo; }
    ST.records.forEach(function (r) {
      (r.history || []).forEach(function (h) { if (inMonth(h) && ((r.type === 'decision' && h.s === 'reviewed') || (r.type === 'experiment' && (h.s === 'observed' || h.s === 'stopped')))) looks++; });
      if (r.type === 'principle' && ['accepted', 'edited', 'revised'].indexOf(r.state) >= 0 && (r.history || []).some(function (h) { return h.s === 'accepted' && inMonth(h); })) kept++;
    });
    if (!looks) return '';
    return 'This month: ' + looks + '\u00a0look-back' + (looks === 1 ? '' : 's') + (kept ? ', ' + kept + '\u00a0principle' + (kept === 1 ? '' : 's') + ' kept' : '') + '.';   // v9: a count and its noun stay on one line
  }
  /* v6: a thread row's title. An experiment leads with its question (as the hero does), its action under it; a decision leads with its chosen option, its question under it. */
  function threadTitle(r, n) {
    var q = (r.data.question || '').replace(/\s+/g, ' ').trim();
    if (r.type === 'experiment' && q) return { t: q.length > n ? q.slice(0, n - 1) + '…' : q, sub: (r.data.action || '').replace(/\s+/g, ' ').trim() };
    var tt = shortFor(r, n); if (tt === 'it') return { t: shortT(r, n), sub: '' };
    return { t: tt, sub: q && q.replace(/[.?!:;,\s]+$/, '') !== tt ? q : '' };
  }
  /* has the student ever saved a look-back? (a reviewed decision, or an experiment observed or stopped) */
  function anyLookBack() { return ST.records.some(function (r) { return (r.history || []).some(function (h) { return (r.type === 'decision' && h.s === 'reviewed') || (r.type === 'experiment' && (h.s === 'observed' || h.s === 'stopped')); }); }); }
  /* v6: the calibration line. From the third decision look-back on: "Of your last 5 decisions you looked back on, 3 went differently than you expected."
     Counts the student's own answer to "How did it turn out?" ("Differently"), over the last five reviewed decisions. No score, no streak. */
  function calibData() {
    var xs = [];
    ST.records.forEach(function (r) { if (r.type !== 'decision' || !r.data.compare) return; var at = ''; (r.history || []).forEach(function (h) { if (h.s === 'reviewed' && (h.at || '') > at) at = h.at; }); if (at) xs.push({ at: at, id: r.id, diff: r.data.compare === 'diff' }); });
    if (xs.length < 3) return null;
    xs.sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; }); xs = xs.slice(0, 5);
    var diffs = xs.filter(function (x) { return x.diff; });
    return { n: xs.length, d: diffs.length, ids: diffs.map(function (x) { return x.id; }) };
  }
  function calibration() { var c = calibData(); if (!c) return ''; return 'Of your last ' + c.n + ' decisions you looked back on, ' + (c.d === 0 ? 'none' : c.d === c.n ? 'all ' + c.n : String(c.d)) + ' went differently than you expected.'; }
  /* v9: the calibration sentence, its evidence one tap away: "3 went differently" opens the Journal on exactly those decisions (the same ones the sentence counts). The words are the same as calibration(). */
  function calibNode(tag, cls) {
    var c = calibData(), n = el(tag, cls); if (!c) return null;
    n.appendChild(tn('Of your last ' + c.n + ' decisions you looked back on, '));
    var w = (c.d === 0 ? 'none' : c.d === c.n ? 'all ' + c.n : String(c.d));
    /* v10: the link is the phrase "3 went differently" (a target big enough to tap, words that say what it opens); a click sets a one-shot jump so the Journal lands on the filtered list, from Today as well as inside the Journal */
    if (c.d === 0) { n.appendChild(tn(w)); n.appendChild(tn(' went differently than you expected.')); }
    else { var a = el('a', 'lp-calib-go', w + '\u00a0went\u00a0differently'); a.setAttribute('href', '#journal'); a.addEventListener('click', function (ev) { jFilter = 'differed'; jQuery = ''; JFROMCALIB = true; if (cur === '#journal') { ev.preventDefault(); show(cur); } }); n.appendChild(a); n.appendChild(tn(' than you expected.')); }
    return n;
  }
  /* v6: a made-up example of the result pair, written by the Stand Up team (not the student's data and not Jose's words). Removed after the first real look-back. */
  function examplePair() {
    var f = el('figure', 'lp-example'); f.setAttribute('aria-label', 'Example only, not your data');
    f.appendChild(el('figcaption', 'lp-example-k', 'Example'));
    var w = el('div', 'lp-example-pair');
    [['You expected', 'Asking for help would take a whole afternoon.'], ['It went', 'Differently', 'It took ten minutes; they already had half the answer.']].forEach(function (x, i) { var c = el('div', 'lp-example-c' + (i ? ' lp-example-went' : '')); c.appendChild(el('span', 'lp-example-ck', x[0])); var v = el('p', 'lp-example-v'); if (x[2]) v.appendChild(el('span', 'lp-example-w', x[1])); else v.appendChild(tn(x[1])); if (x[2]) v.appendChild(el('span', 'lp-example-a', ' · ' + x[2])); c.appendChild(v); w.appendChild(c); });   // v7 round 7: "It went" says what happened
    f.appendChild(w);
    f.appendChild(el('p', 'lp-example-n', 'A made-up example from the Stand Up team. Your own pairs collect in your Journal after each look-back.'));
    return f;
  }
  var todayQ = null, tuneOpen = false, skipKeys = [];
  var lessonCache = {};
  function lessonTitle(href) {
    return getJSON('search-index.json').then(function (ix) { if (lessonCache[href]) return lessonCache[href]; for (var i = 0; i < ix.length; i++) if (ix[i].h === href) { lessonCache[href] = { title: ix[i].t, course: ix[i].c, module: ix[i].m, opening: (function (x0) { var qi = x0.indexOf('?'); return qi > 0 ? x0.slice(0, qi + 1) : ''; })(String(ix[i].x || '')) }; return lessonCache[href]; } return null; }).catch(function () { return null; });
  }
  function nextMove(skip) {
    var box = $('lp-next'); if (!box) return;
    if (skip !== undefined) skipKeys = skip || [];   // look-backs already shown in the band and the rail are not repeated here
    var t = todayS(), focus = (ST.prefs.focus || '').trim();
    var p = afterHero().then(function () { return focus ? getJSON('search-index.json').then(function (ix) { return { hit: matchLessons(ix, focus, 1)[0] || null, first: ix[0] ? { href: ix[0].h, title: ix[0].t } : null }; }).catch(function () { return { hit: null, first: null }; })
      : getJSON('search-index.json').then(function (ix) { return { hit: null, first: ix[0] ? { href: ix[0].h, title: ix[0].t } : null }; }).catch(function () { return { hit: null, first: null }; }) });
    p.then(function (m) {
      var list = recommend(ST, { today: t, resume: resumeInfo(), focusHit: m.hit, caseTried: ST.records.some(function (r) { return r.type === 'case'; }), first: m.first });
      if (skipKeys.length) list = list.filter(function (x) { return skipKeys.indexOf(x.key) < 0; });
      while (box.childNodes.length > 1) box.removeChild(box.lastChild);
      var alt = $('lp-alts'); clear(alt);
      var top = list[0];
      safetyNote(box);   // R03 safer: the 988 line on Today in every state, including when everything is set aside
      if (!top) { box.appendChild(el('p', 'lp-empty', 'You have set everything aside for today. That is fine. Tomorrow starts fresh, or choose something yourself:')); var c0 = el('div', 'lp-actions'); c0.appendChild(button('Bring back what I set aside', skipKeys.length ? 'btn ghost' : 'btn', function () { delete ST.notToday[t]; persist(); nextMove(); })); c0.appendChild(link('#courses', 'Open the Library', 'btn ghost')); c0.appendChild(link('#practice', 'Open Practice', 'btn ghost')); box.appendChild(c0); return; }
      var card = el('div', 'lp-move'); card.appendChild(el('h2', 'lp-h2', top.title)); card.appendChild(el('p', 'lp-why', top.why)); card.appendChild(el('p', 'lp-meta', 'About ' + top.minutes + ' minute' + (top.minutes === 1 ? '' : 's') + '. Why this? It is ranked from your settings below and your open work, by fixed rules in this browser.'));
      var act = el('div', 'lp-actions'); act.appendChild(link(top.href, 'Start', skipKeys.length ? 'btn ghost' : 'btn'));
      act.appendChild(button('Not today', 'lp-link', function () { var k = top.key; ST.notToday[t] = (ST.notToday[t] || []).concat([k]); Object.keys(ST.notToday).forEach(function (d) { if (d < addDays(t, -7)) delete ST.notToday[d]; }); persist(); nextMove(); toast('Set aside for today. It can come back tomorrow.', function () { ST.notToday[t] = (ST.notToday[t] || []).filter(function (x) { return x !== k; }); persist(); nextMove(); }); }));
      card.appendChild(act); box.appendChild(card);
      if (!alt) return;
      var ul = el('ul', 'lp-list'); list.slice(1, 5).forEach(function (x) { var li = el('li'); li.appendChild(link(x.href, x.title)); li.appendChild(el('span', 'lp-meta', x.why + ' About ' + x.minutes + ' min.')); ul.appendChild(li); });
      alt.appendChild(el('span', 'label', 'Or pick another')); alt.appendChild(ul);
      var own = el('p', 'lp-meta'); own.appendChild(link('#courses', 'Browse the Library')); own.appendChild(tn(' · ')); own.appendChild(link('#practice', 'Open Practice')); own.appendChild(tn(' · ')); own.appendChild(link('#journal', 'Open your Journal')); alt.appendChild(own);
      var hid = (ST.notToday[t] || []); if (hid.length) { var hb = el('p', 'lp-meta'); hb.appendChild(tn('Set aside today: ' + hid.length + '. ')); hb.appendChild(button('Bring them back', 'lp-link', function () { delete ST.notToday[t]; persist(); nextMove(); })); alt.appendChild(hb); }
    });
  }

  /* ---------- a two-line reflection on today's question ---------- */
  function pageReflect() {
    frame('Journal \u00b7 New reflection', 'Two lines on today\u2019s question', null, { saved: false });
    var t = todayS(), s = part('lp-reflect');
    var qp = el('p', 'lp-q lp-q-s', ''); s.appendChild(qp); var src = el('p', 'lp-src'); s.appendChild(src);
    var w = el('div', 'lp-field'); var lb = el('label', null, 'Your answer'); lb.setAttribute('for', 'lp-ref'); w.appendChild(lb);
    var ta = el('textarea'); ta.id = 'lp-ref'; ta.rows = 4; ta.maxLength = MAXS; w.appendChild(ta); s.appendChild(w);
    var draftKey = 'lp-reflect-draft'; try { ta.value = sessionStorage.getItem(draftKey) || ''; } catch (e) {}
    ta.addEventListener('input', function () { try { sessionStorage.setItem(draftKey, ta.value); } catch (e) {} });
    var err = errorBox(); s.appendChild(err);
    var q = null;
    (function loadQ(rb) {   // U06: on failure a general prompt, a calm line and a Try again button; the draft in the box is never touched
      getJSON(BASE + 'daily-questions.json').then(function (list) {
        if (!qp.isConnected) return; clear(src); src.removeAttribute('role');
        q = list[dayNum(t) % list.length]; qp.textContent = q.t; src.appendChild(tn('From the lesson ')); var a = link(q.h, 'that asks it'); lessonTitle(q.h).then(function (x) { if (x) a.textContent = x.title + ' (' + x.course + ')'; }); src.appendChild(a);
        if (rb) { qp.setAttribute('tabindex', '-1'); try { qp.focus(); } catch (x) {} }
      }).catch(function (e) {
        if (!qp.isConnected) return; clear(src);
        qp.textContent = 'What is one decision in front of you this week?';
        src.setAttribute('role', 'status'); src.appendChild(tn((rb ? 'Still not loading. ' : '') + failWords(e, 'Today\u2019s question') + ' You can answer this general prompt instead. '));
        var b = retryBtn(function (bb) { bb.textContent = 'Trying again\u2026'; bb.setAttribute('aria-disabled', 'true'); loadQ(bb); }); src.appendChild(b); if (rb) { try { b.focus(); } catch (x) {} }
      });
    })(null);
    safetyNote(s);   /* T05: crisis line where students write about themselves */
    var act = el('div', 'lp-actions'); s.appendChild(act);
    act.appendChild(button('Save to my Journal', 'btn', function () {
      var v = ta.value.trim(); if (!v) { sayError(err, 'Write something first, even one line. Or go back: nothing is saved until you press Save.'); ta.focus(); return; }
      var src2 = q ? { href: q.h, title: (lessonCache[q.h] && lessonCache[q.h].title) || 'Today\u2019s question', course: (lessonCache[q.h] && lessonCache[q.h].course) || '' } : null;
      var r = create('reflection', v.slice(0, 300), src2, { text: v, question: q ? q.t : '' });
      if (!lastSaveOK) { sayError(err, 'This browser is blocking storage, so it could not be saved. Copy your words somewhere safe.'); return; }   // U06: the draft is kept until a save works
      try { sessionStorage.removeItem(draftKey); } catch (e) {}
      toast('Saved to your Journal.'); location.hash = '#journal'; void r;
    }));
    act.appendChild(link('#today', 'Back to Today', 'btn ghost'));
    act.appendChild(link('#decide-new', 'Think it through as a decision instead', 'lp-link'));
    privacyLine();
  }

  /* ---------- Practice ---------- */
  function pagePractice() {
    /* v12 redesign 4: "Start from what's on your mind." A short title band (the painting as a strip at its side), a "Pick up" row when work is open,
       then three doors that lead with a sentence about the student's own week; the room name and painting confirm it */
    var head = frame('Practice', 'Practice', 'Three places to take an idea from the page into your week. Each one is optional, saves as you go, and can be set aside at any time.', { docTitle: 'Practice' });
    var band = el('div', 'lp-pband'); rootEl.insertBefore(band, head); band.appendChild(head); var bp = picture('practice', 'lp-pband-art', true, true); if (bp) { bp.querySelector('img').alt = ''; band.appendChild(bp); }
    var openP = openRecords(ST), t0 = todayS();
    openP.sort(function (x, y) { var dx = !!(x.data.reviewOn && x.data.reviewOn <= t0), dy = !!(y.data.reviewOn && y.data.reviewOn <= t0); return dx !== dy ? (dx ? -1 : 1) : ((x.updated || '') < (y.updated || '') ? 1 : -1); });
    if (openP.length) {
      var pu = el('section', 'lp-pickup'); pu.setAttribute('aria-label', 'Pick up where you left off'); var r0 = openP[0];
      var pa = link(hrefFor(r0), '', 'lp-pickup-row'); pa.appendChild(el('span', 'lp-pickup-k', 'Pick up where you left off')); pa.appendChild(el('span', 'lp-pickup-t', recordTrips(r0) ? neutralName(r0).charAt(0).toUpperCase() + neutralName(r0).slice(1) : shortT(r0, 90))); pa.appendChild(el('span', 'lp-meta', ROOM[r0.type] + ' \u00b7 ' + stateWords(r0) + (openP.length > 1 ? ' \u00b7 ' + (openP.length - 1) + ' more open, listed below' : '')));
      pu.appendChild(pa); rootEl.appendChild(pu);
    }
    var g = el('div', 'lp-doors lp-doors2'); rootEl.appendChild(g);
    [['#decide-new', 'decision', 'decision', 'Decision Room', 'I have a choice to make', 'You leave with: a chosen option and a date to look back.'],
     ['#case-stuck-colleague', 'case', 'case', 'Case Theatre', 'I want to rehearse a fictional hard conversation', 'You leave with: a rehearsed approach, and what it protects and risks.', 'The scene is fictional.'],
     ['#field-new', 'field', 'experiment', 'Field Studio', 'I want to test an idea this week', 'You leave with: one small, safe action and a date to look back.']].forEach(function (d, i) {
      var a = el('a', 'lp-door lp-door2'); a.href = d[0];
      var pid = 'lp-door-p' + i, did = 'lp-door-d' + i; a.setAttribute('aria-labelledby', pid); a.setAttribute('aria-describedby', did);
      var pr = el('span', 'lp-door-prompt', d[4]); pr.id = pid; a.appendChild(pr);
      var dp = picture(d[1], 'lp-door-art', false); if (dp) { dp.querySelector('img').alt = ''; a.appendChild(dp); }
      var ds = el('span', 'lp-door-desc'); ds.id = did; ds.appendChild(el('span', 'lp-door-room', d[3]));
      if (d[6]) { var lv = el('span', 'lp-door-leave lp-door-hasfic'); lv.appendChild(el('span', 'lp-door-gain', d[5])); lv.appendChild(tn(' ')); lv.appendChild(el('span', 'lp-door-fic', d[6])); ds.appendChild(lv); }   // the fictional note stays visible on phones, where the rest of this line is hidden
      else ds.appendChild(el('span', 'lp-door-leave', d[5]));
      var st = doorState(d[2]); if (st !== 'Nothing open') ds.appendChild(el('span', 'lp-dstate', st));
      a.appendChild(ds); g.appendChild(a);
    });
    /* below the doors, on the same grid: open work under doors 1 and 2, the safety note under door 3 */
    var pf = el('div', 'lp-pfoot'); rootEl.appendChild(pf); var pl = el('div', 'lp-pfoot-main'), pr = el('div', 'lp-pfoot-side'); pf.appendChild(pl); pf.appendChild(pr);
    /* v7 (O06): more Case Theatre scenes from the approved bundle, listed under the doors (the three doors stay as they are); hidden until at least one loads */
    var more = el('section', 'lp-part lp-onmind lp-scenes');   // attached only when there is a scene to list, so a Practice page without a bundle is exactly as before
    function drawScenes() {
      if (!pl.isConnected || !SCENES.length || more.parentNode) return; pl.insertBefore(more, pl.querySelector('.lp-privacy'));
      more.appendChild(el('span', 'label', 'More scenes to rehearse'));
      var ul2 = el('ul', 'lp-list'); SCENES.forEach(function (sid) { var sc = CASES[sid]; var li = el('li'); li.appendChild(el('span', 'lp-kind', 'Case Theatre')); li.appendChild(link('#case-' + sid, sc.title, 'lp-scene-t')); li.appendChild(el('span', 'lp-meta', 'Fictional scene · About ' + sc.minutes + ' minute' + (sc.minutes === 1 ? '' : 's'))); ul2.appendChild(li); }); more.appendChild(ul2);
    }
    loadBundle().then(function () { if (cur === '#practice') drawScenes(); });   // always after this page is built (a resolved promise still waits for it), so the list sits above the privacy line
    var open = openP.slice(1); if (open.length) { var s = part('lp-onmind', 'Also open'); var ul = el('ul', 'lp-list'); open.forEach(function (r) { var li = el('li'); li.appendChild(el('span', 'lp-kind', ROOM[r.type])); li.appendChild(link(hrefFor(r), shortT(r, 90))); li.appendChild(el('span', 'lp-meta', stateWords(r))); ul.appendChild(li); }); s.appendChild(ul); pl.appendChild(s); }
    var n = part('lp-note'); n.appendChild(el('p', 'lp-hint', 'Practice here is general thinking support. For legal, medical, money or safety decisions, use it to prepare questions for a qualified person, not to replace one.')); safetyNote(n); pr.appendChild(n);
    privacyLine(pl);
  }

  /* each door says where you are in that room: a look-back, work under way, or nothing open */
  function doorState(type) {
    var t = todayS(), rs = openRecords(ST).filter(function (r) { return r.type === type; }); if (!rs.length) return 'Nothing open';
    var look = rs.filter(function (r) { return r.data.reviewOn && (r.type === 'decision' ? r.state === 'chosen' || r.state === 'deferred' : r.state === 'planned' || r.state === 'started'); }).sort(function (a, b) { return a.data.reviewOn < b.data.reviewOn ? -1 : a.data.reviewOn > b.data.reviewOn ? 1 : 0; });
    var more = rs.length - 1, tail = more ? ' \u00b7 ' + more + ' more open' : '';
    if (look.length) return (look[0].data.reviewOn <= t ? 'Look back due now' : 'Look back due ' + longDate(look[0].data.reviewOn)) + tail;
    return 'Under way: ' + shortFor(rs[0], 40) + tail;
  }

  /* ---------- Decision Room ---------- */
  function sourceFromHash(h, prefix) {   // '#decide-from-lesson-book-1-...' -> '#lesson-book-1-...'
    var rest = h.slice(prefix.length); return /^lesson-[a-z0-9-]+$/.test(rest) ? '#' + rest : null;
  }
  function newWithSource(type, href, then) {
    lessonTitle(href).then(function (x) {
      var src = { href: href, title: x ? x.title : 'Linked lesson', course: x ? x.course : '' };
      then(src, x);
    });
  }
  function sourceChip(r, parent) {
    var p = el('p', 'lp-srcchip');
    if (r.source) { p.appendChild(el('span', 'label', 'Linked teaching')); p.appendChild(link(r.source.href, r.source.title + (r.source.course ? ' (' + r.source.course + ')' : ''))); }
    parent.appendChild(p); return p;
  }
  function pageDecision(id) {
    var r = find(id);
    if (!r) { frame('Decision Room', 'This decision is not here', 'It may have been deleted, or it was saved in a different browser. Deleted items can be restored from your Journal for a while.'); var a = el('div', 'lp-actions'); a.appendChild(link('#journal', 'Open Journal', 'btn')); a.appendChild(link('#decide-new', 'Start a new decision', 'btn ghost')); rootEl.appendChild(a); return; }
    frame('Practice \u00b7 Decision Room', r.data.question ? shortT(r, 90) : 'A decision you\u2019re facing', 'Think it through in your own words. Nothing is decided for you, and doing nothing is always one of the options.', { saved: true, art: 'decision', docTitle: 'Decision Room' });
    var h1 = rootEl.querySelector('h1');
    sourceChip(r, rootEl.querySelector('.lp-head'));
    var steps = el('nav', 'lp-steps'); steps.setAttribute('aria-label', 'Steps in this decision');
    var sl = el('ol'); [['dr-1', 'The decision'], ['dr-2', 'Options'], ['dr-3', 'What you know'], ['dr-4', 'Before you choose'], ['dr-5', 'Choose'], ['dr-6', 'Look back']].forEach(function (s) { var li = el('li'); li.appendChild(link('#' + cur.slice(1), s[1])); li.firstChild.setAttribute('data-to', s[0]); li.firstChild.setAttribute('data-n', s[0].slice(3)); sl.appendChild(li); }); steps.appendChild(sl); rootEl.appendChild(steps);
    var sbar = el('div', 'lp-stepbar'), stxt = el('p', 'lp-steptext'), segs = el('div', 'lp-segs'); segs.setAttribute('aria-hidden', 'true'); for (var si = 0; si < 6; si++) segs.appendChild(el('span')); sbar.appendChild(stxt); sbar.appendChild(segs); steps.insertBefore(sbar, sl);
    steps.addEventListener('click', function (e) { var a = e.target.closest('a'); if (!a) return; e.preventDefault(); var t = $(a.getAttribute('data-to')); if (t) { t.setAttribute('tabindex', '-1'); t.focus(); t.scrollIntoView({ block: 'start' }); } });
    var bench = el('div', 'lp-dr'); rootEl.appendChild(bench); bench.appendChild(steps);
    var stage = el('div', 'lp-stage'); bench.appendChild(stage); var left = stage, right = stage;
    function block(parent, id, n, title) { var s = el('section', 'lp-block'); s.id = id; var hh = el('h2', 'lp-h3'); hh.appendChild(el('span', 'lp-n', n)); hh.appendChild(tn(title)); s.appendChild(hh); parent.appendChild(s); return s; }
    var b1 = block(left, 'dr-1', '1', 'The decision');
    b1.appendChild(field('What are you deciding?', 'One or two sentences. You don\u2019t need anyone\u2019s name.', 'textarea', r, 'question', { rows: 2, after: function () { h1.textContent = r.data.question ? shortT(r, 90) : 'A decision you\u2019re facing'; } }));
    b1.appendChild(field('What outcome do you want?', null, 'textarea', r, 'outcome', { rows: 2 }));
    var b2 = block(left, 'dr-2', '2', 'Options');
    if (!r.data.options || !r.data.options.length) { r.data.options = [{ text: 'Do nothing for now', protects: '', risks: '' }, { text: '', protects: '', risks: '' }]; persist(); }
    var optWrap = el('div', 'lp-opts'); b2.appendChild(optWrap);
    function markPicked() {
      var fsx = optWrap.querySelectorAll('.lp-option'), has = r.data.choice !== undefined && r.data.choice !== '';
      for (var k = 0; k < fsx.length; k++) { var on = has && +r.data.choice === k; fsx[k].classList.toggle('lp-picked', on); fsx[k].classList.toggle('lp-unpicked', r.state === 'chosen' && !on); }
      var lock = r.state === 'chosen'; optWrap.classList.toggle('lp-optlock', lock); var ctl = optWrap.querySelectorAll('input,textarea,button'); for (var q = 0; q < ctl.length; q++) ctl[q].disabled = lock;
      /* v5: while locked, each option reads as text (as typed, never clipped); the disabled fields stay in the page, hidden, so nothing is lost */
      var rd = optWrap.querySelectorAll('.lp-optread'); for (var z = 0; z < rd.length; z++) rd[z].remove();
      if (lock) { var fx = optWrap.querySelectorAll('.lp-option .lp-field'); for (var y = 0; y < fx.length; y++) { var c0 = fx[y].querySelector('input,textarea'); if (!c0) continue; var v0 = (c0.value || '').trim(); fx[y].classList.toggle('lp-optempty', !v0); if (v0) fx[y].appendChild(el('p', 'lp-optread' + (c0.tagName === 'INPUT' ? ' lp-optread-t' : ''), c0.value)); } }
      var lh = optWrap.querySelector('.lp-lockhint'); if (lock && !lh) optWrap.insertBefore(el('p', 'lp-hint lp-lockhint', 'Your options are fixed while you\u2019ve chosen. To change them, use \u201cI\u2019ve changed my mind\u201d.'), optWrap.firstChild); else if (!lock && lh) lh.remove();
    }
    function drawOptions() {
      clear(optWrap);
      r.data.options.forEach(function (o, i) {
        var fs = el('fieldset', 'lp-option'); fs.appendChild(el('legend', null, 'Option ' + (i + 1)));
        [['text', 'The option', 1], ['protects', 'What it protects', 2], ['risks', 'What it puts at risk', 2]].forEach(function (f) {
          var id = 'op' + i + f[0], w = el('div', 'lp-field'), lb = el('label', null, f[1]); lb.setAttribute('for', id); w.appendChild(lb);
          var c = f[2] === 1 ? el('input') : el('textarea'); c.id = id; if (f[2] === 1) c.type = 'text'; else c.rows = 2; c.maxLength = 1000; c.value = o[f[0]] || '';
          c.addEventListener('input', function () { o[f[0]] = c.value.slice(0, 1000); touch(r); soon(); if (f[0] === 'text') drawChoice(); });
          c.addEventListener('change', persist); w.appendChild(c); fs.appendChild(w);
        });
        if (r.data.options.length > 1) fs.appendChild(button('Remove option ' + (i + 1), 'lp-link', function () { var old = r.data.options.slice(), oldChoice = r.data.choice; r.data.options.splice(i, 1); if (r.data.choice === String(i)) r.data.choice = ''; else if (r.data.choice !== '' && +r.data.choice > i) r.data.choice = String(+r.data.choice - 1); touch(r); persist(); drawOptions(); drawChoice(); toast('Option removed.', function () { r.data.options = old; r.data.choice = oldChoice; persist(); drawOptions(); drawChoice(); }); }));
        optWrap.appendChild(fs);
      });
      if (r.data.options.length < 8) optWrap.appendChild(button('Add an option', 'btn ghost', function () { r.data.options.push({ text: '', protects: '', risks: '' }); touch(r); persist(); drawOptions(); drawChoice(); var ins = optWrap.querySelectorAll('input'); if (ins.length) ins[ins.length - 1].focus(); }));
    }
    drawOptions();
    var b3 = block(left, 'dr-3', '3', 'What you know');
    b3.appendChild(field('What you know', 'Facts you could show someone.', 'textarea', r, 'facts'));
    b3.appendChild(field('What you don\u2019t know yet', null, 'textarea', r, 'unknowns'));
    b3.appendChild(field('What you’re assuming', 'The beliefs this decision rests on, one per line. Which one would hurt most if it were wrong?', 'textarea', r, 'assumptions', { after: function () { if (!chOpen) drawChallenge(); } }));
    /* R01-UI (M3): "Challenge this", optional and closed by default. The student picks the kind of assumption; three fixed questions follow.
       Skip and No thanks change nothing; only Save (and Remove) write to the decision. No request, no model, works with the Lens off. */
    var chWrapC = el('div', 'lp-field'); b3.appendChild(chWrapC);
    var chOpen = null, chDeclined = false;
    function drawChallenge() {
      clear(chWrapC); if (chDeclined) return;
      var rows = challengeRows(r.data.assumptions, r.data.challenges);
      if (!rows.length) return;
      chWrapC.appendChild(el('span', 'label', 'Challenge an assumption (optional)'));
      chWrapC.appendChild(el('p', 'lp-hint', 'Pick one belief and answer three short questions about it. Nothing is kept unless you press Save.'));
      var ul = el('ul', 'lp-list');
      rows.forEach(function (row) {
        var a = row.a, had = row.had, li = el('li'); li.appendChild(el('span', null, a));
        if (chOpen && chOpen.a === a) { li.appendChild(challengePanel(a, had)); ul.appendChild(li); return; }
        if (had) li.appendChild(el('span', 'lp-meta', 'Challenged · ' + challengeOf(had.type).label + (row.gone ? ' · no longer in your list' : '')));
        li.appendChild(button(had ? 'See or change' : 'Challenge this', 'lp-link', function () { chOpen = { a: a, type: had ? had.type : '', answers: had ? had.answers.slice() : ['', '', ''] }; drawChallenge(); }));
        ul.appendChild(li);
      });
      chWrapC.appendChild(ul);
      if (!chOpen) chWrapC.appendChild(button('No thanks, hide this', 'lp-link', function () { chDeclined = true; drawChallenge(); }));
    }
    function challengePanel(a, had) {
      var pn = el('div', 'lp-compare'), qs = el('div'), sk = el('div', 'lp-actions');
      pn.appendChild(radios('What kind of assumption is it?', 'dr-ch-' + r.id, CHALLENGE.map(function (c) { return [c.id, c.label]; }), chOpen.type, function (v) { chOpen.type = v; if (sk.parentNode) sk.parentNode.removeChild(sk); drawQs(); }));
      pn.appendChild(qs);
      function drawQs() {
        clear(qs); var c = challengeOf(chOpen.type); if (!c) return;
        qs.appendChild(el('p', 'lp-hint', challengeCredit()));
        c.qs.forEach(function (q, i) {
          var w = el('div', 'lp-field'), id = 'dr-chq-' + r.id + '-' + i, lb = el('label', null, q), ta = el('textarea'); lb.setAttribute('for', id); ta.id = id; ta.rows = 2; ta.maxLength = MAXS; ta.value = chOpen.answers[i] || '';
          ta.addEventListener('input', function () { chOpen.answers[i] = ta.value.slice(0, MAXS); });
          w.appendChild(lb); w.appendChild(ta); qs.appendChild(w);
        });
        var err = errorBox(); qs.appendChild(err);
        var ac = el('div', 'lp-actions'); qs.appendChild(ac);
        ac.appendChild(button('Save', 'btn', function () {
          if (!saveChallenge(r, a, chOpen.type, chOpen.answers, nowISO())) { sayError(err, 'Answer at least one question to save, or press Skip.'); return; }
          touch(r); persist(); chOpen = null; drawChallenge(); drawReview(); toast('Saved with this decision.');
        }));
        ac.appendChild(button('Skip', 'btn ghost', function () { chOpen = null; drawChallenge(); }));
        if (had) ac.appendChild(button('Remove', 'lp-link', function () { if (removeChallenge(r, a)) { touch(r); persist(); } chOpen = null; drawChallenge(); drawReview(); toast('Removed.'); }));
      }
      drawQs();
      if (!chOpen.type) { sk.appendChild(button('Skip', 'btn ghost', function () { chOpen = null; drawChallenge(); })); pn.appendChild(sk); }
      return pn;
    }
    drawChallenge();
    /* /R01-UI */
    var b4 = block(right, 'dr-4', '4', 'Before you choose');
    b4.appendChild(radios('How easy is it to undo?', 'dr-rev-' + r.id, [['easy', 'Easy to undo'], ['partly', 'Partly'], ['hard', 'Hard to undo'], ['unsure', 'Not sure']], r.data.reversible || '', function (v) { r.data.reversible = v; touch(r); persist(); }));
    b4.appendChild(field('Who does it affect, and how?', 'Roles are enough, e.g. \u201cmy team\u201d, \u201ca client\u201d.', 'textarea', r, 'affects', { rows: 2 }));
    b4.appendChild(field('What do you expect will happen?', 'Your prediction. You\u2019ll compare it with what actually happens.', 'textarea', r, 'prediction', { rows: 2 }));
    b4.appendChild(field('What would change your mind?', null, 'textarea', r, 'changeMind', { rows: 2 }));
    var rel = el('div', 'lp-related'); b4.appendChild(rel);
    var relBtn = button('Find related lessons', 'btn ghost', function findRel(ev, rb) {
      var text = [r.data.question, r.data.outcome, r.data.assumptions, r.data.unknowns].join(' ');
      clear(relOut); if (!tokens(text).length) { relOut.appendChild(el('p', 'lp-hint', 'Write a little about the decision first; lessons are matched on the words you use.')); return; }
      relOut.appendChild(el('p', 'lp-hint', 'Searching the lessons\u2026'));
      getJSON('search-index.json').then(function (ix) {
        clear(relOut); var hits = matchLessons(ix, text, 3);
        if (!hits.length) { relOut.appendChild(el('p', 'lp-hint', 'No lesson shares enough words with what you wrote. Try the Library search instead.')); return; }
        relOut.appendChild(el('p', 'lp-hint', T('Matched by shared words in what you wrote. A suggestion to read, not advice from José.')));
        var ul = el('ul', 'lp-list'); hits.forEach(function (x) { var li = el('li'); li.appendChild(link(x.href, x.title)); li.appendChild(el('span', 'lp-meta', x.course + ' \u00b7 ' + x.module + ' \u00b7 matches \u201c' + x.why.w + '\u201d')); li.appendChild(button(r.source && r.source.href === x.href ? 'Linked' : 'Link to this decision', 'lp-link', function () { r.source = { href: x.href, title: x.title, course: x.course }; touch(r); persist(); var hc = rootEl.querySelector('.lp-srcchip'); var np = sourceChip(r, hc.parentNode); hc.parentNode.replaceChild(np, hc); toast('Lesson linked.'); })); ul.appendChild(li); }); relOut.appendChild(ul);
      }).catch(function (e) {   // U06: a calm line and a real Try again button; the decision itself is never touched
        clear(relOut); relOut.appendChild(el('p', 'lp-error', (rb ? 'Still not loading. ' : '') + failWords(e, 'The lesson list').replace('Nothing you saved is lost.', 'Your decision is safe.')));
        var b = retryBtn(function () { try { relBtn.focus(); } catch (x) {} findRel(null, true); }, 'btn ghost lp-retry'); relOut.appendChild(b); if (rb) { try { b.focus(); } catch (x) {} }
      });
    });
    rel.appendChild(relBtn); var relOut = el('div'); relOut.setAttribute('aria-live', 'polite'); rel.appendChild(relOut);
    var b5 = block(right, 'dr-5', '5', 'Choose'); var chWrap = el('div'); b5.appendChild(chWrap);
    function drawChoice() {
      clear(chWrap); markPicked();
      /* v6: once chosen, step 5 collapses to the chosen line with its stamp, one primary (plan a small experiment) and a "More options" fold
         (rehearse, calendar, the date and next step, changed my mind). Before choosing, and when deferred, the step is as it was. */
      var col = r.state === 'chosen'; chWrap.classList.toggle('lp-ch5', col);
      var list = r.data.options.map(function (o, i) { return [String(i), o.text || 'Option ' + (i + 1)]; });
      if (!col) chWrap.appendChild(radios('Which option are you leaning toward?', 'dr-ch-' + r.id, list, r.data.choice || '', function (v) { r.data.choice = v; touch(r); persist(); markPicked(); }));
      var dw = el('div', 'lp-field'); var dl = el('label', null, col ? 'Change the look-back date' : 'When will you look back on it?'); dl.setAttribute('for', 'dr-date'); dw.appendChild(dl);
      var di = el('input'); di.type = 'date'; di.id = 'dr-date'; di.value = r.data.reviewOn || addDays(todayS(), 7); di.min = todayS(); di.addEventListener('change', function () { if (DATE.test(di.value)) { r.data.reviewOn = di.value; touch(r); persist(); if (col) { var sd = chWrap.querySelector('.lp-status .lp-stamp-d'); if (sd) sd.textContent = 'Look back on ' + longDate(r.data.reviewOn); } } }); dw.appendChild(di);
      var nw = field('Your next step (optional)', null, 'input', r, 'next');
      if (!col) { chWrap.appendChild(dw); chWrap.appendChild(nw); }
      var err = errorBox(); chWrap.appendChild(err);
      var st = el('p', 'lp-status' + (r.state === 'chosen' || r.state === 'deferred' ? ' lp-moment' : '')); st.setAttribute('role', 'status'); st.textContent = statusLine();
      if (r.state === 'chosen' || r.state === 'deferred') { st.textContent = r.state === 'chosen' ? 'Chosen: ' + chosenText() + '. ' : 'Deferred. '; st.appendChild(stamp('Look back on ' + longDate(r.data.reviewOn), JUST === r.id)); if (JUST === r.id) { st.classList.add('lp-just'); JUST = null; } }
      chWrap.appendChild(st);
      var act = el('div', 'lp-actions'); chWrap.appendChild(act);
      function go(to, need) {
        if (!(r.data.question || '').trim()) { sayError(err, 'Write what you are deciding first (step 1).'); return; }
        if (need && r.data.choice === undefined || need && r.data.choice === '') { sayError(err, 'Pick the option you are choosing first.'); return; }
        if (!r.data.reviewOn) r.data.reviewOn = DATE.test(di.value) ? di.value : addDays(todayS(), 7);
        if (r.state === to) return;
        if (!canMove('decision', r.state, to)) { if (canMove('decision', r.state, 'reopened')) move(r, 'reopened'); }
        if (!move(r, to)) { sayError(err, 'That step is not available from here.'); return; }
        if (to === 'chosen' || to === 'deferred') JUST = r.id;   // the commit moment plays once, when it happens
        err.hidden = true; drawChoice(); drawReview(); railState(); var s2 = chWrap.querySelector('.lp-status'); s2.setAttribute('tabindex', '-1'); s2.focus();
      }
      function calBtn() { return button('Add the look-back date to my calendar', 'lp-link', function () { download('stand-up-look-back.ics', ics(r.id, r.data.reviewOn, 'Stand Up: look back on a decision'), 'text/calendar'); }); }
      if (col) {
        act.appendChild(link('#field-from-' + r.id, 'Plan a small experiment', 'btn'));
        var more = el('details', 'lp-setup lp-more5'); var ms = el('summary', null, 'More options'); ms.appendChild(el('span', 'lp-sub', 'Rehearse it, add the date to your calendar, change the date, or change your mind')); more.appendChild(ms);
        var m1 = el('div', 'lp-actions lp-small'); m1.appendChild(link('#case-stuck-colleague', 'Rehearse a conversation', 'btn ghost')); m1.appendChild(calBtn()); more.appendChild(m1);
        more.appendChild(dw); more.appendChild(nw);
        var m2 = el('div', 'lp-actions lp-small'); m2.appendChild(button('I\u2019ve changed my mind', 'lp-link', function () { move(r, 'reopened'); drawChoice(); drawReview(); stepTo(5); })); more.appendChild(m2);
        chWrap.appendChild(more);
        return;
      }
      if (['draft', 'considered', 'reopened', 'deferred'].indexOf(r.state) >= 0) {
        act.appendChild(button('I\u2019ve chosen', 'btn', function () { go('chosen', true); }));
        if (r.state !== 'deferred') act.appendChild(button('Defer', 'btn ghost', function () { go('deferred'); }));
        act.appendChild(button('Set it aside', 'btn ghost', function () { go('abandoned'); }));
      } else if (r.state === 'abandoned' || r.state === 'reviewed') act.appendChild(button('Reopen', 'btn ghost', function () { move(r, 'reopened'); drawChoice(); drawReview(); stepTo(5); }));
      if (r.state === 'deferred') {
        var nx = el('div', 'lp-nextsteps'); nx.appendChild(el('p', 'lp-hint', 'Optional next steps:'));
        var a2 = el('div', 'lp-actions'); a2.appendChild(link('#case-stuck-colleague', 'Rehearse a conversation', 'btn ghost')); a2.appendChild(link('#field-from-' + r.id, 'Plan a small experiment', 'btn ghost'));
        a2.appendChild(calBtn());
        nx.appendChild(a2); chWrap.appendChild(nx);
      }
    }
    function chosenText() { return r.data.choice !== undefined && r.data.choice !== '' && r.data.options[+r.data.choice] ? (r.data.options[+r.data.choice].text || 'Option ' + (+r.data.choice + 1)) : ''; }
    function statusLine() {
      if (r.state === 'chosen') return 'Chosen: ' + chosenText() + '. Look back on ' + longDate(r.data.reviewOn) + '.';
      if (r.state === 'deferred') return 'Deferred. Look back on ' + longDate(r.data.reviewOn) + '.';
      if (r.state === 'abandoned') return 'Set aside. It stays in your Journal; you can reopen it.';
      if (r.state === 'reviewed') return 'Reviewed. You can reopen it if things change.';
      return 'Not decided yet. Take your time.';
    }
    drawChoice();
    var b6 = el('section', 'lp-block lp-review'); b6.id = 'dr-6'; stage.appendChild(b6);
    function drawReview() {
      clear(b6); var hh = el('h2', 'lp-h3'); hh.appendChild(el('span', 'lp-n', '6')); hh.appendChild(tn('Look back')); b6.appendChild(hh);
      if (['chosen', 'deferred', 'reviewed'].indexOf(r.state) < 0) { b6.appendChild(el('p', 'lp-hint', 'After you choose or defer, come back here on your look-back date to compare what you expected with what happened.')); return; }
      /* the echo: what you chose, and when, before what you expected */
      var hs = r.history || [], when = '', ch = chosenText(), wasChosen = false;
      for (var hi = hs.length - 1; hi >= 0; hi--) { if (hs[hi].s === 'chosen' || hs[hi].s === 'deferred') { when = localDay(hs[hi].at); wasChosen = hs[hi].s === 'chosen'; break; } }
      if (when && (ch || !wasChosen)) { var ec = el('div', 'lp-echo'); ec.appendChild(el('p', 'lp-echo-k', wasChosen ? 'On ' + longDate(when) + ', you chose' : 'On ' + longDate(when) + ', you deferred this decision')); if (wasChosen) ec.appendChild(el('p', 'lp-echo-c', ch)); b6.appendChild(ec); }
      challengedList(r, b6);   // R01 (M3): the assumptions the student challenged, with their own answers
      if (r.state === 'reviewed' && r.data.compare) b6.appendChild(resultLine(r));   // v5: once saved, what you expected and how it went, as one ruled pair
      else if (r.data.prediction) { var pv = el('div', 'lp-compare'); pv.appendChild(el('span', 'label', 'You expected')); pv.appendChild(el('p', null, r.data.prediction)); b6.appendChild(pv); }
      b6.appendChild(radios('How did it turn out?', 'dr-cmp-' + r.id, [['as', 'About as I expected'], ['diff', 'Differently'], ['unknown', 'Too early to tell'], ['noact', 'I didn\u2019t act'], ['changed', 'I changed my mind']], r.data.compare || '', function (v) { r.data.compare = v; touch(r); persist(); var ol = b6.querySelector('.lp-result'); if (ol) ol.parentNode.replaceChild(resultLine(r), ol); }));
      b6.appendChild(field('What actually happened?', null, 'textarea', r, 'actual', { after: function () { var ol = b6.querySelector('.lp-result'); if (ol) ol.parentNode.replaceChild(resultLine(r), ol); } }));   // the result pair above follows the words
      b6.appendChild(field('What will you take from it?', null, 'textarea', r, 'learned', { rows: 2 }));
      var err = errorBox(); b6.appendChild(err);
      var a = el('div', 'lp-actions'); b6.appendChild(a);
      if (r.state !== 'reviewed') a.appendChild(button('Save my look-back', 'btn', function () { if (!r.data.compare) { sayError(err, 'Pick how it turned out. \u201cToo early to tell\u201d is a fine answer.'); return; } move(r, 'reviewed'); drawChoice(); drawReview(); toast('Look-back saved. The decision is in your Journal.'); }));
    }
    drawReview();
    b4.appendChild(el('p', 'lp-hint', 'Practice here is general thinking support. For legal, medical, money or safety decisions, use it to prepare questions for a qualified person, not to replace one.')); safetyNote(b4);   /* T05: the same framing as the Practice hub, because students reach the Decision Room from Today and lessons without passing the hub */
    /* one step at a time, with a rail; "show all" keeps a single-page view for printing and for people who prefer it */
    var TITLES = ['The decision', 'Options', 'What you know', 'Before you choose', 'Choose', 'Look back'];
    var blocks = [1, 2, 3, 4, 5, 6].map(function (n) { return $('dr-' + n); });
    blocks.forEach(function (bk, i) {
      var nv = el('div', 'lp-stepnav');
      if (i > 0) nv.appendChild(button('\u2190 ' + TITLES[i - 1], 'lp-link lp-back', function () { stepTo(i); }));
      if (i < 4) nv.appendChild(button('Continue: ' + TITLES[i + 1] + ' \u2192', 'btn', function () { stepTo(i + 2); }));
      bk.appendChild(nv);
    });
    var allBtn = button('Show all steps on one page', 'lp-link lp-allbtn', function () { var on = !bench.classList.contains('lp-all'); bench.classList.toggle('lp-all', on); allBtn.textContent = on ? 'Show one step at a time' : 'Show all steps on one page'; allBtn.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    allBtn.setAttribute('aria-pressed', 'false'); steps.appendChild(allBtn);
    function lookOK() { return ['chosen', 'deferred', 'reviewed'].indexOf(r.state) >= 0; }
    function filled(n) { var d = r.data; return n === 1 ? !!(d.question || '').trim() : n === 2 ? d.options.some(function (o, k) { return k > 0 && (o.text || '').trim(); }) : n === 3 ? !!((d.facts || '') + (d.unknowns || '') + (d.assumptions || '')).trim() : n === 4 ? !!(d.reversible || (d.prediction || '').trim()) : n === 5 ? ['chosen', 'deferred', 'abandoned', 'reviewed'].indexOf(r.state) >= 0 : r.state === 'reviewed'; }
    function railState() {
      var as = steps.querySelectorAll('a[data-to]');
      stxt.textContent = 'Step ' + curStep + ' of 6 \u00b7 ' + TITLES[curStep - 1];
      for (var q = 0; q < 6; q++) { segs.children[q].className = q + 1 === curStep ? 'lp-seg-now' : filled(q + 1) ? 'lp-seg-done' : ''; }
      for (var k = 0; k < as.length; k++) { var n = k + 1; as[k].classList.toggle('lp-done', filled(n)); as[k].classList.toggle('lp-now', n === curStep); if (n === curStep) as[k].setAttribute('aria-current', 'step'); else as[k].removeAttribute('aria-current'); var off = n === 6 && !lookOK(); as[k].classList.toggle('lp-off', off); if (off) as[k].setAttribute('aria-disabled', 'true'); else as[k].removeAttribute('aria-disabled'); }
    }
    var curStep = STEP[r.id] || (r.state === 'reviewed' || (lookOK() && r.data.reviewOn && r.data.reviewOn <= todayS()) ? 6 : lookOK() || r.state === 'abandoned' ? 5 : 1);
    function stepTo(n, quiet) {
      if (n === 6 && !lookOK()) n = 5;
      curStep = n; STEP[r.id] = n;
      blocks.forEach(function (bk, k) { bk.classList.toggle('lp-cur', k + 1 === n); });
      railState();
      if (!quiet) { var hh = blocks[n - 1].querySelector('h2'); hh.setAttribute('tabindex', '-1'); hh.focus({ preventScroll: true }); var top = bench.getBoundingClientRect().top + window.scrollY - 90; if (window.scrollY > top) window.scrollTo(0, top); }
    }
    steps.addEventListener('click', function (e) { var a2 = e.target.closest('a[data-to]'); if (!a2) return; e.preventDefault(); e.stopImmediatePropagation(); if (a2.classList.contains('lp-off')) return; stepTo(+a2.getAttribute('data-to').slice(3)); }, true);
    if (JUMP === r.id && lookOK()) { JUMP = null; stepTo(6); setTimeout(function () { window.scrollTo(0, Math.max(0, bench.getBoundingClientRect().top + window.scrollY - 90)); }, 0); } else stepTo(curStep, true);
    var foot = el('div', 'lp-foot'); stage.appendChild(foot);
    foot.appendChild(button('Download this decision (.txt)', 'lp-link', function () { download('stand-up-decision.txt', recordText(r), 'text/plain'); }));
    foot.appendChild(deleteBtn(r));
    privacyLine(stage);
  }
  /* v5: the result line. Prediction against reality in its own type: "You expected … · It went: Differently". The student's words are shown as typed. */
  var WENT = { as: 'About as I expected', diff: 'Differently', unknown: 'Too early to tell', noact: 'I didn’t act', changed: 'I changed my mind' };
  function resultLine(r) {
    var w = el('div', 'lp-result');
    if (r.data.prediction) { var a = el('div', 'lp-result-c'); a.appendChild(el('span', 'lp-result-k', 'You expected')); a.appendChild(el('p', 'lp-result-v', r.data.prediction)); w.appendChild(a); }
    var b = el('div', 'lp-result-c lp-result-went'); b.appendChild(el('span', 'lp-result-k', 'It went')); var bv = el('p', 'lp-result-v'); bv.appendChild(el('span', 'lp-result-w', WENT[r.data.compare] || '')); b.appendChild(bv); w.appendChild(b);   // v9: the verdict word is its own span, set apart from the account
    var act = (r.data.actual || '').trim(); if (act) bv.appendChild(el('span', 'lp-result-a', ' · ' + act));   // v7 round 7: "It went" says what happened, in the student's words as typed
    return w;
  }
  var STEP = {}, JUST = null;   // JUST: a record whose commit (chosen, deferred or planned) has just happened, so its date stamps in once
  /* the look-back date as a stamp: a thin metal frame; it draws in once, right after the promise is made (only when motion is allowed) */
  function stamp(text, fresh) { var s = el('span', 'lp-stamp' + (fresh ? ' lp-stamp-in' : '')); s.appendChild(el('span', 'lp-stamp-d', text)); return s; }
  function deleteBtn(r) {
    var armed = false, b = button('Delete', 'lp-link lp-danger', function () {
      if (!armed) { armed = true; b.textContent = 'Press again to delete'; setTimeout(function () { armed = false; b.textContent = 'Delete'; }, 5000); return; }
      removeRec(r); b.disabled = true; if (cur === '#journal') { show('#journal'); var hj = rootEl.querySelector('h1'); if (hj) { hj.setAttribute('tabindex', '-1'); hj.focus(); } } else location.hash = '#journal'; setTimeout(function () { toast('Deleted. It is in Recently deleted in your Journal.', function () { restoreRec(r.id); show(cur); }); }, 50);
    });
    return b;
  }
  /* R01 (M3): the saved challenges, shown at the look-back. The questions are the team's; the answers are the student's own words. */
  function challengedList(r, into) {
    var cs = r.data.challenges || []; if (!cs.length) return;
    var w = el('div', 'lp-compare'); w.appendChild(el('span', 'label', 'Assumptions you challenged'));
    cs.forEach(function (c) { var k = challengeOf(c.type); w.appendChild(el('p', null, '“' + c.a + '”')); w.appendChild(el('p', 'lp-meta', k.label + (c.at ? ' · ' + niceDate(c.at) : ''))); k.qs.forEach(function (q, i) { if (c.answers[i]) { w.appendChild(el('p', 'lp-meta', q)); w.appendChild(el('p', null, c.answers[i])); } }); });
    w.appendChild(el('p', 'lp-hint', challengeCredit())); into.appendChild(w);
  }
  function recordText(r) {
    var L = [], d = r.data; L.push('Stand Up Founders \u2014 ' + TYPEWORD[r.type] + ' (' + stateWords(r) + ')'); L.push('Saved ' + niceDate(r.updated) + '. This file holds your private notes: keep it somewhere safe.'); L.push('');
    function add(k, v) { if (v) { L.push(k + ':'); L.push(v); L.push(''); } }
    if (r.source) add('Linked teaching', r.source.title + (r.source.course ? ' (' + r.source.course + ')' : '') + ' \u2014 https://standupfounders.com/' + r.source.href);
    if (r.type === 'decision') {
      add('Decision', d.question); add('Outcome wanted', d.outcome);
      (d.options || []).forEach(function (o, i) { add('Option ' + (i + 1) + (String(i) === d.choice ? ' (chosen)' : ''), [o.text, o.protects ? 'Protects: ' + o.protects : '', o.risks ? 'Risks: ' + o.risks : ''].filter(Boolean).join('\n')); });
      add('What I know', d.facts); add('What I don\u2019t know', d.unknowns); add('Assumptions', d.assumptions); (d.challenges || []).forEach(function (c) { var k = challengeOf(c.type); add('Challenged assumption (' + k.label + ')', [c.a].concat(k.qs.map(function (q, i) { return c.answers[i] ? q + '\n' + c.answers[i] : ''; })).filter(Boolean).join('\n')); }); add('Undo', d.reversible); add('Who it affects', d.affects); add('Prediction', d.prediction); add('What would change my mind', d.changeMind); add('Next step', d.next); add('Look back on', d.reviewOn); add('How it turned out', d.compare); add('What happened', d.actual); add('What I take from it', d.learned);
    } else if (r.type === 'experiment') {
      add('Question', d.question); add('Action', d.action); add('Prediction', d.prediction); add('Time', d.minutes ? d.minutes + ' minutes' : ''); add('Evidence to look for', d.evidence); add('Look back on', d.reviewOn); add('Why I chose not to', d.declineWhy); add('What happened', d.happened); add('Unexpected', d.surprise); add('Confidence', d.confidence); add('Conclusion', d.conclusion); add('Still open', d.open); add('Principle', d.principle);
    } else if (r.type === 'case') {
      var sc = CASES[sceneOf(r)];   // v7: the scene this practice was saved in; if it is no longer on the site, the student's own words are still all here
      add('Scene', sc ? sc.title + ' (fictional)' : (r.title || 'A practice scene') + ' (fictional; this scene is no longer on the site)');
      (d.attempts || []).forEach(function (a, i) { add('Attempt ' + (i + 1), ((sc && sc.choices.filter(function (c) { return c.id === a.choice; })[0]) || { label: sc || a.choice === 'own' ? 'My own response' : 'Approach ' + a.choice }).label + (a.own ? '\n' + a.own : '') + (a.say ? '\nFirst sentence I would say: ' + a.say : '') + (a.missing ? '\nMissing information: ' + a.missing : '') + (a.rb && Object.keys(a.rb).length ? '\nSelf-check (criteria written by the Stand Up team): ' + RUBRIC.filter(function (k) { return a.rb[k]; }).map(function (k) { return k + ': ' + rateWord(a.rb[k]).toLowerCase(); }).join(', ') : '')); });
      if (d.rubric && !(d.attempts || []).some(function (a) { return a.rb && Object.keys(a.rb).length; })) add('Self-check', RUBRIC.map(function (k) { return k + ': ' + (['not yet', 'partly', 'clearly'][+d.rubric[k]] || '-'); }).join(', '));
    } else { add('Text', d.text); add('Question', d.question); add('Why', d.why); }
    return L.join('\n');
  }

  /* ---------- Case Theatre: one fictional scene, written by the Stand Up team ---------- */
  var CASE = {
    id: 'stuck-colleague', title: 'The stuck colleague', plate: 'Wednesday afternoon. Two days before the report is due.',
    scene: ['Sam has owned a customer report for two weeks. It is due on Friday.', 'On Wednesday afternoon you notice Sam has been on the same section for days. You have written reports like this many times. You could finish it yourself tonight.', 'Sam has not asked for help, and you don\u2019t yet know why the work is stuck.'],
    ask: 'What do you do first?',
    sayAsk: 'What is the first sentence you would say to Sam?',
    choices: [
      { id: 'a', label: 'Take it over and finish it tonight.', protects: 'The Friday deadline, and your own certainty about the result.', risks: 'Sam\u2019s chance to learn and to own the work. It can also teach the team that you will step in next time.', unknown: 'Whether Sam was close, and how Sam will read your move.' },
      { id: 'b', label: 'Give the objective, not the instructions: restate what the report must achieve by Friday and ask Sam for a plan by tomorrow morning.', protects: 'Sam\u2019s ownership, and the learning that comes from finding the path.', risks: 'Time. If Sam is stuck for a reason you can\u2019t see, such as missing data or access, pressure alone won\u2019t fix it.', unknown: 'What is actually blocking the work.' },
      { id: 'c', label: 'Ask first: \u201cWhat have you tried, and where exactly is it stuck?\u201d Listen, then agree a next step and a time to check in.', protects: 'Information, and Sam\u2019s dignity.', risks: 'Some of your time today. If it sounds like an audit, Sam may get defensive.', unknown: 'Whether Sam\u2019s plan will hold, which is why the check-in time matters.' }
    ],
    related: [
      { h: '#lesson-book-1-m-a25-i-a25-4', t: 'The objective, not the instructions', c: 'Course 1', q: 'When did someone give you the goal, not the instructions, and how did it feel?' },
      { h: '#lesson-book-3-m-c2-i-c2-4', t: 'Talking to someone who takes on too much', c: 'Course 3', q: 'How do you speak with someone who takes on too much?' }
    ],
    rubric: [['clarity', 'Clarity', 'I named the objective and the deadline.'], ['evidence', 'Evidence', 'I found out what was already tried before deciding.'], ['listening', 'Listening', 'I made room for the other person to explain.'], ['alternatives', 'Alternatives', 'I considered more than one way to respond.']]
  };
  /* v7 (O06): the scene registry. The built-in scene is always here and cannot be replaced; loadBundle() adds approved bundle scenes (null prototype: no inherited keys) */
  var CASES = Object.create(null); CASES['stuck-colleague'] = CASE;
  /* a saved practice whose scene is no longer on the site (retired, rolled back, or the bundle is missing): the student's own words are all shown, nothing is dropped */
  function pageCaseGone(r) {
    frame('Practice · Case Theatre', r.title || 'A practice scene', 'This scene is not available any more. Your own attempts and notes are kept below, exactly as you wrote them.', { saved: true, art: 'case', col1: true, docTitle: 'Case Theatre' });
    var kept = part('lp-attempts lp-gone', 'Your attempts'), ol = el('ol', 'lp-list');
    (r.data.attempts || []).forEach(function (a) { var li = el('li'); li.appendChild(el('span', null, a.choice === 'own' ? 'My own response' : 'Approach ' + a.choice)); if (a.own) li.appendChild(el('span', 'lp-meta', a.own)); if (a.say) li.appendChild(el('span', 'lp-meta', 'First sentence I would say: ' + a.say)); if (a.missing) li.appendChild(el('span', 'lp-meta', 'Missing information: ' + a.missing)); if (a.rb && Object.keys(a.rb).length) li.appendChild(el('span', 'lp-meta', 'Self-check: ' + RUBRIC.filter(function (k) { return a.rb[k]; }).map(function (k) { return k + ' ' + rateWord(a.rb[k]).toLowerCase(); }).join(', '))); ol.appendChild(li); });
    if (ol.firstChild) kept.appendChild(ol); else kept.appendChild(el('p', 'lp-empty', 'No attempts were saved in this practice.'));
    var a = el('div', 'lp-actions'); a.appendChild(link('#practice', 'Open Practice', 'btn ghost')); kept.appendChild(a);
    var f = el('div', 'lp-foot'); f.appendChild(button('Download this practice (.txt)', 'lp-link', function () { download('stand-up-practice.txt', recordText(r), 'text/plain'); })); f.appendChild(deleteBtn(r)); rootEl.appendChild(f);
    privacyLine();
  }
  function pageCase(sceneId, id) {
    var r = id ? find(id) : null; if (r && r.type !== 'case') r = null;
    if (r) sceneId = sceneOf(r);   // a saved practice always opens in the scene it was saved in
    var sc = CASES[sceneId], base = '#case-' + sceneId, here = cur;
    if (!sc && !bundleDone) { clear(rootEl); savedEl = null; rootEl.appendChild(el('p', 'lp-hint', 'Opening the scene…')); loadBundle().then(function () { if (cur === here) room(here.slice(1)); }); return; }
    if (id && !r) { frame('Case Theatre', 'This practice is not here', 'It may have been deleted, or saved in a different browser.'); rootEl.appendChild(link(sc ? base : '#practice', sc ? 'Start the scene' : 'Open Practice', 'btn')); return; }
    if (!sc && r) return pageCaseGone(r);
    if (!sc) { frame('Case Theatre', 'This scene is not available', 'It may have been retired. The other scenes are in Practice.'); rootEl.appendChild(link('#practice', 'Open Practice', 'btn')); return; }
    var B = sc.bundle === true;
    frame('Practice · Case Theatre', sc.title, null, { saved: !!r, art: 'case', col1: true, docTitle: 'Case Theatre: ' + sc.title });
    var hd = rootEl.querySelector('.lp-head'); if (sc.plate) hd.insertBefore(el('p', 'lp-plate', sc.plate), hd.querySelector('h1'));
    var fic = el('p', 'lp-fiction'), FP = 'Fictional practice scene';
    if (!B) { fic.appendChild(el('b', null, 'Fictional practice scene. ')); fic.appendChild(tn(T('Written by the Stand Up team to practice judgment. It is not one of José’s teachings, and Sam is not a real person.'))); }
    else if (sc.disclosure.indexOf(FP) === 0) { fic.appendChild(el('b', null, FP)); fic.appendChild(tn(sc.disclosure.slice(FP.length))); }   // the bundle's own disclosure, always drawn (required for a fictional item)
    else { fic.appendChild(el('b', null, FP + '. ')); fic.appendChild(tn(sc.disclosure)); }
    hd.appendChild(fic);
    var scn = part('lp-scene'); sc.scene.forEach(function (p, i) { scn.appendChild(el('p', 'lp-read' + (i === 0 ? ' lp-lead' : ''), p)); });
    var attempts = r ? (r.data.attempts || []) : [];
    if (attempts.length) { var hs = part('lp-attempts', 'Your attempts so far'); var ul = el('ol', 'lp-list'); attempts.forEach(function (a) { var c = sc.choices.filter(function (x) { return x.id === a.choice; })[0]; var li = el('li', null, (c ? c.label : 'My own response: ' + a.own)); if (a.say) li.appendChild(el('q', 'lp-say-q', a.say)); ul.appendChild(li); }); hs.appendChild(ul); }
    var pick = part('lp-pick'); var picked = '', own = null;
    var fs = radios(sc.ask, 'case-pick', sc.choices.map(function (c) { return [c.id, c.label]; }).concat([['own', 'Something else. I’ll write my own response.']]), '', function (v) { picked = v; ownW.hidden = v !== 'own'; if (v === 'own') own.focus(); }, 'lp-cards');
    pick.appendChild(fs);
    var ownW = el('div', 'lp-field'); ownW.hidden = true; var ol = el('label', null, 'Your response'); ol.setAttribute('for', 'case-own'); ownW.appendChild(ol); own = el('textarea'); own.id = 'case-own'; own.rows = 3; own.maxLength = MAXS; ownW.appendChild(own); pick.appendChild(ownW);
    var err = errorBox(); pick.appendChild(err);
    var out = el('div', 'lp-outcome'); out.setAttribute('aria-live', 'polite');
    var seeBtn = button('See what this approach does', 'btn', function () {
      if (!picked) { sayError(err, 'Choose one approach, or write your own.'); return; }
      if (picked === 'own' && !own.value.trim()) { sayError(err, 'Write your response first.'); own.focus(); return; }
      err.hidden = true;
      if (r) r = find(r.id) || r;
      if (!r) { r = create('case', sc.title, null, { scene: sc.id, attempts: [] }); history.replaceState(null, '', base + '-' + r.id); cur = base + '-' + r.id; }
      r.data.attempts = (r.data.attempts || []).concat([{ choice: picked === 'own' ? 'own' : picked, own: picked === 'own' ? own.value.slice(0, MAXS) : '', missing: '', at: nowISO(), rb: {} }]).slice(-12);
      if (r.state !== 'started') { if (canMove('case', r.state, 'started')) move(r, 'started'); }
      touch(r); persist(); fs.classList.add('lp-decided'); drawOutcome();
    }); pick.appendChild(seeBtn);
    pick.appendChild(out);
    function drawOutcome() {
      clear(out); seeBtn.className = 'btn ghost';   // one filled action at a time: once the outcome shows, the next step leads
      var a = r.data.attempts[r.data.attempts.length - 1], c = sc.choices.filter(function (x) { return x.id === a.choice; })[0];
      var box = el('div', 'lp-panel'); out.appendChild(box);
      /* v10: the debrief opens with what the student chose (their words, in serif) and the choice list folds away behind it, so the label is on screen once; then what the approach does */
      pick.classList.add('lp-picked');
      box.appendChild(el('p', 'lp-meta lp-own-k', c ? 'You chose:' : 'You wrote:')); box.appendChild(el('blockquote', 'lp-quote lp-own lp-own-resp', c ? c.label : (a.own || '')));
      box.appendChild(el('h2', 'lp-h3', 'What this approach does'));
      if (c) { [['Protects', c.protects], ['Puts at risk', c.risks], ['Still unknown', c.unknown]].forEach(function (x) { var p = el('p'); p.appendChild(el('b', null, x[0] + ': ')); p.appendChild(tn(x[1])); box.appendChild(p); }); }
      else { var oq = el('ol', 'lp-prompts'); ['What does it protect?', 'What does it put at risk?', 'What do you still not know?'].forEach(function (x) { oq.appendChild(el('li', null, x)); }); box.appendChild(el('p', null, 'Ask your response the same three questions:')); box.appendChild(oq); }
      box.appendChild(el('p', 'lp-hint', 'There is no single right answer in this scene. These are plausible effects, not predictions about a real person.'));
      /* v10: the scene ends on the student's own words: the first sentence they would actually say, saved with the attempt and quoted back when they come back to it */
      var sw = el('div', 'lp-field lp-say'); var sl = el('label', null, sc.sayAsk || 'What is the first sentence you would actually say?'); sl.setAttribute('for', 'case-say'); sw.appendChild(sl); var st = el('textarea'); st.id = 'case-say'; st.rows = 2; st.maxLength = MAXS; st.value = a.say || ''; st.addEventListener('input', function () { a.say = st.value.slice(0, MAXS); touch(r); soon(); }); sw.appendChild(st); box.appendChild(sw);
      var mw = el('div', 'lp-field'); var ml = el('label', null, 'What information is missing before you could be sure?'); ml.setAttribute('for', 'case-miss'); mw.appendChild(ml); var mt = el('textarea'); mt.id = 'case-miss'; mt.rows = 2; mt.value = a.missing || ''; mt.addEventListener('input', function () { a.missing = mt.value.slice(0, MAXS); touch(r); soon(); }); mw.appendChild(mt); box.appendChild(mw);
      /* v5: the self-check is one optional fold, open by itself only on the first attempt */
      r.data.rubric = r.data.rubric || {};
      if (sc.rubric.length) {
        var ckd = el('details', 'lp-setup lp-checkd'); ckd.open = true;   // R02: the self-check and the comparison are the debrief, so the fold opens (it stays optional)
        var cks = el('summary', null, 'Check your response (optional)'); cks.appendChild(el('span', 'lp-sub', 'Four short questions about what you did in this scene')); ckd.appendChild(cks);
        var rb = el('div', 'lp-rubric lp-sentences'); ckd.appendChild(rb);
        rb.appendChild(el('p', 'lp-hint', 'Fictional scene. A check of observable choices, written by the Stand Up team for practice. It is not a score of you, and you can disagree with it.'));   // R02 round 2: one hint, with the fiction label and who wrote the criteria
        var ai = r.data.attempts.length - 1; if (!a.rb) a.rb = ai === 0 || !r.data.attempts.some(function (x) { return x.rb; }) ? JSON.parse(JSON.stringify(r.data.rubric)) : {};   // R02: an attempt saved before per-attempt checks takes the old record-level answers once
        sc.rubric.forEach(function (k) { var row = el('div', 'lp-srow'); rb.appendChild(row); row.appendChild(radios(k[1] + ': ' + k[2], 'rb-' + k[0], [['0', 'Not yet'], ['1', 'Partly'], ['2', 'Clearly']], a.rb[k[0]] || '', function (v) { a.rb[k[0]] = v; r.data.rubric[k[0]] = v; touch(r); persist(); drawCmp(k[0]); }, 'lp-seg')); });
        /* R02: compare this attempt with the alternative one, criterion by criterion, in the student's own ratings. No model, no score.
           Round 2: it sits after the self-check, outside .lp-sentences; the picker is built once so focus stays on it; only the rows are redrawn; one short status line speaks the one change. */
        var cmpW = el('div', 'lp-debrief lp-cmp'); ckd.appendChild(cmpW);
        cmpW.appendChild(el('h3', 'lp-h3', 'Compare with your other attempt'));
        var cmpJ = altAttempt(r.data.attempts, ai);
        var aLabel = function (x) { var cc = sc.choices.filter(function (y) { return y.id === x.choice; })[0]; return cc ? cc.label : 'My own response: ' + (x.own || ''); };
        var cmpPick = el('div', 'lp-cmp-pick'); cmpW.appendChild(cmpPick);
        var cmpBody = el('div', 'lp-cmp-body'); cmpW.appendChild(cmpBody);
        var cmpRows = el('div'); cmpBody.appendChild(cmpRows);
        var cmpSt = el('p', 'lp-meta'); cmpSt.setAttribute('role', 'status'); cmpBody.appendChild(cmpSt);   // stays in place between redraws, so the change it holds is announced
        var others = []; r.data.attempts.forEach(function (x, n) { if (n !== ai) others.push([String(n), 'Attempt ' + (n + 1)]); });
        if (cmpJ >= 0 && others.length > 1) cmpPick.appendChild(radios('Compare with', 'rb-cmp', others, String(cmpJ), function (v) { cmpJ = +v; drawCmp(); }, 'lp-seg'));
        var drawCmp = function (changed) {
          clear(cmpRows); cmpSt.textContent = '';
          if (cmpJ < 0) { cmpRows.appendChild(el('p', 'lp-hint', 'Choose “Try another approach”, then answer the same questions, to compare the two attempts here.')); return; }
          var oq = el('p', 'lp-meta'); oq.appendChild(tn('Attempt ' + (cmpJ + 1) + ': ')); oq.appendChild(el('span', null, aLabel(r.data.attempts[cmpJ]))); cmpRows.appendChild(oq);
          var rows = compareAttempts(sc.rubric, r.data.attempts, ai, cmpJ), ul = el('ul', 'lp-list');
          rows.forEach(function (x) {
            var li = el('li'); li.appendChild(el('b', null, x.label));
            li.appendChild(el('span', 'lp-meta', 'This attempt: ' + x.mineWord + ' · Attempt ' + (cmpJ + 1) + ': ' + x.otherWord +
              (x.change === 'same' ? ' · Same' : x.change === 'higher' ? ' · You rated this one higher' : x.change === 'lower' ? ' · You rated this one lower' : '')));
            ul.appendChild(li);
          });
          cmpRows.appendChild(ul);
          cmpRows.appendChild(el('p', 'lp-hint', 'Your own ratings, side by side. Where they differ, ask what you did differently.'));
          if (changed) { var x = rows.filter(function (y) { return y.id === changed; })[0]; if (x) cmpSt.textContent = x.label + ': this attempt ' + x.mineWord + ', attempt ' + (cmpJ + 1) + ' ' + x.otherWord + '.'; }
        };
        drawCmp();
        if (sc.rubric.length !== 4) cks.lastChild.textContent = sc.rubric.length === 1 ? 'One short question about what you did in this scene' : ['Two', 'Three'][sc.rubric.length - 2] + ' short questions about what you did in this scene';
        box.appendChild(ckd);
      }
      var db = el('div', 'lp-debrief'); db.appendChild(el('h2', 'lp-h3', 'Related teaching'));
      var rl = el('ul', 'lp-rel'); db.appendChild(rl); box.appendChild(db);
      if (!B) sc.related.forEach(function (x) { var li = el('li'); li.appendChild(link(x.h, x.t, 'lp-rel-t')); li.appendChild(el('span', 'lp-rel-m', x.c + ' · opens with “' + x.q + '”')); rl.appendChild(li); });
      else { db.hidden = true; sceneLessons(sc).then(function (ls) { if (!ls.length) { db.remove(); return; } ls.forEach(function (x) { var li = el('li'); li.appendChild(link(x.h, x.t, 'lp-rel-t')); if (x.c) li.appendChild(el('span', 'lp-rel-m', x.c)); rl.appendChild(li); }); db.hidden = false; }); }   // title and course only: the bundle carries no "opens with" line, and an id not found is left out
      var act = el('div', 'lp-actions'); box.appendChild(act);
      act.appendChild(link('#field-from-' + r.id, 'Plan a real version of this', 'btn'));   // v7 round 7: the primary first, as in every other room
      act.appendChild(button('Try another approach', 'lp-link', function () { picked = ''; seeBtn.className = 'btn'; fs.classList.remove('lp-decided'); fs.querySelectorAll('input').forEach(function (i) { i.checked = false; }); own.value = ''; ownW.hidden = true; clear(out); pick.classList.remove('lp-picked'); fs.querySelector('input').focus(); }));
      act.appendChild(button('Finish for now', 'lp-link', function () { if (r.state === 'started' || r.state === 'saved') move(r, 'completed'); if (r.state === 'completed') move(r, 'debriefed'); toast('Saved to your Journal.'); location.hash = '#today'; }));
      var h = box.querySelector('h2'); h.setAttribute('tabindex', '-1'); h.focus();
    }
    if (r && r.data.attempts && r.data.attempts.length) drawOutcome();
    if (r) { var f = el('div', 'lp-foot'); f.appendChild(button('Download this practice (.txt)', 'lp-link', function () { download('stand-up-practice.txt', recordText(r), 'text/plain'); })); f.appendChild(deleteBtn(r)); rootEl.appendChild(f); }
    privacyLine();
  }

  /* ---------- Field Studio ---------- */
  var BOUNDS = ['It only involves people who would expect this kind of conversation or request.', 'No money, legal, medical or safety commitments.', 'I won\u2019t record anyone or share private details about them.', 'I can stop at any time, and \u201cI didn\u2019t do it\u201d is an acceptable result.'];
  var practiceRefused = false;   // R03: set when a prefilled practice failed the screen, shown once on the next Field Studio page
  function pageField(id) {
    var r = find(id);
    if (!r) { frame('Field Studio', 'This experiment is not here', 'It may have been deleted, or saved in a different browser.'); rootEl.appendChild(link('#field-new', 'Plan a new experiment', 'btn')); return; }
    frame('Practice \u00b7 Field Studio', r.data.question ? shortT(r, 90) : 'A small experiment', 'One question, one small safe action, and a date to look back. You decide whether to do it.', { saved: true, art: 'field', col1: true, docTitle: 'Field Studio' });
    var h1 = rootEl.querySelector('h1'); sourceChip(r, rootEl.querySelector('.lp-head'));
    var from = r.data.fromId ? find(r.data.fromId) : null;
    if (from) { var fp = el('p', 'lp-meta'); fp.appendChild(tn('Planned from your ' + TYPEWORD[from.type].toLowerCase() + ': ')); fp.appendChild(link(hrefFor(from), shortT(from, 80))); rootEl.querySelector('.lp-head').appendChild(fp); }
    var card = el('section', 'lp-part lp-commit'); card.hidden = true; rootEl.appendChild(card);
    if (practiceRefused && practiceRefused.rule !== 'self-harm') practiceRefused = false;   // R03 safer: no step is taken from the learner's words any more, so a non-self-harm match shows no note (it used to say a suggested step failed a safety check)
    if (practiceRefused) {   // R03: self-harm only: what happened first, then the 988 line right under it, then the rules in smaller text
      var sp = practiceRefused; practiceRefused = false; var rf = part('lp-note');
      var rp = el('p', null, 'What you wrote may touch on your safety or someone else\u2019s. You can still plan a small, safe step below, or leave it for now.'); rp.tabIndex = -1; rf.appendChild(rp);
      safetyNote(rf);
      rf.appendChild(el('p', 'lp-hint', REFUSAL));
      setTimeout(function () { try { rp.focus(); } catch (x) {} }, 0);   // focus once, so a screen reader reads the reason first
    }
    if (r.state === 'draft' && !r.data.action) {   // R03 safer: suggested steps come only from the reviewed templates; the learner picks one or writes their own
      var tl = shownTemplates(PRACTICE_TEMPLATES).slice(0, 5), pk = part('lp-note', 'Suggested steps');
      if (tl.length) {
        pk.appendChild(el('p', null, 'Pick a small practice step, or write your own below.'));
        pk.appendChild(el('p', 'lp-hint', 'Choosing one fills in \u201cThe one small thing you\u2019ll do\u201d; you can edit it.'));
        pk.appendChild(el('p', 'lp-hint', 'These are general work steps. If none fits your situation, write your own or leave it for now.'));
        var addTpl = function (host, tp) {
          var w = el('div', 'lp-tpl');
          var b = button('Use: ' + tp.title, 'btn ghost', function () {
            if (!templateShown(tp)) return; r.data.action = tp.step; touch(r); persist(); show(cur);
            setTimeout(function () { var tas = rootEl.querySelectorAll('.lp-sheet textarea'); if (tas[1]) { try { tas[1].focus(); } catch (x) {} } }, 0);   // focus moves to the step field the choice filled in
          });
          w.appendChild(b); w.appendChild(el('p', 'lp-tpl-step', tp.step)); w.appendChild(el('p', 'lp-hint', 'Boundary: ' + tp.boundary)); host.appendChild(w);
        };
        tl.slice(0, 3).forEach(function (tp) { addTpl(pk, tp); });
        if (tl.length > 3) { var md = el('details', 'lp-tpl-more'); md.appendChild(el('summary', null, 'Show more steps')); tl.slice(3).forEach(function (tp) { addTpl(md, tp); }); pk.appendChild(md); }
      } else pk.appendChild(el('p', 'lp-hint', 'Suggested practice steps appear here once a person on the Stand Up team has checked them. For now, write your own small, safe step below.'));
    }
    var sheet = part('lp-sheet', 'Task sheet');
    sheet.appendChild(field('The question you\u2019re testing', null, 'textarea', r, 'question', { rows: 2, after: function () { h1.textContent = r.data.question ? shortT(r, 90) : 'A small experiment'; } }));
    sheet.appendChild(field('The one small thing you\u2019ll do', 'Keep it small enough to do this week.', 'textarea', r, 'action', { rows: 2 }));
    sheet.appendChild(field('What you expect will happen', null, 'textarea', r, 'prediction', { rows: 2 }));
    sheet.appendChild(radios('Time it takes', 'fx-min-' + r.id, [['2', '2 min'], ['10', '10 min'], ['30', '30 min'], ['60', 'An hour']], r.data.minutes || '', function (v) { r.data.minutes = v; touch(r); persist(); }, 'lp-seg'));
    sheet.appendChild(field('What you\u2019ll notice (optional)', 'Notes are enough. No photos or proof needed.', 'textarea', r, 'evidence', { rows: 2 }));
    var dw = el('div', 'lp-field'); var dl = el('label', null, 'Look back on'); dl.setAttribute('for', 'fx-date'); dw.appendChild(dl); var di = el('input'); di.type = 'date'; di.id = 'fx-date'; if (!r.data.reviewOn) { r.data.reviewOn = addDays(todayS(), 7); persist(); } di.value = r.data.reviewOn; di.addEventListener('change', function () { if (DATE.test(di.value)) { r.data.reviewOn = di.value; touch(r); persist(); } }); dw.appendChild(di); sheet.appendChild(dw);
    var bfs = el('fieldset', 'lp-bounds'); bfs.appendChild(el('legend', null, 'Boundaries. Tick each one that holds:'));
    r.data.bounds = r.data.bounds || [false, false, false, false];
    BOUNDS.forEach(function (b, i) { var lb = el('label', 'lp-check'), c = el('input'); c.type = 'checkbox'; c.checked = !!r.data.bounds[i]; c.addEventListener('change', function () { r.data.bounds[i] = c.checked; touch(r); persist(); }); lb.appendChild(c); lb.appendChild(el('span', null, b)); bfs.appendChild(lb); });
    sheet.appendChild(bfs);
    sheet.appendChild(el('p', 'lp-hint', 'If any box can\u2019t be ticked, change the plan or choose not to do it. Both are good outcomes.'));
    var err = errorBox(); sheet.appendChild(err);
    var st = el('p', 'lp-status'); st.setAttribute('role', 'status'); sheet.appendChild(st);
    var act = el('div', 'lp-actions'); sheet.appendChild(act);
    var declineW = el('div', 'lp-decline'); declineW.hidden = true; sheet.appendChild(declineW);
    safetyNote(sheet);   // under the actions, at the full column measure, so the card leads straight to what you do next
    var obs = el('section', 'lp-part lp-observe'); rootEl.appendChild(obs);
    var recOpen = null;   // the "Record what happened" fold: shut while the look-back is in the future, open on or after the date
    function isDue() { return !!r.data.reviewOn && r.data.reviewOn <= todayS(); }
    function headTitle() { h1.textContent = r.state === 'planned' ? 'Planned for ' + longDate(r.data.reviewOn) + '.' : r.state === 'started' ? 'Under way. Look back on ' + longDate(r.data.reviewOn) + '.' : (r.data.question ? shortT(r, 90) : 'A small experiment'); }
    function drawCard() {
      clear(card); card.hidden = r.state === 'draft'; if (card.hidden) return;
      card.appendChild(el('span', 'label', r.state === 'declined' ? 'An experiment you chose not to run' : 'Your experiment'));
      card.appendChild(el('p', 'lp-commit-q', r.data.question || 'A small experiment'));
      var dl = el('dl', 'lp-commit-dl');
      var fresh = JUST === r.id; if (fresh) JUST = null; card.classList.toggle('lp-just', fresh);
      [['The one small thing', r.data.action], ['You expect', r.data.prediction], ['Time', r.data.minutes ? (r.data.minutes === '60' ? 'About an hour' : 'About ' + r.data.minutes + ' minutes') : ''], ['Look back on', longDate(r.data.reviewOn)]].forEach(function (x) {
        if (!x[1]) return; dl.appendChild(el('dt', null, x[0]));
        if (x[0] === 'Look back on' && (r.state === 'planned' || r.state === 'started')) { var dd = el('dd'); dd.appendChild(stamp(x[1], fresh)); dl.appendChild(dd); } else dl.appendChild(el('dd', null, x[1]));
      });
      card.appendChild(dl);
      var oldF = rootEl.querySelector('.lp-fcard'); if (oldF) oldF.remove();
      if (r.state === 'planned' || r.state === 'started') rootEl.appendChild(fieldCard(r));   // v6: the printed card (print only)
      if (r.state === 'planned' || r.state === 'started') {
        /* v7 round 7: a small preview of the printed card sits beside "Print this card" (decorative: the card above already says all of it) */
        var ca = el('div', 'lp-commit-actions lp-commit-print'), cl = el('div', 'lp-commit-links');
        ca.appendChild(cardPreview(r)); ca.appendChild(cl);
        cl.appendChild(button('Print this card', 'lp-link', printCard));
        cl.appendChild(button('Add the look-back date to my calendar', 'lp-link', function () { download('stand-up-look-back.ics', ics(r.id, r.data.reviewOn, 'Stand Up: look back on an experiment'), 'text/calendar'); }));
        if (r.state === 'planned') cl.appendChild(button('Edit the plan', 'lp-link', function () { move(r, 'draft'); drawState(); drawObserve(); var q = $('lf-question'); if (q) q.focus(); }));
        card.appendChild(ca);
      }
    }
    function drawState() {
      var words = { draft: 'Not planned yet.', planned: 'Planned. Look back on ' + longDate(r.data.reviewOn) + '.', started: 'Under way.', observed: 'Observed. One last step: what will you take from it?', stopped: 'Stopped. That is a result too.', declined: 'You chose not to do this. It is saved, and you can reopen it.', reflected: 'Closed. It is in your Journal.' };
      st.textContent = words[r.state] || ''; st.classList.toggle('lp-vh', r.state === 'planned' || r.state === 'started');   // the card and the title already say it; screen readers still hear it
      clear(act); sheet.classList.toggle('lp-locked', r.state !== 'draft'); drawCard(); headTitle();
      if (r.state === 'draft') {
        act.appendChild(button('Plan it', 'btn', function () {
          if (!(r.data.question || '').trim() || !(r.data.action || '').trim()) { sayError(err, 'Write the question and the one small thing you\u2019ll do.'); return; }
          if (r.data.bounds.some(function (b) { return !b; })) { sayError(err, 'Tick all four boundaries first, or change the plan so they hold.'); return; }
          err.hidden = true; move(r, 'planned'); JUST = r.id; drawState(); drawObserve(); st.setAttribute('tabindex', '-1'); st.focus();
        }));
      }
      if (r.state === 'planned') act.appendChild(button('I\u2019m doing it now', isDue() ? 'btn ghost' : 'btn', function () { move(r, 'started'); recOpen = true; drawState(); drawObserve(); }));
      if (r.state === 'draft' || r.state === 'planned') act.appendChild(button('I chose not to do this', 'lp-link', function () {
        clear(declineW); declineW.hidden = false; var w = el('div', 'lp-field'); var l = el('label', null, 'Why not? (optional)'); l.setAttribute('for', 'fx-decl'); w.appendChild(l); var t = el('textarea'); t.id = 'fx-decl'; t.rows = 2; w.appendChild(t); declineW.appendChild(w);
        declineW.appendChild(button('Save my choice', 'btn', function () { r.data.declineWhy = t.value.slice(0, MAXS); move(r, 'declined'); declineW.hidden = true; drawState(); drawObserve(); toast('Saved. Choosing not to act is a real decision.'); })); t.focus();
      }));
      if (r.state === 'declined' || r.state === 'stopped') act.appendChild(button('Reopen as a draft', 'btn ghost', function () { move(r, 'draft'); drawState(); drawObserve(); }));
      act.querySelectorAll('button').forEach(function (x) { if (x.textContent === 'I chose not to do this') x.setAttribute('data-act', 'decline'); });
    }
    function drawObserve() {
      clear(obs);
      if (['planned', 'started', 'observed', 'stopped', 'reflected'].indexOf(r.state) < 0) return;
      var pend = r.state === 'planned' || r.state === 'started', box = obs;
      if (pend) {
        var dt = el('details', 'lp-setup lp-record'); if (recOpen === null) recOpen = isDue() || r.state === 'started'; dt.open = recOpen; dt.addEventListener('toggle', function () { recOpen = dt.open; });
        var sm = el('summary', null, 'Record what happened'); sm.appendChild(el('span', 'lp-sub', isDue() ? 'It\u2019s time to look back. Two minutes is enough.' : 'From ' + longDate(r.data.reviewOn) + ', or as soon as you\u2019ve tried it.')); dt.appendChild(sm); obs.appendChild(dt); box = dt;
      } else obs.appendChild(el('span', 'label', 'What happened'));
      box.appendChild(field('What actually happened?', 'In your own words. No names needed.', 'textarea', r, 'happened'));
      box.appendChild(field('Anything unexpected?', null, 'textarea', r, 'surprise', { rows: 2 }));
      box.appendChild(radios('How much does this one try tell you?', 'fx-conf-' + r.id, [['low', 'A little'], ['med', 'Some'], ['high', 'A lot']], r.data.confidence || '', function (v) { r.data.confidence = v; touch(r); persist(); }, 'lp-seg'));
      box.appendChild(field('What you conclude, or what is still unresolved', null, 'textarea', r, 'conclusion', { rows: 2 }));
      var e2 = errorBox(); box.appendChild(e2); var a = el('div', 'lp-actions'); box.appendChild(a);
      if (r.state === 'planned' || r.state === 'started') {
        a.appendChild(button('Save what happened', 'btn', function () { if (!(r.data.happened || '').trim()) { sayError(e2, 'Write what happened first, or choose \u201cI didn\u2019t do it\u201d.'); return; } move(r, 'observed'); drawState(); drawObserve(); var h = obs.querySelector('.lp-h3'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); } }));
        a.appendChild(button('I didn\u2019t do it', 'btn ghost', function () { if (!r.data.happened) r.data.happened = 'I didn\u2019t do it.'; move(r, 'stopped'); drawState(); drawObserve(); }));
      }
      if (r.state === 'observed' || r.state === 'stopped' || r.state === 'reflected') {
        var cmp = el('div', 'lp-compare2'); var c1 = el('div'); c1.appendChild(el('span', 'label', 'You expected')); c1.appendChild(el('p', null, r.data.prediction || '(no prediction written)')); var c2 = el('div'); c2.appendChild(el('span', 'label', 'What happened')); c2.appendChild(el('p', null, r.data.happened || '')); cmp.appendChild(c1); cmp.appendChild(c2); obs.appendChild(cmp);
        if (r.source) { var sp = el('p', 'lp-meta'); sp.appendChild(tn('Go back to the teaching with this in mind: ')); sp.appendChild(link(r.source.href, r.source.title)); obs.appendChild(sp); }
        var rh = el('h2', 'lp-h3', 'A principle you might take from this'); obs.appendChild(rh);
        if (r.state !== 'reflected') {
          obs.appendChild(field('In your words (optional)', 'For example: \u201cWhen someone is stuck, I ask what they\u2019ve tried before I step in.\u201d This is only an example; write your own or leave it.', 'textarea', r, 'principle', { rows: 2 }));
          var a2 = el('div', 'lp-actions'); obs.appendChild(a2);
          a2.appendChild(button('Add to my principles', 'btn', function () { var tx = (r.data.principle || '').trim(); if (!tx) { sayError(e2, 'Write the principle first, or choose \u201cNot a principle yet\u201d.'); return; } var p = create('principle', tx.slice(0, 300), r.source, { text: tx, fromId: r.id, why: 'From the experiment: ' + shortT(r, 80) }); move(p, 'accepted'); move(r, 'reflected'); drawState(); drawObserve(); toast('Added to your principles in the Journal.'); }));
          a2.appendChild(button('Not a principle yet', 'btn ghost', function () { move(r, 'reflected'); drawState(); drawObserve(); }));
        } else { obs.appendChild(el('p', null, r.data.principle || 'No principle yet. That is fine.')); var a3 = el('div', 'lp-actions'); a3.appendChild(link('#today', 'Back to Today', 'btn')); a3.appendChild(link('#journal', 'Open Journal', 'btn ghost')); obs.appendChild(a3); }
      }
    }
    if (JUMP === r.id) recOpen = true;
    drawState(); drawObserve();
    if (JUMP === r.id) { JUMP = null; var sj = obs.querySelector('summary') || obs.querySelector('h2'); if (sj) { setTimeout(function () { try { sj.setAttribute('data-su-placed', '1'); sj.focus({ preventScroll: true }); } catch (x) {} window.scrollTo(0, Math.max(0, obs.getBoundingClientRect().top + window.scrollY - 90)); }, 0); } }
    var foot = el('div', 'lp-foot'); rootEl.appendChild(foot);
    foot.appendChild(button('Download this experiment (.txt)', 'lp-link', function () { download('stand-up-experiment.txt', recordText(r), 'text/plain'); }));
    foot.appendChild(deleteBtn(r));
    privacyLine();
  }

  /* v6: the experiment card, printed the way the Book of principles is: the room's painting as a frontispiece, the question in serif, the date as a stamp.
     Print only (hidden on screen and from screen readers); the student's words are shown as typed. */
  function fieldCard(r) {
    var b = el('section', 'lp-fcard'); b.setAttribute('aria-hidden', 'true');
    var art = picture('field', 'lp-fcard-art', true); if (art) { art.querySelector('img').alt = ''; b.appendChild(art); }
    b.appendChild(el('p', 'lp-pbook-k', 'Stand Up Founders \u00b7 my experiment'));
    b.appendChild(el('p', 'lp-fcard-q', r.data.question || 'A small experiment'));
    var dl = el('dl', 'lp-fcard-dl');
    [['The one small thing', r.data.action], ['I expect', r.data.prediction], ['Time', r.data.minutes ? (r.data.minutes === '60' ? 'About an hour' : 'About ' + r.data.minutes + ' minutes') : ''], ['What I\u2019ll notice', r.data.evidence]].forEach(function (x) { if (!x[1]) return; dl.appendChild(el('dt', null, x[0])); dl.appendChild(el('dd', null, x[1])); });
    b.appendChild(dl);
    var sp = el('p', 'lp-fcard-s'); sp.appendChild(stamp('Look back on ' + longDate(r.data.reviewOn), false)); b.appendChild(sp);
    b.appendChild(el('p', 'lp-pbook-f', 'Printed on ' + longDate(todayS()) + '. Written by me. The record stays in my browser. \u201cI didn\u2019t do it\u201d is an acceptable result.'));   // v7 round 7: the words are on paper now
    return b;
  }
  /* v7 round 7: the printed card, drawn small on screen (the same content as the print, scaled to a thumbnail page; hidden from screen readers and from print) */
  function cardPreview(r) {
    var f = el('figure', 'lp-fprev'); f.setAttribute('aria-hidden', 'true');
    var pg = el('div', 'lp-fprev-page'), c = fieldCard(r); c.className = 'lp-fprev-sheet'; c.removeAttribute('aria-hidden');
    var im = c.querySelector('img'); if (im) im.removeAttribute('loading');
    pg.appendChild(c); f.appendChild(pg); f.appendChild(el('figcaption', null, 'The printed card'));
    f.addEventListener('click', printCard);   // v9: a second way to print; the real button beside it is the one for the keyboard and screen readers, so this stays aria-hidden and out of the tab order
    return f;
  }
  function printCard() {
    var body = document.body; body.classList.add('lp-print-card');
    function off() { body.classList.remove('lp-print-card'); window.removeEventListener('afterprint', off); }
    window.addEventListener('afterprint', off); window.print();
  }

  /* ---------- Journal ---------- */
  function lessonWriting() {
    var out = []; try { var S = JSON.parse(localStorage.getItem('stepup.v1.courses') || 'null'); if (S && S.ex) Object.keys(S.ex).forEach(function (k) { var v = S.ex[k]; if (typeof v !== 'string' || !v.trim()) return; var id = k.replace(/^(ws|ex)-/, ''), loc = null; if (window.SUCourses && window.SUCourses.locate) { try { loc = window.SUCourses.locate(id, false) || window.SUCourses.locate(id, true); } catch (e) {} } out.push({ id: k, text: v, href: loc ? loc.href : '#progress', title: loc ? loc.title : 'Lesson writing', course: loc ? loc.course : '' }); }); } catch (e) {}
    return out;
  }
  var jFilter = 'all', jQuery = '', JFROMCALIB = false;   // JFROMCALIB: the filter was set by the calibration link, so the Journal scrolls to it once
  function pageJournal() {
    var fromCalib = JFROMCALIB; JFROMCALIB = false; if (!fromCalib && jFilter === 'differed') jFilter = 'all';   // v10: opened from the menu, the Journal shows everything again
    frame('Journal', 'Journal', 'Your decisions, practice, experiments, principles and lesson writing, in one private place. Only this browser has it.', { docTitle: 'Journal', art: 'journal', col1: true });
    var cbj = calibNode('p', 'lp-calib lp-calib-j'); if (cbj) rootEl.appendChild(cbj);   // v6: the calibration line, also in the Journal; v7 round 7: the book's first sentence, under the hero, before "Principles I keep"
    var kept = ST.records.filter(function (r) { return r.type === 'principle' && ['accepted', 'edited', 'revised'].indexOf(r.state) >= 0; });
    if (kept.length) {
      var ps = part('lp-principles', null, 'Principles I keep'); var pl = el('ol', 'lp-plist');
      kept.forEach(function (r) { var li = el('li'); li.id = 'lp-p-' + r.id; li.setAttribute('data-id', r.id); li.setAttribute('tabindex', '-1'); drawPrinciple(li, r); pl.appendChild(li); });
      ps.appendChild(pl);
      var pp = el('div', 'lp-actions lp-small lp-pprint'); pp.appendChild(button('Print my principles', 'lp-link', printPrinciples)); pp.appendChild(button('Download my manual (.txt)', 'lp-link', function () { download('my-operating-manual.txt', manualText(ST, find, 'Exported ' + niceDate(nowISO()) + '.'), 'text/plain'); })); ps.appendChild(pp);
    }
    drawSuggestions();
    var bar = el('div', 'lp-jbar'); rootEl.appendChild(bar);
    var sw = el('div', 'lp-field lp-search'); var sl = el('label', null, 'Search your journal'); sl.setAttribute('for', 'j-q'); sw.appendChild(sl); var sq = el('input'); sq.type = 'search'; sq.id = 'j-q'; sq.value = jQuery; sw.appendChild(sq); bar.appendChild(sw);
    var cdj = calibData(); if (jFilter === 'differed' && !cdj) jFilter = 'all';
    var filters = [['all', 'All'], ['decision', 'Decisions'], ['case', 'Practice'], ['experiment', 'Experiments'], ['principle', 'Principles'], ['reflection', 'Reflections'], ['lesson', 'Lesson writing']].concat(cdj && cdj.d ? [['differed', 'Went differently']] : []);
    bar.appendChild(radios('Show', 'j-f', filters, jFilter, function (v) { jFilter = v; draw(); }, 'lp-seg lp-filter'));
    var count = el('p', 'lp-meta'); count.setAttribute('role', 'status'); rootEl.appendChild(count);
    var listW = el('div', 'lp-jlist'); rootEl.appendChild(listW);
    var qt = null; sq.addEventListener('input', function () { clearTimeout(qt); qt = setTimeout(function () { jQuery = sq.value; draw(); }, 200); });
    function draw() {
      clear(listW); var q = jQuery.trim().toLowerCase();
      var items = ST.records.map(function (r) { return { r: r, at: r.updated, type: r.type, text: [r.title].concat(Object.keys(r.data).map(function (k) { var v = r.data[k]; return Array.isArray(v) ? v.map(function (o) { return o && typeof o === 'object' ? Object.keys(o).map(function (q) { return o[q]; }).join(' ') : o; }).join(' ') : (v && typeof v === 'object' ? Object.keys(v).map(function (q) { return v[q]; }).join(' ') : v); })).join(' ') }; });
      lessonWriting().forEach(function (w) { items.push({ w: w, at: '', type: 'lesson', text: w.title + ' ' + w.text }); });
      items = items.filter(function (x) { return (jFilter === 'all' || x.type === jFilter || (jFilter === 'differed' && x.r && cdj && cdj.ids.indexOf(x.r.id) >= 0)) && (!q || x.text.toLowerCase().indexOf(q) >= 0); });
      items.sort(function (a, b) { return a.at < b.at ? 1 : a.at > b.at ? -1 : 0; });
      count.textContent = items.length ? items.length + ' entr' + (items.length === 1 ? 'y' : 'ies') + (q ? ' match \u201c' + jQuery.trim() + '\u201d' : '') + '.' : '';
      /* v10: while the calibration filter is on, a quiet line says so and clears it (the chip may be out of view in the phone's scrolling row) */
      if (jFilter === 'differed' && items.length) { count.textContent = 'Showing the ' + (items.length === 1 ? 'decision' : items.length + ' decisions') + ' that went differently than you expected' + (q ? ', matching \u201c' + jQuery.trim() + '\u201d' : '') + '. '; count.appendChild(button('Show all', 'lp-link lp-showall', function () { jFilter = 'all'; var ai = bar.querySelector('input[name="j-f"][value="all"]'); if (ai) ai.checked = true; draw(); })); }
      if (!items.length) {
        var e = el('div', 'lp-emptybox');
        if (q || jFilter !== 'all') e.appendChild(el('p', null, 'Nothing matches. Try another word or show All.'));
        else { e.appendChild(el('p', 'lp-read', 'Nothing here yet. Your journal fills as you go: a two-line answer to today\u2019s question, a decision you think through, a scene you rehearse, an experiment you try or decide not to.')); var a = el('div', 'lp-actions'); a.appendChild(link('#reflect-new', 'Answer today\u2019s question', 'btn')); a.appendChild(link('#practice', 'Open Practice', 'btn ghost')); e.appendChild(a); }
        listW.appendChild(e); return;
      }
      var lastDay = null, ul = null;
      items.forEach(function (x) {
        var day = x.at ? niceDate(x.at, true) : 'Saved with your lessons';   // v10: prose dates (Tuesday, December 8), as the principles above them already use
        if (day !== lastDay) { var drow = el('div', 'lp-dayrow'); drow.appendChild(el('h2', 'lp-day', day)); ul = el('ul', 'lp-entries'); drow.appendChild(ul); listW.appendChild(drow); lastDay = day; }
        var li = el('li', 'lp-entry'); if (x.r) li.setAttribute('data-id', x.r.id);
        if (x.w) { li.appendChild(el('span', 'lp-kind', 'Lesson writing')); li.appendChild(evTags(x)); li.appendChild(link(x.w.href, x.w.title + (x.w.course ? ' (' + x.w.course + ')' : ''))); li.appendChild(el('p', 'lp-excerpt', x.w.text.length > 240 ? x.w.text.slice(0, 239) + '\u2026' : x.w.text)); var wa = el('div', 'lp-actions lp-small'); wa.appendChild(privBtn(x)); li.appendChild(wa); ul.appendChild(li); return; }
        var r = x.r; li.appendChild(el('span', 'lp-kind', TYPEWORD[r.type] + ' \u00b7 ' + stateWords(r))); li.appendChild(evTags(x));
        if (r.type === 'principle' && kept.indexOf(r) >= 0) {
          li.appendChild(el('p', 'lp-pline', r.data.text || r.title));   // its words in one serif line, so the row is not hollow
          var up = button('Kept as a principle \u2191', 'lp-link lp-up', function () { var tgt = $('lp-p-' + r.id); if (tgt) { tgt.scrollIntoView({ block: 'center' }); tgt.focus({ preventScroll: true }); } });
          up.setAttribute('aria-label', 'Kept as a principle: ' + shortT(r, 80) + '. Go to it at the top of the Journal.'); li.appendChild(up);
        } else if (r.type === 'reflection' || r.type === 'principle') {
          li.appendChild(el('p', 'lp-excerpt lp-full', r.data.text || r.title));
          if (r.data.question) li.appendChild(el('p', 'lp-meta', 'On: ' + r.data.question));
          if (r.data.why) li.appendChild(el('p', 'lp-meta', r.data.why));
          var ed = el('div', 'lp-actions lp-small');
          var eB = button('Edit', 'lp-link', function () { editInline(li, r); }); eB.setAttribute('data-act', 'edit'); ed.appendChild(eB);
          if (r.type === 'principle' && canMove('principle', r.state, 'archived')) ed.appendChild(button('Mark as no longer true for me', 'lp-link', function () { move(r, 'archived'); draw(); toast('Archived. Its history is kept.'); }));
          if (r.type === 'principle' && r.data.fromId) { var o = find(r.data.fromId); if (o) ed.appendChild(link(hrefFor(o), 'Where it came from', 'lp-link')); }
          ed.appendChild(privBtn(x)); ed.appendChild(deleteBtn(r)); li.appendChild(ed);
        } else { li.appendChild(link(hrefFor(r), shortT(r, 120))); if (r.type === 'decision' && r.state === 'reviewed' && r.data.compare) li.appendChild(resultLine(r)); var pa = el('div', 'lp-actions lp-small'); pa.appendChild(privBtn(x)); li.appendChild(pa); }
        if (r.source) { var s = el('p', 'lp-meta'); s.appendChild(tn('Teaching: ')); s.appendChild(link(r.source.href, r.source.title)); li.appendChild(s); }
        ul.appendChild(li);
      });
    }
    /* R05: suggestions are the student's own sentences from their own records. They are not in the manual until accepted; a rejected one stays out and can be undone. */
    /* R06: every artifact says whose account it is, and can be kept Private (never in a shared file) */
    function isPriv(x) { return x.w ? ST.privW.indexOf(x.w.id) >= 0 : x.r.private === true; }
    function evTags(x) {
      var s = el('span', 'lp-evtags'), k = x.r ? evidenceKind(x.r) : 'self';
      var e = el('span', 'lp-ev lp-ev-' + k, k === 'checked' ? 'Checked' : 'Self-report'); e.title = k === 'checked' ? 'The site checked that your prediction was saved before you chose and not changed after. How it went is still your own account.' : 'Your own writing or ratings. Nothing here was checked by the site.'; s.appendChild(e);
      if (isPriv(x)) s.appendChild(el('span', 'lp-ev lp-ev-priv', 'Private'));
      return s;
    }
    function privBtn(x) {
      var on = isPriv(x), b = button(on ? 'Private: allow sharing' : 'Mark private', 'lp-link', function () {
        if (x.w) { if (on) ST.privW = ST.privW.filter(function (k) { return k !== x.w.id; }); else ST.privW.push(x.w.id); }
        else { if (on) delete x.r.private; else x.r.private = true; touch(x.r); }
        persist(); draw(); toast(on ? 'It can be chosen for sharing again.' : 'Private. It is never put in a shared file.');
      });
      b.setAttribute('aria-pressed', on ? 'true' : 'false'); return b;
    }
    function drawSuggestions() {
      var derived = suggestPrinciples(ST), proposed = ST.records.filter(function (r) { return r.type === 'principle' && r.state === 'proposed'; }), setAside = ST.records.filter(function (r) { return r.type === 'principle' && r.state === 'rejected'; });
      if (!derived.length && !proposed.length && !setAside.length) return;
      var sg = part('lp-suggest', null, 'Suggested from your own words');
      sg.appendChild(el('p', 'lp-hint', 'Sentences you wrote in your own records that may be worth keeping. A suggestion is not in your manual until you accept it.'));
      var ul = el('ul', 'lp-entries');
      function row(text, o, accept, reject) {
        var li = el('li', 'lp-entry lp-sugg'); li.appendChild(el('span', 'lp-kind', 'Suggestion · not in your manual'));
        li.appendChild(el('p', 'lp-pline', text));
        var m = el('p', 'lp-meta'); if (o) { m.appendChild(tn('Your words, from your ' + TYPEWORD[o.type].toLowerCase() + ': ')); m.appendChild(link(hrefFor(o), shortT(o, 80))); } else m.appendChild(tn('Its source record is no longer here.')); li.appendChild(m);
        var a = el('div', 'lp-actions lp-small'); a.appendChild(button('Accept into my manual', 'lp-link', accept)); a.appendChild(button('Reject', 'lp-link', reject)); li.appendChild(a); ul.appendChild(li);
      }
      derived.forEach(function (x) {
        var o = find(x.fromId); if (!o) return;
        function mk(to) { var p = create('principle', x.text, o.source, { text: x.text, fromId: o.id, why: 'Your words, from your ' + TYPEWORD[o.type].toLowerCase() + ': ' + shortT(o, 80) }); move(p, to); return p; }
        row(x.text, o, function () { mk('accepted'); show(cur); toast('Accepted into your manual.'); }, function () { var p = mk('rejected'); show(cur); toast('Rejected. It stays out of your manual.', function () { move(p, 'proposed'); show(cur); }); });
      });
      proposed.forEach(function (r) {
        row(r.data.text || r.title, r.data.fromId ? find(r.data.fromId) : null, function () { move(r, 'accepted'); show(cur); toast('Accepted into your manual.'); }, function () { move(r, 'rejected'); show(cur); toast('Rejected. It stays out of your manual.', function () { move(r, 'proposed'); show(cur); }); });
      });
      if (ul.firstChild) sg.appendChild(ul); else sg.appendChild(el('p', 'lp-meta', 'No new suggestions.'));
      if (setAside.length) {
        var d = el('details', 'lp-revisit'); d.appendChild(el('summary', null, 'Rejected suggestions (' + setAside.length + ')')); var rl = el('ul', 'lp-list');
        setAside.forEach(function (r) { var li = el('li'); li.appendChild(el('span', null, shortT(r, 100) + ' ')); li.appendChild(button('Undo reject', 'lp-link', function () { move(r, 'proposed'); show(cur); toast('Back among your suggestions.'); })); rl.appendChild(li); });
        d.appendChild(rl); sg.appendChild(d);
      }
    }
    function drawPrinciple(li, r) {
      clear(li); li.appendChild(el('p', 'lp-ptext', r.data.text || r.title)); var o = r.data.fromId ? find(r.data.fromId) : null; var m = el('p', 'lp-meta'); m.appendChild(tn((o ? 'From ' + (o.type === 'experiment' ? 'an experiment' : o.type === 'decision' ? 'a decision' : 'a practice scene') + ' \u00b7 ' : '') + longDate(localDay(r.updated)) + (r.source ? ' \u00b7 ' : ''))); if (r.source) m.appendChild(link(r.source.href, r.source.title)); li.appendChild(m);   // v9: prose dates, as on Today
      var dd = el('details', 'lp-revisit'); dd.appendChild(el('summary', null, 'Edit or revisit')); var ed = el('div', 'lp-actions lp-small'); dd.appendChild(ed);
      var eB = button('Edit', 'lp-link', function () { editInline(li, r, function () { show(cur); }); }); eB.setAttribute('data-act', 'edit'); ed.appendChild(eB);
      ed.appendChild(button('Mark as no longer true for me', 'lp-link', function () { move(r, 'archived'); show(cur); toast('Archived. Its history is kept.'); }));
      if (o) ed.appendChild(link(hrefFor(o), 'Where it came from', 'lp-link'));
      ed.appendChild(deleteBtn(r)); li.appendChild(dd);
      if (r.versions && r.versions.length) { var vd = el('details', 'lp-revisit'); vd.appendChild(el('summary', null, 'Earlier versions (' + r.versions.length + ')')); var vl = el('ol', 'lp-list'); r.versions.forEach(function (v) { var vi = el('li'); vi.appendChild(el('p', 'lp-meta', longDate(localDay(v.at)) || 'Earlier')); vi.appendChild(el('p', null, v.text)); vl.appendChild(vi); }); vd.appendChild(vl); li.appendChild(vd); }
    }
    function editInline(li, r, after) {
      after = after || draw;
      clear(li); var w = el('div', 'lp-field'); var l = el('label', null, 'Edit ' + TYPEWORD[r.type].toLowerCase()); l.setAttribute('for', 'ed-' + r.id); w.appendChild(l); var t = el('textarea'); t.id = 'ed-' + r.id; t.rows = 4; t.value = r.data.text || ''; w.appendChild(t); li.appendChild(w);
      var a = el('div', 'lp-actions lp-small'); li.appendChild(a);
      a.appendChild(button('Save', 'btn', function () { r = find(r.id) || r; var v = t.value.trim(); if (!v) { toast('Nothing to save: the text is empty. Use Delete to remove it.'); t.focus(); return; } if (r.type === 'principle' && (r.data.text || '') && r.data.text !== v) r.versions = (r.versions || []).concat({ text: r.data.text, at: r.updated || r.created || nowISO() }).slice(-20);   // R05: the previous wording is kept as a version with its date
          r.data.text = v; r.title = v.slice(0, 300); touch(r); if (r.type === 'principle' && canMove('principle', r.state, 'revised')) { r.state = 'revised'; r.history.push({ s: 'revised', at: r.updated }); } persist(); after(); toast('Saved.'); }));
      a.appendChild(button('Cancel', 'btn ghost', function () { after(); })); t.focus();
    }
    draw();
    /* v10: arriving from the calibration link, the Journal lands on the filtered list: the chip scrolls into view in its row, focus goes to the count line, and the page scrolls to the filter bar once (the router scrolls to the top after the page draws, so this waits one tick) */
    if (fromCalib && jFilter === 'differed') {
      var fl = bar.querySelector('.lp-filter'), fck = fl && fl.querySelector('input:checked'); if (fl && fck && fck.parentNode) fl.scrollLeft = Math.max(0, fck.parentNode.offsetLeft - 24);
      count.setAttribute('tabindex', '-1');
      setTimeout(function () { window.scrollTo(0, Math.max(0, bar.getBoundingClientRect().top + window.scrollY - 110)); try { count.focus({ preventScroll: true }); } catch (e) {} }, 0);
    }
    if (ST.trash.length) {
      var d = el('details', 'lp-trash'); d.appendChild(el('summary', null, 'Recently deleted (' + ST.trash.length + ')'));
      d.appendChild(el('p', 'lp-hint', 'The last 20 deleted items are kept here, in this browser, until you empty it.'));
      var ul = el('ul', 'lp-list'); ST.trash.forEach(function (r) { var li = el('li'); li.appendChild(el('span', 'lp-kind', TYPEWORD[r.type])); li.appendChild(el('span', null, shortT(r, 80) + ' ')); li.appendChild(button('Restore', 'lp-link', function () { restoreRec(r.id); show(cur); toast('Restored.'); })); ul.appendChild(li); }); d.appendChild(ul);
      var armed = false, eb = button('Empty Recently deleted', 'lp-link lp-danger', function () { if (!armed) { armed = true; eb.textContent = 'Press again to empty it for good'; return; } ST.trash = []; persist(); show(cur); toast('Emptied.'); }); d.appendChild(eb);
      rootEl.appendChild(d);
    }
    if (kept.length) rootEl.appendChild(principleBook(kept));
    var ex = el('details', 'lp-part lp-export'); var exs = el('summary', null, 'Keep a copy'); exs.appendChild(el('span', 'lp-sub', 'Download, back up, import or print')); ex.appendChild(exs); rootEl.appendChild(ex);
    if (ST.records.length > 1800) { ex.open = true; ex.appendChild(el('p', 'lp-error', 'Your journal holds ' + ST.records.length + ' entries. This browser keeps up to 2,000. Download a copy now, then archive or delete old entries.')); }
    ex.appendChild(el('p', 'lp-hint', 'Downloads stay on your device. They hold your private notes, so keep them somewhere safe.'));
    var a = el('div', 'lp-actions'); ex.appendChild(a);
    a.appendChild(button('Download my journal (.txt)', 'btn ghost', function () {
      var parts = ['STAND UP FOUNDERS \u2014 MY JOURNAL', 'Exported ' + niceDate(nowISO()) + '. Private: keep this file safe.', '', ''];
      ST.records.forEach(function (r) { parts.push(recordText(r)); parts.push('----------------------------------------'); parts.push(''); });
      lessonWriting().forEach(function (w) { parts.push('Lesson writing: ' + w.title); parts.push(w.text); parts.push('----------------------------------------'); parts.push(''); });
      download('stand-up-journal.txt', parts.join('\n'), 'text/plain');
    }));
    a.appendChild(button('Full backup of everything (.json)', 'btn ghost', function () { if (window.SUCourses && window.SUCourses.exportAll) window.SUCourses.exportAll(); }));
    a.appendChild(link('#progress', 'Import a backup', 'lp-link'));
    a.appendChild(button('Print', 'lp-link', function () { window.print(); }));
    shareBox(ex);
    var cxl = el('p', 'lp-meta lp-ctx-link'); cxl.appendChild(link('#context', 'What the Lens may use', 'lp-link')); cxl.appendChild(tn(' · nothing is included unless you choose it.')); rootEl.appendChild(cxl);   // I02: a quiet link
    privacyLine();
  }

  /* R06: Share selected. A file the student downloads (no network) with only the entries they tick. Private entries are never offered and never written. */
  function shareBox(parent) {
    var box = el('div', 'lp-share'); parent.appendChild(box);
    box.appendChild(el('h3', 'lp-h3', 'Share selected'));
    box.appendChild(el('p', 'lp-hint', 'Tick the entries to put in a file you can give to someone. Private entries are never included. Each entry says whether it is your own account (Self-report) or something the site checked (Checked).'));
    var ws = lessonWriting(), fs = el('fieldset', 'lp-sharelist'); fs.appendChild(el('legend', 'lp-meta', 'Entries')); box.appendChild(fs);
    var nPriv = 0;
    function addRow(key, label, priv) {
      if (priv) { nPriv++; return; }
      var lb = el('label', 'lp-check'), c = el('input'); c.type = 'checkbox'; c.value = key; lb.appendChild(c); lb.appendChild(el('span', null, label)); fs.appendChild(lb);
    }
    ST.records.forEach(function (r) { addRow(r.id, shareKind(r) + ' · ' + (evidenceKind(r) === 'checked' ? 'Checked' : 'Self-report') + ': ' + shortT(r, 80), r.private === true); });
    ws.forEach(function (w) { addRow('w:' + w.id, 'Lesson writing · Self-report: ' + w.title, ST.privW.indexOf(w.id) >= 0); });
    if (!fs.querySelector('input')) fs.appendChild(el('p', 'lp-meta', 'Nothing to share yet.'));
    if (nPriv) box.appendChild(el('p', 'lp-meta', nPriv + ' private ' + (nPriv === 1 ? 'entry is' : 'entries are') + ' not listed and will not be included.'));
    var err = errorBox(); box.appendChild(err);
    var a = el('div', 'lp-actions'); box.appendChild(a);
    a.appendChild(button('Download selected (.txt)', 'btn ghost', function () {
      var ids = Array.prototype.map.call(fs.querySelectorAll('input:checked'), function (c) { return c.value; });
      if (!ids.length) { sayError(err, 'Tick at least one entry first.'); return; }
      var sel = shareFilter(ST, ids, ws);
      var L = ['STAND UP FOUNDERS — SHARED FROM MY JOURNAL', 'Made ' + niceDate(nowISO()) + '. Only the entries I chose are here. Private entries are never included' + (sel.privateLeftOut ? ' (' + sel.privateLeftOut + ' left out)' : '') + '.', 'Self-report: my own writing or ratings. Checked: the site checked that my prediction was saved before I chose and not changed after.', '', ''];
      sel.records.forEach(function (r) { L.push('[' + (evidenceKind(r) === 'checked' ? 'Checked' : 'Self-report') + ']'); L.push(recordText(r)); L.push('----------------------------------------'); L.push(''); });
      sel.writings.forEach(function (w) { L.push('[Self-report]'); L.push('Lesson writing: ' + w.title); L.push(w.text); L.push('----------------------------------------'); L.push(''); });
      download('stand-up-shared.txt', L.join('\n'), 'text/plain'); toast('Downloaded ' + (sel.records.length + sel.writings.length) + ' selected ' + (sel.records.length + sel.writings.length === 1 ? 'entry' : 'entries') + '. Nothing private is in it.');
    }));
  }
  /* the Book of principles: a printed page with only the principles, each with where it came from and when it was kept */
  function principleBook(kept) {
    var b = el('section', 'lp-pbook'); b.setAttribute('aria-hidden', 'true');
    var art = picture('journal', 'lp-pbook-art', true); if (art) { art.querySelector('img').alt = ''; b.appendChild(art); }
    b.appendChild(el('p', 'lp-pbook-k', 'Stand Up Founders \u00b7 my Journal'));
    b.appendChild(el('p', 'lp-pbook-h', 'Principles I keep'));
    var ol = el('ol', 'lp-pbook-list');
    kept.forEach(function (r) {
      var li = el('li'); li.appendChild(el('p', 'lp-pbook-t', r.data.text || r.title));
      var o = r.data.fromId ? find(r.data.fromId) : null, bits = [];
      if (r.source && r.source.title) bits.push('From \u201c' + r.source.title + '\u201d' + (r.source.course ? ' (' + r.source.course + ')' : ''));
      else if (o) bits.push('From ' + (o.type === 'experiment' ? 'an experiment' : o.type === 'decision' ? 'a decision' : 'a practice scene'));
      var h0 = (r.history || []).filter(function (h) { return ['accepted', 'edited', 'revised'].indexOf(h.s) >= 0; })[0], kd = h0 ? h0.at : (r.created || r.updated);   // the day it was first kept, not the last edit
      bits.push('kept on ' + longDate(localDay(kd) || kd));
      var m = bits.join(', '); li.appendChild(el('p', 'lp-pbook-m', m.charAt(0).toUpperCase() + m.slice(1) + '.')); ol.appendChild(li);
    });
    b.appendChild(ol);
    b.appendChild(el('p', 'lp-pbook-f', 'Printed on ' + longDate(todayS()) + '. These are my own words, kept only in my browser.'));
    return b;
  }
  function printPrinciples() {
    var body = document.body; body.classList.add('lp-print-p');
    function off() { body.classList.remove('lp-print-p'); window.removeEventListener('afterprint', off); }
    window.addEventListener('afterprint', off); window.print();
  }

  /* ---------- About Standup (public copy as supplied by the owner's directive, ABOUT-STANDUP-COPY.md) ---------- */
  var ABOUT = [
    ['p', 'Standup begins with a simple but profound belief: education should not end with knowledge. It should alter the way we see the world, the questions we ask, the decisions we make, and the lives we are capable of building.'],
    ['p', 'We are building a living school for human development, entrepreneurial judgment, self-discovery, and real-world achievement. A place where the distinction between learning something, understanding it, experiencing it, and becoming someone who lives by it begins to disappear.'],
    ['p', 'Because the most important things we learn are not always the things we can repeat.'],
    ['pull', 'They are the things that change us.'],
    ['h2', 'The founder within'],
    ['p', 'A founder is not defined solely by a company, a title, an ambition, or the size of an achievement.'],
    ['p', 'There is something more fundamental in the act of founding: the willingness to see what does not yet exist, to question what others accept as inevitable, to take responsibility for one\u2019s choices, and to act when the outcome is uncertain.'],
    ['pull', 'To begin.'],
    ['p', 'Some will build businesses. Others will build communities, create ideas, lead people, pursue a calling, or change the direction of their own lives. What they have in common is the decision not to remain passive participants in a reality that someone else has defined for them.'],
    ['p', 'Standup exists for that impulse.'],
    ['p', 'We believe entrepreneurship at its deepest level is not only a profession. It is a way of engaging with the world: curious, resourceful, discerning, courageous enough to act, and humble enough to keep learning.'],
    ['h2', 'Where knowledge becomes experience'],
    ['p', 'There is a difference between knowing a principle and recognizing when it matters.'],
    ['p', 'Between studying negotiation and listening when the conversation becomes difficult. Between understanding risk and making a decision when certainty is unavailable. Between admiring conviction and knowing when your own conviction needs to be challenged.'],
    ['p', 'Standup is built around the space between those things.'],
    ['p', 'Here, a lesson is not intended to be an endpoint. It is an invitation to look more carefully at something in your life, consider another perspective, question an assumption, try a different approach, and return with a deeper understanding of what happened.'],
    ['p', 'Learning becomes a continuous movement between the ideas we encounter and the reality we experience.'],
    ['pull', 'The world itself becomes part of the classroom.'],
    ['h2', 'The human being behind the teachings'],
    ['jose'],
    ['p', T('At the heart of Standup are José\u2019s teachings: shaped by literature, the experiences of entrepreneurs, mentors, group conversations, and an ongoing exploration of how people think, decide, lead, fail, and grow.')],
    ['p', 'His work invites us to engage with ideas rather than simply receive them. To listen carefully. To examine the assumptions we inherited. To recognize the difference between someone else\u2019s fear and our own judgment. To discover how purposeful thinking and deliberate action can shape the course of a life.'],
    ['p', 'Standup is an extension of that intellectual culture, not a replacement for it. Its purpose is to give the questions, reflections, stories, and conversations room to resonate beyond the moment in which they were first shared.'],
    ['cta', '#about-jose', T('Meet José')],
    ['h2', 'A school that grows with you'],
    ['p', 'No two people encounter an idea from exactly the same place in life. A lesson that seems ordinary today may become essential years later. A question one student is ready to explore may be a question another has never considered.'],
    ['p', 'Our vision is for Standup to become an environment that honors those differences.'],
    ['p', 'One that brings relevant ideas into focus when they matter, connects seemingly separate lessons, makes room for unfamiliar perspectives, and invites you to examine and practice the decisions you face outside the classroom.'],
    ['p', 'Technology has a role in that vision. Not to tell us who to become, think on our behalf, or replace human relationships, but to reveal connections, create possibilities for exploration, and help us reflect on the experiences that are shaping us.'],
    ['pull', 'The intelligence of the platform should never be more important than the growth of the person using it.'],
    ['h2', 'What we stand for'],
    ['values'],
    ['h2', 'Beyond the classroom'],
    ['p', 'We do not believe the measure of an education is simply the number of lessons completed, the answers remembered, or the time spent in front of a screen.'],
    ['p', 'Its deeper meaning is found in what happens after we leave.'],
    ['p', 'In the conversation we handle differently. The possibility we finally pursue. The decision we make with greater clarity. The person we listen to rather than judge. The belief we have the courage to reconsider. The work we create that did not exist before.'],
    ['p', 'Standup exists for those moments.'],
    ['p', 'It is a place to encounter ideas, to develop judgment, to confront uncertainty, to create, to reflect, and to begin again. A place to return throughout your life as the questions change and your understanding grows.'],
    ['close', 'Standup should not simply teach people how to become founders. It should create the conditions in which founders can emerge.'],
    ['ctas']
  ];
  var VALUES = [['Curiosity over certainty.', 'The ability to ask better questions is often more valuable than the ability to defend an answer.'], ['Judgment over instruction.', 'We want people to learn how to think, not merely what to think.'], ['Courage with discernment.', 'Taking action matters, but so does understanding what is at stake, listening to others, and knowing when to reconsider.'], ['Accountability without shame.', 'Growth requires an honest relationship with our choices, our mistakes, and the things we have yet to understand.'], ['Character over appearances.', 'The kind of person we become matters as much as anything we accomplish.'], ['Contribution over comparison.', 'What we learn becomes more meaningful when it enables us to create something of value for others.'], ['Freedom to become.', 'Every student has the right to arrive at their own conclusions, define their own direction, and pursue a life that is genuinely theirs.']];
  /* the honest line counts the practice scenes that are really on the site: "one practice scene" with the built-in only (the approved wording), the number otherwise */
  function honest() {
    var n = 1 + SCENES.length, w = n === 1 ? 'one practice scene' : (['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'][n - 2] || String(n)) + ' practice scenes';
    return T('Today the school offers José\u2019s eight courses, a private Today page, a Decision Room, ' + w + ', a Field Studio and a Journal, all free and kept in your own browser. Live calls, community and smarter connections are part of the vision and are not open yet.');
  }
  function pageAbout() {
    clear(rootEl); savedEl = null; if (sec) sec.setAttribute('data-title', 'About Standup');
    var open = el('header', 'ab-open');
    var crumb = el('nav', 'crumb'); crumb.setAttribute('aria-label', 'Breadcrumb'); var cl = el('span', 'label'); cl.appendChild(link('#home', 'Home')); cl.appendChild(tn(' / About Standup')); crumb.appendChild(cl); open.appendChild(crumb);
    open.appendChild(el('span', 'label ab-k', 'About Standup'));
    open.appendChild(el('h1', 'ab-h1', 'A living school for human potential.'));
    open.appendChild(el('p', 'ab-sub', 'The distance between what we know and who we become is bridged by what we do.'));
    var fig = el('figure', 'ab-fig'); var pic = document.createElement('picture'); var so = document.createElement('source'); so.srcset = 'img/lite/shot1.webp'; so.type = 'image/webp'; pic.appendChild(so); var im = el('img'); im.src = 'img/shot1.jpg'; im.alt = 'An oil painting in thick impasto: a small faceless figure stands under a thin amber horizon on a dark navy plain.'; im.width = 1400; im.height = 787; pic.appendChild(im); fig.appendChild(pic); open.appendChild(fig);
    rootEl.appendChild(open);
    var body = el('article', 'ab-body'); rootEl.appendChild(body);
    ABOUT.forEach(function (b) {
      if (b[0] === 'p') body.appendChild(el('p', 'ab-p', b[1]));
      else if (b[0] === 'pull') body.appendChild(el('p', 'ab-pull', b[1]));
      else if (b[0] === 'h2') body.appendChild(el('h2', 'ab-h2', b[1]));
      else if (b[0] === 'cta') { var p = el('p', 'ab-cta'); p.appendChild(link(b[1], b[2] + ' \u2192', 'lp-link')); body.appendChild(p); }
      else if (b[0] === 'jose') { var f = el('figure', 'ab-jose'); var i2 = el('img'); i2.src = 'img/jose-2.jpg'; i2.alt = T('José writing in a notebook at a marble table in a cafe, a cup of coffee beside him.'); i2.loading = 'lazy'; i2.width = 1400; i2.height = 783; f.appendChild(i2); f.appendChild(el('figcaption', null, T('Portrait created with AI from a photo of José, with his agreement.'))); body.appendChild(f); }
      else if (b[0] === 'values') { var dl = el('dl', 'ab-values'); VALUES.forEach(function (v) { dl.appendChild(el('dt', null, v[0])); dl.appendChild(el('dd', null, v[1])); }); body.appendChild(dl); drawOnView(dl, 0.15); }
      else if (b[0] === 'close') body.appendChild(el('p', 'ab-close', b[1]));
      else if (b[0] === 'ctas') { var c = el('div', 'lp-actions ab-ctas'); c.appendChild(link('#today', 'Begin your journey', 'btn')); c.appendChild(link('#courses', 'Explore the teachings', 'btn ghost')); body.appendChild(c); var hp = el('p', 'lp-hint ab-honest', honest()); body.appendChild(hp); loadBundle().then(function () { if (hp.isConnected) hp.textContent = honest(); }); }
    });
  }

  /* v6: a block whose rules draw in (600 ms signature) when it scrolls into view. Only when motion is allowed; without it, nothing is hidden first. */
  function drawOnView(n, th) {
    try { if ('IntersectionObserver' in window && window.matchMedia('(prefers-reduced-motion: no-preference)').matches) { n.classList.add('lp-wait'); var io = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { n.classList.remove('lp-wait'); n.classList.add('lp-in'); io.disconnect(); } }); }, { threshold: th || 0.25 }); io.observe(n); } } catch (e) {}
  }

  /* ---------- the bridge from a lesson into practice (called by courses.js) ---------- */
  /* v12 redesign 2: "The last page of the lesson is yours." The panel is the lesson's closing section on its own ground, not a box:
     a full-width rule, a "Your turn" heading, then one lead by state (the student's own open work, or one question), and two start rows. No room painting. */
  function turnRow(href, title, note) { var a = link(href, '', 'lp-turn-row'); a.appendChild(el('span', 'lp-turn-rt', title)); a.appendChild(el('span', 'lp-turn-rn', note)); return a; }
  function applyPanel(info) {
    var b = el('section', 'lp-apply lp-turn'); b.setAttribute('aria-labelledby', 'lp-turn-h');
    var body = el('div', 'lp-apply-body'); b.appendChild(body);
    body.appendChild(el('h2', 'lp-turn-k', 'Your turn')).id = 'lp-turn-h';
    var h = info && info.href && ROUTE.test(info.href) ? info.href.slice(1) : '';
    var dHref = h ? '#decide-from-' + h : '#decide-new', fHref = h ? '#field-from-' + h : '#field-new', a = el('div', 'ctas');
    var rows = el('div', 'lp-turn-rows');
    function startRows(label) { if (label) rows.appendChild(el('p', 'lp-turn-altk', label)); rows.appendChild(turnRow(dHref, 'Think through a decision with it', 'Lay out your options, choose one, and set a day to look back.')); rows.appendChild(turnRow(fHref, 'Plan a small experiment', 'Pick one small thing to try this week, and a day to see what happened.')); return rows; }
    /* v5: the panel knows you. If work from this lesson is open, it shows that thread (a due look-back first, then the latest) instead of the generic ask. */
    var t = todayS(), mine = h ? openRecords(ST).filter(function (r) { return r.source && r.source.href === '#' + h; }) : [];
    mine.sort(function (x, y) { var dx = !!(x.data.reviewOn && x.data.reviewOn <= t), dy = !!(y.data.reviewOn && y.data.reviewOn <= t); return dx !== dy ? (dx ? -1 : 1) : ((x.updated || '') < (y.updated || '') ? 1 : -1); });
    if (mine.length) {
      var r = mine[0], due = !!(r.data.reviewOn && r.data.reviewOn <= t && ['chosen', 'deferred', 'planned', 'started'].indexOf(r.state) >= 0);
      b.classList.add('lp-apply-mine'); if (due) b.classList.add('lp-apply-due');
      body.appendChild(el('p', 'lp-apply-k', 'Under way from this lesson'));
      var q = (r.data.question || r.title || '').replace(/\s+/g, ' ').trim();
      body.appendChild(el('p', 'lp-apply-h lp-apply-q', q ? '\u201c' + (q.length > 90 ? q.slice(0, 89) + '\u2026' : q) + '\u201d' : 'Your ' + TYPEWORD[r.type].toLowerCase()));
      var lb = r.data.reviewOn && ['chosen', 'deferred', 'planned', 'started'].indexOf(r.state) >= 0 ? (due ? 'Look back due now' : 'Look back ' + longDate(r.data.reviewOn)) : stateWords(r);
      if (r.type === 'decision' && r.state === 'chosen') { var po = picked(r).replace(/\s+/g, ' ').trim(); if (po) body.appendChild(el('p', 'lp-apply-c', 'You chose: \u201c' + (po.length > 110 ? po.slice(0, 109) + '\u2026' : po) + '\u201d')); }
      body.appendChild(el('p', 'lp-apply-m', 'Your ' + TYPEWORD[r.type].toLowerCase() + ' \u00b7 ' + lb + (mine.length > 1 ? ' \u00b7 ' + (mine.length - 1) + ' more from this lesson' : '')));
      a.appendChild(due ? lookBackLink({ r: r, href: hrefFor(r) }, 'btn', 'Look back') : link(hrefFor(r), 'Open it', 'btn'));
      body.appendChild(a);
      body.appendChild(startRows('Or start something new'));
    } else {
      body.appendChild(el('p', 'lp-apply-h lp-turn-q', 'What will you do with this?'));
      body.appendChild(el('p', 'lp-turn-hint', 'Optional. If this lesson touches something real for you, take it one step further.'));
      body.appendChild(startRows(''));
    }
    /* a quiet rise when the panel comes into view, and its top rule draws in (only when the reader allows motion; the panel is never hidden first) */
    drawOnView(b, 0.25);
    if (h) { panels.push({ b: b, href: '#' + h }); if (panels.length > 4) panels.shift(); if (atlasOn) atlasFor(panels[panels.length - 1]); }   // remembered in memory only: no DOM attribute, so with the atlas off nothing on the page changes
    return b;
  }

  /* ---------- v6: Knowledge Atlas (behind CONFIG.atlas, off by default) ----------
     "Related ideas in other lessons": up to 3 concepts this lesson shares with others, up to 3 lessons each, from data/atlas.json
     (built from Knowledge Atlas v1.2: machine-derived, unreviewed; sentences tagged as a student's words are left out of the file).
     An anchor is a line from that lesson, shown as plain text; it is never presented as a quote from the teacher.
     Off: no request and no DOM change. Fetch is same-origin; any failure is silent. Test hook: window.SULoop.setAtlas(true|false) (memory only). */
  var atlasOn = CONFIG.atlas === true, panels = [];
  function atlasFor(p) {
    var tries = 0;
    getJSON('data/atlas.json').then(function (A) {
      (function place() {
        if (!atlasOn) return;
        if (!p.b.parentNode) { if (++tries < 40) setTimeout(place, 50); return; }
        var nx = p.b.nextElementSibling; if (nx && nx.classList.contains('lp-atlas')) return;
        var blk = atlasBlock(A, p.href); if (blk) p.b.parentNode.insertBefore(blk, p.b.nextSibling);
      })();
    }).catch(function () {});
  }
  function atlasBlock(A, href) {
    var L = A && typeof A === 'object' && A.lessons && typeof A.lessons === 'object' ? A.lessons : null, C = A && Array.isArray(A.concepts) ? A.concepts : null;
    if (!L || !C || A.provenance !== 'machine-derived, unreviewed') return null;
    function lesson(id) { var x = Object.prototype.hasOwnProperty.call(L, id) ? L[id] : null; return Array.isArray(x) && typeof x[0] === 'string' && /^#lesson-[a-z0-9-]+$/.test(x[0]) && typeof x[1] === 'string' ? { href: x[0], title: str(x[1], 200), course: str(x[2], 40) } : null; }
    var me = null; Object.keys(L).forEach(function (k) { var x = lesson(k); if (x && x.href === href) me = k; });
    if (!me) return null;
    var hits = [];
    C.slice(0, 200).forEach(function (c, ci) {
      if (!c || typeof c.label !== 'string' || !Array.isArray(c.lessons)) return;
      var pos = -1; c.lessons.forEach(function (x, k) { if (pos < 0 && Array.isArray(x) && x[0] === me) pos = k; }); if (pos < 0) return;
      var others = []; c.lessons.forEach(function (x) { if (others.length >= 3 || !Array.isArray(x) || x[0] === me) return; var l = lesson(x[0]); if (l && l.href !== href) others.push({ l: l, a: str(x[1], 300) }); });
      if (others.length) hits.push({ c: c, pos: pos, ci: ci, others: others });
    });
    if (!hits.length) return null;
    hits.sort(function (a, b) { return a.pos - b.pos || a.ci - b.ci; });   // concepts this lesson teaches most come first, then the atlas order
    var s = el('section', 'lp-atlas'); s.setAttribute('aria-labelledby', 'lp-atlas-h');
    var hh = el('h2', 'lp-atlas-h', 'Related ideas in other lessons'); hh.id = 'lp-atlas-h'; s.appendChild(hh);
    hits.slice(0, 3).forEach(function (x) {
      var row = el('div', 'lp-atlas-c'); row.appendChild(el('h3', 'lp-atlas-k', str(x.c.label, 60)));
      var ul = el('ul', 'lp-atlas-l');
      x.others.forEach(function (o) { var li = el('li'); li.appendChild(link(o.l.href, o.l.title, 'lp-atlas-t')); if (o.l.course) li.appendChild(el('span', 'lp-atlas-m', o.l.course)); if (o.a) { var ap = el('p', 'lp-atlas-a'); ap.appendChild(el('span', 'lp-atlas-ak', 'Where it comes up: ')); ap.appendChild(tn(o.a)); li.appendChild(ap); } ul.appendChild(li); });
      row.appendChild(ul); s.appendChild(row);
    });
    s.appendChild(el('p', 'lp-atlas-note', T('Links found by matching words; not yet reviewed by Jos\u00e9.')));
    return s;
  }
  function setAtlas(on) {
    atlasOn = on === true;
    panels.forEach(function (p) { var nx = p.b.nextElementSibling; if (!atlasOn && nx && nx.classList.contains('lp-atlas')) nx.remove(); else if (atlasOn) atlasFor(p); });
    return atlasOn;
  }

  /* ---------- router ---------- */
  var RX = /^(today|practice|journal|context|about|reflect-new|decide-[a-z0-9-]+|case-[a-z0-9-]+|field-[a-z0-9-]+)$/;
  function handles(h) { return RX.test(h) && (CONFIG.aboutPublic || h !== 'about'); }
  function navKey(h) { return /^(today)$/.test(h) ? 'today' : /^(journal|reflect-new|context)$/.test(h) ? 'journal' : h === 'about' ? 'about' : 'practice'; }
  var lastRoom = null;
  /* ---------- I02: the consent store in this browser (key standup.v1.context) and the page "What the Lens may use" ---------- */
  function loadCtx() { try { var raw = localStorage.getItem(CKEY); return raw ? cclean(JSON.parse(raw)) : cfresh(); } catch (e) { return cfresh(); } }
  var CS = loadCtx();
  function saveCtx(cs) { CS = cs; try { if (Object.keys(cs.items).length) localStorage.setItem(CKEY, JSON.stringify(cs)); else localStorage.removeItem(CKEY); return true; } catch (e) { return false; } }
  function purgeRec(id) {   // delete for good: out of the records and out of Recently deleted
    var had = ST.records.some(function (x) { return x.id === id; }) || ST.trash.some(function (x) { return x.id === id; });
    ST.records = ST.records.filter(function (x) { return x.id !== id; }); ST.trash = ST.trash.filter(function (x) { return x.id !== id; }); persist(); return had;
  }
  var CTX = contextStore({ st: function () { return ST; }, cs: function () { return CS; }, save: saveCtx, removeRecord: purgeRec, clearGoal: function () { ST.prefs.focus = ''; persist(); }, now: nowISO });
  window.addEventListener('storage', function (e) { if (e.key !== CKEY) return; CS = loadCtx(); if (cur === '#context') show(cur); });
  var CTX_WORD = { goal: 'Goal', decision: 'Decision', journal: 'Journal entry', evidence: 'Evidence', principle: 'Principle' };
  var ORIGIN_WORD = { student: 'Your own words', 'self-report': 'Your own account of what happened', 'accepted-suggestion': 'A suggestion you accepted' };
  function pageContext() {
    frame('Journal', 'What the Lens may use', 'The Lens can use a record of yours only if you include it here. By default nothing is included.', { docTitle: 'What the Lens may use', col1: true });
    var items = CTX.list(), on = items.filter(function (x) { return x.included; }).length;
    var s = part('lp-context', null, null);
    var sum = el('p', 'lp-meta', on ? on + ' of ' + items.length + ' included. Each inclusion ends after ' + CDAYS + ' days unless you include it again.' : 'Nothing is included. The Lens uses only the lessons.'); sum.setAttribute('role', 'status'); s.appendChild(sum);
    s.appendChild(el('p', 'lp-hint lp-ctx-safe', 'Nothing on this page leaves this browser, and no AI reads it now. Include only marks what the Lens may use.'));
    if (!items.length) { s.appendChild(el('p', null, 'You have no records yet. Decisions, practice, experiments, reflections, principles you keep and your focus on Today will be listed here.')); s.appendChild(link('#journal', 'Back to Journal', 'lp-link')); return; }
    var top = el('div', 'lp-actions');
    var rv = button('Revoke all', 'btn ghost', function () { CTX.revokeAll(); show(cur); toast('Nothing is included now.'); var h = rootEl.querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); } });
    if (!on) { rv.disabled = true; rv.setAttribute('aria-disabled', 'true'); }
    top.appendChild(rv); top.appendChild(link('#journal', 'Back to Journal', 'lp-link')); s.appendChild(top);
    var ul = el('ul', 'lp-list lp-ctx');
    items.forEach(function (x) {
      var li = el('li'); li.setAttribute('data-id', x.id); var hid = 'ctx-' + x.id;
      var hd = el('span', 'lp-kind', CTX_WORD[x.kind]); hd.id = hid; li.appendChild(hd);
      if (x.included) li.classList.add('lp-on');
      li.appendChild(el('span', 'lp-state' + (x.included ? ' on' : ''), x.included ? '✓ Included until ' + niceDate(x.expiresAt) : (x.expiresAt && x.expiresAt <= new Date().toISOString() ? 'Inclusion ended on ' + niceDate(x.expiresAt) : 'Not included')));
      li.appendChild(el('span', 'lp-meta', (x.date ? niceDate(x.date) + ' · ' : '') + ORIGIN_WORD[x.origin] + (x.edited ? ' · The Lens gets your edited copy' : '')));
      li.appendChild(el('span', 'lp-excerpt', x.excerpt || 'Untitled'));
      var row = el('div', 'lp-actions lp-small'), name = ' ' + (x.excerpt || CTX_WORD[x.kind]).slice(0, 60);
      var tg = button(x.included ? 'Exclude' : 'Include', 'btn' + (x.included ? ' ghost' : ''), function () { if (x.included) CTX.exclude(x.id); else CTX.include(x.id); show(cur); var b = rootEl.querySelector('[data-id="' + x.id + '"] button'); if (b) b.focus(); });
      tg.setAttribute('aria-pressed', x.included ? 'true' : 'false'); tg.setAttribute('aria-label', (x.included ? 'Exclude' : 'Include') + name); row.appendChild(tg);
      var eb = button('Edit', 'lp-link', function () {
        if (li.querySelector('textarea')) return;
        var w = el('div', 'lp-field'), lb = el('label', null, 'The words the Lens would get (your record itself stays as it is)'), ta = el('textarea'); ta.id = 'cx-' + x.id; lb.setAttribute('for', ta.id); ta.rows = 4; ta.maxLength = MAXS; ta.value = x.text;
        w.appendChild(lb); w.appendChild(ta);
        var a = el('div', 'lp-actions lp-small');
        a.appendChild(button('Save this copy', 'btn', function () { CTX.edit(x.id, { text: ta.value }); show(cur); toast('Saved. The Lens would get your edited copy.'); }));
        if (x.edited) a.appendChild(button('Use the record’s own words', 'lp-link', function () { CTX.edit(x.id, { text: '' }); show(cur); }));
        a.appendChild(button('Cancel', 'lp-link', function () { show(cur); }));
        w.appendChild(a); li.appendChild(w); ta.focus();
      }); eb.setAttribute('aria-label', 'Edit what the Lens would get:' + name); row.appendChild(eb);
      var armed = false, db = button('Delete', 'lp-link lp-danger', function () {
        if (!armed) { armed = true; db.textContent = 'Press again to delete it for good'; return; }
        CTX['delete'](x.id); show(cur); toast(x.id === GOAL_ID ? 'Your focus was cleared.' : 'Deleted for good. It is gone from this browser and from new backups.');
        var h = rootEl.querySelector('h1'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
      }); db.setAttribute('aria-label', 'Delete for good:' + name); row.appendChild(db);
      li.appendChild(row); ul.appendChild(li);
    });
    s.appendChild(ul);
  }

  function show(hash) {
    var h = hash.charAt(0) === '#' ? hash.slice(1) : hash; cur = '#' + h;
    sec = document.querySelector('[data-view="loop"]'); rootEl = $('loop-root'); if (!rootEl) return;
    applyTheme(); sec.classList.toggle('lp-aboutmode', h === 'about'); document.body.classList.add('su-loopview'); document.body.classList.remove('lp-print-p'); document.body.classList.remove('lp-print-card'); themeToggle(); navHint(); footLink();
    var before = ST.records.length; ST.records = ST.records.filter(function (r) { return !((r.type === 'decision' || r.type === 'experiment') && r.v === 1 && r.state === FIRST[r.type] && cur !== hrefFor(r)); }); if (ST.records.length !== before) persist();   // untouched blank drafts are not kept
    var moved = lastRoom !== h; lastRoom = h;
    if (CONFIG.bundle === true) loadBundle();   // v7: once per page load, the first time a school room is shown (lesson pages never ask for it)
    room(h); navDue();
    /* v5: a 150 ms crossfade from the page colour when you move between rooms (CSS plays it only when motion is allowed; a redraw in the same room does not replay it) */
    if (moved && rootEl) { rootEl.classList.remove('lp-room'); void rootEl.offsetWidth; rootEl.classList.add('lp-room'); }
  }
  function room(h) {
    if (h === 'today') return pageToday();
    if (h === 'practice') return pagePractice();
    if (h === 'journal') return pageJournal();
    if (h === 'context') return pageContext();
    if (h === 'about') return pageAbout();
    if (h === 'reflect-new') return pageReflect();
    if (h === 'decide-new') { var r = create('decision', '', null, {}); return location.replace('#decide-' + r.id); }
    if (h.indexOf('decide-from-') === 0) { var src = sourceFromHash(h, 'decide-from-'); if (!src) return location.replace('#decide-new'); clear(rootEl); rootEl.appendChild(el('p', 'lp-hint', 'Opening the Decision Room\u2026')); return newWithSource('decision', src, function (s) { var r2 = create('decision', '', s, {}); location.replace('#decide-' + r2.id); }); }
    if (h.indexOf('decide-') === 0) return pageDecision(h.slice(7));
    if (h.indexOf('case-') === 0) return caseRoute(h.slice(5));
    if (h === 'field-new') { var f = create('experiment', '', null, {}); return location.replace('#field-' + f.id); }
    if (h.indexOf('field-from-') === 0) {
      var rest = h.slice(11);
      if (/^lesson-/.test(rest)) return newWithSource('experiment', '#' + rest, function (s) { var f2 = create('experiment', '', s, {}); location.replace('#field-' + f2.id); });
      var o = find(rest); if (!o) return location.replace('#field-new');
      var pf = prefillFrom(o), data = pf.data;   // R03 safer: never the learner's own words as the suggested step; the sheet offers reviewed templates instead
      if (pf.refused) practiceRefused = pf.refused;
      if (o.type === 'case' && sceneOf(o) !== 'stuck-colleague') {   // v7: a bundle scene has no built-in follow-up, so the question is a neutral one and the action is the student's to write
        clear(rootEl); rootEl.appendChild(el('p', 'lp-hint', 'Opening the Field Studio\u2026'));
        return loadBundle().then(function () { return sceneLessons(CASES[sceneOf(o)]); }).then(function (ls) { var q = 'What happens if I try this in a real situation?'; var f4 = create('experiment', q, o.source || (ls[0] ? { href: ls[0].h, title: ls[0].t, course: ls[0].c } : null), { fromId: o.id, question: q }); location.replace('#field-' + f4.id); });
      }
      var f3 = create('experiment', data.question || '', o.source || (o.type === 'case' ? { href: CASE.related[0].h, title: CASE.related[0].t, course: CASE.related[0].c } : null), data);
      return location.replace('#field-' + f3.id);
    }
    if (h.indexOf('field-tpl-') === 0) { var tq = PRACTICE_TEMPLATES.filter(function (x) { return x.id === h.slice(10); })[0]; if (!tq || !templateShown(tq)) return location.replace('#field-new'); var f5 = create('experiment', '', null, { action: tq.step }); return location.replace('#field-' + f5.id); }   // only a reviewed template can fill the step
    if (h.indexOf('field-') === 0) return pageField(h.slice(6));
  }
  /* v7: #case-<scene> starts that scene; #case-<scene>-<record id> reopens a saved practice. An exact scene id wins; then a record that exists (or a known scene
     with a missing record: "This practice is not here"); anything else is an unknown scene, which waits for the bundle and then says it is not available.
     The legacy #case-stuck-colleague and #case-stuck-colleague-<id> links keep their meaning (no bundle scene may start with "stuck-colleague"). */
  function caseRoute(rest) {
    if (CASES[rest]) return pageCase(rest, null);
    var m = /^(.+)-([a-z0-9]+)$/.exec(rest);
    if (m && (CASES[m[1]] || find(m[2]))) return pageCase(m[1], m[2]);
    return pageCase(rest, null);
  }
  function leave() { if (saveTimer) persist(); var tst = $('lp-undo'); if (tst) tst.classList.remove('on'); cur = null;   // an Undo must not outlive the room it belongs to
   lastRoom = null; document.body.classList.remove('su-loopview'); navDue(); }
  navHint(); footLink(); themeToggle(); navDue();   // the same header (hint, menu, due dot) and one-row footer on lesson pages as in the school
  window.SULoop = { key: LKEY, ctxKey: CKEY, cleanCtx: cclean, handles: handles, show: show, leave: leave, navKey: navKey, applyPanel: applyPanel, setAtlas: setAtlas, scenes: function () { return loadBundle().then(function () { return SCENES.slice(); }); }, clean: clean, reload: function () { ST = loadStore(); }, core: Core };
})();
