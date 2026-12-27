"""Build the standalone review page using only Python's standard library."""
import json
from pathlib import Path
import re
import sys

base = Path(__file__).parent
def read(name):
    return (base / name).read_text(encoding='utf-8')

items = json.loads(read('modules.json'))
factories = []
for x in items:
    slug = x['slug']
    if not re.fullmatch('[a-z]+', slug):
        raise ValueError(slug)
    files = {name: read(f'modules/{slug}/{name}') for name in
             ('index.mjs', 'style.css', 'checks.mjs', 'NOTES.md', 'brief.json')}
    meta = json.loads(files['brief.json'])
    i = int(x['seq'])
    group = ('Разминка' if i <= 6 else 'Лаборатория' if i <= 12 else 'Экспедиция')
    labels = {'P3': 'Исследование по методике физики', 'P1': 'Крауч и др. · 2004', 'P2': 'Миллер и др. · 2013', 'R1':'Фоксфорд', 'R2':'Умскул', 'R4':'ЯКласс', 'R6':'ИнтернетУрок', 'R7':'Сириус.Курсы', 'R8':'Олимпиада.ру'}
    refs = [dict(name=labels.get(r['id'], r['name']), url=r['url']) for r in meta['research']]
    x.update(group=group, css=files['style.css'], refs=refs, files=files)
    code = re.sub(r'^export\s+(?=(?:async\s+)?(?:function|const|let|class|var)\b)',
                  '', files['index.mjs'], flags=re.M)
    if '</script' in code.lower() or re.search(r'^(?:export|import)\b', code, re.M):
        raise ValueError(f'Unsupported module syntax in {slug}')
    factories.append(f'REGISTRY["{slug}"]=(()=>{{\n{code}\nreturn mount;}})();\n')

app = '\n'.join(map(read, ('figures.js', 'zip.js', 'studio.js')))

payload = json.dumps(items, ensure_ascii=False).replace('<', r'\u003c')
html = (read('studio.html').replace('/*SKIN*/', read('skin.css') + '\n' + read('game.css'))
        .replace('/*FACTORIES*/', ''.join(factories)).replace('/*APP*/', app)
        .replace('/*BUNDLE*/', payload))
Path(sys.argv[1] if len(sys.argv)>1 else 'studio-preview.html').write_text(html, encoding='utf-8')
