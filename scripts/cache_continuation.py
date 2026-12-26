"""Only fetch missing PDFs, pinned to the reviewed GitHub tree."""
import hashlib,json
from pathlib import Path
from urllib.request import urlopen
root=Path(__file__).resolve().parents[1]
manifest=json.loads((root/'sources/continuation.json').read_bytes())
cache=root/'sources/cache/continuation/pdf'
cache.mkdir(parents=True,exist_ok=True)
for uid,source in manifest['issues'].items():
    url='https://raw.githubusercontent.com/occidental-lang/occidental-lang.github.io/'+manifest['revision']+'/'+source['path']
    dest=cache/Path(source['path']).name
    if dest.exists():
        payload=dest.read_bytes()
    else:
        with urlopen(url,timeout=90) as response:
            payload=response.read()
    if not payload.startswith(b'%PDF') or hashlib.sha256(payload).hexdigest()!=source['sha256']:
        raise ValueError(f'Unexpected file for {uid}')
    if not dest.exists():dest.write_bytes(payload)
    print(uid)
