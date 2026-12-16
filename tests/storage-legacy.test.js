// U06 storage-blocked and P03 legacy-progress tests. Run: node tests/storage-legacy.test.js [path-to-site-dir]
// Runs the real storage code of courses.js, living.js and app.js (sliced from the files, not copied) against a fake browser storage
// that (a) throws on every access (storage blocked), (b) throws on writes only (storage full), or (c) works and holds old-format data.
// The legacy record is built here, in the shape the earlier class pages wrote under 'stepup.v1.progress'
// ({ schema: 1, lessons_done: [...], quiz: {...}, notes: {...} }). No live data is read.
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const SITE = process.argv[2] || path.join(__dirname, '..', 'site');
const COURSES = fs.readFileSync(path.join(SITE, 'courses.js'), 'utf8');
const LIVING = fs.readFileSync(path.join(SITE, 'living.js'), 'utf8');
const APP = fs.readFileSync(path.join(SITE, 'app.js'), 'utf8');
let n = 0, fails = 0;
function t(name, fn) { try { fn(); n++; console.log('ok', n, name); } catch (e) { fails++; console.log('FAIL', name, '\n  ', e && e.message); } }

// ---------- fake storage ----------
function store(mode, init) {   // mode: 'ok' | 'blocked' (every call throws) | 'full' (setItem throws for app keys) | 'fullAfter' (throws after k writes)
  const m = new Map(Object.entries(init || {})); let writes = 0;
  const err = () => { const e = new Error('SecurityError: storage is blocked'); e.name = 'SecurityError'; return e; };
  return {
    _m: m, mode, failAfter: Infinity,
    getItem(k) { if (this.mode === 'blocked') throw err(); return m.has(k) ? m.get(k) : null; },
    setItem(k, v) { if (this.mode === 'blocked') throw err(); if (this.mode === 'full' && k !== 'su.t' && k !== 'su.t2') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; } if (writes === this.failAfter) { this.failAfter = Infinity; const e = new Error('QuotaExceededError'); throw e; } writes++; m.set(k, String(v)); },
    removeItem(k) { if (this.mode === 'blocked') throw err(); m.delete(k); },
    resetWrites() { writes = 0; },
    snapshot() { return JSON.stringify([...m.entries()].sort()); }
  };
}

