#!/usr/bin/env python3
"""Self-tests for tools/check_release_flags.py (the section 17 release check). Standard library only, no network.
Each case copies the release tree (site/ without media, fonts and images, plus tools/APPROVED-RELEASE.json) to a temp
folder, changes one thing and runs the check there. The clean copy must pass; every change must fail; reformatting
CONFIG without changing a value must still pass.
Run: python3 -I tests/release_flags.test.py"""
import copy
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TOOL = os.path.join(ROOT, 'tools', 'check_release_flags.py')
APPROVED = os.path.join(ROOT, 'tools', 'APPROVED-RELEASE.json')
SKIP = shutil.ignore_patterns('*.mp4', '*.mp3', '*.webm', '*.woff', '*.woff2', '*.ttf', '*.png', '*.jpg', '*.jpeg', '*.webp', '*.gif')
passed, failed = 0, 0


def tree():
    d = tempfile.mkdtemp(prefix='relflags-')
    shutil.copytree(os.path.join(ROOT, 'site'), os.path.join(d, 'site'), ignore=SKIP)
    os.makedirs(os.path.join(d, 'tools'))
    shutil.copy(APPROVED, os.path.join(d, 'tools', 'APPROVED-RELEASE.json'))
    return d


def run(d):
    p = subprocess.run([sys.executable, '-I', TOOL, '--root', d, '--approved', os.path.join(d, 'tools', 'APPROVED-RELEASE.json')],
                       capture_output=True, text=True)
    return p.returncode, p.stdout + p.stderr


def edit(d, rel, fn):
    p = os.path.join(d, rel)
    with open(p, encoding='utf8') as f: s = f.read()
    t = fn(s)
    assert t != s, 'edit did nothing in ' + rel
    with open(p, 'w', encoding='utf8') as f: f.write(t)


def approved(d, fn):
    p = os.path.join(d, 'tools', 'APPROVED-RELEASE.json')
    with open(p, encoding='utf8') as f: a = json.load(f)
    fn(a)
    with open(p, 'w', encoding='utf8') as f: json.dump(a, f)


def case(name, want_exit, setup, must_say=None):
    global passed, failed
    d = tree()
    try:
        setup(d)
        code, out = run(d)
        ok = code == want_exit and (must_say is None or must_say in out)
    except Exception as e:   # a broken setup is a failed case, never a pass
        ok, code, out = False, None, 'setup error: %r' % e
    finally:
        shutil.rmtree(d, ignore_errors=True)
    if ok: passed += 1; print('ok   %s (exit %s)' % (name, code))
    else: failed += 1; print('FAIL %s: wanted exit %s%s, got %s\n%s' % (name, want_exit, (' with "%s"' % must_say) if must_say else '', code, out))


LJ = 'site/living.js'
CFG_ATLAS = re.compile(r'atlas: false,')
AFTER_CFG = '  function T(t) {'   # first line after the CONFIG object
RIGHTS = {'schema': 'standup-quote-rights/1', 'sources': {'source-a': 'pending', 'source-b': 'pending'},
          'quotes': [{'lesson_id': 'a1-1', 'kind': 'quote_line', 'source_id': 'source-a'}, {'lesson_id': 'a1-2', 'kind': 'pull_quote', 'source_id': 'source-b'}]}


def put_rights(d, data, raw=None):
    p = os.path.join(d, 'site', 'data', 'rights')
    os.makedirs(p, exist_ok=True)
    with open(os.path.join(p, 'quote-rights.json'), 'w', encoding='utf8') as f: f.write(raw if raw is not None else json.dumps(data, indent=1))


def rights_approved(d):
    """Put the rights file in the tree and list it in this temp copy's approved record (test only)."""
    put_rights(d, RIGHTS)
    cur = json.loads(subprocess.run([sys.executable, '-I', TOOL, '--root', d, '--current'], capture_output=True, text=True, check=True).stdout)
    approved(d, lambda a: a['rights'].__setitem__('files', cur['rights']))


def reformat(s):
    m = re.search(r'var CONFIG = \{.*?\n  \};\n', s, re.S)
    block = m.group(0)
    nb = block.replace('var CONFIG = {', "const   CONFIG={ // CONFIG.atlas = true in a comment is not a write\n /* CONFIG.lens = true */")
    nb = nb.replace("teacherName: 'Jose'", '"teacherName"   :   "Jose"').replace('bundle: true', "'bundle':!0").replace('atlas: false', 'atlas:!1')
    nb = nb.replace('\n  };\n', ',\n  };\n')   # trailing comma after the last entry
    return s.replace(block, nb)


