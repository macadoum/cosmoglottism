"""Compile reviewed Kosmoglott articles without changing the historical OCR or media."""
from pathlib import Path
import argparse
import hashlib
import json
import re

ROOT = Path(__file__).resolve().parents[1]
ANNOTATIONS = ROOT / 'sources/annotations/kosmoglott'
OUTPUT = ROOT / 'data/kosmoglott.json'


def read(file):
    return json.loads(file.read_bytes())


def compile_issue(issue, verify_pdf):
    uid = issue['id']
    source = read(ANNOTATIONS / (uid + '.json'))
    assert source['sha1'] == issue['pdf_sha1'], uid
    if verify_pdf:
        pdf = ROOT / 'sources/cache' / uid / 'facsimile.pdf'
        assert hashlib.sha1(pdf.read_bytes()).hexdigest() == source['sha1'], uid
    articles = source['articles']
    assert len({a['id'] for a in articles}) == len(articles)
    assert articles[0]['id'] == 'front'
    pages = []
    for view, label in enumerate(source['labels'], 1):
        # The four anchors in the earlier A32 transcription refer to the supplement.
        anchor = str(view - 8) if uid == 'a32' and view > 8 else (
            'main-' + str(view) if uid == 'a32' else label.removeprefix('Págine '))
        assert re.fullmatch(r'[\w-]+', anchor), label
        pages.append(dict(view=view, label=label, anchor=anchor))
    assert len(pages) == len({p['anchor'] for p in pages}) == issue['views']
    zones = []
    for i, j, left, top, right, bottom in source['regions']:
        assert 0 <= left < right <= 1000 and 0 <= top < bottom <= 1000, uid
        assert 1 <= j <= len(pages)
        zones.append(dict(page='p-' + str(j), article=articles[i]['id'], status='draft',
                          points=[[left,top],[right,top],[right,bottom],[left,bottom]]))
    seen = set()
    leaves = set()
    for i, article in enumerate(articles):
        aid = article['id']
        assert re.fullmatch(r'[-a-z0-9]+', aid) and article['title'].strip()
        assert bool(article.get('right')) == bool(i and articles[i-1].get('beside'))
        if article.get('beside'):
            assert articles[i+1]['right']
        blocks = article['blocks']
        article['view'] = blocks[0]['view']
        remaining = 0
        notes = False
        for block in blocks:
            j = block['view']
            assert block['text'].strip(), (uid, aid, j)
            if block.get('cells'):
                cells = block['cells']
                assert len(set(map(len, cells))) == 1
                block['text'] = ' '.join(' '.join(r) for r in cells)
            if block.get('footnote'):
                assert not remaining
                notes = True
            else:
                assert not notes, (uid, aid, j)
            if block.get('columns'):
                assert not remaining
                remaining = block['columns']
            if block.get('nextColumn'):
                assert remaining > 1
                remaining -= 1
            if block.get('endColumns'):
                assert remaining == 1
                remaining = 0
            if j not in seen:
                assert j == len(seen) + 1 and not notes, (uid, aid, j)
                first = article if block is blocks[0] else block
                first['marker'] = pages[j-1]
                seen.add(j)
            leaves.add((aid, 'p-' + str(j)))
        assert remaining == 0
    assert len(seen) == len(pages)
    assert leaves == {(z['article'], z['page']) for z in zones}, uid
    return dict(path=issue['path'], pages=pages, articles=articles, zones=zones,
                notice='OCR reviset. Alcun lectiones resta íncert. Ples comparar con li facsimile.')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true')
    parser.add_argument('--verify-pdf', action='store_true')
    args = parser.parse_args()
    issues = [i for i in read(ROOT / 'data/catalogue.json')
              if i['series'] == 'A' and i['number'] <= 32 and i.get('pdf_sha1')]
    result = {i['id']: compile_issue(i, args.verify_pdf) for i in issues}
    assert set(result) == {p.stem for p in ANNOTATIONS.glob('a*.json')}
    raw = json.dumps(result, ensure_ascii=False, indent=2) + '\n'
    if args.check:
        assert OUTPUT.read_text('utf8') == raw, 'Rebuild with scripts/import_kosmoglott.py'
    else:
        OUTPUT.write_text(raw, encoding='utf8', newline='\n')
    print(len(result), 'issues,', sum(len(i['pages']) for i in result.values()), 'scans,',
          sum(len(i['articles']) for i in result.values()), 'sections')
