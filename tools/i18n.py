#!/usr/bin/env python3
# SPDX-License-Identifier: GPL-2.0-or-later
"""Minimal gettext helper (no system gettext needed).

  tools/i18n.py extract            -> po/<domain>.pot from _('...') calls
  tools/i18n.py compile <outdir>   -> <outdir>/locale/<lang>/LC_MESSAGES/<domain>.mo
"""
import ast
import json
import re
import struct
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DOMAIN = json.loads((ROOT / 'metadata.json').read_text())['gettext-domain']
SOURCES = ['extension.js', 'tailscale.js', 'prefs.js']
CALL = re.compile(r"""_\(\s*'((?:[^'\\]|\\.)*)'\s*\)""")


def po_escape(s):
    return s.replace('\\', '\\\\').replace('"', '\\"').replace('\n', '\\n')


def extract():
    seen = {}
    for src in SOURCES:
        text = (ROOT / src).read_text()
        for m in CALL.finditer(text):
            msg = ast.literal_eval("'" + m.group(1) + "'")
            line = text.count('\n', 0, m.start()) + 1
            seen.setdefault(msg, []).append(f'{src}:{line}')
    out = ['msgid ""', 'msgstr ""',
           '"Content-Type: text/plain; charset=UTF-8\\n"', '']
    for msg, refs in seen.items():
        out += [f'#: {" ".join(refs)}', f'msgid "{po_escape(msg)}"', 'msgstr ""', '']
    pot = ROOT / 'po' / f'{DOMAIN}.pot'
    pot.write_text('\n'.join(out))
    print(f'{pot.relative_to(ROOT)}: {len(seen)} strings')


def parse_po(path):
    entries, cur, key = {}, {}, None
    def flush():
        if 'msgid' in cur and cur.get('msgstr'):
            entries[cur['msgid']] = cur['msgstr']
    for line in path.read_text().splitlines() + ['']:
        line = line.strip()
        if line.startswith('msgid '):
            flush(); cur = {}; key = 'msgid'
            cur[key] = ast.literal_eval(line[6:])
        elif line.startswith('msgstr '):
            key = 'msgstr'; cur[key] = ast.literal_eval(line[7:])
        elif line.startswith('"') and key:
            cur[key] += ast.literal_eval(line)
        elif not line:
            key = None
    flush()
    return entries


def write_mo(entries, path):
    keys = sorted(entries)
    ids = [k.encode() for k in keys]
    strs = [entries[k].encode() for k in keys]
    n = len(keys)
    koff = 7 * 4
    voff = koff + n * 8
    data_start = voff + n * 8
    table_k, table_v, blob = [], [], b''
    for s in ids:
        table_k.append((len(s), data_start + len(blob))); blob += s + b'\0'
    for s in strs:
        table_v.append((len(s), data_start + len(blob))); blob += s + b'\0'
    out = struct.pack('<7I', 0x950412de, 0, n, koff, voff, 0, 0)
    for l, o in table_k + table_v:
        out += struct.pack('<2I', l, o)
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(out + blob)


def compile_all(outdir):
    for po in sorted((ROOT / 'po').glob('*.po')):
        entries = parse_po(po)
        mo = Path(outdir) / 'locale' / po.stem / 'LC_MESSAGES' / f'{DOMAIN}.mo'
        write_mo(entries, mo)
        print(f'{po.name}: {len(entries) - (1 if "" in entries else 0)} translated -> {mo}')


if __name__ == '__main__':
    if sys.argv[1:] == ['extract']:
        extract()
    elif len(sys.argv) == 3 and sys.argv[1] == 'compile':
        compile_all(sys.argv[2])
    else:
        sys.exit(__doc__)
