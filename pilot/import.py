"""Compile independent publications, retaining source PDF view numbers."""
import json
from pathlib import Path
from render import render, numbered_views
from series_b import compile_b, scans, preview

def load(path):
    return json.loads(Path(path).read_text(encoding="utf-8"))

out = Path("pilot/.local/static/lectura")
def save(name, value):
    path = out / name
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding="utf-8")

plan = load("pilot/publications.json")
ocr = load("data/ocr.json")
catalog = load("CATALOGUE.json")
# Complete the shelf without changing the historical transcription catalogue.
for uid in plan.keys() - {e["id"] for e in catalog}:
    data = load(f"pilot/series-b/{uid}.json")
    if uid != data["issue"] or not data["views"] or not data["titles"]:
        raise ValueError(uid)
    catalog.append(dict(id=uid, series="B", edition="Cosmoglotta", number=int(uid[1:]),
        period=data["period"], date=data["date"], extracts=True, transcript=None,
        iiif=data["iiif"], iiif_pages=list(range(1, len(data["views"])+1)),
        scan="https://onb.digital/result/"+data["iiif"].split("/")[-1],
        scan_provider="ANNO / Österreichische Nationalbibliothek",
        reuse={"public":"Conditions de republication à clarifier auprès de digital@onb.ac.at."},
        notice="Extractes del facsimile. Null transcription disponibil."))
