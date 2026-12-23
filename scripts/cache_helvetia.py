"""Recreate missing Helvetia cache files and WebP derivatives from the edition catalogue."""
from io import BytesIO
from pathlib import Path
from urllib.request import urlopen
import json
from PIL import Image
from lxml import html

root=Path(__file__).resolve().parents[1]
cache=root/'sources/cache/helvetia'
def read(file):return json.loads(file.read_bytes())
def fetch(url,file,validate):
    if file.exists():return
    file.parent.mkdir(parents=True,exist_ok=True)
    with urlopen(url,timeout=60) as response:
        payload=response.read()
    validate(payload)
    file.write_bytes(payload)

def check_wiki(payload):
    html.fromstring(payload).get_element_by_id('wikipage-inner')

def check_image(payload):
    with Image.open(BytesIO(payload)) as im:im.verify()

records=read(root/'data/helvetia.json')
content=read(root/'data/bulletins.json')
for i,item in enumerate(records,1):
    if item['transcript']:
        fetch(item['transcript'],cache/'pb'/f'{i:02}.html',check_wiki)
    for page in content[item['id']]['pages']:
        scan=root/'static'/page['scan'].lstrip('/')
        preview=root/'static'/page['preview'].lstrip('/')
        key=scan.parent.name
        fetch(item['iiif'],cache/'iiif'/(key+'.json'),json.loads)
        jpg=cache/'scans'/key/(scan.stem+'.jpg')
        fetch(page['source'].replace('/full/max/',f"/full/{page['width']},/"),jpg,check_image)
        if scan.exists() and preview.exists():continue
        scan.parent.mkdir(parents=True,exist_ok=True)
        with Image.open(jpg) as original:
            im=original.convert('RGB')
            if not scan.exists():im.save(scan,quality=78,method=3)
            if not preview.exists():
                im.thumbnail((525,525))
                im.save(preview,quality=72,method=3)
    print(item['id'],key)
