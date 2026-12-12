"""Crop documented scan regions and build local facsimile pages."""

import io
import json
import shutil
from functools import lru_cache

import pypdfium2 as pdfium
from PIL import Image, ImageOps

from fetch_sources import CACHE, ROOT, canvases, painting


@lru_cache(maxsize=32)
def source_view(identifier, page, pdf):
    cache = CACHE / identifier
    if pdf:
        with pdfium.PdfDocument(cache / "facsimile.pdf") as document:
            return document[page - 1].render(scale=1.5).to_pil().copy()
    with Image.open(cache / f"p{page:03}.jpg") as scan:
        return ImageOps.exif_transpose(scan).copy()


def image_bytes(image, kind, **settings):
    output = io.BytesIO()
    image.save(output, format=kind, **settings)
    return output.getvalue()


def save(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists() or path.read_bytes() != data:
        path.write_bytes(data)


def write_facsimile(issue, edition_path, entries):
    identifier = issue["id"]
    front = {"title": f'Facsimile · Cosmoglotta {issue["series"]} {issue["number"]}',
             "layout": "facsimile", "edition": edition_path, "source": issue["scan"],
             "provider": issue["scan_provider"]}
    if "pdf" in issue:
        target = ROOT / f"static/facsimiles/{identifier}.pdf"
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(CACHE / identifier / "facsimile.pdf", target)
        front["pdf"] = f"/facsimiles/{identifier}.pdf"
    else:
        front["scans"] = entries
    record = "\n".join(f"{key}: {json.dumps(value, ensure_ascii=False)}" for key, value in front.items())
    save(ROOT / f"pages/facsimile/{identifier}.md", f"---\n{record}\n---\n".encode())


def restore(issue, specifications):
    identifier = issue["id"]
    entries, assets, sources = [], [], {}
    if "iiif" in issue:
        manifest = json.loads((CACHE / identifier / "iiif.json").read_bytes())
        for canvas in canvases(manifest, issue["iiif_pages"]):
            page = int(canvas["label"]["none"][0])
            painting_url = painting(canvas)["id"]
            original = source_view(identifier, page, False)
            preview = original.copy()
            preview.thumbnail((1160, 1700), Image.Resampling.LANCZOS)
            relative = f"facsimiles/{identifier}/p{page:03}.webp"
            save(ROOT / "static" / relative, image_bytes(preview, "WEBP", quality=86, method=5))
            entries.append({"page": page, "file": f"/{relative}", "source": painting_url,
                            "width": preview.width, "height": preview.height})
            sources[page] = painting_url
    for spec in specifications:
        page = spec.get("view", spec["page"])
        image = source_view(identifier, page, "pdf" in issue)
        left, top, right, bottom = spec["box"]
        if not (0 <= left < right <= 1 and 0 <= top < bottom <= 1):
            raise ValueError(f"{identifier} : recadrage hors de la page {page}")
        crop = image.crop((round(left * image.width), round(top * image.height),
                           round(right * image.width), round(bottom * image.height)))
        stem = spec["id"]
        original = ROOT / f"illustrations/originales/{identifier}/{stem}.png"
        save(original, image_bytes(crop, "PNG", optimize=True))
        crop.thumbnail((1320, 1600), Image.Resampling.LANCZOS)
        relative = f"illustrationes/{identifier}/{stem}.webp"
        save(ROOT / "static" / relative, image_bytes(crop, "WEBP", quality=91, method=6))
        source = sources.get(page) or f'{issue.get("pdf")}#page={page}'
        assets.append(dict(spec, issue=identifier, source=source, source_credit=issue["scan_provider"],
                           width=crop.width, height=crop.height, web=f"/{relative}",
                           original=original.relative_to(ROOT).as_posix()))
    record = json.dumps(assets, ensure_ascii=False, indent=2) + "\n"
    save(ROOT / f"data/illustrations/{identifier}.json", record.encode())
    edition = f'/numeros/{issue["series"].lower()}/{issue["year"]}/{issue["number"]:03}/'
    write_facsimile(issue, edition, entries)
    print(f"{identifier}: {len(assets)} éléments graphiques, {issue['views']} vues")


if __name__ == "__main__":
    issues = json.loads((ROOT / "sources/pilotes.json").read_bytes())
    specifications = json.loads((ROOT / "sources/illustrations.json").read_bytes())
    for issue in issues:
        restore(issue, specifications[issue["id"]])
