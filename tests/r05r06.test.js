/* R05 (Operating Manual) and R06 (Book of Evidence): the strict cleaner and the share filter. Run: node tests/r05r06.test.js */
'use strict';
var assert = require('assert');
var C = require('../site/living.js');
var n = 0; function t(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

function rec(id, type, state, data, extra) { var r = { id: id, type: type, state: state, created: '2026-12-01T10:00:00.000Z', updated: '2026-12-01T10:00:00.000Z', v: 1, title: 'T ' + id, source: null, data: data || {}, history: [] }; Object.keys(extra || {}).forEach(function (k) { r[k] = extra[k]; }); return r; }
function store(records, extra) { var s = { schema: 1, epoch: 'abc123', prefs: {}, records: records, trash: [], notToday: {} }; Object.keys(extra || {}).forEach(function (k) { s[k] = extra[k]; }); return s; }

t('old export (no private, versions or privW) still imports', function () {
  var c = C.clean(store([rec('aaaaaa1', 'reflection', 'saved', { text: 'hello' })]));
  assert.ok(c); assert.strictEqual(c.records.length, 1); assert.deepStrictEqual(c.privW, []);
  assert.strictEqual(c.records[0].private, undefined); assert.strictEqual(c.records[0].versions, undefined);
});
t('private flag kept only when exactly true', function () {
  var c = C.clean(store([rec('aaaaaa1', 'reflection', 'saved', { text: 'a' }, { private: true }), rec('aaaaaa2', 'reflection', 'saved', { text: 'b' }, { private: 'yes' })]));
  assert.strictEqual(c.records[0].private, true); assert.strictEqual(c.records[1].private, undefined);
});
t('principle versions cleaned: objects with text only, capped at 20, unknown fields dropped', function () {
  var vs = []; for (var i = 0; i < 25; i++) vs.push({ text: 'v' + i, at: '2026-12-0' + (i % 9 + 1), evil: '<x>' });
  vs.push('junk'); vs.push({ text: '' }); vs.push({ at: 'x' });
  var c = C.clean(store([rec('pppppp1', 'principle', 'revised', { text: 'now' }, { versions: vs })]));
  var v = c.records[0].versions; assert.ok(v.length <= 20); v.forEach(function (x) { assert.deepStrictEqual(Object.keys(x).sort(), ['at', 'text']); assert.ok(x.text); });
});
t('versions dropped on non-principle records', function () {
  var c = C.clean(store([rec('aaaaaa1', 'reflection', 'saved', { text: 'a' }, { versions: [{ text: 'x', at: '' }] })]));
  assert.strictEqual(c.records[0].versions, undefined);
});
t('privW: strings matching the key pattern, deduped; others dropped', function () {
  var c = C.clean(store([], { privW: ['ex-l1', 'ex-l1', 'ws-a.b', 42, '<script>', '', null] }));
  assert.deepStrictEqual(c.privW, ['ex-l1', 'ws-a.b']);
});
t('unknown top-level and record fields dropped', function () {
  var c = C.clean(store([rec('aaaaaa1', 'reflection', 'saved', { text: 'a', foo: 'b' }, { shared: true })], { evil: 1 }));
  assert.strictEqual(c.evil, undefined); assert.strictEqual(c.records[0].shared, undefined); assert.strictEqual(c.records[0].data.foo, undefined);
});
t('round trip: clean(clean(x)) is stable', function () {
  var s = store([rec('pppppp1', 'principle', 'revised', { text: 'b' }, { versions: [{ text: 'a', at: '2026-12-02T00:00:00.000Z' }], private: true })], { privW: ['ex-1'] });
  var a = C.clean(s), b = C.clean(JSON.parse(JSON.stringify(a))); b.epoch = a.epoch; assert.deepStrictEqual(b, a);
});

t('suggestions use the student\'s exact words and skip linked records', function () {
  var st = C.clean(store([
    rec('eeeeee1', 'experiment', 'reflected', { conclusion: '  Ask   before I step in.  ' }),
    rec('dddddd1', 'decision', 'reviewed', { learned: 'Sleep on big money calls.' }),
    rec('dddddd2', 'decision', 'reviewed', { learned: 'Short' }),
    rec('cccccc1', 'case', 'debriefed', { transfer: 'Listen first, then help.' }),
    rec('pppppp1', 'principle', 'rejected', { text: 'Listen first, then help.', fromId: 'cccccc1' })
  ]));
  var s = C.suggestPrinciples(st);
  assert.deepStrictEqual(s.map(function (x) { return x.fromId; }).sort(), ['dddddd1', 'eeeeee1']);
  assert.strictEqual(s.filter(function (x) { return x.fromId === 'eeeeee1'; })[0].text, 'Ask before I step in.');
});
t('manual text holds accepted principles only, with versions and origin', function () {
  var st = C.clean(store([
    rec('eeeeee1', 'experiment', 'reflected', { conclusion: 'x' }),
    rec('pppppp1', 'principle', 'revised', { text: 'New words', fromId: 'eeeeee1' }, { versions: [{ text: 'Old words', at: '2026-12-02T00:00:00.000Z' }] }),
    rec('pppppp2', 'principle', 'proposed', { text: 'A suggestion' }),
    rec('pppppp3', 'principle', 'rejected', { text: 'Rejected one' }),
    rec('pppppp4', 'principle', 'archived', { text: 'Archived one' })
  ]));
  var find = function (id) { return st.records.filter(function (r) { return r.id === id; })[0] || null; };
  var m = C.manualText(st, find, '');
  assert.ok(m.indexOf('New words') >= 0 && m.indexOf('Old words') >= 0 && m.indexOf('Origin: my experiment') >= 0);
  ['A suggestion', 'Rejected one', 'Archived one'].forEach(function (w) { assert.ok(m.indexOf(w) < 0, w); });
});

t('evidence: a reviewed decision with a prediction saved before the look-back is Checked', function () {
  var r = rec('dddddd1', 'decision', 'reviewed', { prediction: 'p', predAt: '2026-11-30T09:00:00.000Z', compare: 'diff' }, { history: [{ s: 'chosen', at: '2026-12-01T00:00:00.000Z' }, { s: 'reviewed', at: '2026-12-08T00:00:00.000Z' }] });
  assert.strictEqual(C.evidenceKind(C.cleanRecord(r)), 'checked');
});
t('evidence: no prediction, "too early", reflections, practice self-checks are Self-report', function () {
  var h = [{ s: 'chosen', at: '2026-12-01T00:00:00.000Z' }, { s: 'reviewed', at: '2026-12-08T00:00:00.000Z' }];
  assert.strictEqual(C.evidenceKind(C.cleanRecord(rec('dddddd1', 'decision', 'reviewed', { compare: 'as' }, { history: h }))), 'self');
  assert.strictEqual(C.evidenceKind(C.cleanRecord(rec('dddddd2', 'decision', 'reviewed', { prediction: 'p', compare: 'unknown' }, { history: h }))), 'self');
  assert.strictEqual(C.evidenceKind(C.cleanRecord(rec('aaaaaa1', 'reflection', 'saved', { text: 'a' }))), 'self');
  assert.strictEqual(C.evidenceKind(C.cleanRecord(rec('cccccc1', 'case', 'debriefed', { rubric: { clarity: '2' } }))), 'self');
});

t('evidence R2: prediction typed after the look-back is Self-report', function () {
  var h = [{ s: 'chosen', at: '2026-12-01T00:00:00.000Z' }, { s: 'reviewed', at: '2026-12-08T00:00:00.000Z' }];
  assert.strictEqual(C.evidenceKind(C.cleanRecord(rec('dddddd1', 'decision', 'reviewed', { prediction: 'p', predAt: '2026-12-08T00:05:00.000Z', compare: 'as' }, { history: h }))), 'self');
});
t('evidence R2: prediction changed after choosing (before the look-back) is Self-report', function () {
  var h = [{ s: 'chosen', at: '2026-12-01T00:00:00.000Z' }, { s: 'reviewed', at: '2026-12-08T00:00:00.000Z' }];
  assert.strictEqual(C.evidenceKind(C.cleanRecord(rec('dddddd1', 'decision', 'reviewed', { prediction: 'p', predAt: '2026-12-03T00:00:00.000Z', compare: 'as' }, { history: h }))), 'self');
});
t('evidence R2: prediction saved before choosing and not changed after is Checked; survives clean round trip', function () {
  var h = [{ s: 'chosen', at: '2026-12-01T00:00:00.000Z' }, { s: 'reviewed', at: '2026-12-08T00:00:00.000Z' }];
  var r = C.cleanRecord(rec('dddddd1', 'decision', 'reviewed', { prediction: 'p', predAt: '2026-11-30T23:59:00.000Z', compare: 'diff' }, { history: h }));
  assert.strictEqual(C.evidenceKind(r), 'checked'); assert.strictEqual(C.evidenceKind(C.cleanRecord(JSON.parse(JSON.stringify(r)))), 'checked');
});
t('evidence R3: reopen path (look-back, reopen, new prediction, choose again, look back again) is Self-report', function () {
  var h = [{ s: 'chosen', at: '2026-12-01T00:00:00.000Z' }, { s: 'reviewed', at: '2026-12-08T00:00:00.000Z' }, { s: 'reopened', at: '2026-12-08T01:00:00.000Z' }, { s: 'chosen', at: '2026-12-08T03:00:00.000Z' }, { s: 'reviewed', at: '2026-12-09T00:00:00.000Z' }];
  assert.strictEqual(C.evidenceKind(C.cleanRecord(rec('dddddd1', 'decision', 'reviewed', { prediction: 'p2', predAt: '2026-12-08T02:00:00.000Z', compare: 'as' }, { history: h }))), 'self');
});
t('evidence R3: reopen path with history order shuffled is still Self-report', function () {
  var h = [{ s: 'reviewed', at: '2026-12-09T00:00:00.000Z' }, { s: 'chosen', at: '2026-12-08T03:00:00.000Z' }, { s: 'reopened', at: '2026-12-08T01:00:00.000Z' }, { s: 'reviewed', at: '2026-12-08T00:00:00.000Z' }, { s: 'chosen', at: '2026-12-01T00:00:00.000Z' }];
  assert.strictEqual(C.evidenceKind(C.cleanRecord(rec('dddddd1', 'decision', 'reviewed', { prediction: 'p2', predAt: '2026-12-08T02:00:00.000Z', compare: 'diff' }, { history: h }))), 'self');
});
t('evidence R3: reopened without a new prediction keeps Checked (prediction predates the first choice, no earlier look-back)', function () {
  var h = [{ s: 'chosen', at: '2026-12-01T00:00:00.000Z' }, { s: 'reviewed', at: '2026-12-08T00:00:00.000Z' }, { s: 'reopened', at: '2026-12-08T01:00:00.000Z' }, { s: 'chosen', at: '2026-12-08T03:00:00.000Z' }, { s: 'reviewed', at: '2026-12-09T00:00:00.000Z' }];
  assert.strictEqual(C.evidenceKind(C.cleanRecord(rec('dddddd1', 'decision', 'reviewed', { prediction: 'p', predAt: '2026-11-30T09:00:00.000Z', compare: 'as' }, { history: h }))), 'checked');
});
t('evidence R3: a look-back at or before the prediction was saved is Self-report; deferred-only (never chosen) is Self-report', function () {
  var h1 = [{ s: 'reviewed', at: '2026-11-29T00:00:00.000Z' }, { s: 'chosen', at: '2026-12-01T00:00:00.000Z' }, { s: 'reviewed', at: '2026-12-08T00:00:00.000Z' }];
  assert.strictEqual(C.evidenceKind(C.cleanRecord(rec('dddddd1', 'decision', 'reviewed', { prediction: 'p', predAt: '2026-11-30T00:00:00.000Z', compare: 'as' }, { history: h1 }))), 'self');
  var h2 = [{ s: 'deferred', at: '2026-12-01T00:00:00.000Z' }, { s: 'reviewed', at: '2026-12-08T00:00:00.000Z' }];
  assert.strictEqual(C.evidenceKind(C.cleanRecord(rec('dddddd2', 'decision', 'reviewed', { prediction: 'p', predAt: '2026-11-30T00:00:00.000Z', compare: 'as' }, { history: h2 }))), 'self');
});
t('evidence R2: old record with a prediction but no predAt is Self-report; a malformed predAt is dropped', function () {
  var h = [{ s: 'chosen', at: '2026-12-01T00:00:00.000Z' }, { s: 'reviewed', at: '2026-12-08T00:00:00.000Z' }];
  assert.strictEqual(C.evidenceKind(C.cleanRecord(rec('dddddd1', 'decision', 'reviewed', { prediction: 'p', compare: 'diff' }, { history: h }))), 'self');
  var c = C.cleanRecord(rec('dddddd2', 'decision', 'reviewed', { prediction: 'p', predAt: 'yesterday', compare: 'diff' }, { history: h }));
  assert.strictEqual(c.data.predAt, undefined); assert.strictEqual(C.evidenceKind(c), 'self');
});
t('share label R2: a proposed principle is a Suggestion, not a Principle', function () {
  assert.strictEqual(C.shareKind(C.cleanRecord(rec('pppppp1', 'principle', 'proposed', { text: 'x' }))), 'Suggestion');
  assert.strictEqual(C.shareKind(C.cleanRecord(rec('pppppp2', 'principle', 'rejected', { text: 'x' }))), 'Suggestion (rejected)');
  assert.strictEqual(C.shareKind(C.cleanRecord(rec('pppppp3', 'principle', 'accepted', { text: 'x' }))), 'Principle');
  assert.strictEqual(C.shareKind(C.cleanRecord(rec('dddddd1', 'decision', 'draft', {}))), 'Decision');
});

t('share filter: only selected, never Private (records or lesson writing), counts what was left out', function () {
  var st = C.clean(store([
    rec('aaaaaa1', 'reflection', 'saved', { text: 'open' }),
    rec('aaaaaa2', 'reflection', 'saved', { text: 'secret' }, { private: true }),
    rec('aaaaaa3', 'reflection', 'saved', { text: 'not chosen' })
  ], { privW: ['ex-2'] }));
  var ws = [{ id: 'ex-1', title: 'L1', text: 'w1' }, { id: 'ex-2', title: 'L2', text: 'w2' }];
  var out = C.shareFilter(st, ['aaaaaa1', 'aaaaaa2', 'w:ex-1', 'w:ex-2'], ws);
  assert.deepStrictEqual(out.records.map(function (r) { return r.id; }), ['aaaaaa1']);
  assert.deepStrictEqual(out.writings.map(function (w) { return w.id; }), ['ex-1']);
  assert.strictEqual(out.privateLeftOut, 2);
  assert.strictEqual(JSON.stringify(out).indexOf('secret'), -1);
});
t('share filter: nothing selected gives nothing', function () {
  var st = C.clean(store([rec('aaaaaa1', 'reflection', 'saved', { text: 'open' })]));
  var out = C.shareFilter(st, [], []); assert.strictEqual(out.records.length + out.writings.length, 0);
});
console.log('# ' + n + ' tests passed');
