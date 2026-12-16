#!/usr/bin/env python3
"""Release check (M3 plan section 3 step 8, section 17): feature flags and the source/rights inventory in the release tree
must equal what was approved (tools/APPROVED-RELEASE.json). Read only. Standard library only. No network.

What it reads from the release tree (default: the repo this file sits in):
  * every script under site/ (.js, .mjs, .cjs, and each inline <script> in .html/.htm/.xhtml/.svg): each object literal assigned to CONFIG (var/let/const CONFIG = {...} or CONFIG = {...}),
    then every later write to it (CONFIG.x = v, CONFIG['x'] = v), in file order. The result is the effective default CONFIG.
    The JS is tokenised (comments, strings, regex literals and template text are skipped), so spacing, quoting of keys,
    trailing commas and !0 / !1 do not matter. A CONFIG value or write that is not a plain literal, or any other way of
    changing CONFIG (Object.assign(CONFIG, ...), delete CONFIG.x, CONFIG.x++ ...), fails closed. So does any use of CONFIG
    as a plain value (var K = CONFIG, return CONFIG, var { a } = CONFIG ...), because an alias could change it unseen;
    CONFIG reached through window/self/globalThis or by a string key (window['CONFIG']); and CONFIG inside an html
    event attribute (onclick="CONFIG...").
    Round 3: every script is tokenised (not only those that spell CONFIG), and it fails closed on a backslash in code
    (CONF\\u0049G), on CONFIG inside a template ${...}, on CONFIG (also \\u-spelled) inside a string, regex, template
    text or a comment that does not open at the start of its line, and on a / after ) } ++ -- whose regex reading would
    hold a comment opener, quote or backtick (the tokenizer could otherwise skip real code).
  * the rights inventory: every *rights*.json under site/ (the C02 map is site/data/rights/quote-rights.json when present):
    sha256, sources counted by status, quotes counted by kind.
  * the source inventory: every file under site/data/bundle/ (approved Case Theatre scenes): sha256.
It fails (exit 1, one plain line per difference) when any of that differs from the approved record, and always when
  * the effective CONFIG.lens is true (the Lens preview switch), or
  * any text file under site/ (any extension or none; a file is text when its first 8 KB hold no NUL byte and are
    valid UTF-8, so images, fonts, video and PDFs are skipped) has a line with the marker word PREVIEW (upper case).
Exit 0 when everything is equal. Exit 2 on a usage error.

Usage: python3 -I tools/check_release_flags.py [--root DIR] [--approved FILE] [--current]
  --current prints what the tree holds now (JSON) and exits 0; it never writes the approved record.
"""
import codecs
import hashlib
import json
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
JS_EXT = ('.js', '.mjs', '.cjs')
HTML_EXT = ('.html', '.htm', '.xhtml', '.svg')
GLOBAL_NAMES = ('window', 'self', 'globalThis', 'top', 'parent', 'frames')
SCRIPT_RX = re.compile(r'<script\b[^>]*>(.*?)</script\s*>', re.S | re.I)
EVENT_ATTR_RX = re.compile(r'\son[a-z]+\s*=\s*("[^"]*"|\'[^\']*\'|[^\s>]+)', re.I)
CONFIG_RX = re.compile(r'\bCONFIG\b')
PREVIEW_RX = re.compile(r'\bPREVIEW\b')


class Fail(Exception):
    pass


# ---------- a small JS tokeniser (enough to find CONFIG and its literal values) ----------
PUNCT = ['>>>=', '===', '!==', '**=', '<<=', '>>=', '>>>', '...', '&&=', '||=', '??=',
         '=>', '==', '!=', '<=', '>=', '&&', '||', '??', '?.', '++', '--', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=',
         '<<', '>>', '**']
REGEX_AFTER_WORDS = {'return', 'typeof', 'instanceof', 'in', 'of', 'new', 'delete', 'void', 'throw', 'case', 'do', 'else', 'yield', 'await'}
ESC = {'n': '\n', 't': '\t', 'r': '\r', 'b': '\b', 'f': '\f', 'v': '\v', '0': '\0'}


