"""Verify the Cecil-generated site, its source fidelity and local links."""

import hashlib
import json
import re
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

from lxml import html

from fetch_sources import ROOT, published_pdf_views
from import_editions import key, normalized

SITE = ROOT / "_site"


def local_path(current, url):
    uri = urlsplit(urljoin("https://cosmoglotta.invalid" + current, url))
    if uri.netloc != "cosmoglotta.invalid" or uri.scheme != "https":
        return None, None
    requested = SITE / unquote(uri.path).lstrip("/")
    if requested.is_dir():
        requested = requested / "index.html"
    return requested, unquote(uri.fragment)


def page_url(path):
    url = "/" + path.relative_to(SITE).as_posix()
    return url.removesuffix("index.html")


def reader_anchor(target, fragment):
    """The reader resolves publication/page fragments after loading its tabs."""
    if target.parent.parent == SITE / "lectura" and re.fullmatch(r"p-[1-9][0-9]*", fragment):
        # A page in the main edition has no tab prefix.
        info = target.with_name("issue.json")
        if not info.is_file():
            return False
        issue = json.loads(info.read_bytes())
        return issue["id"] == target.parent.name and any(
            p["id"] == fragment and n == int(fragment[2:])
            for n, p in enumerate(issue["pages"], 1))
    match = re.fullmatch(r"([a-z0-9]+)/(p-[0-9]+)", fragment)
    if not match or target.parent.parent != SITE / "lectura":
        return False
    tab, page = match.groups()
    tabs = target.with_name("tabs.json")
    if not tabs.exists() or tab not in json.loads(tabs.read_bytes()):
        return False
    meta = json.loads((SITE / "lectura" / tab / "issue.json").read_bytes())
    return meta.get("parent") == target.parent.name and any(p["id"] == page for p in meta["pages"])


def verify_links(pages):
    count = 0
    errors = []
    for path, tree in pages.items():
        ids = tree.xpath("//@id")
        if len(set(ids)) != len(ids):
            errors.append(f"{page_url(path)} : IDs en double")
        for element in tree.xpath("//*[@href or @src or (self::object and @data)]"):
            for attribute in ("href", "src", "data"):
                url = element.get(attribute)
                if not url:
                    continue
                target, fragment = local_path(page_url(path), url)
                if target is None:
                    continue
                count += 1
                if not target.is_file():
                    errors.append(f"{page_url(path)} → {url} : fichier absent")
                elif (fragment and target in pages and fragment not in pages[target].xpath("//@id")
                      and not reader_anchor(target, fragment)):
                    errors.append(f"{page_url(path)} → {url} : ancre absente")
    if errors:
        raise SystemExit("\n".join(errors))
    return count


def main():
    pages = {path: html.fromstring(path.read_bytes(), parser=html.HTMLParser(encoding="utf-8"))
             for path in SITE.rglob("*.html")}
    catalogue = json.loads((ROOT / "CATALOGUE.json").read_bytes())
    reviewed = json.loads((ROOT / "data/article_groups.json").read_bytes())
    counts = []
    printed_pages = 0
    for issue in catalogue:
        path, _ = local_path("/", issue["path"])
        tree = pages[path]
        assert tree.get("lang") == "ie", path
        candidates = tree.xpath("//*[@class='transcription']")
        assert len(candidates) == bool(issue.get("transcript")), path
        toc = tree.xpath("//aside[contains(@class,'issue-side')]//a[starts-with(@href, '#art-')]/@href")
        article_ids = candidates[0].xpath(".//section[@class='review-article']/@id") if candidates else []
        omitted = set(reviewed.get(issue["id"], {}).get("omit", []))
        assert omitted <= set(article_ids), path
        assert toc == [f"#{article}" for article in article_ids if article not in omitted], path
        assert len(article_ids) == issue["sections"], path
        figures = tree.xpath("//figure[contains(@class,'historical-figure') or contains(@class,'lead-figure')]")
        assert len(figures) == issue["illustrations"], path
        if candidates:
            edition = candidates[0]
            for item in edition.xpath(".//*[@data-edition='true']"):
                item.drop_tree()
            assert key(normalized(edition.text_content())) == issue["text_sha256"], f"Écart du texte HTML : {path}"
        manifest_path = ROOT / "data/illustrations" / f'{issue["id"]}.json'
        assets = json.loads(manifest_path.read_bytes())
        for asset in assets:
            assert asset["source"].startswith("https://"), asset
            assert (ROOT / asset["original"]).is_file(), asset
        layout = json.loads((SITE / "pagines" / f'{issue["id"]}.json').read_bytes())
        assert [leaf["page"] for leaf in layout] == issue["page_markers"], path
        first_view = issue.get("pdf_first_view", 1)
        views = issue.get("pdf_views", range(first_view, first_view + len(layout)))
        published = published_pdf_views(issue) if issue.get("pdf") else {}
        view_by_page = {leaf["page"]: view if issue.get("pdf") else leaf["page"]
                        for leaf, view in zip(layout, views, strict=True)}
        printed_pages += len(layout)
        printed_figures = []
        for leaf in layout:
            target, fragment = local_path(issue["path"], leaf["source"])
            assert target.is_file() and (target not in pages or fragment in pages[target].xpath("//@id")), leaf
            if issue.get("pdf"):
                assert fragment == f'page={published[view_by_page[leaf["page"]]]}', leaf
            assert 0 < leaf["ratio"] < 3, leaf
            for figure in leaf["figures"]:
                image, _ = local_path(issue["path"], figure["web"])
                x1, y1, x2, y2 = figure["box"]
                assert image.is_file() and 0 <= x1 < x2 <= 1 and 0 <= y1 < y2 <= 1, figure
                printed_figures.append(figure["id"])
        expected_figures = [asset["id"] for asset in assets
                            if asset["page"] in issue["page_markers"]
                            and ("view" not in asset or asset["view"] == view_by_page[asset["page"]])]
        assert sorted(printed_figures) == sorted(expected_figures), path
        counts.append({"numero": issue["title"], "mots": issue["words"],
                       "articles": len(toc), "illustrations": len(figures),
                       "reperes": len(issue["page_markers"])})
    for css in SITE.rglob("*.css"):
        for match in re.findall(r'url\(["\']?(/[^\s"\')]+)', css.read_text(encoding="utf-8")):
            target, _ = local_path(page_url(css), match)
            assert target.is_file(), f"Ressource CSS absente : {match}"
    links = verify_links({path: html.fromstring(path.read_bytes(), parser=html.HTMLParser(encoding="utf-8"))
                          for path in pages})
    assert (SITE / "pagefind/pagefind.js").is_file(), "Pagefind absent"
    assert hashlib.sha256((ROOT / "CATALOGUE.json").read_bytes()).digest() == hashlib.sha256(
        (ROOT / "data/catalogue.json").read_bytes()).digest()
    print(json.dumps({"html": len(pages), "liens_locaux": links, "pages_originales": printed_pages,
                      "numeros": counts}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
