"""Rebuild one isolated issue from the archive and its Cecil Markdown."""
import hashlib
import json
from pathlib import Path
import pypdfium2 as pdfium

def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))

out = Path("pilot/.local/static")
def save(name, value):
    (out / name).write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")

catalog = load("CATALOGUE.json")
edition = next(i for i in catalog if i["id"] == "a38")
pdf = Path("static/facsimiles/a38.pdf")
digest = hashlib.sha1(pdf.read_bytes()).hexdigest()
if digest != edition["pdf_sha1"]:
    raise ValueError("A38 PDF checksum mismatch")
document = pdfium.PdfDocument(pdf)
if len(document) != edition["views"]:
    raise ValueError("Missing scans")
issue = {key: edition[key] for key in ("id", "series", "number", "period", "date",
         "scan", "pdf", "pdf_sha1", "scan_provider", "transcript", "notice", "reuse")}
issue["pages"] = []
issue["iiif"] = "https://iiif.archive.org/iiif/3/Kosmoglott-Cosmoglotta_1927_n038_jan-feb/manifest.json"
assets = Path("scans") / digest
(out / assets).mkdir(parents=True, exist_ok=True)
for n, page in enumerate(document, 1):
    supplement = n > edition["pages"]
    path = assets / f"{n:02}.webp"
    if not (out / path).exists():
        image = page.render(scale=2000 / page.get_width()).to_pil()
        image.save(out / path, quality=91, method=4)
    label = f"Suplement nro 7 · p. {n-edition['pages']}" if supplement else f"Págine {n}"
    issue["pages"].append(dict(id=f"p-{n}", label=label, supplement=supplement,
        width=page.get_width(), height=page.get_height(), scan=path.as_posix(),
        source=edition["pdf"] + f"#page={n}"))

md = Path("pilot/.local/pages/index.md").read_text(encoding="utf-8")
toc = json.loads(next(line for line in md.splitlines() if line.startswith("toc_entries:")).split(": ",1)[1])
authors = load("pilot/a38/authors.json")
issue["articles"] = [dict(id="front", section="front", title="Cosmoglotta · Nr 38", authors=[], kind="masthead")]
for item in toc:
    key = item["id"]
    if md.count(f'id="{key}"') != 1:
        raise ValueError(key)
    issue["articles"].append(dict(**item, section=key, authors=authors.get(key, []), kind="section"))
annotations = load("pilot/a38/zones.json")
ids = {a["id"] for a in issue["articles"]}
zones = annotations["zones"]
assert annotations["pdf_sha1"] == digest
assert ids == {z["article"] for z in zones}
assert {z["page"] for z in zones} == {p["id"] for p in issue["pages"] if not p["supplement"]}
for z in zones:
    assert z["status"] in ("draft","reviewed","validated")
    assert len(z["points"]) >= 3 and all(0 <= v <= 1000 for pair in z["points"] for v in pair)
save("issue.json", issue)
save("zones.json", annotations)
save("navigation.json", [dict(id=i["id"], series=i["series"], number=i["number"], period=i["period"],
    url="https://cosmoglottism.netlify.app" + i["path"]) for i in sorted(catalog,key=lambda i:i["number"])])
