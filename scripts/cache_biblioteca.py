"""Download all non-periodical resources at a verified revision."""
import json,urllib.request as u,urllib.parse,hashlib,time,re,sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
cache=Path(sys.argv[1])
cache.mkdir(exist_ok=True,parents=True)
f=cache/'tree.json'
if not f.exists():u.urlretrieve('https://api.github.com/repos/occidental-lang/occidental-lang.github.io/git/trees/9618fd5033e01c199459f3a1740a98522e17b0cb?recursive=1',f)
repo=json.loads(f.read_bytes())
assert not repo['truncated']
files=[t for t in repo['tree'] if t['path'].startswith('resources/') and t['type']=='blob' and not re.match('resources/(Cosmoglotta_|Cg_?3)',t['path'])]
print(repo['sha'],len(files),sum(t['size'] for t in files),flush=True)
def get(t):
 name=t['path'][10:]
 assert Path(name).name==name and Path(name).suffix in ('.pdf','.txt')
 f=cache/'pdf'/name
 f.parent.mkdir(exist_ok=True,parents=True)
 for i in range(5):
  try:
   data=f.read_bytes() if f.exists() else u.urlopen('https://raw.githubusercontent.com/occidental-lang/occidental-lang.github.io/'+repo['sha']+'/'+urllib.parse.quote(t['path']),timeout=90).read()
   assert hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()==t['sha']
   assert data[:4]==b'%PDF' or name.endswith('.txt')
   if not f.exists():f.write_bytes(data)
   print(name,len(data),flush=True);return
  except Exception as e:
   if i==4:raise
   time.sleep(2**i)
with ThreadPoolExecutor(5) as pool:list(pool.map(get,files))