navigation = []
for edition in sorted(catalog,key=lambda i:i["number"]):
    uid = edition["id"]
    url = f"/lectura/{uid}/"
    in_reader = uid in plan
    navigation.append(dict(id=uid, series=edition["series"], number=edition["number"],
        period=edition["period"], url=url if in_reader else "https://cosmoglottism.netlify.app"+edition["path"],
        interactive=in_reader))
    if not in_reader:
        continue
    md = Path(f"pilot/.local/pages/lectura/{uid}.md").read_text(encoding="utf-8")
    fields = {k: json.loads(next(l.split(": ",1)[1] for l in md.splitlines() if l.startswith(k+": ")))
              for k in ("toc_entries","printed_pages")}
    if edition["series"] == "B":
        compile_b(edition, plan[uid], fields, md, navigation, out, save)
        continue
    if edition.get("iiif_pages"):
        originals = scans(uid)
        if [v["page"] for v in originals] != edition["iiif_pages"] or len(originals) != edition["views"]:
            raise ValueError(f"{uid}: changed IIIF sequence")
        common = {k: edition[k] for k in ("scan","scan_provider","reuse","iiif","iiif_pages")}
        views = [dict(view=j, key=v["page"], scan=v["file"], width=v["width"], height=v["height"],
                      source=v["source"], preview=preview(v,out)) for j,v in enumerate(originals,1)]
    else:
        views = render(edition, out/"scans")
        common = {k: edition[k] for k in ("scan","pdf","pdf_sha1","scan_provider","reuse")}
        if "published_pdf_sha1" in edition:
            common["source_pdf_sha1"] = common["pdf_sha1"]
            common["pdf_sha1"] = edition["published_pdf_sha1"]
        if edition["number"] >= 106:
            positions = numbered_views(edition)
            folios = dict(zip(positions, fields["printed_pages"], strict=True))
            if len(folios) != edition["pages"]:
                raise ValueError(f"{uid}: duplicate folio position")
        common["iiif"] = "https://iiif.archive.org/iiif/3/"+edition["scan"].split("/")[-1]+"/manifest.json"
    number = edition.get("number_label", edition["number"])
    label = f'{edition["edition"]} — Nr. {number}'
    navigation[-1]["title"] = label
    main = dict(common, id=uid, title=label, number=edition["number"],series="A",
        period=edition["period"], date=edition["date"],transcript=edition.get("transcript"),
        notice=edition.get("notice",""), firstView=1,count=edition["pages"] if plan[uid] else len(views),articles=[],
        evidence=edition["bibliography"]["source"], url=url)
    if uid in ocr:
        main["notice"] = "OCR · Transcription provisori. Ples verificar li textu per li facsimile."
    authors = load(f"pilot/{uid}/authors.json")
    # Use the printed titles in the reader menu, retaining the original transcription.
    printed_titles = {("a154","art-7"): "Universal-Latein", ("a136","art-6"): "Autonomie e regularitá in li lingue international", ("a129", "art-7"): "Occidental 1939–1945", ("a135", "art-218"): "Li crocodil"}
    for item in [{"id":"front","title":label}]+fields["toc_entries"]:
        key = item["id"]
        if md.count(f'id="{key}"') != 1:
            raise ValueError(f"{uid} {key}")
        item["title"] = printed_titles.get((uid, key), item["title"])
        main["articles"].append(dict(**item,section=key,authors=authors.get(key,[]),
            kind="masthead" if key=="front" else "section"))
    pubs = [main]
    for extra in plan[uid]:
        number = extra["number"]
        if f"s.{number}" not in edition["bibliography"]["notice"]:
            raise ValueError("Check Plan de Aparition")
        supplement = dict(common,**extra,title=f"Supplement al Cosmoglotta — Nr. {number}",
            series="Supplement", parent=uid, evidence=main["evidence"],transcript=None,
            notice="Solmen facsimile. Null transcription disponibil.", articles=[],
            url=url+"#"+extra["id"]+"/p-1")
        pubs.append(supplement)
        navigation.append(dict(id=extra["id"],series="Supplement",number=number,period=extra["period"],
            url=supplement["url"],parent=uid,interactive=True))
    covered = []
    for doc in pubs:
        key = doc["id"]
        start = doc["firstView"] - 1
        doc["pages"] = []
        for j, view in enumerate(views[start:start+doc["count"]]):
            # Covers and unnumbered inserts have their own PDF views.
            pos = j + 1 - edition.get("pdf_first_view", 1)
            if doc is not main:
                label = f'Págine {doc["firstFolio"]+j}'
            elif edition.get("iiif_pages"):
                folio = originals[j].get("label", view["key"])
                label = f"Págine {folio}" if isinstance(folio, int) else folio
            elif edition["number"] >= 106:
                if j+1 in folios:
                    label = f"Págine {folios[j+1]}"
                elif j+1 < positions[0]:
                    label = "Covriment" if j == 0 else "Covriment interior"
                elif j+1 > positions[-1]:
                    label = "Catalog" if j+1 == positions[-1]+1 else "Publicationes"
                elif uid == "a126":
                    label = "Figures 4 e 5"
                else:
                    label = f"Suplement · {j+1 - max(i for i in positions if i < j+1)}"
            elif "labels" in ocr.get(uid, {}):
                label = ocr[uid]["labels"][j]
            elif uid == "a41":
                label = f"Image {j+1}"
            elif 0 <= pos < len(fields["printed_pages"]):
                folio = fields["printed_pages"][pos]
                label = edition.get("page_labels", {}).get(str(folio), f"Págine {folio}")
            elif j == 0:
                label = "Covriment"
            elif uid == "a58" and j == 17:
                label = "Págine 60"
            elif uid == "a57" and j == 22:
                label = "Opiniones"
            else:
                label = f"Image {j+1}"
            doc["pages"].append(dict(view,id=f"p-{j+1}",label=label))
            covered.append(view["view"])
        zones = load(f"pilot/{uid}/zones.json") if doc is main else dict(
            version=1,issue=key,pdf_sha1=doc["pdf_sha1"],viewBox=[0,0,1000,1000],zones=[])
        assert zones["issue"] == key
        if edition.get("iiif_pages"):
            if zones["iiif"] != doc["iiif"] or zones["iiif_pages"] != doc["iiif_pages"]:
                raise ValueError(f"{key}: changed IIIF source")
            # Leave inserted foreign-language pages in place, without unrelated text.
            expected = {p["id"] for p in doc["pages"] if p["key"] not in edition.get("iiif_scan_only", [])}
            if uid == "a156":
                # Table of shorthand on p. 93 and the OCR supplement on p. 94.
                expected.update(p["id"] for p in doc["pages"] if p["key"] in (93,94))
            if {z["page"] for z in zones["zones"]} != expected:
                raise ValueError(f"{key}: check transcribed pages and inserts")
        else:
            assert zones["pdf_sha1"] == doc["pdf_sha1"]
            if edition["number"] >= 106 and {z["page"] for z in zones["zones"]} != {f"p-{i}" for i in positions}:
                raise ValueError(f"{uid}: check covers, numbered folios and inserts")
        mapped = {z["article"] for z in zones["zones"]}
        ids = {a["id"] for a in doc["articles"]}
        assert mapped <= ids
        if doc is main and (edition['number'] >= 44 or uid in ocr) and mapped != ids:
            raise ValueError(f'{uid}: unmapped sections {ids - mapped}')
        for z in zones["zones"]:
            assert z["page"] in {p["id"] for p in doc["pages"]}
            assert z["status"] in ("draft","reviewed","validated")
            assert len(z["points"])>=3 and all(0<=v<=1000 for pair in z["points"] for v in pair)
        save(key+"/issue.json",doc)
        save(key+"/zones.json",zones)
        print(key, len(doc["pages"]), "views", len(zones["zones"]), "zones, text only",sorted(ids-mapped))
    assert covered == list(range(1,len(views)+1))
    save(uid+"/tabs.json",[d["id"] for d in pubs])
save("navigation.json",navigation)
save("catalog.json",[entry for entry in navigation if entry["interactive"]])
