"""Verify the Cecil-generated site, its source fidelity and local links."""

import hashlib
import json
import re
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

from lxml import html

from fetch_sources import ROOT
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
                elif fragment and target in pages and fragment not in pages[target].xpath("//@id"):
                    errors.append(f"{page_url(path)} → {url} : ancre absente")
    if errors:
        raise SystemExit("\n".join(errors))
    return count


def main():
    pages = {path: html.fromstring(path.read_bytes(), parser=html.HTMLParser(encoding="utf-8"))
             for path in SITE.rglob("*.html")}
    catalogue = json.loads((ROOT / "CATALOGUE.json").read_bytes())
    counts = []
    for issue in catalogue:
        path, _ = local_path("/", issue["path"])
        tree = pages[path]
        assert tree.get("lang") == "ie", path
        candidates = tree.xpath("//*[@class='transcription']")
        assert len(candidates) == 1, path
        edition = candidates[0]
        toc = tree.xpath("//aside[contains(@class,'issue-side')]//a[starts-with(@href, '#art-')]/@href")
        article_ids = edition.xpath(".//section[@class='review-article']/@id")
        assert toc == [f"#{article}" for article in article_ids], path
        assert len(toc) == issue["sections"], path
        figures = tree.xpath("//figure[contains(@class,'historical-figure') or contains(@class,'lead-figure')]")
        assert len(figures) == issue["illustrations"], path
        for item in edition.xpath(".//*[@data-edition='true']"):
            item.drop_tree()
        assert key(normalized(edition.text_content())) == issue["text_sha256"], f"Écart du texte HTML : {path}"
        manifest_path = ROOT / "data/illustrations" / f'{issue["id"]}.json'
        for asset in json.loads(manifest_path.read_bytes()):
            assert asset["source"].startswith("https://"), asset
            assert (ROOT / asset["original"]).is_file(), asset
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
    print(json.dumps({"html": len(pages), "liens_locaux": links, "numeros": counts}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