def unescape(body):
    out, i = [], 0
    while i < len(body):
        c = body[i]
        if c != '\\':
            out.append(c); i += 1; continue
        n = body[i + 1] if i + 1 < len(body) else ''
        if n == 'u' and body[i + 2:i + 3] == '{':
            j = body.index('}', i); out.append(chr(int(body[i + 3:j], 16))); i = j + 1
        elif n == 'u':
            out.append(chr(int(body[i + 2:i + 6], 16))); i += 6
        elif n == 'x':
            out.append(chr(int(body[i + 2:i + 4], 16))); i += 4
        elif n in ESC:
            out.append(ESC[n]); i += 2
        elif n in '\r\n':
            i += 2
        else:
            out.append(n); i += 2
    return ''.join(out)


UESC_RX = re.compile(r'\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})')
AMBIG_BEFORE_SLASH = (')', '}', '++', '--')
SKIP_OPENERS = ('/*', '//', "'", '"', '`')


def names_config(text):
    """True when text names CONFIG, also when it is spelled with \\u escapes (CONF\\u0049G)."""
    return bool(CONFIG_RX.search(UESC_RX.sub(lambda m: chr(int(m.group(1) or m.group(2), 16)), text)))


def regex_span(src, i):
    """End index (after the closing /) if src[i] could start a regex literal that closes on the same line, else None."""
    j, n, cls = i + 1, len(src), False
    while j < n:
        if src[j] == '\\': j += 2; continue
        if src[j] in '\r\n': return None
        if src[j] == '[': cls = True
        elif src[j] == ']': cls = False
        elif src[j] == '/' and not cls: return j + 1 if j > i + 1 else None
        j += 1
    return None