# 1. clean tree passes
case('clean candidate tree passes', 0, lambda d: None, 'ok release flags')
# 2. flipping a flag fails
case('flip CONFIG.atlas false -> true in the object', 1, lambda d: edit(d, LJ, lambda s: CFG_ATLAS.sub('atlas: true,', s, 1)), 'CONFIG.atlas: approved false, tree has true')
case('flip CONFIG.bundle by a later write CONFIG[\'bundle\'] = !1', 1, lambda d: edit(d, LJ, lambda s: s.replace(AFTER_CFG, "  CONFIG['bundle'] = !1;\n" + AFTER_CFG, 1)), 'CONFIG.bundle: approved true, tree has false')
case('change CONFIG.teacherName to the accented form', 1, lambda d: edit(d, LJ, lambda s: s.replace("teacherName: 'Jose'", "teacherName: 'Jos\\u00e9'", 1)), 'CONFIG.teacherName')
# 3. adding / removing a flag fails
case('add a flag (lens: false) to CONFIG', 1, lambda d: edit(d, LJ, lambda s: CFG_ATLAS.sub('atlas: false,\n    lens: false,', s, 1)), 'CONFIG.lens: new flag false')
case('add a flag by a later write CONFIG.newThing = true', 1, lambda d: edit(d, LJ, lambda s: s.replace(AFTER_CFG, '  CONFIG.newThing = true;\n' + AFTER_CFG, 1)), 'CONFIG.newThing: new flag true')
case('remove a flag (ageGate) from CONFIG', 1, lambda d: edit(d, LJ, lambda s: re.sub(r'\n    ageGate: false,[^\n]*', '', s, 1)), 'CONFIG.ageGate: approved false, missing')


def lens_on_even_if_approved(d):
    edit(d, LJ, lambda s: s.replace(AFTER_CFG, '  CONFIG.lens = true;\n' + AFTER_CFG, 1))
    approved(d, lambda a: a['config'].__setitem__('lens', {'value': True}))


case('CONFIG.lens = true fails even when the approved record says true', 1, lens_on_even_if_approved, 'CONFIG.lens is true')
case('PREVIEW marker line fails', 1, lambda d: edit(d, LJ, lambda s: s.replace(AFTER_CFG, '  // PREVIEW BRANCH ONLY: remove before merge\n' + AFTER_CFG, 1)), 'PREVIEW marker line at site/living.js')
case('PREVIEW marker in an html file fails', 1, lambda d: edit(d, 'site/index.html', lambda s: s.replace('</body>', '<!-- PREVIEW -->\n</body>', 1)), 'PREVIEW marker line at site/index.html')
# 4. rights inventory
case('adding a rights file the record does not list fails', 1, lambda d: put_rights(d, RIGHTS), 'rights inventory: site/data/rights/quote-rights.json is in the tree but not in the approved record')
case('rights file listed in the record and unchanged passes', 0, rights_approved, 'rights inventory (1 files)')


def rights_status_changed(d):
    rights_approved(d)
    r = copy.deepcopy(RIGHTS); r['sources']['source-a'] = 'approved'; put_rights(d, r)


def rights_bytes_changed(d):
    rights_approved(d)
    put_rights(d, None, raw=json.dumps(RIGHTS))   # same content, other bytes: sha256 differs, counts do not


def rights_removed(d):
    rights_approved(d)
    os.remove(os.path.join(d, 'site', 'data', 'rights', 'quote-rights.json'))


case('changing a source status in the rights file fails', 1, rights_status_changed, 'sources_by_status')
case('changing the rights file bytes only fails (sha256)', 1, rights_bytes_changed, 'quote-rights.json sha256')
case('removing an approved rights file fails', 1, rights_removed, 'is approved but missing from the tree')
case('changing a source bundle file fails', 1, lambda d: edit(d, 'site/data/bundle/manifest.json', lambda s: s + '\n'), 'source bundle: site/data/bundle/manifest.json sha256')
# 5. robust to formatting, fails closed on what it cannot read
case('reformatted CONFIG (quotes, spacing, !0/!1, comments, trailing comma) with the same values passes', 0, lambda d: edit(d, LJ, reformat), 'ok release flags')
case('a comparison CONFIG.atlas == true is not a write and passes', 0, lambda d: edit(d, LJ, lambda s: s.replace(AFTER_CFG, '  var zz = CONFIG.atlas == true;\n' + AFTER_CFG, 1)), 'ok release flags')
case('Object.assign(CONFIG, ...) fails closed', 1, lambda d: edit(d, LJ, lambda s: s.replace(AFTER_CFG, '  Object.assign(CONFIG, { atlas: true });\n' + AFTER_CFG, 1)), 'CONFIG is passed to a call')
case('a non-literal CONFIG value fails closed', 1, lambda d: edit(d, LJ, lambda s: CFG_ATLAS.sub("atlas: location.hash === '#a',", s, 1)), 'not a plain literal')
case('CONFIG[key] with a computed key fails closed', 1, lambda d: edit(d, LJ, lambda s: s.replace(AFTER_CFG, "  var kk = 'atlas'; CONFIG[kk] = true;\n" + AFTER_CFG, 1)), 'computed key')
case('a second CONFIG object in another site file with a different value fails', 1, lambda d: open(os.path.join(d, 'site', 'extra.js'), 'w').write('var CONFIG = { atlas: true };\n'), 'CONFIG.atlas is set differently')
case('a missing approved record fails', 1, lambda d: os.remove(os.path.join(d, 'tools', 'APPROVED-RELEASE.json')), 'cannot read the approved record')

print('%d passed, %d failed' % (passed, failed))
sys.exit(1 if failed else 0)
