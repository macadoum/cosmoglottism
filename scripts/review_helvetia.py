"""Rebuild both Swiss readers from the edited transcriptions and the original leaves."""
from pathlib import Path
from collections import defaultdict
import json


def join_paragraphs(article):
    """Retain a searchable, addressable segment for each leaf within a paragraph."""
    result = []
    columns = False
    last = None
    for block in article['blocks']:
        columns |= 'columns' in block
        plain = not columns and set(block) <= {'text', 'view'}
        if plain and last and block['view'] == last['view'] + 1 and block['text'][0].islower():
            if last['text'].endswith('-') and last['text'][-2:-1].isalpha():
                word, sep, rest = block['text'].partition(' ')
                if sep and rest:
                    last['text'] = last['text'][:-1] + word
                    block['text'] = rest
            if last['text'][-1].isalpha() or last['text'].endswith((',', ';')):
                if 'segments' not in result[-1]:
                    result[-1] = dict(view=last['view'], segments=[last])
                result[-1]['segments'].append(block)
                result[-1]['text'] = ' '.join(s['text'] for s in result[-1]['segments'])
                last = block
                continue
        result.append(block)
        last = block if plain else None
        if block.get('endColumns'):
            columns = False
    article['blocks'] = result


def revise(record, content):
    uid = record['id']
    source = Path(__file__).resolve().parents[1] / 'sources' / 'annotations' / 'helvetia' / (uid + '.json')
    articles = json.loads(source.read_bytes())['articles']
    old = {a['view']: a['id'] for a in content['articles'] if a['ocr']}
    direct = {a['id'] for a in articles}
    assert len(direct) == len(articles)
    assert all(a['id'] in direct for a in content['articles'] if not a['ocr'])
    originals = {(z['article'], z['page']): z for z in content['zones']}
    leaves = defaultdict(dict)
    for a in articles:
        assert a['title'].strip() and not a['title'].startswith('Image ')
        a['ocr'] = False
        join_paragraphs(a)
        columns = remaining = 0
        notes = False
        for b in [a, *a['blocks']]:
            if b is not a:
                assert b['text'].strip() and not (notes and not b.get('footnote'))
                notes = b.get('footnote', False)
                if 'columns' in b:
                    assert not columns, (uid, a["id"])
                    columns = remaining = b['columns']
                if b.get('nextColumn'):
                    assert remaining > 1
                    remaining -= 1
                if b.get('endColumns'):
                    assert remaining == 1
                    columns = remaining = 0
            for part in b.get('segments', [b]):
                assert 1 <= part['view'] <= len(content['pages'])
                leaves[part['view']].setdefault(a['id'], (part, a))
        assert not columns

    zones, aliases = [], {}
    for page in content['pages']:
        j = page['view']
        parts = list(leaves[j].values())
        if not parts:
            page['unprinted'] = True
            continue
        first, owner = parts[0]
        first.update(folio=j, legacyPrefix='ocr-')
        if j in old and old[j] not in direct:
            aliases[old[j]] = owner['id']
            first['anchor'] = old[j]
        # The position of the next title bounds the previous article.
        # Keep the separately mapped side-by-side jokes in Svissia 7.
        starts = []
        for n, (part, a) in enumerate(parts):
            y = a['top'] if part is a else 32
            starts.append(min(970-18*(len(parts)-n), max(y, starts[-1]+18 if n else 20)))
        for n, (part, a) in enumerate(parts):
            key = (a['id'], page['id'])
            if uid == 'h192812' and j == 19 and key in originals:
                zones.append(originals[key])
                continue
            y, end = starts[n], starts[n+1]-1 if n+1 < len(parts) else 969
            zone = dict(article=a['id'], page=page['id'], status='draft',
                        points=[[48,y],[958,y],[958,end],[48,end]])
            if 'anchor' in part:
                zone['anchor'] = part['anchor']
            zones.append(zone)
    assert set(old.values()) <= direct | aliases.keys(), uid
    for a in articles:
        del a['top']
    content.update(articles=articles, zones=zones, aliases=aliases)
    notice = 'OCR reviset. Li zones es aproximativ. Ples comparar li textu con li facsimile.'
    if uid == 'h193007':
        notice += ' Li transcription de PBworks fini sur págine 76.'
    if uid == 'h193211':
        notice += ' Li date in li cap (image 3) es 1933. Li catalog del ÖNB indica 1932.'
    record.update(revised=True, hasOCR=False, notice=notice,
                  status=('PBworks + ' if record['transcript'] else '') + 'OCR reviset')