def tokenize(src, name, start=0, line=1, expr=False):
    """Tokens as (kind, value, line): kind in id, num, str, tpl, regex, p (punctuation).
    Round 3: fails closed on (N1) a backslash in code (\\u escapes in names), (N2) CONFIG inside a template ${...},
    (N3) CONFIG in anything the tokenizer skips (comment, string, regex, template text), except a comment that opens
    at the start of its line, and on a / after ) } ++ -- whose regex reading would hide a comment, quote or backtick.
    With expr=True it reads one template ${...} part and returns (tokens, index of its closing brace, line)."""
    toks, i, n, depth = [], start, len(src), 0

    def regex_ok():
        if not toks: return True
        k, v, _ = toks[-1]
        if k in ('num', 'str', 'tpl', 'regex'): return False
        if k == 'id': return v in REGEX_AFTER_WORDS
        return v not in (')', ']', '}')

    def line_start(at):
        b = src.rfind('\n', 0, at)
        return src[b + 1:at].strip() == ''

    def hidden(text, what, ln):
        if names_config(text):
            raise Fail('%s:%d: CONFIG inside a %s; the check skips that text, so it fails closed' % (name, ln, what))

    while i < n:
        c = src[i]
        if c == '\n':
            line += 1; i += 1
        elif c.isspace():
            i += 1
        elif src.startswith('//', i):
            j = src.find('\n', i); j = n if j < 0 else j
            if not line_start(i): hidden(src[i:j], 'comment', line)
            i = j
        elif src.startswith('/*', i):
            j = src.find('*/', i + 2)
            if j < 0: raise Fail('%s:%d: unclosed comment' % (name, line))
            if not line_start(i): hidden(src[i:j], 'comment', line)
            line += src.count('\n', i, j); i = j + 2
        elif c in '"\'':
            j = i + 1
            while j < n and src[j] != c:
                if src[j] == '\\': j += 1
                elif src[j] == '\n': raise Fail('%s:%d: unclosed string' % (name, line))
                j += 1
            if j >= n: raise Fail('%s:%d: unclosed string' % (name, line))
            v = unescape(src[i + 1:j])
            if v != 'CONFIG': hidden(src[i + 1:j], 'string', line)   # the exact key 'CONFIG' is judged in config_from
            toks.append(('str', v, line)); i = j + 1
        elif c == '`':
            j, l0, text = i + 1, line, []
            while True:
                if j >= n: raise Fail('%s:%d: unclosed template' % (name, l0))
                if src[j] == '\\': text.append(src[j:j + 2]); j += 2; continue
                if src[j] == '`': break
                if src.startswith('${', j):
                    sub, j, line = tokenize(src, name, j + 2, line, expr=True)
                    if any(t[0] == 'id' and t[1] == 'CONFIG' or t[0] == 'str' and names_config(t[1]) for t in sub):
                        raise Fail('%s:%d: CONFIG inside a template literal ${...}; the check fails closed' % (name, line))
                    text.append('${}'); j += 1; continue
                if src[j] == '\n': line += 1
                text.append(src[j]); j += 1
            raw = ''.join(text)
            hidden(raw, 'template literal', l0)
            toks.append(('tpl', raw, line)); i = j + 1
        elif c == '\\':
            raise Fail('%s:%d: a backslash escape in code (for example \\u in a name); the check cannot read it' % (name, line))
        elif c.isalpha() or c in '_$':
            j = i
            while j < n and (src[j].isalnum() or src[j] in '_$'): j += 1
            if j < n and src[j] == '\\':
                raise Fail('%s:%d: a backslash escape in a name; the check cannot read it' % (name, line))
            toks.append(('id', src[i:j], line)); i = j
        elif c.isdigit() or (c == '.' and i + 1 < n and src[i + 1].isdigit()):
            m = re.match(r'0[xX][0-9a-fA-F_]+|0[bB][01_]+|0[oO][0-7_]+|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?', src[i:])
            toks.append(('num', m.group(0), line)); i += len(m.group(0))
        elif c == '/' and toks and toks[-1][0] == 'p' and toks[-1][1] in AMBIG_BEFORE_SLASH and \
                (lambda e: e is not None and any(o in src[i + 1:e - 1] for o in SKIP_OPENERS))(regex_span(src, i)):
            raise Fail('%s:%d: a / after "%s" could start a regex that holds a comment, quote or backtick; the check cannot tell how JS reads it' % (name, line, toks[-1][1]))
        elif c == '/' and regex_ok():
            j, cls = i + 1, False
            while j < n:
                if src[j] == '\\': j += 2; continue
                if src[j] == '\n': raise Fail('%s:%d: unclosed regex' % (name, line))
                if src[j] == '[': cls = True
                elif src[j] == ']': cls = False
                elif src[j] == '/' and not cls: break
                j += 1
            j += 1
            while j < n and src[j].isalpha(): j += 1
            hidden(src[i:j], 'regex', line)
            toks.append(('regex', src[i:j], line)); i = j
        else:
            if expr and c == '}' and depth == 0:
                return toks, i, line
            if c == '{': depth += 1
            elif c == '}': depth -= 1
            for p in PUNCT:
                if src.startswith(p, i):
                    toks.append(('p', p, line)); i += len(p); break
            else:
                toks.append(('p', c, line)); i += 1
    if expr: raise Fail('%s:%d: unclosed ${ in a template' % (name, line))
    return toks


def literal(toks, k, where):
    """Read one plain literal value at toks[k]. Returns (value, next index). Anything else fails closed."""
    t = toks[k]
    if t[0] == 'p' and t[1] == '!' and k + 1 < len(toks) and toks[k + 1][0] == 'num' and toks[k + 1][1] in ('0', '1'):
        return toks[k + 1][1] == '0', k + 2
    if t[0] == 'p' and t[1] == '-' and k + 1 < len(toks) and toks[k + 1][0] == 'num':
        return -float(toks[k + 1][1]), k + 2
    if t[0] == 'id' and t[1] in ('true', 'false'): return t[1] == 'true', k + 1
    if t[0] == 'id' and t[1] == 'null': return None, k + 1
    if t[0] == 'str': return t[1], k + 1
    if t[0] == 'tpl' and '${' not in t[1]: return unescape(t[1]), k + 1
    if t[0] == 'num':
        v = float(t[1].replace('_', '')) if not t[1][:2].lower() in ('0x', '0b', '0o') else int(t[1].replace('_', ''), 0)
        return (int(v) if isinstance(v, float) and v.is_integer() else v), k + 1
    raise Fail('%s:%d: CONFIG value is not a plain literal (%s); the check cannot read it' % (where, t[2], t[1][:40]))


