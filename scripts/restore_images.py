"""Crop documented scan regions and build local facsimile pages."""

import argparse
import io
import json
import shutil
from functools import lru_cache

import pypdfium2 as pdfium
from PIL import Image, ImageDraw, ImageOps

from fetch_sources import CACHE, ROOT, iiif_views, painting, published_pdf_views


@lru_cache(maxsize=32)
def source_view(identifier, page, pdf, jacket=False):
    cache = CACHE / identifier
    if pdf:
        with pdfium.PdfDocument(cache / ("jacket.pdf" if jacket else "facsimile.pdf")) as document:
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


def write_pdf(issue, target):
    cache = CACHE / issue["id"]
    selected = issue.get("pdf_facsimile_views")
    if selected is None:
        shutil.copyfile(cache / "facsimile.pdf", target)
        return
    with pdfium.PdfDocument.new() as output:
        jacket = issue.get("pdf_jacket")
        if jacket:
            with pdfium.PdfDocument(cache / "jacket.pdf") as original:
                output.import_pages(original, [page - 1 for page in jacket["front"]])
        with pdfium.PdfDocument(cache / "facsimile.pdf") as original:
            output.import_pages(original, [page - 1 for page in selected])
        if jacket:
            with pdfium.PdfDocument(cache / "jacket.pdf") as original:
                output.import_pages(original, [page - 1 for page in jacket["back"]])
        if len(output) != issue["views"]:
            raise ValueError(f'{issue["id"]} : nombre de vues du fac-similé inattendu')
        output.save(target)


def write_facsimile(issue, edition_path, entries):
    identifier = issue["id"]
    name = "Kosmoglott" if issue["edition"] == "Kosmoglott" else "Cosmoglotta"
    front = {"title": f'Facsimile · {name} {issue["series"]} {issue.get("number_label", issue["number"])}',
             "layout": "facsimile", "edition": edition_path, "source": issue["scan"],
             "provider": issue["scan_provider"]}
    if "pdf" in issue:
        target = ROOT / f"static/facsimiles/{identifier}.pdf"
        target.parent.mkdir(parents=True, exist_ok=True)
        write_pdf(issue, target)
        front["pdf"] = f"/facsimiles/{identifier}.pdf"
    else:
        front["scans"] = entries
    record = "\n".join(f"{key}: {json.dumps(value, ensure_ascii=False)}" for key, value in front.items())
    save(ROOT / f"pages/facsimile/{identifier}.md", f"---\n{record}\n---\n".encode())


