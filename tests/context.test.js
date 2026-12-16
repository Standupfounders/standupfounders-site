/* I02 Context consent (M3-PLAN 4.2 ContextStore, tests I02-T1..T6). Local only; nothing calls a model. Run: node tests/context.test.js */
'use strict';
var assert = require('assert');
var fs = require('fs'), path = require('path');
var C = require('../site/living.js');
var n = 0; function t(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

var NOW = '2026-12-16T10:00:00.000Z';
function rec(id, type, state, data, extra) { var r = { id: id, type: type, state: state, created: '2026-12-01T10:00:00.000Z', updated: '2026-12-02T10:00:00.000Z', v: 2, title: 'T ' + id, source: null, data: data || {}, history: [] }; Object.keys(extra || {}).forEach(function (k) { r[k] = extra[k]; }); return r; }
/* a stand-in for the browser: the loop store, the consent store and a backup made the way exportProgress makes one */
function world(records, focus) {
  var w = { now: NOW };
  w.st = C.clean({ schema: 1, epoch: 'abc123', prefs: { focus: focus || '' }, records: records, trash: [], notToday: {} });
  w.cs = C.cfresh();
  w.saves = 0;
  w.store = C.contextStore({
    st: function () { return w.st; }, cs: function () { return w.cs; }, save: function (cs) { w.cs = cs; w.saves++; },
    removeRecord: function (id) { var had = w.st.records.some(function (x) { return x.id === id; }); w.st.records = w.st.records.filter(function (x) { return x.id !== id; }); w.st.trash = w.st.trash.filter(function (x) { return x.id !== id; }); return had; },
    clearGoal: function () { w.st.prefs.focus = ''; }, now: function () { return w.now; }
  });
  w.backup = function () { var d = {}; d[C.LKEY] = JSON.parse(JSON.stringify(w.st)); if (Object.keys(w.cs.items).length) d[C.CKEY] = JSON.parse(JSON.stringify(w.cs)); return JSON.stringify({ app: 'Stand Up Founders', data: d }); };
  return w;
}
function sample() {
  return world([
    rec('jjjjjj1', 'reflection', 'saved', { text: 'I froze when the buyer asked for a discount.' }),
    rec('dddddd1', 'decision', 'chosen', { question: 'Hire a part-time helper?', prediction: 'Orders go up.' }),
    rec('dddddd2', 'decision', 'reviewed', { question: 'Raise prices?', prediction: 'Few leave.', compare: 'as', actual: 'Two customers left.' }),
    rec('eeeeee1', 'experiment', 'observed', { question: 'Ask before I step in?', happened: 'She had already tried two things.' }),
    rec('pppppp1', 'principle', 'accepted', { text: 'Ask first, then help.', fromId: 'eeeeee1' }),
    rec('pppppp2', 'principle', 'accepted', { text: 'Test small before big.' }),
    rec('pppppp3', 'principle', 'proposed', { text: 'A suggestion not yet accepted.', fromId: 'dddddd1' })
  ], 'delegating a project');
}

/* I02-T1 */
t('T1 default: every record listed, nothing included, forRequest is empty', function () {
  var w = sample(), L = w.store.list();
  assert.strictEqual(L.length, 7);   // goal + 6 visible records (the proposed principle is a Suggestion, not the student's yet)
  L.forEach(function (x) { assert.strictEqual(x.included, false); });
  assert.deepStrictEqual(w.store.forRequest('clarify'), []);
  assert.strictEqual(w.saves, 0, 'listing writes nothing');
});
t('T1 a fresh browser with no records: list and forRequest are empty', function () {
  var w = world([]); assert.deepStrictEqual(w.store.list(), []); assert.deepStrictEqual(w.store.forRequest('x'), []);
});

/* I02-T2 */
t('T2 inspect: each item has kind and origin; origins come from the record type, state and links', function () {
  var w = sample(), by = {}; w.store.list().forEach(function (x) { by[x.id] = x; });
  assert.deepStrictEqual([by['goal-focus'].kind, by['goal-focus'].origin], ['goal', 'student']);
  assert.deepStrictEqual([by.jjjjjj1.kind, by.jjjjjj1.origin], ['journal', 'student']);
  assert.deepStrictEqual([by.dddddd1.kind, by.dddddd1.origin], ['decision', 'student']);
  assert.deepStrictEqual([by.dddddd2.kind, by.dddddd2.origin], ['decision', 'self-report']);
  assert.deepStrictEqual([by.eeeeee1.kind, by.eeeeee1.origin], ['evidence', 'self-report']);
  assert.deepStrictEqual([by.pppppp1.kind, by.pppppp1.origin], ['principle', 'accepted-suggestion']);
  assert.deepStrictEqual([by.pppppp2.kind, by.pppppp2.origin], ['principle', 'student']);
  assert.strictEqual(by.pppppp3, undefined);
  assert.ok(by.jjjjjj1.excerpt.indexOf('I froze') >= 0 || by.jjjjjj1.excerpt.indexOf('T jjjjjj1') === 0);
});
t('T2 every item the request gets is listed with its origin', function () {
  var w = sample(); w.store.include('pppppp1'); w.store.include('dddddd2'); w.store.include('goal-focus');
  var R = w.store.forRequest('clarify'), ids = R.map(function (x) { return x.id; }).sort();
  assert.deepStrictEqual(ids, ['dddddd2', 'goal-focus', 'pppppp1']);
  R.forEach(function (x) { assert.ok(['student', 'self-report', 'accepted-suggestion'].indexOf(x.origin) >= 0); assert.ok(x.expiresAt > NOW); assert.ok(x.text); });
});
t('include of an unknown id or of a Suggestion does nothing', function () {
  var w = sample(); assert.strictEqual(w.store.include('zzzzzz9'), null); assert.strictEqual(w.store.include('pppppp3'), null); assert.deepStrictEqual(w.store.forRequest(), []);
});

/* I02-T3 */
t('T3 exclude: an excluded item is absent from the next request', function () {
  var w = sample(); w.store.include('jjjjjj1'); w.store.include('dddddd1');
  assert.strictEqual(w.store.forRequest().length, 2);
  w.store.exclude('jjjjjj1');
  assert.deepStrictEqual(w.store.forRequest().map(function (x) { return x.id; }), ['dddddd1']);
});
t('T3 edit: the consent copy is what the next request gets; the record itself is unchanged; clearing it goes back', function () {
  var w = sample(); w.store.include('jjjjjj1');
  w.store.edit('jjjjjj1', { text: 'I hesitated on price.' });
  assert.strictEqual(w.store.forRequest()[0].text, 'I hesitated on price.');
  assert.strictEqual(w.st.records.filter(function (r) { return r.id === 'jjjjjj1'; })[0].data.text, 'I froze when the buyer asked for a discount.');
  assert.strictEqual(w.store.list().filter(function (x) { return x.id === 'jjjjjj1'; })[0].edited, true);
  w.store.edit('jjjjjj1', { text: '' });
  assert.ok(w.store.forRequest()[0].text.indexOf('I froze') >= 0);
  assert.strictEqual(w.store.edit('jjjjjj1', { text: 42 }), null);
});
t('T3 expiry: an inclusion ends after CDAYS days', function () {
  var w = sample(); w.store.include('dddddd1'); assert.strictEqual(w.store.forRequest().length, 1);
  w.now = new Date(Date.parse(NOW) + (C.CDAYS * 86400000) + 1000).toISOString();
  assert.strictEqual(w.store.forRequest().length, 0);
});

/* I02-T4 */
t('T4 revoke all: the next request has 0 items, and the list shows nothing included', function () {
  var w = sample(); w.store.list().forEach(function (x) { w.store.include(x.id); });
  assert.strictEqual(w.store.forRequest().length, 7);
  w.store.revokeAll();
  assert.strictEqual(w.store.forRequest().length, 0);
  w.store.list().forEach(function (x) { assert.strictEqual(x.included, false); });
});

/* I02-T5 */
t('T5 delete: record, consent entry and backup copy all gone', function () {
  var w = sample(); w.store.include('jjjjjj1'); w.store.edit('jjjjjj1', { text: 'secret copy' });
  assert.ok(w.backup().indexOf('I froze') >= 0 && w.backup().indexOf('secret copy') >= 0);
  assert.strictEqual(w.store['delete']('jjjjjj1'), true);
  assert.ok(!w.store.list().some(function (x) { return x.id === 'jjjjjj1'; }));
  assert.ok(!w.store.forRequest().some(function (x) { return x.id === 'jjjjjj1'; }));
  assert.strictEqual(w.cs.items.jjjjjj1, undefined);
  var b = w.backup(); assert.strictEqual(b.indexOf('I froze'), -1); assert.strictEqual(b.indexOf('secret copy'), -1); assert.strictEqual(b.indexOf('jjjjjj1'), -1);
});
t('T5 deleting a decision also takes it out of Recently deleted', function () {
  var w = sample(); w.st.trash.push(w.st.records.filter(function (r) { return r.id === 'dddddd1'; })[0]); w.st.records = w.st.records.filter(function (r) { return r.id !== 'dddddd1'; });
  w.store.include('dddddd2'); w.store['delete']('dddddd1');
  var b = JSON.parse(w.backup()).data[C.LKEY];
  assert.ok(!b.records.concat(b.trash).some(function (r) { return r.id === 'dddddd1'; }));
  assert.strictEqual(w.backup().indexOf('Hire a part-time helper'), -1);   // another record may still link to the id (fromId), never to its words
});
t('T5 deleting the goal clears the focus', function () {
  var w = sample(); w.store.include('goal-focus'); w.store['delete']('goal-focus');
  assert.strictEqual(w.st.prefs.focus, ''); assert.ok(!w.store.list().some(function (x) { return x.kind === 'goal'; })); assert.strictEqual(w.backup().indexOf('delegating'), -1);
});
t('a record moved to Recently deleted by the Journal is no longer listed or sent', function () {
  var w = sample(); w.store.include('dddddd1'); w.st.records = w.st.records.filter(function (r) { return r.id !== 'dddddd1'; });
  assert.strictEqual(w.store.forRequest().length, 0);
});

/* consent state: its own key, strict cleaner, import never includes */
t('consent store: own key, strict cleaner drops unknown ids and fields; import brings everything back not included', function () {
  assert.strictEqual(C.CKEY, 'standup.v1.context'); assert.notStrictEqual(C.CKEY, C.LKEY);
  var raw = { schema: 1, items: { jjjjjj1: { included: true, expiresAt: '2027-01-01T00:00:00.000Z', updatedAt: NOW, text: 'copy', evil: 1 }, '<x>': { included: true }, 'goal-focus': { included: 'yes' } }, extra: 1 };
  var c = C.cclean(raw); assert.deepStrictEqual(Object.keys(c.items).sort(), ['goal-focus', 'jjjjjj1']);
  assert.strictEqual(c.items.jjjjjj1.included, true); assert.strictEqual(c.items.jjjjjj1.evil, undefined); assert.strictEqual(c.items['goal-focus'].included, false); assert.strictEqual(c.extra, undefined);
  var imp = C.cclean(raw, true); assert.strictEqual(imp.items.jjjjjj1.included, false); assert.strictEqual(imp.items.jjjjjj1.text, 'copy');
  assert.deepStrictEqual(C.cclean(null), C.cfresh()); assert.deepStrictEqual(C.cclean({ schema: 2, items: {} }), C.cfresh());
});
t('export, import and delete-all in courses.js all name the consent key', function () {
  var src = fs.readFileSync(path.join(__dirname, '..', 'site', 'courses.js'), 'utf8');
  assert.ok(/var CKEY = 'standup\.v1\.context'/.test(src));
  assert.ok(/\[KEY, EKEY, PKEY, LKEY, CKEY\]\.forEach\(function \(k\) \{ try \{ var v = localStorage\.getItem\(k\)/.test(src), 'export');
  assert.ok(/SULoop\.cleanCtx\(cxd, true\)/.test(src), 'import goes through the cleaner with included dropped');
  assert.ok(/LKEY \+ '\.unreadable', CKEY\]\.forEach\(function \(k\) \{ localStorage\.removeItem\(k\)/.test(src), 'delete all');
});

/* I02-T6 */
var SENS = ['I think I am depressed and cannot sleep.', 'My diabetes is getting worse.', 'We are close to bankruptcy and I owe money.', 'As a gay immigrant I worry about this.', 'I was arrested last year.', 'My pregnancy changes my plans.'];
t('T6 no trait inference: words in a record never change its kind, origin or fields', function () {
  var plain = world([rec('jjjjjj1', 'reflection', 'saved', { text: 'A quiet day at the market.' })]).store.list()[0];
  SENS.forEach(function (s) {
    var x = world([rec('jjjjjj1', 'reflection', 'saved', { text: s })]).store.list()[0];
    assert.deepStrictEqual(Object.keys(x).sort(), Object.keys(plain).sort());
    assert.strictEqual(x.kind, plain.kind); assert.strictEqual(x.origin, plain.origin); assert.strictEqual(x.included, false);
    ['label', 'labels', 'trait', 'traits', 'sensitive', 'tags', 'category', 'mood', 'risk'].forEach(function (k) { assert.ok(!(k in x), k); });
  });
});
t('T6 no trait inference: forRequest items carry only the contract fields', function () {
  var w = world([rec('jjjjjj1', 'reflection', 'saved', { text: SENS[0] })]); w.store.include('jjjjjj1');
  assert.deepStrictEqual(Object.keys(w.store.forRequest()[0]).sort(), ['expiresAt', 'id', 'included', 'kind', 'origin', 'recordId', 'text', 'updatedAt']);
});
t('T6 no keyword classification in the context code: no regex or word list is run over record text', function () {
  var src = fs.readFileSync(path.join(__dirname, '..', 'site', 'living.js'), 'utf8');
  var a = src.indexOf('I02 Context consent'), b = src.indexOf('var Core = {'); assert.ok(a > 0 && b > a);
  var core = src.slice(a, b);
  ['ctxOrigin', 'ctxVisible', 'ctxText', 'contextStore'].forEach(function (f) { assert.ok(core.indexOf('function ' + f) >= 0, f); });
  assert.ok(!/\.(test|match|search)\(\s*(r\.data|r\.title|t\b|x\.text|text)/.test(core), 'no pattern run over record text');
  assert.ok(!/indexOf\(\s*'(depress|health|sick|money|debt|gay|religio|pregnan|arrest)/i.test(core), 'no sensitive word list');
});
t('nothing in the context code calls the network or a model', function () {
  var src = fs.readFileSync(path.join(__dirname, '..', 'site', 'living.js'), 'utf8');
  var a = src.indexOf('I02 Context consent'), b = src.indexOf('var Core = {'), core = src.slice(a, b);
  var a2 = src.indexOf('I02: the consent store in this browser'), b2 = src.indexOf('  function show(hash) {'), page = src.slice(a2, b2);
  [core, page].forEach(function (s) { assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|getJSON\(|getBytes\(/.test(s)); });
});

/* Reid I02 round 2: M1 inspect after expiry, M2 no inclusion without an end date */
t('M1 expiry: include, move the clock 31 days, list() shows not included and forRequest returns 0', function () {
  var w = sample(); w.store.include('jjjjjj1');
  var x = w.store.list().filter(function (y) { return y.id === 'jjjjjj1'; })[0];
  assert.strictEqual(x.included, true); assert.strictEqual(w.store.forRequest().length, 1);
  w.now = new Date(Date.parse(NOW) + 31 * 86400000).toISOString();
  x = w.store.list().filter(function (y) { return y.id === 'jjjjjj1'; })[0];
  assert.strictEqual(x.included, false, 'inspect shows the inclusion has ended');
  assert.ok(x.expiresAt && x.expiresAt < w.now, 'the past end date is kept so the page can say when it ended');
  assert.strictEqual(w.store.list().filter(function (y) { return y.included; }).length, 0);
  assert.strictEqual(w.store.forRequest().length, 0);
});
t('M1 expiry: 29 days later the inclusion still holds in list() and forRequest', function () {
  var w = sample(); w.store.include('jjjjjj1'); w.now = new Date(Date.parse(NOW) + 29 * 86400000).toISOString();
  assert.strictEqual(w.store.list().filter(function (y) { return y.included; }).length, 1); assert.strictEqual(w.store.forRequest().length, 1);
});
t('M2 no end date: a stored inclusion with a missing or invalid expiresAt is not included and never sent', function () {
  ['bogus', '', undefined, 12345].forEach(function (bad) {
    var w = sample(), raw = { schema: 1, items: { jjjjjj1: { included: true, updatedAt: NOW } } };
    if (bad !== undefined) raw.items.jjjjjj1.expiresAt = bad;
    w.cs = C.cclean(raw);
    assert.strictEqual(w.cs.items.jjjjjj1.included, false, 'cclean drops it: ' + bad);
    assert.strictEqual(w.store.forRequest().length, 0); assert.strictEqual(w.store.list().filter(function (y) { return y.included; }).length, 0);
    w.cs = { schema: 1, items: { jjjjjj1: { included: true, expiresAt: bad === undefined ? '' : bad, updatedAt: NOW } } };   // even if the cleaner were skipped
    assert.strictEqual(w.store.forRequest().length, 0, 'forRequest requires an end date: ' + bad);
    assert.strictEqual(w.store.list().filter(function (y) { return y.included; }).length, 0);
  });
});
t('M2 a valid future end date survives the cleaner', function () {
  var c = C.cclean({ schema: 1, items: { jjjjjj1: { included: true, expiresAt: '2027-01-15T10:00:00.000Z', updatedAt: NOW } } });
  assert.strictEqual(c.items.jjjjjj1.included, true);
});
t('page: state tag, inclusion-ended wording and the set-apart safety line are in the context page code', function () {
  var src = fs.readFileSync(path.join(__dirname, '..', 'site', 'living.js'), 'utf8');
  var a2 = src.indexOf('function pageContext()'), b2 = src.indexOf('  function show(hash) {'), page = src.slice(a2, b2);
  assert.ok(page.indexOf("'lp-state'") >= 0 && page.indexOf('Inclusion ended on ') >= 0 && page.indexOf('lp-ctx-safe') >= 0);
  assert.ok(page.indexOf("' · Included until '") < 0, 'state is no longer hidden in the meta line');
  var css = fs.readFileSync(path.join(__dirname, '..', 'site', 'living.css'), 'utf8');
  assert.ok(css.indexOf('.lp-context .btn:disabled') >= 0 && css.indexOf('.lp-ctx li.lp-on') >= 0 && css.indexOf('min-width:44px') >= 0);
});

t('M3 an excluded item with a future end date (e.g. after an import) reads "Not included", never "Inclusion ended on" a future date', function () {
  var src = fs.readFileSync(path.join(__dirname, "..", "site/living.js"), 'utf8');
  assert.ok(src.indexOf("(x.expiresAt && x.expiresAt <= new Date().toISOString() ? 'Inclusion ended on '") > 0);
  assert.ok(src.indexOf("(x.expiresAt ? 'Inclusion ended on '") < 0);
});

console.log('1..' + n + '\n# ' + n + ' passed');