def parse_object(toks, k, where):
    """toks[k] is '{'. Returns (dict, index after '}')."""
    out, k = {}, k + 1
    while True:
        t = toks[k]
        if t == ('p', '}', t[2]) or (t[0] == 'p' and t[1] == '}'): return out, k + 1
        if t[0] in ('id', 'str') or t[0] == 'num':
            key = t[1]
        else:
            raise Fail('%s:%d: CONFIG key not readable (%s)' % (where, t[2], t[1]))
        if not (toks[k + 1][0] == 'p' and toks[k + 1][1] == ':'):
            raise Fail('%s:%d: CONFIG entry %r is not "key: value"' % (where, t[2], key))
        val, k = literal(toks, k + 2, where)
        if key in out: raise Fail('%s:%d: CONFIG key %r appears twice' % (where, t[2], key))
        out[key] = val
        t = toks[k]
        if t[0] == 'p' and t[1] == ',': k += 1
        elif not (t[0] == 'p' and t[1] == '}'):
            raise Fail('%s:%d: CONFIG value for %r is not a plain literal' % (where, t[2], key))


def config_from(src, rel):
    """Returns (dict of effective values, whether a CONFIG object literal was found)."""
    toks = tokenize(src, rel)
    cfg, found, k = {}, False, 0
    while k < len(toks):
        t = toks[k]
        if t[0] == 'str' and t[1] == 'CONFIG':
            if k and toks[k - 1][0] == 'p' and toks[k - 1][1] == '[':
                raise Fail('%s:%d: CONFIG is reached through a string key ([\'CONFIG\']); the check cannot follow it' % (rel, t[2]))
            raise Fail('%s:%d: CONFIG inside a string; it could be used as a key at run time, so the check fails closed' % (rel, t[2]))
        if not (t[0] == 'id' and t[1] == 'CONFIG'):
            k += 1; continue
        prev = toks[k - 1] if k else ('p', ';', 0)
        if prev[0] == 'p' and prev[1] in ('.', '?.'):
            owner = toks[k - 2] if k >= 2 else ('p', ';', 0)
            if owner[0] == 'id' and owner[1] in GLOBAL_NAMES:
                raise Fail('%s:%d: CONFIG is reached through %s.CONFIG; the check cannot follow it' % (rel, t[2], owner[1]))
            k += 1; continue   # x.CONFIG on any other object is not this CONFIG
        nx = toks[k + 1] if k + 1 < len(toks) else ('p', ';', t[2])
        # CONFIG = { ... }  (with or without var/let/const)
        if nx[0] == 'p' and nx[1] == '=':
            if toks[k + 2][0] == 'p' and toks[k + 2][1] == '{':
                obj, k = parse_object(toks, k + 2, rel)
                if found: raise Fail('%s:%d: CONFIG is assigned a second object' % (rel, t[2]))
                cfg.update(obj); found = True; continue
            raise Fail('%s:%d: CONFIG is assigned something that is not an object literal' % (rel, t[2]))
        # CONFIG.key ... / CONFIG['key'] ...
        key, j = None, None
        if nx[0] == 'p' and nx[1] in ('.', '?.') and toks[k + 2][0] == 'id':
            key, j = toks[k + 2][1], k + 3
        elif nx[0] == 'p' and nx[1] == '[' and toks[k + 2][0] == 'str' and toks[k + 3][1] == ']':
            key, j = toks[k + 2][1], k + 4
        elif nx[0] == 'p' and nx[1] == '[':
            raise Fail('%s:%d: CONFIG[...] with a computed key; the check cannot read it' % (rel, t[2]))
        if key is not None:
            op = toks[j] if j < len(toks) else ('p', ';', t[2])
            pre = toks[k - 1] if k else ('p', ';', 0)
            if pre[0] == 'id' and pre[1] == 'delete' or pre[0] == 'p' and pre[1] in ('++', '--'):
                raise Fail('%s:%d: CONFIG.%s is changed (%s); the check cannot read it' % (rel, t[2], key, pre[1]))
            if op[0] == 'p' and op[1] == '=':
                val, k = literal(toks, j + 1, rel)
                cfg[key] = val; continue
            if op[0] == 'p' and (op[1] in ('++', '--') or (op[1].endswith('=') and op[1] not in ('==', '===', '!=', '!==', '<=', '>=', '=>'))):
                raise Fail('%s:%d: CONFIG.%s is changed with %s; the check cannot read it' % (rel, t[2], key, op[1]))
            k = j; continue
        # CONFIG passed somewhere it could be changed (Object.assign(CONFIG, ...), f(CONFIG) ...): fail closed
        if prev[0] == 'p' and prev[1] in ('(', ',') and not (nx[0] == 'p' and nx[1] in ('.', '[', '?.')):
            raise Fail('%s:%d: CONFIG is passed to a call; the check cannot tell what that call changes' % (rel, t[2]))
        if not (nx[0] == 'p' and nx[1] in ('.', '[', '?.')):
            # var K = CONFIG, return CONFIG, var { a } = CONFIG, export { CONFIG } ...: an alias could change it unseen
            raise Fail('%s:%d: CONFIG is used as a plain value (not CONFIG.key or its own declaration); an alias could change it, so the check fails closed' % (rel, t[2]))
        k += 1
    return cfg, found


