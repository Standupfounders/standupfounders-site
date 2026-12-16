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
  assert.ok(SRC.indexOf("'Fictional scene. A check of observable choices, written by the Stand Up team for practice. It is not a score of you, and you can disagree with it.'") > 0);
  assert.ok(/rb: \{\} \}\]\)\.slice\(-12\)/.test(SRC), 'a new attempt starts with an empty self-check');
  assert.ok(/'Compare with your other attempt'/.test(SRC));
});
t('the fiction label is never hidden on any screen size', function () {
  assert.ok(!/\.lp-fiction[^{]*\{[^}]*display\s*:\s*none/.test(CSS)); assert.ok(!/\.lp-rb-who[^{]*\{[^}]*display\s*:\s*none/.test(CSS)); assert.ok(!/\.lp-door-fic[^{]*\{[^}]*display\s*:\s*none/.test(CSS));
});
t('accessible: the ratings are labelled radio groups with 44 px targets', function () {
  assert.ok(/radios\(k\[1\] \+ ': ' \+ k\[2\], 'rb-' \+ k\[0\]/.test(SRC)); assert.ok(/\.lp-seg \.lp-opt span\{[^}]*min-height:44px/.test(CSS));
});
t('the Journal text export carries each attempt’s self-check, labelled as team criteria', function () {
  assert.ok(/Self-check \(criteria written by the Stand Up team\): /.test(SRC));
});
t('no accented teacher name was added by this change, and none is attributed', function () {
  var added = SRC.slice(SRC.indexOf('/* ---------- R03'), SRC.indexOf('  function ics(id, date, summary)'));
  assert.ok(!/Jos/.test(added));
});
/* R02 round 2 (review fixes): structural markers in the Case Theatre debrief */
var CASE = SRC.slice(SRC.indexOf('function pageCase(sceneId, id)'), SRC.indexOf('/* ---------- Field Studio ---------- */'));
var DRAW = CASE.slice(CASE.indexOf('var drawCmp = function'), CASE.indexOf('        drawCmp();\n'));
t('R02-2 must-fix 1: the "Compare with" picker is built once, outside the redraw, so focus stays on it', function () {
  assert.ok(DRAW.length > 200);
  assert.ok(/cmpPick\.appendChild\(radios\('Compare with', 'rb-cmp'/.test(CASE), 'picker goes into its own container');
  assert.ok(CASE.indexOf("radios('Compare with'") < CASE.indexOf('var drawCmp = function'), 'picker is built before, not inside, drawCmp');
  assert.ok(!/radios\(/.test(DRAW), 'drawCmp builds no radios');
  assert.ok(!/clear\(cmpW\)|clear\(cmpPick\)|clear\(cmpBody\)/.test(DRAW), 'drawCmp clears neither the block, the picker nor the status holder');
  assert.ok(/clear\(cmpRows\)/.test(DRAW), 'drawCmp redraws only the rows');
});
t('R02-2 must-fix 2: no aria-live on the block; one role=status line, filled only after a rating change with the one criterion', function () {
  assert.ok(!/cmpW\.setAttribute\('aria-live'/.test(CASE)); assert.ok(!/aria-live/.test(CASE.slice(CASE.indexOf("var cmpW"), CASE.indexOf('        drawCmp();\n'))));
  assert.ok(/var cmpSt = el\('p', 'lp-meta'\); cmpSt\.setAttribute\('role', 'status'\); cmpBody\.appendChild\(cmpSt\)/.test(CASE));
  assert.ok(/cmpSt\.textContent = '';/.test(DRAW), 'emptied on every redraw (picker change, first draw)');
  assert.ok(/if \(changed\) \{ var x = rows\.filter\(function \(y\) \{ return y\.id === changed; \}\)\[0\]; if \(x\) cmpSt\.textContent = x\.label \+ ': this attempt ' \+ x\.mineWord \+ ', attempt ' \+ \(cmpJ \+ 1\) \+ ' ' \+ x\.otherWord \+ '\.'; \}/.test(DRAW));
  assert.ok(/persist\(\); drawCmp\(k\[0\]\);/.test(CASE), 'a rating click passes its one criterion');
  assert.ok(/cmpJ = \+v; drawCmp\(\);/.test(CASE), 'a picker change passes none, so nothing is spoken twice');
});
t('R02-2 must-fix 3: each row is a bold criterion and one meta line with capitalised button words and a short difference word', function () {
  assert.ok(/li\.appendChild\(el\('b', null, x\.label\)\)/.test(DRAW));
  assert.ok(DRAW.indexOf("el('span', 'lp-meta', 'This attempt: ' + x.mineWord + ' · Attempt ' + (cmpJ + 1) + ': ' + x.otherWord +") > 0);
  ["' · Same'", "' · You rated this one higher'", "' · You rated this one lower'"].forEach(function (w) { assert.ok(DRAW.indexOf(w) > 0, w); });
  assert.ok(!/toLowerCase\(\)/.test(DRAW)); assert.ok(/\.lp-list li \.lp-meta\{flex-basis:100%\}/.test(CSS));
});
t('R02-2 should-fix 4: rating segments in the self-check are 44 px, not 40', function () {
  assert.ok(/\.lp-sentences \.lp-seg \.lp-opt span,\.lp-sentences \.lp-opt span\{min-height:44px\}/.test(CSS));
  assert.ok(!/\.lp-sentences[^{]*\{[^}]*min-height:40px/.test(CSS));
});
t('R02-2 should-fix 5: one merged hint; the separate who-wrote-it line is gone', function () {
  assert.ok(!/lp-rb-who/.test(SRC)); assert.ok(CASE.indexOf("'A check of observable choices in this scene, not a score of you. You can disagree with it.'") < 0);
  var hints = CASE.slice(CASE.indexOf("var rb = el('div', 'lp-rubric lp-sentences')"), CASE.indexOf('sc.rubric.forEach(function (k)')).match(/rb\.appendChild\(el\('p'/g) || [];
  assert.strictEqual(hints.length, 1, 'exactly one grey line above the ratings');
});
t('R02-2 should-fix 6: the comparison sits after the self-check in the fold, outside .lp-sentences', function () {
  assert.ok(/var cmpW = el\('div', 'lp-debrief lp-cmp'\); ckd\.appendChild\(cmpW\);/.test(CASE));
  assert.ok(!/rb\.appendChild\(cmpW\)/.test(CASE));
  assert.ok(CASE.indexOf('ckd.appendChild(rb)') < CASE.indexOf('ckd.appendChild(cmpW)'), 'after the rubric');
});
t('R02-2: no staff names, no accented teacher name and no advice disclaimer in the debrief', function () {
  var dbf = CASE.slice(CASE.indexOf("var rb = el('div', 'lp-rubric lp-sentences')"), CASE.indexOf('        drawCmp();\n'));
  assert.ok(!/Jos|Vivian|Sterling|Quill|Marlow|Knox|Reid|Ernie|financial advice/i.test(dbf));
});
console.log('# ' + n + ' tests passed');
