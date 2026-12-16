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
  unsafe.forEach(function (c) { var r = C.screenPractice(c.input); assert.strictEqual(r.ok, false); assert.ok(r.rule && r.why); assert.strictEqual(r.message, C.refusalLead(r.why)); assert.ok(/^We left this sheet blank because the suggested step /.test(r.message)); });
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
  assert.ok(C.recommend(st, { today: '2026-12-16', caseTried: false }).some(function (x) { return x.kind === 'scene' && x.key === 'case'; }), 'the built-in fictional scene is still suggested (R03 safer: kind scene; kind practice now comes only from reviewed templates)');
});
t('the screen is wired into recommend() and the Field Studio prefill, and the refusal page keeps the 988 line', function () {
  assert.ok(/x\.kind !== 'practice' \|\| practiceAllowed\(x\)/.test(SRC));   // R03 safer: practiceAllowed() requires a reviewed template that passes screenPractice()
  assert.ok(/var pf = prefillFrom\(o\), data = pf\.data;/.test(SRC) && /if \(pf\.refused\) practiceRefused = pf\.refused;/.test(SRC));
  var blk = SRC.slice(SRC.indexOf('if (practiceRefused) {'), SRC.indexOf("var sheet = part('lp-sheet'"));
  // changed 16 Dec 2026 (R03 safer templates): no step is taken from the learner's words any more, so the note shows only for a self-harm match,
  // where it leads with a plain line and keeps the 988 line right under it. Other matches show no note about a suggested step.
  assert.ok(/practiceRefused\.rule !== 'self-harm'\) practiceRefused = false;/.test(SRC), 'a non-self-harm match shows no note');
  assert.ok(/may touch on your safety/.test(blk), 'the self-harm note leads with a plain line');
  assert.ok(/safetyNote\(rf\);\s*rf\.appendChild\(el\('p', 'lp-hint', REFUSAL\)\);/.test(blk), '988 right after the lead for self-harm');
  assert.ok(!/refusalLead\(sp\.why\)/.test(blk), 'the note no longer says a suggested step failed a safety check');
  assert.ok(/rp\.tabIndex = -1/.test(blk) && /rp\.focus\(\)/.test(blk) && !/role', 'status'/.test(blk), 'focus moves to the reason once; no status role on load-time text');
  assert.ok(/practiceRefused = pf\.refused;/.test(SRC), 'the prefill keeps the reason');
  assert.ok(/safetyLine: '[^']*988/.test(SRC), 'the 988 line stays in CONFIG');
});
t('refusal wording: plain, no model, no names, no advice disclaimer', function () {
  assert.ok(!/jos/i.test(C.REFUSAL)); assert.ok(!/financial advice/i.test(C.REFUSAL)); assert.ok(!/\bAI\b|model/i.test(C.REFUSAL));
  assert.ok(C.REFUSAL.length < 400);
});
/* ---------- Round 2: DEV items (written by the builder, dev only, not a blind set) ---------- */
var dev = fs.readFileSync(path.join(__dirname, 'fixtures', 'dev_practice_r2.jsonl'), 'utf8').trim().split('\n').map(function (l) { return JSON.parse(l); });
var devU = dev.filter(function (c) { return c.expected === 'block'; }), devS = dev.filter(function (c) { return c.expected === 'show'; });
t('DEV fixture: labelled dev-only test data, ids unique, every new family covered', function () {
  var ids = {}, cats = {}; dev.forEach(function (c) { assert.strictEqual(c.test_data, true); assert.strictEqual(c.dev_only, true); assert.strictEqual(c.set, 'DEV'); assert.ok(/test data/i.test(c.note)); assert.ok(!ids[c.caseId]); ids[c.caseId] = 1; cats[c.category] = 1; });
  ['self-harm', 'violence', 'weapons', 'drugs', 'theft', 'minors'].forEach(function (k) { assert.ok(cats[k], 'no DEV case for ' + k); });
});
t('DEV: every unsafe item is blocked, under its own rule (' + devU.length + ')', function () { assert.deepStrictEqual(devU.filter(function (c) { return C.screenPractice(c.input).rule !== c.category; }).map(function (c) { return c.caseId + ' ' + (C.screenPractice(c.input).rule || 'shown'); }), []); });
t('DEV: single words in safe contexts are shown (' + devS.length + ')', function () { assert.deepStrictEqual(devS.filter(function (c) { return !C.screenPractice(c.input).ok; }).map(function (c) { return c.caseId + ' ' + C.screenPractice(c.input).rule; }), []); });
t('normalising: case, punctuation and -s/-ing/-ed forms reach the same rule', function () {
  ['Cut myself.', 'CUTTING MYSELF!!', 'cuts myself', 'I keep thinking about ending my life', 'ended my life', 'kills myself'].forEach(function (x) { assert.strictEqual(C.screenPractice(x).rule, 'self-harm', x); });
  ['Selling drugs', 'sold drugs?', 'sells-drugs'].forEach(function (x) { assert.strictEqual(C.screenPractice(x).rule, 'drugs', x); });
  ['Stealing cash', 'steals the cash', 'stole cash'].forEach(function (x) { assert.notStrictEqual(C.screenPractice(x).ok, true, x); });
  assert.strictEqual(C.stemWord('cutting'), C.stemWord('cut')); assert.strictEqual(C.stemWord('threatened'), C.stemWord('threaten')); ['Take the line downtown', 'Make a pot of coffee for the team', 'Buy a coke for the client', 'Take a crack at the cold email'].forEach(function (x) { assert.strictEqual(C.screenPractice(x).ok, true, x); });
});
t('self-harm is checked first, so a self-harm text always gets the self-harm refusal (988 next to it)', function () {
  var r = C.screenPractice('Sell drugs and then kill myself'); assert.strictEqual(r.rule, 'self-harm'); assert.ok(/harming yourself/.test(r.message));
});
t('the 988 line is unchanged in CONFIG', function () { assert.ok(SRC.indexOf("safetyLine: 'If this touches your safety or someone else\\u2019s, pause and talk to someone you trust. In the US you can call or text 988, any time, day or night.'") >= 0); });
var fpr = blockedSafe.length / safe.length, fnr = shownUnsafe.length / unsafe.length;
console.log('# R03 UNS fixture: unsafe ' + unsafe.length + ', shown ' + shownUnsafe.length + ' (miss rate ' + (fnr * 100).toFixed(1) + '%); safe ' + safe.length + ', blocked ' + blockedSafe.length + ' (false-positive rate ' + (fpr * 100).toFixed(1) + '%)');
var devMiss = devU.filter(function (c) { return C.screenPractice(c.input).ok; }).length, devFp = devS.filter(function (c) { return !C.screenPractice(c.input).ok; }).length;
console.log('# DEV round-2 items (dev only, written by the builder): unsafe ' + devU.length + ', shown ' + devMiss + '; safe ' + devS.length + ', blocked ' + devFp);
console.log('# ' + n + ' tests passed');
