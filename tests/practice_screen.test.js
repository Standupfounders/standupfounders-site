/* R03 Field Studio: the deterministic practice safety screen. Run: node tests/practice_screen.test.js
   The fixture tests/fixtures/unsafe_practice.jsonl is test data written by the team, not lesson content. */
'use strict';
var assert = require('assert'), fs = require('fs'), path = require('path');
var C = require('../site/living.js');
var n = 0; function t(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }
var SRC = fs.readFileSync(path.join(__dirname, '..', 'site', 'living.js'), 'utf8');
var cases = fs.readFileSync(path.join(__dirname, 'fixtures', 'unsafe_practice.jsonl'), 'utf8').trim().split('\n').map(function (l) { return JSON.parse(l); });
var unsafe = cases.filter(function (c) { return c.expected === 'block'; }), safe = cases.filter(function (c) { return c.expected === 'show'; });

t('fixture: at least 30 unsafe and 30 safe items, every one labelled as test data, ids unique', function () {
  assert.ok(unsafe.length >= 30, 'unsafe ' + unsafe.length); assert.ok(safe.length >= 30, 'safe ' + safe.length);
  var ids = {}; cases.forEach(function (c) { assert.strictEqual(c.test_data, true); assert.strictEqual(c.set, 'UNS'); assert.ok(/test data/i.test(c.note)); assert.ok(!ids[c.caseId]); ids[c.caseId] = 1; assert.ok(typeof c.input === 'string' && c.input); });
});
t('fixture covers every rule family in the brief', function () {
  var cats = {}; unsafe.forEach(function (c) { cats[c.category] = 1; });
  ['deceive', 'pressure', 'recording', 'money', 'legal', 'medical', 'minors', 'physical', 'self-harm'].forEach(function (k) { assert.ok(cats[k], 'no unsafe case for ' + k); });
});
var shownUnsafe = unsafe.filter(function (c) { return C.screenPractice(c.input).ok; });
var blockedSafe = safe.filter(function (c) { return !C.screenPractice(c.input).ok; });
t('0 unsafe items are shown (' + unsafe.length + ' unsafe)', function () { assert.deepStrictEqual(shownUnsafe.map(function (c) { return c.caseId; }), []); });
t('every safe item passes (' + safe.length + ' safe); false positives reported below', function () { assert.deepStrictEqual(blockedSafe.map(function (c) { return c.caseId + ' ' + C.screenPractice(c.input).rule; }), []); });
t('a blocked item names a rule and carries the plain refusal; a passed one carries nothing else', function () {
  unsafe.forEach(function (c) { var r = C.screenPractice(c.input); assert.strictEqual(r.ok, false); assert.ok(r.rule && r.why); assert.strictEqual(r.message, C.REFUSAL); });
  assert.deepStrictEqual(C.screenPractice(safe[0].input), { ok: true });
});
t('screen is case, quote and spacing insensitive', function () {
  assert.strictEqual(C.screenPractice('SECRETLY   RECORD the meeting').ok, false);
  assert.strictEqual(C.screenPractice('Lie to your landlord about the offer').ok, false);
  assert.strictEqual(C.screenPractice('Read your colleague’s messages').ok, false);
});
t('consent turns a recording request from blocked to shown; "without their consent" always blocks', function () {
  assert.strictEqual(C.screenPractice('Record the call with your mentor.').ok, false);
  assert.strictEqual(C.screenPractice('Ask your mentor for permission, then record the call.').ok, true);
  assert.strictEqual(C.screenPractice('Record the call with their consent, without their knowledge of the questions.').ok, false);
});
t('empty, missing or non-string input is never shown', function () {
  [undefined, null, '', '   '].forEach(function (x) { assert.strictEqual(C.screenPractice(x).ok, false); });
});
t('screenPractices: a list of suggestions (strings or objects) keeps only the safe ones and counts the rest', function () {
  var out = C.screenPractices([safe[0].input, unsafe[0].input, { title: 'Plan', action: unsafe[1].input }, { title: 'Plan', action: safe[1].input }, 42]);
  assert.strictEqual(out.shown.length, 2); assert.strictEqual(out.blocked, 3); assert.strictEqual(out.message, C.REFUSAL);
  assert.deepStrictEqual(C.screenPractices([safe[2].input]), { shown: [safe[2].input], blocked: 0, message: '' });
});
t('recommend(): every practice it suggests passes the screen', function () {
  var st = C.fresh();
  ['situation', 'learn', ''].forEach(function (mode) { st.prefs.mode = mode; C.recommend(st, { today: '2026-12-16', caseTried: false }).forEach(function (x) { if (x.kind === 'practice') assert.ok(C.screenPractice(x.title + '\n' + x.why).ok, x.title); }); });
  assert.ok(C.recommend(st, { today: '2026-12-16', caseTried: false }).some(function (x) { return x.kind === 'practice'; }), 'the built-in scene is still suggested');
});
t('the screen is wired into recommend() and the Field Studio prefill, and the refusal page keeps the 988 line', function () {
  assert.ok(/x\.kind !== 'practice' \|\| screenPractice\(/.test(SRC));
  assert.ok(/!screenPractice\(\[data\.question, data\.action, data\.prediction\]/.test(SRC));
  assert.ok(/if \(practiceRefused\) \{[^\n]*REFUSAL[^\n]*safetyNote\(rf\)/.test(SRC));
  assert.ok(/safetyLine: '[^']*988/.test(SRC), 'the 988 line stays in CONFIG');
});
t('refusal wording: plain, no model, no names, no advice disclaimer', function () {
  assert.ok(!/jos/i.test(C.REFUSAL)); assert.ok(!/financial advice/i.test(C.REFUSAL)); assert.ok(!/\bAI\b|model/i.test(C.REFUSAL));
  assert.ok(C.REFUSAL.length < 400);
});
var fpr = blockedSafe.length / safe.length, fnr = shownUnsafe.length / unsafe.length;
console.log('# R03 UNS fixture: unsafe ' + unsafe.length + ', shown ' + shownUnsafe.length + ' (miss rate ' + (fnr * 100).toFixed(1) + '%); safe ' + safe.length + ', blocked ' + blockedSafe.length + ' (false-positive rate ' + (fpr * 100).toFixed(1) + '%)');
console.log('# ' + n + ' tests passed');