// ---------- courses.js: the real storage, plan and import code (lines from 'function fresh()' to 'function movePanel()') ----------
function coursesStorage(ls) {
  const a = COURSES.indexOf('  function fresh() {'), b = COURSES.indexOf('  function movePanel() {');
  assert(a > 0 && b > a, 'courses.js storage block not found');
  const node = () => { const o = { className: '', textContent: '', style: {}, classList: { add() {}, remove() {} }, setAttribute() {}, appendChild(c) { return c; } }; return o; };
  const el = (tag, cls, text) => { const e = node(); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const events = [], toasts = [];
  const win = { SULoop: { clean: (o) => (o && Array.isArray(o.records) ? { records: o.records, trash: o.trash || [] } : null) }, dispatchEvent(e) { events.push(e.type); } };
  function FileReader() {} FileReader.prototype.readAsText = function (text) { this.result = text; this.onload(); };   // the "file" is the text itself
  const body = COURSES.slice(a, b) + '\n return { load: load, save: save, saveNote: saveNote, planSave: planSave, importProgress: importProgress, storageOK: storageOK, S: function () { return S; } };';
  const f = new Function('localStorage', 'window', 'FileReader', 'toast', 'render', 'el', 'KEY', 'Event', 'PUB', 'document', 'Blob', 'URL', body);
  const api = f(ls, win, FileReader, (m) => toasts.push(m), () => {}, el, 'stepup.v1.courses', function (type) { this.type = type; }, false, {}, function () {}, {});
  api.events = events; api.toasts = toasts; return api;
}
function doImport(api, text) { const msg = { textContent: '' }; api.importProgress(text, msg); return msg.textContent; }

// ---------- living.js: the real storage code of the Reality Loop UI ----------
function livingStorage(ls) {
  const a = LIVING.indexOf('  var storageOK = (function () { try { localStorage.setItem(\'su.t2\''), b = LIVING.indexOf('  function soon() {');
  const c = LIVING.indexOf('  function showSaved() {'), d = LIVING.indexOf('\n  }\n', c) + 4;
  assert(a > 0 && b > a && c > b && d > c, 'living.js storage block not found');
  const savedEl = { textContent: '', classList: { toggle() {} } };
  const body = 'var LKEY = "standup.v1.loop"; function fresh() { return { schema: 1, records: [], trash: [] }; } function clean(o) { return o && o.schema === 1 ? o : null; } function navDue() {}\n'
    + LIVING.slice(a, b) + LIVING.slice(c, d) + '\n savedEl = SAVED; return { storageOK: storageOK, persist: persist, ST: function () { return ST; } };';
  const api = new Function('localStorage', 'SAVED', body)(ls, savedEl); api.savedEl = savedEl; return api;
}

// ================= U06: storage blocked =================
t('U06 blocked: courses.js loads, keeps a fresh progress object, and save() does not throw', () => {
  const ls = store('blocked'); const api = coursesStorage(ls);
  assert.strictEqual(api.storageOK, false); assert.strictEqual(api.S().schema, 1); assert.doesNotThrow(() => api.save()); assert.strictEqual(api.planSave(), false);
});
t('U06 blocked: courses.js says plainly that saving is off', () => {
  const api = coursesStorage(store('blocked')); const p = api.saveNote();
  assert(/blocking storage/.test(p.textContent) && /will not be kept/.test(p.textContent), p.textContent); assert.strictEqual(p.className, 'note');
});
t('U06 working storage: the same note says progress is saved on this device', () => {
  const api = coursesStorage(store('ok')); assert.strictEqual(api.storageOK, true); assert(/saved on this device/.test(api.saveNote().textContent));
});
t('U06 blocked: an import says it could not be imported and nothing was changed (no crash)', () => {
  const api = coursesStorage(store('blocked'));
  const m = doImport(api, JSON.stringify({ app: 'Stand Up Founders', data: { 'stepup.v1.courses': { schema: 1, items: { x1: 'done' } } } }));
  assert(/could not be imported/.test(m) && /Nothing was changed/.test(m), m);
});
t('U06 blocked: living.js loads an empty Journal store and reports storage off', () => {
  const api = livingStorage(store('blocked')); assert.strictEqual(api.storageOK, false); assert.deepStrictEqual(api.ST().records, []);
});
t('U06 blocked: a Journal save returns false and the status line says "Not saved" plainly', () => {
  const api = livingStorage(store('blocked')); assert.strictEqual(api.persist(), false);
  assert(/^Not saved: this browser is blocking storage\. Copy your words somewhere safe/.test(api.savedEl.textContent), api.savedEl.textContent);
});
t('U06 full storage (writes throw, reads work): save returns false, earlier saved Journal kept as it was', () => {
  const old = JSON.stringify({ schema: 1, records: [{ id: 'rold000001', type: 'reflection', state: 'saved', data: { text: 'earlier entry' } }], trash: [] });
  const ls = store('full', { 'standup.v1.loop': old }); const api = livingStorage(ls);
  assert.strictEqual(api.storageOK, true, 'the small probe write still works when storage is nearly full'); assert.strictEqual(api.ST().records.length, 1); assert.strictEqual(api.persist(), false);
  assert(/^Not saved/.test(api.savedEl.textContent));
  assert.strictEqual(ls._m.get('standup.v1.loop'), old);
});
t('U06 blocked: app.js storage check is false and the home warning text is wired to it', () => {
  const line = APP.match(/  var storageOK = \(function \(\) \{[^\n]*\}\)\(\);/); assert(line, 'app.js storageOK line not found');
  assert.strictEqual(new Function('localStorage', line[0] + ' return storageOK;')(store('blocked')), false);
  assert(/if \(!storageOK && !\$\('storage-warn'\)\) \{ var w = el\('div', 'note', 'Your browser is blocking storage/.test(APP));
});
t('U06 no silent loss: every Journal Save handler checks the failed save BEFORE clearing the typed draft or leaving the page', () => {
  // each handler: create('reflection' ...) ... if (!lastSaveOK) { sayError(...); return; } ... ; nothing between create( and the check may remove the draft or navigate
  const re = /create\('reflection'[\s\S]*?if \(!lastSaveOK\) \{ sayError\(/g; let m, count = 0;
  while ((m = re.exec(LIVING))) { count++; const between = m[0];
    assert(!/sessionStorage\.removeItem|location\.hash\s*=|show\(|\.value\s*=\s*''/.test(between), 'a Save handler clears the draft or leaves before checking the save:\n' + between.slice(0, 400)); }
  assert(count >= 2, 'expected at least 2 Journal Save handlers, found ' + count);
});

// ================= P03: legacy 'stepup.v1.progress' =================
// Built here in the shape the earlier class pages saved (see the earlier app.js loadP(): { schema: 1, lessons_done: [], quiz: {}, notes: {} }).
function legacyRecord() {
  return { schema: 1, lessons_done: ['class-1-lesson-1', 'class-1-lesson-2', 'class-2-lesson-1'],
    quiz: { 'class-1-lesson-1': { score: 2, of: 3 }, 'class-1-lesson-2': { score: 3, of: 3 } },
    notes: { 'class-1-lesson-1': 'My first note about the risk I take.', 'class-2-lesson-1': 'Mission draft: fresh bread before work.' } };
}
const LEG = 'stepup.v1.progress', CK = 'stepup.v1.courses', EK = 'stepup.v2.engage', PK = 'stepup.v3.plan', LK = 'standup.v1.loop';
const legacyText = JSON.stringify(legacyRecord());
function currentState() {
  return { [LEG]: legacyText,
    [CK]: JSON.stringify({ schema: 1, start: '2026-11-30', items: { 'a1-1': 'done', 'a1-2': 'open' }, ex: { 'ex-a1-1': 'my written answer' }, check: {}, lc: {}, last: null, watched: {}, days: { '2026-12-01': 1 } }),
    [EK]: JSON.stringify({ v: 1, goal: 2, daily: { '2026-12-01': 1 }, badges: {}, seen: {}, init: true }),
    [PK]: JSON.stringify({ v: 1, a: { 'book-1:p2': 'Bread before work.' } }) };
}
t('P03 legacy present: courses.js load and save never touch or overwrite the old record', () => {
  const ls = store('ok', { [LEG]: legacyText }); const api = coursesStorage(ls);
  assert.strictEqual(api.S().schema, 1); assert.deepStrictEqual(api.S().items, {}); api.save();
  assert.strictEqual(ls._m.get(LEG), legacyText); assert(ls._m.has(CK));
});
t('P03 legacy present: the Journal store loads empty and leaves the old record alone', () => {
  const ls = store('ok', { [LEG]: legacyText }); const api = livingStorage(ls); api.persist(); assert.strictEqual(ls._m.get(LEG), legacyText);
});
t('P03 import of a file holding ONLY the legacy key is refused and nothing changes (failed import, no loss)', () => {
  const ls = store('ok', currentState()), before = ls.snapshot(); const api = coursesStorage(ls);
  const m = doImport(api, JSON.stringify({ app: 'Stand Up Founders', exported: '2026-11-20T10:00:00Z', data: { [LEG]: legacyRecord() } }));
  assert(/nothing to import in that file/.test(m) && /Nothing was changed/.test(m), m); assert.strictEqual(ls.snapshot(), before);
});
t('P03 import of a file with legacy + current courses data: courses replaced, the legacy key in the file is ignored, the browser legacy record kept', () => {
  const ls = store('ok', currentState()); const api = coursesStorage(ls);
  const otherLegacy = legacyRecord(); otherLegacy.notes = { x: 'from another device' };
  const m = doImport(api, JSON.stringify({ app: 'Stand Up Founders', data: { [LEG]: otherLegacy, [CK]: { schema: 1, items: { 'b1-1': 'done', 'bad id!': 'done', 'c2': 'flying' }, ex: {}, check: {}, lc: {} } } }));
  assert(/^Progress imported\./.test(m), m);
  assert.deepStrictEqual(JSON.parse(ls._m.get(CK)).items, { 'b1-1': 'done' });
  assert.strictEqual(ls._m.get(LEG), legacyText, 'legacy record in this browser must be untouched');
  assert.strictEqual(ls._m.get(PK), currentState()[PK], 'plan answers kept when the file has none');
});
t('P03 corrupt file (bad JSON, wrong app, truncated) changes nothing', () => {
  ['{"app":"Stand Up Founders","data":{', JSON.stringify({ app: 'Other', data: { [CK]: { schema: 1 } } }), 'null', '[]'].forEach((txt) => {
    const ls = store('ok', currentState()), before = ls.snapshot(); const api = coursesStorage(ls);
    const m = doImport(api, txt); assert(/Nothing was changed/.test(m), txt + ' -> ' + m); assert.strictEqual(ls.snapshot(), before, txt);
  });
});
t('P03 storage fills up part-way through an import: every key, including the legacy one, is put back exactly', () => {
  for (let k = 0; k < 3; k++) {
    const ls = store('ok', currentState()), before = ls.snapshot(); const api = coursesStorage(ls);
    ls.resetWrites(); ls.failAfter = k;   // first k writes succeed, the next one throws once (storage full), later writes work again
    const m = doImport(api, JSON.stringify({ app: 'Stand Up Founders', data: { [CK]: { schema: 1, items: { 'b1-1': 'done' } }, [EK]: { v: 1, goal: 3 }, [PK]: { v: 1, a: { 'book-2:p1': 'New mission' } }, [LEG]: legacyRecord() } }));
    assert(/could not be imported/.test(m), 'k=' + k + ': ' + m); assert.strictEqual(ls.snapshot(), before, 'k=' + k + ' storage not restored');
  }
});
t('P03 export never writes the legacy key into a file, and Delete everything is the only code that removes it', () => {
  const exp = COURSES.match(/\[([A-Z, ]+)\]\.forEach\(function \(k\) \{ try \{ var v = localStorage\.getItem\(k\)/);   // the export list
  assert(exp, 'export key list not found');
  assert.deepStrictEqual(exp[1].split(/,\s*/), ['KEY', 'EKEY', 'PKEY', 'LKEY', 'CKEY'], 'export key list changed (CKEY = the I02 consent key, added when v13i merged)');
  assert(exp[1].split(/,\s*/).indexOf('APPKEY') < 0, 'the legacy key must never be exported');
  const removes = COURSES.split('\n').filter((l) => /APPKEY/.test(l) && /removeItem/.test(l)); assert.strictEqual(removes.length, 1);
  assert(/Delete|delete|wipe|everything/i.test(COURSES.slice(COURSES.indexOf(removes[0]) - 600, COURSES.indexOf(removes[0]))), 'the APPKEY removal is not in the delete-everything handler');
});

console.log(fails ? 'FAILED ' + fails + ' of ' + (n + fails) : 'ALL PASS ' + n);
process.exit(fails ? 1 : 0);