def restore(issue, specifications):
    identifier = issue["id"]
    entries, assets, sources, print_pages, scan_views = [], [], {}, [], {}
    if "pdf" in issue and issue["pages"]:
        first_view = issue.get("pdf_first_view", 1)
        views = issue.get("pdf_views", range(first_view, first_view + issue["pages"]))
        if len(views) != issue["pages"] or sorted(set(views)) != list(views):
            raise ValueError(f"{identifier} : liste de vues non valide")
        with pdfium.PdfDocument(CACHE / identifier / "facsimile.pdf") as document:
            if not views or not 1 <= views[0] <= views[-1] <= len(document):
                raise ValueError(f"{identifier} : vue hors du fac-similé")
            published = published_pdf_views(issue)
            for position, view in enumerate(views):
                page = issue.get("pdf_print_start", 1) + position
                scan_views[page] = view
                width, height = document.get_page_size(view - 1)
                print_pages.append({"page": page, "ratio": round(height / width, 6),
                                    "source": f'/facsimiles/{identifier}.pdf#page={published[view]}'})
                if str(page) in issue.get("page_labels", {}):
                    print_pages[-1]["label"] = issue["page_labels"][str(page)]
    if "iiif" in issue:
        scan_only = set(issue.get("iiif_scan_only", []))
        for page, canvas in iiif_views(issue, CACHE / identifier):
            painting_url = painting(canvas)["id"]
            original = source_view(identifier, page, False)
            preview = original.copy()
            preview.thumbnail((1160, 1700), Image.Resampling.LANCZOS)
            relative = f"facsimiles/{identifier}/p{page:03}.webp"
            save(ROOT / "static" / relative, image_bytes(preview, "WEBP", quality=86, method=5))
            label = issue.get("page_labels", {}).get(str(page))
            entry = {"page": page, "file": f"/{relative}", "source": painting_url,
                     "width": preview.width, "height": preview.height}
            if label is not None:
                entry["label"] = label
            entries.append(entry)
            if page not in scan_only:
                frame = {"page": page, "ratio": round(original.height / original.width, 6),
                         "source": f'/facsimile/{identifier}/#scan-{page}'}
                if label is not None:
                    frame["label"] = label
                print_pages.append(frame)
            sources[page] = painting_url
            scan_views[page] = page
    for spec in specifications:
        page = spec.get("view", scan_views.get(spec["page"], spec["page"]))
        jacket = issue.get("pdf_jacket") if spec["role"] == "cover" else None
        image = source_view(identifier, page, "pdf" in issue, bool(jacket))
        left, top, right, bottom = spec["box"]
        if not (0 <= left < right <= 1 and 0 <= top < bottom <= 1):
            raise ValueError(f"{identifier} : recadrage hors de la page {page}")
        crop_x, crop_y = round(left * image.width), round(top * image.height)
        crop = image.crop((crop_x, crop_y, round(right * image.width), round(bottom * image.height)))
        stem = spec["id"]
        original = ROOT / f"illustrations/originales/{identifier}/{stem}.png"
        save(original, image_bytes(crop, "PNG", optimize=True))
        if spec.get("isolate") or spec.get("ellipses"):
            alpha = Image.new("L", crop.size, 0)
            mask = ImageDraw.Draw(alpha)
            for kind, draw in (("isolate", mask.rectangle), ("ellipses", mask.ellipse)):
                for x1, y1, x2, y2 in spec.get(kind, []):
                    draw((round(x1 * image.width) - crop_x, round(y1 * image.height) - crop_y,
                          round(x2 * image.width) - crop_x, round(y2 * image.height) - crop_y), fill=255)
            crop = crop.convert("RGBA")
            crop.putalpha(alpha)
        crop.thumbnail((1320, 1600), Image.Resampling.LANCZOS)
        relative = f"illustrationes/{identifier}/{stem}.webp"
        save(ROOT / "static" / relative, image_bytes(crop, "WEBP", quality=91, method=6))
        source = sources[page] if "iiif" in issue else f'{(jacket or issue)["pdf"]}#page={page}'
        assets.append(dict(spec, issue=identifier, source=source, source_credit=issue["scan_provider"],
                           width=crop.width, height=crop.height, web=f"/{relative}",
                           original=original.relative_to(ROOT).as_posix()))
    record = json.dumps(assets, ensure_ascii=False, indent=2) + "\n"
    save(ROOT / f"data/illustrations/{identifier}.json", record.encode())
    for frame in print_pages:
        frame["figures"] = [
            {name: asset[name] for name in ("id", "box", "width", "height", "web", "alt", "source")}
            for asset in assets if asset["page"] == frame["page"]
            and asset.get("view", scan_views[asset["page"]]) == scan_views[frame["page"]]
        ]
    record = json.dumps(print_pages, ensure_ascii=False, indent=2) + "\n"
    save(ROOT / f"static/pagines/{identifier}.json", record.encode())
    edition = f'/numeros/{issue["series"].lower()}/{issue["year"]}/{issue["number"]:03}/'
    if "pdf" in issue or "iiif" in issue:
        write_facsimile(issue, edition, entries)
    print(f"{identifier}: {len(assets)} éléments graphiques, {issue['views']} vues")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("ids", nargs="*")
    selected = set(cli.parse_args().ids)
    issues = json.loads((ROOT / "sources/pilotes.json").read_bytes())
    specifications = json.loads((ROOT / "sources/illustrations.json").read_bytes())
    if selected - specifications.keys():
        cli.error("Numéro inconnu")
    for issue in issues:
        if not selected or issue["id"] in selected:
            restore(issue, specifications[issue["id"]])
