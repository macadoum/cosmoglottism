"""Build the B readers from the existing IIIF derivatives and editorial rectangles."""
import json
from pathlib import Path
from PIL import Image


def scans(uid):
    if not Path(f"pages/facsimile/{uid}.md").exists():
        return json.loads(Path(f"pilot/series-b/{uid}.json").read_text(encoding="utf-8"))["views"]
    md = Path(f"pages/facsimile/{uid}.md").read_text(encoding="utf-8")
    return json.loads(next(l[7:] for l in md.splitlines() if l.startswith("scans: ")))


def preview(view, out):
    source = Path("static") / view["file"].lstrip("/")
    rel = Path("preview") / source.parent.name / (source.stem + "-s.webp")
    path = out / rel
    if not path.exists() or path.stat().st_mtime < source.stat().st_mtime:
        path.parent.mkdir(parents=True, exist_ok=True)
        with Image.open(source) as image:
            if image.size != (view["width"], view["height"]):
                raise ValueError(f"{source}: dimensions changed")
            image.thumbnail((420,800))
            image.save(path, quality=80)
    return "/lectura/" + rel.as_posix()


def compile_b(edition, extras, fields, md, navigation, out, save):
    uid = edition["id"]
    url = f"/lectura/{uid}/"
    title = f'{edition["edition"]} — B {edition["number"]}'
    navigation[-1]["title"] = title
    data = json.loads(Path(f"pilot/series-b/{uid}.json").read_text(encoding="utf-8"))
    for name in (("iiif",) if edition.get("extracts") else ("source_sha256", "iiif")):
        if data[name] != edition[name]:
            raise ValueError(f"{uid}: changed {name}")
    views = scans(uid)
    keys = [v["page"] for v in views]
    if data["issue"] != uid or keys != edition["iiif_pages"] or keys != list(map(int,data["rectangles"])):
        raise ValueError(f"{uid}: changed scan sequence")
    items = fields["toc_entries"].copy()
    if 'id="front"' in md:
        items.insert(0, dict(id="front", title=title))
    if uid == "b2":
        pos = next(i for i,v in enumerate(items) if v["id"]=="art-198")
        items.insert(pos+1, dict(id="art-198-rest", title="SVISSIA."))
    common = {k: edition[k] for k in ("scan","scan_provider","reuse","transcript","iiif")}
    common.update(notice=edition.get("notice",""))
    tab = dict(id=uid, series="B", title=title, number=edition["number"], period=edition["period"], url=url)
    if edition.get("extracts"):
        tab.update(extracts=True, date=edition["date"], year=int(edition["date"][:4]),
                   cover=views[0]["file"])
        navigation[-1].update(tab)
    # These are printed folios, independent of the continuous IIIF view keys.
    if data.get("missing_folios"):
        left, right = data["missing_folios"]
        if any(left <= v.get("label",v["page"]) <= right for v in views):
            raise ValueError(f"{uid}: recheck the missing folios")
        tab["gap"] = f"Li págines {left}–{right} manca in li facsimile."
    if data.get("partial_folio"):
        tab["gap"] = f'Li superior parte del págine {data["partial_folio"]} manca in li facsimile.'
    pubs = [dict(common, **tab, pages=[], articles=[])]
    page_tab, article_tab = {}, {}
    for extra in extras:
        tab = dict(id=extra["id"], title=extra["title"], series="Supplement", parent=uid,
                   number=extra.get("number"), period=extra["period"], url=url+"#"+extra["id"]+"/p-1")
        navigation.append(dict(tab, interactive=True))
        doc = dict(common, **tab, pages=[], articles=[])
        pubs.append(doc)
        for key in extra["views"]:
            if key not in keys or key in page_tab:
                raise ValueError(f"{uid}: invalid annex page {key}")
            page_tab[key] = doc
        for number in extra["articles"]:
            article_tab[f"art-{number}"] = doc
    for item in items:
        key = item["id"]
        if md.count(f'id="{key}"') != 1:
            raise ValueError(f"{uid}: missing or duplicate section {key}")
        article_tab.get(key, pubs[0])["articles"].append(dict(
            **item, section=key, authors=[], kind="masthead" if key=="front" else "section"))
    for index, v in enumerate(views, 1):
        key = v["page"]
        doc = page_tab.get(key, pubs[0])
        label = v.get("label", key)
        doc["pages"].append(dict(id=f'p-{len(doc["pages"])+1}', view=index, key=key,
            label=f"Págine {label}" if isinstance(label,int) else label, scan=v["file"],
            width=v["width"], height=v["height"], source=v["source"], preview=preview(v,out)))
    for doc in pubs:
        ids = {a["id"] for a in doc["articles"]}
        zones = []
        for page in doc["pages"]:
            for a,x,y,r,b in data["rectangles"][str(page["key"])]:
                if a not in ids or not (0 <= x < r <= 1000 and 0 <= y < b <= 1000):
                    raise ValueError(f'{uid}: {page["key"]} {a}')
                # The two poem bylines on B105 p.18 have a different column break.
                contours = data.get("polygons", {}).get(str(page["key"]), {})
                points = contours.get(a, [[x,y],[r,y],[r,b],[x,b]])
                if len(points) < 3 or any(not (x <= u <= r and y <= v <= b) for u,v in points):
                    raise ValueError(f"{uid}: invalid outline for {a}")
                zones.append(dict(article=a, page=page["id"], status=data["status"], points=points))
        unmapped = ids - {z["article"] for z in zones}
        name = doc["id"]
        print(name,len(doc["pages"]),"views",len(zones),"zones, text only",sorted(unmapped))
        save(name+"/issue.json",doc)
        save(name+"/zones.json",dict(version=1,issue=name,viewBox=[0,0,1000,1000],zones=zones))
    save(uid+"/tabs.json",[doc["id"] for doc in pubs])


if __name__ == "__main__":
    iiif = {e["id"] for e in json.loads(Path("CATALOGUE.json").read_text(encoding="utf-8")) if e.get("iiif_pages")}
    for uid in json.loads(Path("pilot/publications.json").read_text(encoding="utf-8")):
        if uid in iiif or uid.startswith("b"):
            for view in scans(uid):
                preview(view, Path("pilot/.local/static/lectura"))
