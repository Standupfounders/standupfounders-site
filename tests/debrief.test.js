/* R02 Case Theatre: the rubric debrief with the model off. Run: node tests/debrief.test.js
   The rubric below has the same shape as a scene's rubric ([id, label, descriptor]); it is test data, not scene content. */
'use strict';
var assert = require('assert'), fs = require('fs'), path = require('path');
var C = require('../site/living.js');
var n = 0; function t(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }
var SRC = fs.readFileSync(path.join(__dirname, '..', 'site', 'living.js'), 'utf8');
var CSS = fs.readFileSync(path.join(__dirname, '..', 'site', 'living.css'), 'utf8') + fs.readFileSync(path.join(__dirname, '..', 'site', 'styles.css'), 'utf8');
var RB = [['clarity', 'Clarity', 'test'], ['evidence', 'Evidence', 'test'], ['listening', 'Listening', 'test'], ['alternatives', 'Alternatives', 'test']];
function caseRec(attempts, rubric) { return { id: 'cccccc1', type: 'case', state: 'started', created: '2026-12-01T10:00:00.000Z', updated: '2026-12-01T10:00:00.000Z', v: 1, title: 'T', source: null, data: { scene: 'stuck-colleague', attempts: attempts, rubric: rubric || {} }, history: [] }; }
function store(records) { return { schema: 1, epoch: 'abc123', prefs: {}, records: records, trash: [], notToday: {} }; }

