"""Cache independent views by source fingerprint. No modification of the PDFs."""
import hashlib
import json
from pathlib import Path
import pypdfium2 as pdfium
from PIL import Image

def pdf_sources(edition):
    """Match the assembled facsimile to the original pages, including separate jackets."""
    jacket = edition.get("pdf_jacket", {})
    sequence = edition.get("pdf_facsimile_views", range(1, edition["views"]+1))
    sources = ([(jacket["pdf"], n) for n in jacket.get("front", [])]
               + [(edition["pdf"], n) for n in sequence]
               + [(jacket["pdf"], n) for n in jacket.get("back", [])])
    if len(sources) != edition["views"]:
        raise ValueError(f'{edition["id"]}: invalid PDF assembly')
    return sources


def numbered_views(edition):
    """Positions of numbered folios in the reader, skipping interleaved inserts."""
    first = edition.get("pdf_first_view", 1)
    original = edition.get("pdf_views", range(first, first+edition["pages"]))
    positions = {n: i for i,(url,n) in enumerate(pdf_sources(edition),1) if url == edition["pdf"]}
    return [positions[n] for n in original]


def render(edition, out):
    source = Path("static/facsimiles") / (edition["id"] + ".pdf")
    key = hashlib.sha1(source.read_bytes()).hexdigest()
    sources = pdf_sources(edition)
    if key != edition.get("published_pdf_sha1", edition["pdf_sha1"]):
        raise ValueError(f"{source}: fingerprint mismatch")
    root = out / key
    root.mkdir(exist_ok=True, parents=True)
    views = []
    with pdfium.PdfDocument(source) as pdf:
        if len(pdf) != edition["views"]:
            raise ValueError(f"{source}: view count mismatch")
        for n, page in enumerate(pdf,1):
            large, small = f"{n:02}.webp", f"{n:02}-s.webp"
            if not (root/large).exists():
                page.render(scale=2000/page.get_width()).to_pil().save(root/large,quality=91,method=3)
            if not (root/small).exists():
                with Image.open(root/large) as im:
                    im.thumbnail((420,800))
                    im.save(root/small, quality=80)
            url, original = sources[n-1]
            views.append(dict(width=page.get_width(),height=page.get_height(),
                view=n,scan=f"/lectura/scans/{key}/{large}",preview=f"/lectura/scans/{key}/{small}",
                source=url+f"#page={original}"))
    return views

def render_issue(edition):
    render(edition, Path("pilot/.local/static/lectura/scans"))
    return edition["id"]


if __name__ == "__main__":
    from concurrent.futures import ProcessPoolExecutor
    plan = json.loads(Path("pilot/publications.json").read_text(encoding="utf-8"))
    catalog = json.loads(Path("CATALOGUE.json").read_text(encoding="utf-8"))
    # PDFium must run in separate processes for parallel rendering.
    issues = [e for e in catalog if e["series"] == "A" and e["id"] in plan and e.get("pdf")]
    with ProcessPoolExecutor(max_workers=3) as pool:
        for uid in pool.map(render_issue, issues):
            print(uid, flush=True)