def sha256(path):
    with open(path, 'rb') as f: return hashlib.sha256(f.read()).hexdigest()


def walk(root):
    for d, dirs, files in os.walk(root):
        dirs.sort()
        for f in sorted(files): yield os.path.join(d, f)


def is_text(path):
    with open(path, 'rb') as f: head = f.read(8192)
    if b'\0' in head: return False
    try:
        codecs.getincrementaldecoder('utf-8')().decode(head, final=False)
    except UnicodeDecodeError:
        return False
    return True


def scripts_in(path, rel, text):
    """Yields (name, source) for each place in a file that can run JS and mentions CONFIG."""
    if path.endswith(JS_EXT):
        yield rel, text
    elif path.lower().endswith(HTML_EXT):
        for m in SCRIPT_RX.finditer(text):
            body = m.group(1)
            if names_config(body) or '\\' in body:
                line = text.count('\n', 0, m.start(1))   # keep line numbers true to the html file
                yield rel, '\n' * line + body
        for m in EVENT_ATTR_RX.finditer(text):
            if CONFIG_RX.search(m.group(1)):
                raise Fail('%s:%d: CONFIG in an event attribute; the check cannot read it' % (rel, text.count('\n', 0, m.start()) + 1))


def current(root):
    site = os.path.join(root, 'site')
    if not os.path.isdir(site): raise Fail('no site/ folder under ' + root)
    cfg, cfg_files, preview = {}, [], []
    for p in walk(site):
        rel = os.path.relpath(p, root).replace(os.sep, '/')
        if is_text(p):
            with open(p, encoding='utf8', errors='replace') as f: text = f.read()
            for ln, s in enumerate(text.splitlines(), 1):
                if PREVIEW_RX.search(s): preview.append('%s:%d' % (rel, ln))
            for name, src in scripts_in(p, rel, text):
                c, found = config_from(src, name)
                if found or c:
                    for key, v in c.items():
                        if key in cfg and cfg[key] != v:
                            raise Fail('CONFIG.%s is set differently in two files (%s)' % (key, rel))
                        cfg[key] = v
                    if rel not in cfg_files: cfg_files.append(rel)
    rights = {}
    for p in walk(site):
        rel = os.path.relpath(p, root).replace(os.sep, '/')
        if not (os.path.basename(p).lower().endswith('.json') and 'rights' in rel.lower()): continue
        entry = {'sha256': sha256(p)}
        try:
            with open(p, encoding='utf8') as f: data = json.load(f)
        except ValueError:
            raise Fail(rel + ': rights file is not valid JSON')
        if isinstance(data, dict):
            src = data.get('sources')
            if isinstance(src, dict):
                cnt = {}
                for v in src.values(): cnt[str(v)] = cnt.get(str(v), 0) + 1
                entry['sources'] = len(src); entry['sources_by_status'] = dict(sorted(cnt.items()))
            q = data.get('quotes')
            if isinstance(q, list):
                cnt = {}
                for it in q:
                    kd = str(it.get('kind')) if isinstance(it, dict) else '?'
                    cnt[kd] = cnt.get(kd, 0) + 1
                entry['quotes'] = len(q); entry['quotes_by_kind'] = dict(sorted(cnt.items()))
            for flag in ('enabled', 'drop_revoked_sources'):
                if flag in data: entry[flag] = data[flag]
        rights[rel] = entry
    bundle = {}
    bdir = os.path.join(site, 'data', 'bundle')
    if os.path.isdir(bdir):
        for p in walk(bdir): bundle[os.path.relpath(p, root).replace(os.sep, '/')] = sha256(p)
    return {'config': dict(sorted(cfg.items())), 'config_files': cfg_files, 'rights': rights, 'bundle': bundle, 'preview_lines': preview}