t('each attempt keeps its own self-check through the strict cleaner (load and import)', function () {
  var c = C.clean(store([caseRec([{ choice: 'a', rb: { clarity: '2', evidence: '0' } }, { choice: 'c', rb: { clarity: '1', listening: '2' } }])]));
  var at = c.records[0].data.attempts; assert.deepStrictEqual(at[0].rb, { clarity: '2', evidence: '0' }); assert.deepStrictEqual(at[1].rb, { clarity: '1', listening: '2' });
});
t('bad ratings and unknown criteria are dropped; a non-object self-check is dropped', function () {
  var c = C.clean(store([caseRec([{ choice: 'a', rb: { clarity: '3', evidence: 2, listening: '1', evil: '2', __proto__: { x: 1 } } }, { choice: 'b', rb: 'clearly' }])]));
  assert.deepStrictEqual(c.records[0].data.attempts[0].rb, { listening: '1' }); assert.strictEqual(c.records[0].data.attempts[1].rb, undefined);
});
t('old saves (record-level rubric, no per-attempt check) still load unchanged', function () {
  var c = C.clean(store([caseRec([{ choice: 'a' }], { clarity: '1' })]));
  assert.deepStrictEqual(c.records[0].data.rubric, { clarity: '1' }); assert.strictEqual(c.records[0].data.attempts[0].rb, undefined);
});
t('round trip (export then import): clean(clean(x)) is stable with per-attempt checks', function () {
  var a = C.clean(store([caseRec([{ choice: 'a', rb: { clarity: '2' } }, { choice: 'own', own: 'mine', rb: {} }])])), b = C.clean(JSON.parse(JSON.stringify(a))); b.epoch = a.epoch; assert.deepStrictEqual(b, a);
});
t('delete: a deleted practice leaves no self-check behind in the saved store', function () {
  var a = C.clean(store([caseRec([{ choice: 'a', rb: { clarity: '2' } }])])); a.records = a.records.filter(function (r) { return r.id !== 'cccccc1'; });
  assert.ok(JSON.stringify(C.clean(a)).indexOf('"rb"') < 0);
});
t('rateWord: the three fixed words, anything else "Not rated"', function () {
  assert.deepStrictEqual(['0', '1', '2', '', '3', undefined].map(C.rateWord), ['Not yet', 'Partly', 'Clearly', 'Not rated', 'Not rated', 'Not rated']);
});
t('altAttempt: latest earlier attempt with a different approach, else the latest other, else -1', function () {
  var A = [{ choice: 'a' }, { choice: 'c' }, { choice: 'a' }];
  assert.strictEqual(C.altAttempt(A, 2), 1); assert.strictEqual(C.altAttempt(A, 1), 2);
  assert.strictEqual(C.altAttempt([{ choice: 'b' }, { choice: 'b' }], 1), 0);
  assert.strictEqual(C.altAttempt([{ choice: 'own', own: 'x' }, { choice: 'own', own: 'y' }, { choice: 'own', own: 'x' }], 2), 1);
  assert.strictEqual(C.altAttempt([{ choice: 'a' }], 0), -1); assert.strictEqual(C.altAttempt([], 0), -1); assert.strictEqual(C.altAttempt(null, 0), -1);
});
t('compareAttempts: one row per criterion, in rubric order, with same / higher / lower / unrated', function () {
  var A = [{ choice: 'a', rb: { clarity: '2', evidence: '0', listening: '1' } }, { choice: 'c', rb: { clarity: '1', evidence: '2', listening: '1' } }];
  var rows = C.compareAttempts(RB, A, 1, 0);
  assert.deepStrictEqual(rows.map(function (x) { return x.id; }), ['clarity', 'evidence', 'listening', 'alternatives']);
  assert.deepStrictEqual(rows.map(function (x) { return x.change; }), ['lower', 'higher', 'same', 'unrated']);
  assert.strictEqual(rows[0].mineWord, 'Partly'); assert.strictEqual(rows[0].otherWord, 'Clearly'); assert.strictEqual(rows[3].mineWord, 'Not rated');
});
t('compareAttempts works with no ratings at all and with a shorter rubric (bundle scenes)', function () {
  assert.ok(C.compareAttempts(RB, [{ choice: 'a' }, { choice: 'b' }], 1, 0).every(function (x) { return x.change === 'unrated'; }));
  assert.strictEqual(C.compareAttempts(RB.slice(0, 2), [{ choice: 'a', rb: { clarity: '1' } }, { choice: 'b', rb: { clarity: '1' } }], 1, 0).length, 2);
  assert.deepStrictEqual(C.compareAttempts([], [], 0, 1), []);
});
t('the debrief needs no model: no fetch, Lens or adapter call in the Case Theatre code', function () {
  var body = SRC.slice(SRC.indexOf('function pageCase(sceneId, id)'), SRC.indexOf('/* ---------- Field Studio ---------- */'));
  assert.ok(body.length > 1000); assert.ok(!/fetch\(|XMLHttpRequest|Adapter|lens/i.test(body.replace(/loadBundle\(\)|sceneLessons\(sc\)/g, '')));
});
t('team-written criteria are labelled, with the fiction label, inside the debrief', function () {
  assert.ok(SRC.indexOf("'Fictional scene. These criteria were written by the Stand Up team for practice.'") > 0);
  assert.ok(/rb: \{\} \}\]\)\.slice\(-12\)/.test(SRC), 'a new attempt starts with an empty self-check');
  assert.ok(/'Compare with your other attempt'/.test(SRC));
});
t('the fiction label is never hidden on any screen size', function () {
  assert.ok(!/\.lp-fiction[^{]*\{[^}]*display\s*:\s*none/.test(CSS)); assert.ok(!/\.lp-rb-who[^{]*\{[^}]*display\s*:\s*none/.test(CSS)); assert.ok(!/\.lp-door-fic[^{]*\{[^}]*display\s*:\s*none/.test(CSS));
});
t('accessible: the ratings are labelled radio groups with 44 px targets; the comparison is announced', function () {
  assert.ok(/radios\(k\[1\] \+ ': ' \+ k\[2\], 'rb-' \+ k\[0\]/.test(SRC)); assert.ok(/\.lp-seg \.lp-opt span\{[^}]*min-height:44px/.test(CSS));
  assert.ok(/cmpW\.setAttribute\('aria-live', 'polite'\)/.test(SRC));
});
t('the Journal text export carries each attempt’s self-check, labelled as team criteria', function () {
  assert.ok(/Self-check \(criteria written by the Stand Up team\): /.test(SRC));
});
t('no accented teacher name was added by this change, and none is attributed', function () {
  var added = SRC.slice(SRC.indexOf('/* ---------- R03'), SRC.indexOf('  function ics(id, date, summary)'));
  assert.ok(!/Jos/.test(added));
});
console.log('# ' + n + ' tests passed');
