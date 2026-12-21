"""Rebuild data/autores.json from signed sections and documented identities."""
import json
import re
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
READERS = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "_site/lectura"


def read(path):
    return json.loads(path.read_text(encoding="utf-8"))


def fold(name):
    return "".join(c for c in unicodedata.normalize("NFD", name.lower()) if not unicodedata.combining(c))


def key(name):
    # Initials remain initials, including when a plausible expansion exists.
    return re.sub(r"[. ]", "", name.casefold())


def sort_key(name):
    words = fold(name).split()
    surname = words[0] if name == "Pinth J. B." else words[-1]
    return (surname, fold(name))


catalogue = {m["id"]: m for m in read(ROOT / "data/catalogue.json")}
ocr = read(ROOT / "data/ocr.json")
people = read(ROOT / "sources/persones.json")
b_credits = read(ROOT / "sources/signatures-b.json")
aliases = {}
profiles = {}
for person in people:
    for name in [person["name"], *person["aliases"]]:
        assert key(name) not in aliases or aliases[key(name)] == person["name"]
        aliases[key(name)] = person["name"]
    if "bio" in person:
        profiles[person["name"]] = person

toc = {}
for uid, issue in catalogue.items():
    page = ROOT / "pages" / (issue["path"].strip("/") + ".md")
    m = re.search(r"^toc_entries: (.+)$", page.read_text(encoding="utf-8"), re.M)
    toc[uid] = {r["id"]: r["title"].lstrip("# ") for r in json.loads(m[1])} if m else {}


def reference(source):
    uid, art = source.split("#")
    assert "art-" + art in toc[uid], source
    issue = catalogue[uid]
    return {"label": issue["title"], "url": issue["path"] + "#art-" + art}


directory = {}
for issue in sorted(catalogue.values(), key=lambda i: (i["date"], i["series"], i["number"])):
    uid = issue["id"]
    credits = read(ROOT / f"pilot/{uid}/authors.json") if uid.startswith("a") and issue.get("scan") else b_credits.get(uid, {})
    provisional = {r["id"]: r["title"] for r in ocr.get(uid, {}).get("articles", [])}
    for art, signatures in credits.items():
        anchor, title = art, toc[uid].get(art)
        kind = "text"
        if title is None and art in provisional:
            kind, anchor, title = "ocr", "ocr-" + art, provisional[art]
        if title is None:
            # Sections transcribed only within a facsimile have their own reader anchors.
            meta = read(READERS / uid / "issue.json")
            title = next(a["title"] for a in meta["articles"] if a["id"] == art)
            kind = "reader"
        for signature in signatures:
            signed = re.sub(r"^Trad\. |\s*\((trad|adapt)\.\)$", "", signature)
            name = aliases.setdefault(key(signed), signed)
            entry = directory.setdefault(name, {"name": name, "works": []})
            entry["works"].append({
                "issue": uid, "code": issue["series"] + " " + str(issue.get("number_label", issue["number"])),
                "year": issue["year"], "title": title, "signed": signature, "kind": kind,
                "path": issue["path"], "anchor": anchor,
            })

index = []
slugs = set()
for name in sorted(directory, key=sort_key):
    entry = directory[name]
    slug = re.sub(r"[\W_]+", "-", fold(name)).strip("-")
    assert slug and slug not in slugs, name
    slugs.add(slug)
    entry["slug"] = slug
    entry["letter"] = sort_key(name)[0][0].upper()
    if name in profiles:
        person = profiles[name]
        entry["bio"] = person["bio"]
        entry["source"] = reference(person["source"])
        if person.get("portrait"):
            uid, ident = person["portrait"].split("/")
            image = next(p for p in read(ROOT / f"data/illustrations/{uid}.json") if p["id"] == ident)
            entry["portrait"] = {"path": image["web"], "url": image["source"],
                                 "credit": ("ANNO / ÖNB" if image["source_credit"].startswith("ANNO /") else image["source_credit"]), "page": image["page"],
                                 "label": catalogue[uid]["title"]}
    index.append(entry)
assert not profiles.keys() - directory.keys(), profiles.keys() - directory.keys()
(ROOT / "data/autores.json").write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", encoding="utf-8", newline="\n")
print(len(index), "entries,", sum(len(e["works"]) for e in index), "credits")
