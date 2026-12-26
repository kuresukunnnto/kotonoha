#!/usr/bin/env python3
"""小説・随筆の本文を、青空文庫のテキストからそのまま切り出して js/data/meisaku.js(二次型は js/data/niji2.js)を作る。
使い方: python3 -I tools/meisaku.py 下書き 青空文庫の本文を置いたフォルダー [書き出すファイル名。省略すると meisaku]
下書きの「T 作品 | はじめの言葉 | おわりの言葉 | ア:傍線を引く言葉」が、本文の B 行になる(手で打ち直さない)。"""
import json, os, re, sys

src, folder = sys.argv[1:3]
name_out = sys.argv[3] if len(sys.argv) > 3 else 'meisaku'
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
# 本文で画像になっている字(外字)を、ふつうの字に直す
GAIJI = {'{|うそ}': '{嘘|うそ}', '{|みは}': '{瞠|みは}'}
RUBY = re.compile(r'\{([^{}|]*)\|([^{}|]*)\}')
strip = lambda s: RUBY.sub(r'\1', s)


def find(text, phrase, start=0):
    """ふりがなを除いた文字で探し、もとの文字列での (始め, 終わり) を返す"""
    chars, i = [], 0
    while i < len(text):
        m = RUBY.match(text, i)
        if m:
            for k, c in enumerate(m[1]):
                chars.append((c, m.start() if k == 0 else None, m.end() if k == len(m[1]) - 1 else None))
            i = m.end()
        else:
            chars.append((text[i], i, i + 1)); i += 1
    flat = ''.join(c for c, _, _ in chars)
    at = flat.find(phrase, start)
    if at < 0: raise SystemExit(f'見つからない: {phrase}')
    a, b = chars[at][1], chars[at + len(phrase) - 1][2]
    if a is None or b is None: raise SystemExit(f'ふりがなの途中で切れる: {phrase}')
    return a, b


out, quotes, unit, pos = [], {}, None, 0
for line in open(src, encoding='utf8').read().split('\n'):
    if line.startswith('# '): unit, pos = line[2:].split(' | ')[0], 0
    if not line.startswith('T '): out.append(line); continue
    name, head, tail, *marks = [x.strip() for x in line[2:].split(' | ')]
    text = open(os.path.join(folder, name + '.txt'), encoding='utf8').read()
    for g, c in GAIJI.items(): text = text.replace(g, c)
    text = text[pos:]; a, _ = find(text, head); rest = text[a:]; _, b = find(rest, tail); body = rest[:b]; pos += a + b
    body = re.sub(r'\n\s*\n?　*', '／', body).replace('／／', '／').strip()
    if re.search(r'\{\|', body): raise SystemExit(f'外字: {unit} {head}')
    quotes.setdefault(unit, []).append(strip(body))
    for mark in [m for m in (marks[0].split(';') if marks else []) if m]:
        label, phrase = mark.split(':', 1); x, y = find(body, phrase)
        body = f'{body[:x]}_{label}:{body[x:y]}_{body[y:]}'
    out.append('B ' + body)
text = '\n'.join(out).strip()
if '`' in text or '${' in text: raise SystemExit('テンプレート文字列に使えない文字がある')
with open(os.path.join(root, f'js/data/{name_out}.js'), 'w', encoding='utf8') as f:
    f.write('// 著作権の切れた文章。本文(B の行)は青空文庫のテキストから tools/meisaku.py が切り出したもの。手で直さない\nexport default String.raw`\n' + text + '\n`;\n')
print(len(quotes), '作品', {k: sum(map(len, v)) for k, v in quotes.items()})
