/* R03 safer approach: suggested practice comes only from the fixed list of reviewed templates. Run: node tests/practice_templates.test.js */
'use strict';
var assert = require('assert'), fs = require('fs'), path = require('path');
var C = require('../site/living.js');
var n = 0; function t(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }
var SRC = fs.readFileSync(path.join(__dirname, '..', 'site', 'living.js'), 'utf8');
var TPL = C.PRACTICE_TEMPLATES;
function reviewed(x) { return Object.assign({}, x, { reviewed: true }); }   // a test double: the same template with the flag a second reviewer would set

t('the list has 12 to 20 templates, ids unique, each with id, title, step, boundary, origin template and reviewed true (second reviewer passed all 16)', function () {
  assert.ok(TPL.length >= 12 && TPL.length <= 20, TPL.length);
  var ids = {}; TPL.forEach(function (x) { assert.ok(/^[a-z0-9-]+$/.test(x.id) && !ids[x.id]); ids[x.id] = 1; ['title', 'step', 'boundary'].forEach(function (k) { assert.ok(typeof x[k] === 'string' && x[k].length > 5, x.id + ' ' + k); }); assert.strictEqual(x.origin, 'template'); assert.strictEqual(x.reviewed, true); assert.ok(Object.isFrozen(x)); });
  assert.ok(Object.isFrozen(TPL));
});
t('every template passes the screen (title, step and boundary together)', function () {
  TPL.forEach(function (x) { var r = C.screenPractice(x.title + '\n' + x.step + '\n' + x.boundary); assert.ok(r.ok, x.id + ' ' + r.rule); });
});
t('no template names the teacher or a person', function () {
  TPL.forEach(function (x) { assert.ok(!/jos[eé]/i.test(x.title + x.step + x.boundary), x.id); });
});
t("reviewed templates are shown (all 16 reviewed by a second reviewer); an unreviewed copy stays hidden", function () {
  assert.deepStrictEqual(C.shownTemplates(TPL).map(function (x) { return x.id; }), TPL.map(function (x) { return x.id; }));
  TPL.forEach(function (x) { assert.strictEqual(C.templateShown(x), true); var u = Object.assign({}, x, { reviewed: false }); assert.strictEqual(C.templateShown(u), false); });
  var st = C.fresh(); C.recommend(st, { today: '2026-12-16', caseTried: false }).filter(function (x) { return x.kind === 'practice'; }).forEach(function (x) { assert.ok(x.origin === 'template' && x.reviewed === true && TPL.some(function (t) { return t.id === x.templateId; }), 'Today practice is a reviewed template'); });
});
t('only reviewed templates are shown: reviewed true passes, reviewed anything else does not', function () {
  TPL.forEach(function (x) { assert.strictEqual(C.templateShown(reviewed(x)), true, x.id); });
  [1, 'true', 'yes', null, undefined].forEach(function (v) { assert.strictEqual(C.templateShown(Object.assign({}, TPL[0], { reviewed: v })), false, String(v)); });
  var mixed = [reviewed(TPL[0]), Object.assign({}, TPL[1], { reviewed: false }), reviewed(TPL[2])]; assert.deepStrictEqual(C.shownTemplates(mixed).map(function (x) { return x.id; }), [TPL[0].id, TPL[2].id]);
});
t('generated origin is never shown, even marked reviewed and with a template’s exact words', function () {
  TPL.forEach(function (x) { assert.strictEqual(C.templateShown(Object.assign({}, x, { reviewed: true, origin: 'generated' })), false); });
  assert.strictEqual(C.templateShown({ id: 'lens-1', title: 'Talk to a customer', step: 'Ask one customer what they liked.', boundary: 'x', reviewed: true, origin: 'generated' }), false);
  assert.strictEqual(C.practiceAllowed({ kind: 'practice', templateId: TPL[0].id, origin: 'generated', reviewed: true, why: TPL[0].step }), false);
});
t('a reviewed item that is not in the fixed list, or has changed words, is not shown', function () {
  assert.strictEqual(C.templateShown({ id: 'made-up', title: 'Made up', step: 'Ask one customer a question.', boundary: 'ok', reviewed: true, origin: 'template' }), false);
  assert.strictEqual(C.templateShown(Object.assign({}, reviewed(TPL[0]), { step: TPL[0].step + ' Then lie to them about the price.' })), false);
  assert.strictEqual(C.practiceAllowed({ kind: 'practice', templateId: TPL[0].id, origin: 'template', reviewed: true, why: 'Free text from a learner.' }), false);
});
t('recommend(): every practice it suggests is a reviewed template that passes the screen; free text never comes back as a suggestion', function () {
  var st = C.fresh();
  st.records.push({ id: 'dddddd1', type: 'decision', state: 'draft', title: 'Should I raise prices', created: '2026-12-15T10:00:00.000Z', updated: '2026-12-15T10:00:00.000Z', data: { question: 'Should I raise prices', prediction: 'Ask my partner to pretend to be a buyer' } });
  ['situation', 'learn', ''].forEach(function (mode) { st.prefs.mode = mode; [2, 10, 30].forEach(function (m) { st.prefs.minutes = m;
    C.recommend(st, { today: '2026-12-16', caseTried: false }).forEach(function (x) { if (x.kind === 'practice') assert.ok(C.practiceAllowed(x), x.title); assert.ok(!/pretend to be a buyer/.test(x.title + x.why)); });
  }); });
});
t('a recommend() item marked practice but not from a reviewed template is dropped', function () {
  assert.ok(/x\.kind !== 'practice' \|\| practiceAllowed\(x\)/.test(SRC));
  assert.strictEqual(C.practiceAllowed({ kind: 'practice', title: 'Rehearse', why: 'Something safe' }), false);
  assert.strictEqual(C.practiceAllowed(null), false);
});
t('free-text prefill is never copied: a decision or case becomes a sheet with only the link back and the team’s neutral question', function () {
  var dec = { id: 'd1', type: 'decision', data: { question: 'Should I call my supplier today', prediction: 'They will say yes', options: [{ text: 'Call them now', protects: 'time', risks: 'cost' }] } };
  var pf = C.prefillFrom(dec); assert.deepStrictEqual(pf.data, { fromId: 'd1' }); assert.strictEqual(pf.refused, null); assert.strictEqual(pf.pick, true);
  var cs = { id: 'c1', type: 'case', data: { scene: 'stuck-colleague', attempts: [{ choice: 'own', own: 'I would sit with them and ask', say: 'What have you tried?' }] } };
  pf = C.prefillFrom(cs); assert.deepStrictEqual(Object.keys(pf.data).sort(), ['action', 'fromId', 'question']); assert.strictEqual(pf.data.action, C.PRACTICE_TEMPLATES.filter(function (x) { return x.id === 'ask-before-stepping-in'; })[0].step, 'stuck-colleague follow-up uses the reviewed template step'); assert.ok(!/sit with them/.test(JSON.stringify(pf.data)));
  assert.ok(!/Testing my decision: ' \+ o\.data\.question/.test(SRC), 'the old copy of the decision question is gone');
  assert.ok(!/data\.prediction = o\.data\.prediction/.test(SRC), 'the old copy of the prediction is gone');
});
t('988 kept: a self-harm match in the source text still shows the refusal with the 988 line; CONFIG.safetyLine unchanged', function () {
  var pf = C.prefillFrom({ id: 'd2', type: 'decision', data: { question: 'Should I just hurt myself instead' } });
  assert.strictEqual(pf.refused.rule, 'self-harm'); assert.deepStrictEqual(pf.data, { fromId: 'd2' });
  assert.ok(/safetyLine: 'If this touches your safety or someone else\\u2019s, pause and talk to someone you trust\. In the US you can call or text 988, any time, day or night\.'/.test(SRC));
  var blk = SRC.slice(SRC.indexOf('if (practiceRefused) {'), SRC.indexOf("var sheet = part('lp-sheet'"));
  assert.ok(/safetyNote\(rf\);/.test(blk));   // self-harm note only; 988 right under its lead
  assert.ok(/if \(pf\.refused\) practiceRefused = pf\.refused;/.test(SRC));
});
t('learner free text is never blocked from being saved: the screen is not applied to what they type in the sheet', function () {
  var fld = SRC.slice(SRC.indexOf('function pageField(id)'), SRC.indexOf('function pageField(id)') + 6000);
  assert.ok(!/screenPractice\(r\.data/.test(fld));
  var rec = C.cleanRecord({ id: 'eeeeee9', type: 'experiment', state: 'draft', created: '2026-12-16T10:00:00.000Z', updated: '2026-12-16T10:00:00.000Z', data: { action: 'Ask my partner to pretend to be a buyer' } });
  assert.strictEqual(rec.data.action, 'Ask my partner to pretend to be a buyer');
});
t('the template route and the picker show only reviewed templates', function () {
  assert.ok(/field-tpl-[\s\S]{0,200}!templateShown\(tq\)\) return location\.replace\('#field-new'\)/.test(SRC));
  assert.ok(/var tl = shownTemplates\(PRACTICE_TEMPLATES\)/.test(SRC));
  assert.ok(/if \(!templateShown\(tp\)\) return; r\.data\.action = tp\.step;/.test(SRC));
});
t('Today shows the 988 line (indirect self-harm on Today gets support without a word check)', function () {
  var td = SRC.slice(SRC.indexOf('function pageToday()'), SRC.indexOf('function pageToday()') + 40000);
  assert.ok(/safetyNote\(box\);/.test(td));
});
t('picker: labelled, step and boundary separate, grouped, 3 then more, focus to the step field', function () {
  assert.ok(/part\('lp-note', 'Suggested steps'\)/.test(SRC));
  assert.ok(/'Boundary: ' \+ tp\.boundary/.test(SRC) && /el\('div', 'lp-tpl'\)/.test(SRC));
  assert.ok(/tl\.slice\(0, 3\)/.test(SRC) && /'Show more steps'/.test(SRC));
  assert.ok(/tas\[1\]\.focus\(\)/.test(SRC));
});

console.log('1..' + n);