def compare(cur, appr):
    diffs = []
    acfg = {k: (v['value'] if isinstance(v, dict) and 'value' in v else v) for k, v in appr.get('config', {}).items()}
    for k in sorted(set(acfg) | set(cur['config'])):
        if k not in cur['config']: diffs.append('CONFIG.%s: approved %s, missing from the tree' % (k, json.dumps(acfg[k])))
        elif k not in acfg: diffs.append('CONFIG.%s: new flag %s, not in the approved record' % (k, json.dumps(cur['config'][k])))
        elif cur['config'][k] != acfg[k] or type(cur['config'][k]) is not type(acfg[k]):
            diffs.append('CONFIG.%s: approved %s, tree has %s' % (k, json.dumps(acfg[k], ensure_ascii=False), json.dumps(cur['config'][k], ensure_ascii=False)))
    if sorted(appr.get('config_files', [])) != sorted(cur['config_files']):
        diffs.append('CONFIG is defined in %s; approved: %s' % (cur['config_files'] or 'no file', appr.get('config_files')))
    for label, key in (('rights inventory', 'rights'), ('source bundle', 'bundle')):
        a, c = appr.get(key, {}).get('files', {}), cur[key]
        for p in sorted(set(a) | set(c)):
            if p not in c: diffs.append('%s: %s is approved but missing from the tree' % (label, p))
            elif p not in a: diffs.append('%s: %s is in the tree but not in the approved record' % (label, p))
            elif a[p] != c[p]:
                if isinstance(c[p], dict):
                    for f in sorted(set(a[p]) | set(c[p])):
                        if a[p].get(f) != c[p].get(f):
                            diffs.append('%s: %s %s: approved %s, tree has %s' % (label, p, f, json.dumps(a[p].get(f)), json.dumps(c[p].get(f))))
                else:
                    diffs.append('%s: %s sha256: approved %s, tree has %s' % (label, p, a[p], c[p]))
    if cur['config'].get('lens') is True:
        diffs.append('CONFIG.lens is true (the Lens preview switch); it must be off for a release')
    for loc in cur['preview_lines']:
        diffs.append('PREVIEW marker line at %s; remove it before a release' % loc)
    return diffs


def main(argv):
    root, approved, show = os.path.dirname(HERE), os.path.join(HERE, 'APPROVED-RELEASE.json'), False
    a = list(argv)
    while a:
        x = a.pop(0)
        if x == '--root' and a: root = os.path.abspath(a.pop(0))
        elif x == '--approved' and a: approved = os.path.abspath(a.pop(0))
        elif x == '--current': show = True
        else:
            print(__doc__.strip().splitlines()[-2]); return 2
    try:
        cur = current(root)
        if show:
            print(json.dumps(cur, indent=1, ensure_ascii=False)); return 0
        try:
            with open(approved, encoding='utf8') as f: appr = json.load(f)
        except (OSError, ValueError) as e:
            raise Fail('cannot read the approved record %s (%s)' % (approved, e))
        diffs = compare(cur, appr)
    except Fail as e:
        print('FAIL release flags: ' + str(e)); return 1
    if diffs:
        print('FAIL release flags: %d difference(s) from %s' % (len(diffs), approved))
        for d in diffs: print('- ' + d)
        return 1
    print('ok release flags: CONFIG (%d flags in %s), rights inventory (%d files), source bundle (%d files) match %s; no PREVIEW line; CONFIG.lens not on'
          % (len(cur['config']), ', '.join(cur['config_files']), len(cur['rights']), len(cur['bundle']), approved))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
