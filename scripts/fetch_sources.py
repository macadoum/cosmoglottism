"""Cache the pilot transcriptions and the explicitly selected scan pages."""

import argparse
import hashlib
import json
import subprocess
import time
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "sources/cache"
BIBLIOGRAPHY = "https://occidental-lang.com/cosmoglotta/planDeAparition.html"


def fetch(url, destination, kind, expected_sha1=None):
    if destination.exists():
        return
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary = destination.with_suffix(destination.suffix + ".part")
    try:
        subprocess.run(["curl", "--fail", "--silent", "--show-error", "--location",
                        "--max-time", "20", "--retry", "2", "--retry-all-errors", "--retry-delay", "2",
                        "--output", str(temporary), url], check=True)
        if kind == "image":
            with Image.open(temporary) as image:
                image.verify()
        else:
            data = temporary.read_bytes()
            if kind == "json":
                json.loads(data)
            if kind == "html" and (b"<html" not in data.lower() or b"cf-turnstile" in data):
                raise ValueError(f"HTML de contenu attendu pour {url}")
            if kind == "pdf" and not data.startswith(b"%PDF-"):
                raise ValueError(f"PDF attendu pour {url}")
            if expected_sha1 and hashlib.sha1(data).hexdigest() != expected_sha1:
                raise ValueError(f"Empreinte SHA-1 incorrecte pour {url}")
        temporary.replace(destination)
        print(f"{destination.relative_to(ROOT)} ← {url}", flush=True)
    finally:
        temporary.unlink(missing_ok=True)
        time.sleep(0.65)


def painting(canvas):
    return canvas["items"][0]["items"][0]["body"]


def published_pdf_views(issue):
    """Map original PDF pages to positions in the published facsimile."""
    selected = issue.get("pdf_facsimile_views")
    if selected is None:
        return {page: page for page in range(1, issue["views"] + 1)}
    before = len(issue.get("pdf_jacket", {}).get("front", []))
    return {page: position for position, page in enumerate(selected, before + 1)}


def iiif_annex_files(issue, cache):
    annexes = issue.get("iiif_annexes", [])
    if "iiif_annex" in issue:
        annexes = [issue["iiif_annex"], *annexes]
    for index, annex in enumerate(annexes, 1):
        filename = "iiif-annex.json" if index == 1 else f"iiif-annex-{index}.json"
        yield annex, cache / filename


def iiif_views(issue, cache):
    main = json.loads((cache / "iiif.json").read_bytes())
    by_page = {int(canvas["label"]["none"][0]): canvas for canvas in main["items"]}
    for annex, path in iiif_annex_files(issue, cache):
        supplement = json.loads(path.read_bytes())
        annex_pages = {int(canvas["label"]["none"][0]) + annex["offset"]: canvas
                       for canvas in supplement["items"]}
        if by_page.keys() & annex_pages.keys():
            raise ValueError(f'{issue["id"]}: numéros de vues répétés dans le supplément IIIF')
        by_page.update(annex_pages)
    return [(page, by_page[page]) for page in issue["iiif_pages"]]


def fetch_issue(issue, scans, text):
    cache = CACHE / issue["id"]
    if text and "transcript" in issue:
        fetch(issue["transcript"], cache / "transcription.html", "html")
    if scans and "pdf" in issue:
        fetch(issue["pdf"], cache / "facsimile.pdf", "pdf", issue["pdf_sha1"])
        if jacket := issue.get("pdf_jacket"):
            fetch(jacket["pdf"], cache / "jacket.pdf", "pdf", jacket["sha1"])
    if scans and "iiif" in issue:
        path = cache / "iiif.json"
        fetch(issue["iiif"], path, "json")
        for annex, destination in iiif_annex_files(issue, cache):
            fetch(annex["manifest"], destination, "json")
        failures = []
        for label, canvas in iiif_views(issue, cache):
            try:
                fetch(painting(canvas)["id"], cache / f"p{label:03}.jpg", "image")
            except (subprocess.CalledProcessError, OSError, ValueError) as error:
                failures.append(label)
                print(f"Págine {label}: {error}", flush=True)
        return failures


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("ids", nargs="*")
    parser.add_argument("--scans-only", action="store_true")
    parser.add_argument("--text-only", action="store_true")
    args = parser.parse_args()
    if args.scans_only and args.text_only:
        parser.error("Choisir un seul mode")
    issues = json.loads((ROOT / "sources/pilotes.json").read_bytes())
    unknown = set(args.ids) - {issue["id"] for issue in issues}
    if unknown:
        parser.error(f"Numéros inconnus : {', '.join(sorted(unknown))}")
    if not args.scans_only:
        fetch(BIBLIOGRAPHY, CACHE / "bibliographie.html", "html")
    failed = []
    for issue in issues:
        if not args.ids or issue["id"] in args.ids:
            errors = fetch_issue(issue, not args.text_only, not args.scans_only)
            if errors:
                failed.append(f'{issue["id"]}: {errors}')
    if failed:
        raise SystemExit("Vues à reprendre depuis le cache : " + "; ".join(failed))
