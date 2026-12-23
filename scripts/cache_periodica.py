"""Recover missing original files for the digital periodicals, without touching existing files."""
from pathlib import Path
from urllib.request import urlopen
import json
import hashlib
from lxml import etree

root=Path(__file__).resolve().parents[1]
cache=root/'sources/cache/periodica'
catalog=json.loads((root/'sources/periodica.json').read_bytes())

def get(url,path,sha=None):
    if path.exists():
        payload=path.read_bytes()
    else:
        with urlopen(url,timeout=90) as response:
            payload=response.read()
    if sha:
        if hashlib.sha256(payload).hexdigest()!=sha:
            raise ValueError(f'Unexpected file content for {url}')
    elif etree.fromstring(payload,etree.XMLParser(resolve_entities=False,no_network=True)).tag!='DjVuXML':
        raise ValueError(f'Unexpected OCR content for {url}')
    if not path.exists():
        path.parent.mkdir(parents=True,exist_ok=True)
        path.write_bytes(payload)

for item in catalog:
    uid=item['id']
    get(item['pdf'],cache/f'pdf/{uid}.pdf',item['sha256'])
    if item.get('ocrSource'):get(item['ocrSource'],cache/f'xml/{uid}.xml')
    print(uid)
