/* R01 (M3) "Challenge this", the no-AI template version. Run: node tests/challenge.test.js */
'use strict';
var assert = require('assert');
var fs = require('fs');
var path = require('path');
var C = require('../site/living.js');
var SRC = fs.readFileSync(path.join(__dirname, '..', 'site', 'living.js'), 'utf8');
var n = 0; function t(name, fn) { fn(); n++; console.log('ok ' + n + ' - ' + name); }

function dec(data, extra) { var r = { id: 'dddddd1', type: 'decision', state: 'draft', created: '2026-12-01T10:00:00.000Z', updated: '2026-12-01T10:00:00.000Z', v: 1, title: 'Hire help', source: null, data: data || {}, history: [{ s: 'draft', at: '2026-12-01T10:00:00.000Z' }] }; Object.keys(extra || {}).forEach(function (k) { r[k] = extra[k]; }); return r; }
function store(records) { return { schema: 1, epoch: 'abc123', prefs: {}, records: records, trash: [], notToday: {} }; }
function cleaned(r) { return C.clean(store([r])).records[0]; }
var AT = '2026-12-16T10:00:00.000Z';

t('default: a decision without challenges is unchanged by the cleaner (no challenges key added)', function () {
  var r = cleaned(dec({ question: 'Hire help?', assumptions: 'Customers will pay more\nMy partner agrees' }));
  assert.strictEqual(r.data.challenges, undefined);
  assert.strictEqual(JSON.stringify(cleaned(JSON.parse(JSON.stringify(r)))), JSON.stringify(r));
});
t('a small fixed set of kinds, each with exactly 3 short questions', function () {
  assert.deepStrictEqual(C.CHALLENGE.map(function (c) { return c.id; }), ['people', 'money', 'time', 'market', 'self', 'other']);
  C.CHALLENGE.forEach(function (c) { assert.strictEqual(c.qs.length, 3); c.qs.forEach(function (q) { assert.ok(q.length <= 70, q); assert.ok(/\?$/.test(q), 'a question: ' + q); }); });
});
t('assumptions are the student\'s lines, split on line breaks only, words kept', function () {
  assert.deepStrictEqual(C.assumptionList('  Customers will pay more \n\n My   partner agrees\r\n'), ['Customers will pay more', 'My partner agrees']);
  assert.deepStrictEqual(C.assumptionList(''), []); assert.deepStrictEqual(C.assumptionList(undefined), []);
});
t('decline / skip: nothing saved, record byte-identical', function () {
  var r = cleaned(dec({ question: 'Hire help?', assumptions: 'Customers will pay more' })), before = JSON.stringify(r);
  assert.strictEqual(C.saveChallenge(r, 'Customers will pay more', 'market', ['', '  ', ''], AT), false);   // Save with nothing written = skip
  assert.strictEqual(C.saveChallenge(r, 'Customers will pay more', '', ['an answer', '', ''], AT), false);   // no kind picked
  assert.strictEqual(C.saveChallenge(r, 'Customers will pay more', 'lens', ['an answer', '', ''], AT), false);   // not a kind on the list
  assert.strictEqual(C.saveChallenge(r, '   ', 'market', ['an answer', '', ''], AT), false);
  assert.strictEqual(C.removeChallenge(r, 'Customers will pay more'), false);
  assert.strictEqual(JSON.stringify(r), before);
  assert.strictEqual(JSON.stringify(cleaned(JSON.parse(before))), before);
});
t('save stores the answers with the kind the student picked, on the decision', function () {
  var r = cleaned(dec({ assumptions: 'Customers will pay more\nMy partner agrees' }));
  assert.strictEqual(C.saveChallenge(r, 'Customers will pay more', 'market', ['Two people told me.', '', 'Ask five more.'], AT), true);
  assert.deepStrictEqual(r.data.challenges, [{ a: 'Customers will pay more', type: 'market', answers: ['Two people told me.', '', 'Ask five more.'], at: AT }]);
  assert.strictEqual(r.data.assumptions, 'Customers will pay more\nMy partner agrees');   // the student's own text is untouched
  var c = cleaned(JSON.parse(JSON.stringify(r))); assert.deepStrictEqual(c.data.challenges, r.data.challenges);   // survives load/import
  assert.strictEqual(JSON.stringify(cleaned(JSON.parse(JSON.stringify(c)))), JSON.stringify(c));
});
t('saving again for the same assumption replaces it (kind can change); remove takes it out', function () {
  var r = cleaned(dec({ assumptions: 'A\nB' }));
  C.saveChallenge(r, 'A', 'money', ['x', '', ''], AT); C.saveChallenge(r, 'B', 'time', ['y', '', ''], AT); C.saveChallenge(r, 'A', 'people', ['z', '', ''], AT);
  assert.deepStrictEqual(r.data.challenges.map(function (x) { return x.a + ':' + x.type; }), ['B:time', 'A:people']);
  assert.strictEqual(C.removeChallenge(r, 'B'), true); assert.strictEqual(C.removeChallenge(r, 'A'), true); assert.strictEqual(r.data.challenges, undefined);
});
t('cleaner drops bad entries, unknown kinds and fields, caps lengths and count', function () {
  var bad = [null, 'x', { a: '', type: 'money' }, { a: 'ok', type: 'magic' }, { a: 'ok', type: 'self', answers: ['a', 5, 'c', 'd'], at: 'yesterday', evil: '<x>' }];
  for (var i = 0; i < 20; i++) bad.push({ a: 'n' + i, type: 'time', answers: ['a'] });
  var c = cleaned(dec({ challenges: bad }));
  assert.ok(c.data.challenges.length <= 12);
  assert.deepStrictEqual(c.data.challenges[0], { a: 'ok', type: 'self', answers: ['a', '', 'c'], at: '' });
  c.data.challenges.forEach(function (x) { assert.deepStrictEqual(Object.keys(x).sort(), ['a', 'answers', 'at', 'type']); });
  assert.strictEqual(cleaned(dec({ challenges: [] })).data.challenges, undefined);
  var other = C.cleanRecord({ id: 'eeeeee1', type: 'experiment', state: 'draft', data: { challenges: [{ a: 'x', type: 'money', answers: ['y'] }] }, history: [] });
  assert.strictEqual(other.data.challenges, undefined);   // decisions only
});
t('export and delete go through the record: the full backup holds them, deleting the record removes them', function () {
  var r = cleaned(dec({ assumptions: 'A' })); C.saveChallenge(r, 'A', 'self', ['I did it once.', '', ''], AT);
  var st = C.clean(store([r]));
  var backup = JSON.parse(JSON.stringify({ app: 'Stand Up Founders', data: { 'standup.v1.loop': st } }));   // the export writes the stored loop as it is
  assert.deepStrictEqual(C.clean(backup.data['standup.v1.loop']).records[0].data.challenges, r.data.challenges);   // and it imports back
  var shared = C.shareFilter(st, ['dddddd1'], []); assert.deepStrictEqual(shared.records[0].data.challenges, r.data.challenges);
  st.records = st.records.filter(function (x) { return x.id !== 'dddddd1'; });
  assert.ok(JSON.stringify(st).indexOf('I did it once.') < 0);
});
t('the record .txt and the look-back show them (source check)', function () {
  assert.ok(/add\('Challenged assumption \('/.test(SRC)); assert.ok(/challengedList\(r, b6\)/.test(SRC));
});
t('no keyword classification: the site never picks the kind from the student\'s words', function () {
  var r = cleaned(dec({ assumptions: 'Customers will pay $50 next month and my team agrees' }));
  assert.strictEqual(C.saveChallenge(r, 'Customers will pay $50 next month and my team agrees', undefined, ['x', '', ''], AT), false);
  Object.keys(C).forEach(function (k) { assert.ok(!/classif|guess|detect|infer|suggestKind|autoType/i.test(k), k); });
  var core = SRC.slice(SRC.indexOf('R01 (M3) "Challenge this"'), SRC.indexOf('  function cleanRecord(r) {'));
  var ui = SRC.slice(SRC.indexOf('/* R01-UI'), SRC.indexOf('/* /R01-UI */'));
  assert.ok(core.length > 500 && ui.length > 500);
  [core, ui].forEach(function (b) { assert.ok(!/tokens\(|matchLessons|toLowerCase|\.match\(|\.test\(r\.data|\.search\(/.test(b)); });
});
t('no Jose in the prompts or their credit; the credit names the team and says the words are not the teacher\'s', function () {
  C.CHALLENGE.forEach(function (c) { [c.label].concat(c.qs).forEach(function (q) { assert.ok(!/jos[eé]/i.test(q), q); }); });
  var core = SRC.slice(SRC.indexOf('R01 (M3) "Challenge this"'), SRC.indexOf('  function cleanRecord(r) {'));
  assert.ok(!/jos[eé]/i.test(core)); assert.ok(!/jos[eé]/i.test(SRC.slice(SRC.indexOf('/* R01-UI'), SRC.indexOf('/* /R01-UI */'))));
  var credit = C.challengeCredit(); assert.ok(/team/.test(credit)); assert.strictEqual(credit, 'General thinking questions written by the Standup team, not Jose’s words.');   // the name comes from CONFIG.teacherName only
  assert.ok(!/é/.test(credit)); assert.ok(!/financial advice/i.test(credit));
});
t('no request, no model, works with the Lens off: the challenge code sends nothing and never reads the Lens store', function () {
  var ui = SRC.slice(SRC.indexOf('/* R01-UI'), SRC.indexOf('/* /R01-UI */')), core = SRC.slice(SRC.indexOf('R01 (M3) "Challenge this"'), SRC.indexOf('  function cleanRecord(r) {'));
  [core, ui].forEach(function (b) { assert.ok(!/fetch\(|XMLHttpRequest|sendBeacon|WebSocket|CTX|CS\b|ctxText|forRequest/.test(b)); });
  assert.strictEqual((ui.match(/persist\(\)/g) || []).length, 2);   // only Save and Remove write
  var r = cleaned(dec({ assumptions: 'A' })); C.saveChallenge(r, 'A', 'money', ['secret answer', '', ''], AT);
  assert.ok(/ctxText\(r\)[\s\S]{0,200}FIELDS\[r\.type\]/.test(SRC)); assert.ok(C.TRANS && SRC.indexOf("'challenges'") < 0);   // not a FIELDS entry, so never in what the Lens may use
});
t('orphans: a saved challenge whose line was edited or deleted is still listed (gone), so it can be opened and removed', function () {
  var r = cleaned(dec({ assumptions: 'A\nB' })); C.saveChallenge(r, 'A', 'money', ['x', '', ''], AT); C.saveChallenge(r, 'B', 'time', ['y', '', ''], AT);
  assert.deepStrictEqual(C.challengeRows(r.data.assumptions, r.data.challenges).map(function (x) { return x.a + ':' + (x.had ? x.had.type : '-') + ':' + x.gone; }), ['A:money:false', 'B:time:false']);
  r.data.assumptions = 'A changed\nC';   // the student edited A and deleted B
  var rows = C.challengeRows(r.data.assumptions, r.data.challenges);
  assert.deepStrictEqual(rows.map(function (x) { return x.a + ':' + (x.had ? x.had.type : '-') + ':' + x.gone; }), ['A changed:-:false', 'C:-:false', 'A:money:true', 'B:time:true']);
  assert.strictEqual(C.removeChallenge(r, rows[2].a), true); assert.strictEqual(C.removeChallenge(r, rows[3].a), true);
  assert.strictEqual(r.data.challenges, undefined); assert.deepStrictEqual(C.challengeRows('', undefined), []);
  assert.deepStrictEqual(C.challengeRows('', [{ a: 'Z', type: 'self', answers: ['z', '', ''], at: '' }]).map(function (x) { return x.gone; }), [true]);   // all lines deleted: still reachable
  var ui = SRC.slice(SRC.indexOf('/* R01-UI'), SRC.indexOf('/* /R01-UI */'));
  assert.ok(/challengeRows\(r\.data\.assumptions, r\.data\.challenges\)/.test(ui)); assert.ok(/no longer in your list/.test(ui));
});
t('design fixes: one-line explainer, "No thanks, hide this", no empty meta line on rows not yet challenged', function () {
  var ui = SRC.slice(SRC.indexOf('/* R01-UI'), SRC.indexOf('/* /R01-UI */'));
  assert.ok(ui.indexOf("'Pick one belief and answer three short questions about it. Nothing is kept unless you press Save.'") > 0);
  assert.ok(ui.indexOf("button('No thanks, hide this', 'lp-link'") > 0); assert.ok(ui.indexOf("'No thanks'") < 0);
  assert.ok(/if \(had\) li\.appendChild\(el\('span', 'lp-meta'/.test(ui)); assert.ok(ui.indexOf("' '))") < 0);
});
t('the "Show all steps" toggle (lp-allbtn) is at least 44 px tall at every width', function () {
  var CSS = fs.readFileSync(path.join(__dirname, '..', 'site', 'living.css'), 'utf8');
  var rules = CSS.match(/[^{}]*\.lp-allbtn[^{}]*\{[^}]*\}/g) || []; assert.ok(rules.length >= 2);
  var heights = []; rules.forEach(function (rl) { var m = rl.match(/min-height:\s*(\d+)px/); if (m) heights.push(+m[1]); assert.ok(!/(^|[;{\s])height:/.test(rl.slice(rl.indexOf('{'))), rl); });
  assert.ok(heights.length >= 2, 'base rule and the narrow-screen rule both set it'); heights.forEach(function (h) { assert.ok(h >= 44, rules.join(' | ')); });
  assert.ok(/(^|\})\s*\.lp-allbtn\{[^}]*min-height:44px/.test(CSS));   // the base rule, outside any media query
  assert.ok(/'lp-link lp-allbtn'/.test(SRC));   // and it is an lp-link (min-height 44px, same look)
});
console.log('1..' + n);
