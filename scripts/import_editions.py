"""Generate Markdown editions and catalogue from cached transcriptions and editorial annotations."""

import argparse
import hashlib
import json
import re
from copy import deepcopy
from html import escape
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from lxml import etree, html

from fetch_sources import BIBLIOGRAPHY, CACHE, ROOT

ALLOWED = set("a abbr b blockquote br caption cite code dd div dl dt em h2 h3 h4 h5 h6 hr i li ol p pre q s small span strong sub sup table tbody td tfoot th thead tr u ul".split())
PAGE_END = re.compile(r"-\s*(\d+)\s*-")
ISSUE_HEADING = re.compile(r"^Cosmoglotta [AB] \d+ \(")
INITIALS = r"(?:[A-Z]\.\s*){2,5}"
SIGNATURE = re.compile(rf"(?:Com\.\s*)?{INITIALS}|(?:[A-Z]\.\s*){{1,3}}[A-ZÀ-ÖØ-Þ][\w’'-]+\.?")
ATTRIBUTION = re.compile(r"\((?:Secun|Ex|Adaptat|Traductet)\s+.{3,170}\)", re.IGNORECASE)
DIVIDER = re.compile(r"(?:[-–—]\s*){4,}")
DASH_LINE = re.compile(r"^[-–—][ \u00a0]+\S")
TRAILING_SIGNATURE = re.compile(rf"(.+?)([ \u00a0]{{2,}})({INITIALS})", re.DOTALL)
INLINE_NOTE = re.compile(r"footnote:(?:(?P<name>[\w-]+):)?\[(?P<text>[^\[\]]*)\]")


def json_file(path):
    return json.loads(path.read_text(encoding="utf-8"))


def normalized(text):
    return " ".join(text.split())


def key(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def serialize(element):
    return html.tostring(element, encoding="unicode", with_tail=False)


def markdown_paragraph(element):
    text = re.sub(r"[\r\n\t ]+", " ", (element.text or "")).strip(" ")
    text = escape(text, quote=False)
    return re.sub(r"([\\`*_{}\[\]()#+.!|-])", r"\\\1", text)


def relevant_text(block):
    return normalized(block.text_content())


def issue_heading(issue, container):
    matching = [block for block in container
                if block.tag == "h1" and issue["identity"] in relevant_text(block)]
    if len(matching) != 1:
        raise ValueError(f'{issue["id"]}: titre de numéro absent ou répété')
    return matching[0]


def source_blocks(issue, raw):
    root = html.fromstring(raw, parser=html.HTMLParser(encoding="utf-8"))
    candidates = root.xpath(issue["selector"])
    if len(candidates) != 1:
        raise ValueError(f'{issue["id"]}: la zone éditoriale doit être unique')
    container = candidates[0]
    expected = issue["identity"]
    if issue.get("heading_xpath"):
        start = container.index(issue_heading(issue, container))
        collected = urlsplit(issue["transcript"]).path.endswith("/theRest.html")
        end = next((i for i in range(start + 1, len(container))
                    if container[i].tag == "h1"
                    and (not collected or ISSUE_HEADING.match(relevant_text(container[i])))), len(container))
        return [(i - start, container[i]) for i in range(start + 1, end)]
    if expected not in root.xpath("string(//title)"):
        raise ValueError(f'{issue["id"]}: identité PBworks inattendue')
    return list(enumerate(container))


def bibliography_entry(issue, bibliography, raw):
    rows = [link for link in bibliography.xpath("//main//table//a[@href]")
            if urljoin(BIBLIOGRAPHY, link.get("href")) == issue["transcript"]]
    root = html.fromstring(raw, parser=html.HTMLParser(encoding="utf-8"))
    if issue.get("heading_xpath"):
        container, = root.xpath(issue["selector"])
        title = relevant_text(issue_heading(issue, container))
    else:
        title = normalized(root.xpath("string(//main/h1 | //h1[@class='pagetitle box'])"))
    if len(rows) == 1:
        return {"source": BIBLIOGRAPHY, "notice": relevant_text(rows[0].getparent()),
                "titre_transcription": title}
    return {"source": issue["transcript"], "titre_transcription": title}


def clean(block, issue, tag=None):
    node = deepcopy(block)
    if tag:
        node.tag = tag
    for comment in node.xpath(".//comment()"):
        parent = comment.getparent()
        if comment.tail:
            previous = comment.getprevious()
            if previous is None:
                parent.text = (parent.text or "") + comment.tail
            else:
                previous.tail = (previous.tail or "") + comment.tail
        parent.remove(comment)
    for child in list(node.iter()):
        if child.tag not in ALLOWED:
            raise ValueError(f'{issue["id"]}: balise éditoriale à examiner : {child.tag}')
        if child.tag == "code" and child.getparent().tag == "p":
            child.tag = "em"
        attrs = {k: v for k, v in child.attrib.items()
                 if k in {"href", "lang", "colspan", "rowspan", "start", "scope"}}
        child.attrib.clear()
        child.attrib.update(attrs)
        if child.tag == "a":
            href = child.get("href")
            if href and href.startswith("#") and node.tag in {"h2", "h3", "h4"}:
                child.drop_tag()
            elif href:
                url = urljoin(issue["transcript"], href)
                if urlsplit(url).scheme in {"http", "https", "mailto"}:
                    child.set("href", url)
                else:
                    child.drop_tag()
    return node


def scrollable_table(table):
    wrapper = etree.Element("div", {"class": "table-scroll", "tabindex": "0", "role": "region", "aria-label": "Tabell"})
    wrapper.append(table)
    return wrapper


def asciidoc_table(raw):
    lines = raw.splitlines()
    if not (lines[0].startswith("[cols=") and lines[1].strip() == "|===" and lines[-1].strip() == "|==="):
        raise ValueError("Tableau AsciiDoc non reconnu")
    columns = lines[2].strip().count("|")
    if columns < 2:
        raise ValueError("Tableau AsciiDoc sans colonnes")
    table = etree.Element("table")
    header = etree.SubElement(table, "thead")
    body = etree.SubElement(table, "tbody")
    for index, line in enumerate(lines[2:-1]):
        data = [cell.strip() for cell in line.strip().split("|")[1:]]
        if len(data) != columns:
            raise ValueError(f"Tableau AsciiDoc : ligne {index + 1} non reconnue")
        row = etree.SubElement(header if index == 0 else body, "tr")
        for value in data:
            cell = etree.SubElement(row, "th" if index == 0 else "td")
            if index == 0:
                cell.set("scope", "col")
            cell.text = value
            cell.tail = " "
    return scrollable_table(table), " ".join(table.itertext())


def marker(issue, label):
    page = escape(str(label))
    display = issue.get("page_labels", {}).get(str(label), label)
    title = f"Págine {display}" if isinstance(display, int) else display
    link = f"p. {display}" if isinstance(display, int) else display
    return (f'<div class="page-marker" id="p-{page}" data-edition="true" data-pagefind-ignore="all" '
            f'aria-label="{escape(title, quote=True)}"><a href="#p-{page}">{escape(link)}</a></div>')


def figure(asset):
    identifier = escape(asset["id"], quote=True)
    caption = escape(asset.get("caption", ""))
    label = escape(asset.get("alt", ""), quote=True)
    return (f'<figure class="historical-figure" id="{identifier}" data-edition="true" data-pagefind-ignore="all">'
            f'<img src="/illustrationes/{asset["issue"]}/{identifier}.webp" width="{asset["width"]}" '
            f'height="{asset["height"]}" alt="{label}" loading="lazy" decoding="async">'
            f'<figcaption>{caption}<a href="{escape(asset["source"], quote=True)}" rel="external">'
            f'Original · p. {escape(str(asset.get("label", asset["page"])))}</a></figcaption></figure>')


def style_paragraph(block, value):
    if block.tag != "p" or block.get("class") == "verse":
        return
    if not len(block) and DIVIDER.fullmatch(value):
        block.tag = "div"
        block.set("class", "edition-divider")
        block.set("role", "separator")
        block.set("data-pagefind-ignore", "all")
        raw_mark = etree.SubElement(block, "span", {"hidden": ""})
        raw_mark.text, block.text = block.text, None
    elif SIGNATURE.fullmatch(value) or ATTRIBUTION.fullmatch(value):
        block.set("class", "edition-credit")
    elif DASH_LINE.match(value):
        block.set("class", "dash-line")
        if not len(block) and (signature := TRAILING_SIGNATURE.fullmatch(block.text or "")):
            block.text = signature[1] + signature[2]
            etree.SubElement(block, "span", {"class": "edition-signature"}).text = signature[3]


def inline_notes(block, index):
    # Emphasis inside a note belongs to its plain-text body.
    for container in list(block.iter()):
        children = list(container)
        if not any(child.tag in {"em", "strong"} for child in children):
            continue
        intervals = [match.span("text") for match in INLINE_NOTE.finditer(container.text_content())]
        offset = len(container.text or "")
        for child in children:
            end = offset + len(child.text_content())
            tail = len(child.tail or "")
            if child.tag in {"em", "strong"} and any(start <= offset and end <= stop for start, stop in intervals):
                child.drop_tag()
            offset = end + tail
    notes = []
    references = {}
    for part in list(block.iter()):
        for attribute in ("text", "tail"):
            if part is block and attribute == "tail":
                continue
            text = getattr(part, attribute) or ""
            matches = list(INLINE_NOTE.finditer(text))
            if not matches:
                continue
            setattr(part, attribute, text[:matches[0].start()])
            previous = part
            for position, match in enumerate(matches):
                name, content = match.group("name", "text")
                if content:
                    identifier = f"nota-{index}-{len(notes) + 1}"
                    attributes = {"id": f"{identifier}-ref", "data-edition": "true"}
                    notes.append((identifier, normalized(content)))
                    if name:
                        references[name] = identifier
                elif name in references:
                    identifier = references[name]
                    attributes = {"data-edition": "true"}
                else:
                    raise ValueError(f"Appel de note sans définition au bloc {index}")
                reference = etree.Element("sup", attributes)
                etree.SubElement(reference, "a", {"href": f"#{identifier}", "role": "doc-noteref"}).text = "*"
                if position == 0 and attribute == "text":
                    part.insert(0, reference)
                else:
                    previous.addnext(reference)
                previous = reference
                end = matches[position + 1].start() if position + 1 < len(matches) else len(text)
                reference.tail = text[match.end():end]
    return notes


def append_note(output, expected, identifier, content):
    output.append(f'<aside class="footnote" id="{identifier}" role="doc-footnote">{escape(content)} '
                  f'<a data-edition="true" href="#{identifier}-ref" aria-label="Retornar al textu">↩</a></aside>')
    expected.append(content)


def restore_alphabetic_lists(block):
    for node in [block, *block.iterdescendants("p")]:
        if len(node) or not node.text or "\n[loweralpha]\n.. " not in node.text:
            continue
        lead, items = node.text.split("\n[loweralpha]\n", 1)
        node.text = lead.strip() if lead.strip() != "--" else None
        ordered = html.Element("ol", type="a")
        ordered.text = "\n"
        for item in re.split(r"(?:^|\n)\.\. ", items)[1:]:
            entry = etree.SubElement(ordered, "li")
            entry.text, entry.tail = item.strip(), "\n"
        if node.tag == "h2":
            block = ordered
        else:
            node.addnext(ordered)
    if block.tag == "ol" and block.xpath(".//ol"):
        # Le conteneur évite que Cecil interprète la fin d’une sous-liste comme celle du bloc.
        container = html.Element("div")
        container.append(block)
        return container
    return block


def issue_content(issue, raw, annotations, assets):
    blocks = source_blocks(issue, raw)
    fixed = annotations.get("sha256")
    if fixed and fixed != hashlib.sha256(raw).hexdigest():
        raise ValueError(f'{issue["id"]}: les annotations nécessitent la transcription validée')
    # Une liste mal rendue par la source HTML peut couper une note inline en deux blocs.
    for index in annotations.get("join_inline_note", []):
        position = next(i for i, (number, _) in enumerate(blocks) if number == index)
        paragraph, following = blocks[position][1], blocks[position + 1][1]
        items = following.xpath("./li")
        if (paragraph.tag != "p" or len(paragraph) or following.tag != "ol"
                or len(items) != 1 or len(items[0])):
            raise ValueError(f'{issue["id"]}: structure inattendue pour la note au bloc {index}')
        joined = deepcopy(paragraph)
        joined.text = paragraph.text + "\n" + items[0].text
        blocks[position] = (index, joined)
        del blocks[position + 1]
    for split in annotations.get("page_splits", []):
        index, next_index = split["block"], split["next_block"]
        position = next(i for i, (number, _) in enumerate(blocks) if number == index)
        base = blocks[position][1]
        prefix = split["starts_with"]
        if any(number == next_index for number, _ in blocks):
            raise ValueError(f'{issue["id"]}: coupure de page ambiguë au bloc {index}')
        if base.tag == "ol":
            boundary, = [i for i, item in enumerate(base) if relevant_text(item).startswith(prefix)]
            continuation = html.Element("ol", start=str(int(base.get("start", "1")) + boundary))
            continuation.text = "\n"
            continuation.extend(list(base)[boundary:])
        elif base.tag == "table":
            body, = base.xpath("./tbody")
            boundary, = [i for i, row in enumerate(body) if relevant_text(row).startswith(prefix)]
            continuation = html.Element("table")
            etree.SubElement(continuation, "tbody").extend(list(body)[boundary:])
        elif base.tag == "p" and not len(base) and base.text.count(prefix) == 1:
            before, prefix, after = base.text.partition(prefix)
            base.text = before.rstrip()
            continuation = html.Element("p")
            continuation.text = prefix + after
        else:
            raise ValueError(f'{issue["id"]}: coupure de page ambiguë au bloc {index}')
        blocks.insert(position + 1, (next_index, continuation))
    for move in annotations.get("move_before", []):
        source = next(i for i, (number, _) in enumerate(blocks) if number == move["block"])
        block = blocks.pop(source)
        destination = next(i for i, (number, _) in enumerate(blocks) if number == move["before"])
        blocks.insert(destination, block)
    headings = {int(i): h for i, h in annotations.get("headings", {}).items()}
    paragraphs = set(annotations.get("paragraphs", []))
    inserted = {int(i): value for i, value in annotations.get("insert_before", {}).items()}
    replacements = {int(i): pair for i, pair in annotations.get("replace", {}).items()}
    symbols = annotations.get("symbols", {})
    omitted = set(annotations.get("omit", []))
    verse = set(annotations.get("verse", []))
    esperanto = set(annotations.get("esperanto", []))
    note_calls = {note["call"]: note for note in annotations.get("footnotes", [])}
    note_texts = {}
    source_by_index = dict(blocks)
    pages = {int(i): label for i, label in annotations.get("markers", {}).items()}
    parallel = annotations.get("parallel")
    toc, output, expected, printed = [], [], [], []
    markdown_blocks = {}
    after_assets = {}
    for asset in assets:
        if "after" in asset and asset.get("role") != "cover":
            after_assets.setdefault(asset["after"], []).append(asset)
    section_open = False
    validated_blocks = set()
    waiting_table = None
    upcoming_page = annotations.get("first_printed_page")
    last_printed = max((int(m[1]) for _, b in blocks if (m := PAGE_END.fullmatch(relevant_text(b)))), default=0)

    def open_article(index, title):
        nonlocal section_open
        identity = f"art-{index}"
        if section_open:
            output.append("</section>")
        section_open = True
        output.append(f'<section markdown="1" class="review-article" id="{identity}" aria-labelledby="{identity}-title">')
        toc.append({"id": identity, "title": re.sub(r"\s+footnote:\[.*?\]$", "", title)})
        return f"{identity}-title"

    for index, original in blocks:
        value = relevant_text(original)
        if not value and original.tag != "hr":
            continue
        if original.tag == "div" and not value:
            continue
        tag = "p" if original.tag == "h1" and index in paragraphs else None
        block = clean(original, issue, tag)
        if "[loweralpha]" in value:
            block = restore_alphabetic_lists(block)
        validated_blocks.add(index)
        if index in omitted:
            continue
        if index in replacements:
            before, after = replacements[index]
            pattern = re.compile(r"\s+".join(re.escape(part) for part in before.split()))
            if len(block) or len(pattern.findall(block.text or "")) != 1:
                raise ValueError(f'{issue["id"]}: correction ambiguë au bloc {index}')
            block.text = pattern.sub(after, block.text, count=1)
        if index in esperanto:
            block.set("lang", "eo")
        if symbols:
            for part in block.iter():
                for attribute in ("text", "tail"):
                    content = getattr(part, attribute)
                    if content:
                        for literal, symbol in symbols.items():
                            content = content.replace(literal, symbol)
                        setattr(part, attribute, content)
        original_editorial = block.text_content()
        inline = []
        if annotations.get("inline_notes") and index not in note_calls:
            inline = inline_notes(block, index)
            if len(inline) != sum(bool(match["text"]) for match in INLINE_NOTE.finditer(original_editorial)):
                raise ValueError(f'{issue["id"]}: note inline mal formée au bloc {index}')
            original_editorial = INLINE_NOTE.sub("", original_editorial)
        if index in note_calls:
            note = note_calls[index]
            candidates = [(part, attr, match) for part in block.iter() for attr in ("text", "tail")
                          if (part != block or attr != "tail")
                          and (match := re.search(note["pattern"], getattr(part, attr) or ""))]
            if len(candidates) != 1:
                raise ValueError(f'{issue["id"]}: appel de note ambigu au bloc {index}')
            part, attr, match = candidates[0]
            reference = f'{note["id"]}-ref'
            if note.get("reference_only"):
                reference += f"-{index}"
            else:
                text = (relevant_text(source_by_index[note["text_block"]]).removeprefix(note["prefix"]).strip()
                        if "text_block" in note else normalized(match[1]))
                note_texts[note["after"]] = (note["id"], text)
            old = getattr(part, attr)
            before, after = old[:match.start()].rstrip(), old[match.end():]
            setattr(part, attr, before)
            sup = etree.Element("sup", {"id": reference, "data-edition": "true"})
            etree.SubElement(sup, "a", {"href": f'#{note["id"]}', "role": "doc-noteref"}).text = "*"
            if attr == "text":
                part.insert(0, sup)
            else:
                part.addnext(sup)
            sup.tail = after
            original_editorial = original_editorial.replace(old, before + after, 1)
        editorial = original_editorial
        page_end = PAGE_END.fullmatch(value) if annotations.get("first_printed_page") else None
        if waiting_table is not None:
            block, editorial = asciidoc_table(waiting_table + "\n" + editorial)
            waiting_table = None
        elif value.startswith("[cols=") and "|===" in value:
            if not editorial.rstrip().endswith("|==="):
                waiting_table = editorial
                continue
            block, editorial = asciidoc_table(editorial)
        elif numbered := re.fullmatch(r"\[start=(\d+)\]\s*\n((?:\. [^\n]+\n?)+)", editorial.strip()):
            block = etree.Element("ol", {"start": numbered[1]})
            items = [line.removeprefix(". ") for line in numbered[2].splitlines()]
            for item in items:
                entry = etree.SubElement(block, "li")
                entry.text, entry.tail = item, "\n"
            editorial = "\n".join(items)
        if index in verse:
            lines = editorial.strip().splitlines()
            block = etree.Element("p", {"class": "verse"})
            block.text = lines[0]
            for line in lines[1:]:
                separator = etree.SubElement(block, "br")
                separator.tail = f"\n{line}"
        if index in headings:
            block.tag = f"h{headings[index]}"
        elif index in paragraphs:
            block.tag = "p"
        if block.tag == "h2":
            block.set("id", open_article(index, value))
        if index in inserted:
            title = inserted[index]
            title_id = open_article(index, title)
            output.append(f'<h2 id="{title_id}">{escape(title)}</h2>')
            expected.append(title)
        if parallel and index == parallel[0]:
            output.append('<div markdown="1" class="parallel-text">')
        if index in pages:
            label = pages[index]
            output.append(marker(issue, label))
            printed.append(label)
        if upcoming_page:
            output.append(marker(issue, upcoming_page))
            printed.append(upcoming_page)
            upcoming_page = None
        if page_end:
            label = int(page_end[1])
            block.set("class", "printed-page-end")
            upcoming_page = label + 1 if label < last_printed else None
        else:
            style_paragraph(block, value)
        if block.tag == "table":
            block = scrollable_table(block)
        if block.tag == "p" and not len(block) and not block.attrib:
            markdown_blocks[len(output)] = markdown_paragraph(block)
        output.append(serialize(block))
        expected.append(editorial)
        output.extend(figure(asset) for asset in after_assets.get(index, []))
        for identifier, content in inline:
            append_note(output, expected, identifier, content)
        if index in note_texts:
            note_id, note_text = note_texts.pop(index)
            append_note(output, expected, note_id, note_text)
        if parallel and index == parallel[1]:
            output.append("</div>")
    referenced = set(headings) | paragraphs | set(pages) | set(after_assets) | set(inserted) | set(replacements) | omitted | verse
    unused = referenced - validated_blocks
    if unused:
        raise ValueError(f'{issue["id"]}: annotations sans bloc : {sorted(unused)}')
    if waiting_table is not None:
        raise ValueError(f'{issue["id"]}: tableau sans fin')
    if note_texts:
        raise ValueError(f'{issue["id"]}: notes sans point d’insertion')
    if section_open:
        output.append("</section>")
    rendered = '<div class="transcription" data-pagefind-body>\n' + "\n".join(output) + "\n</div>"
    parsed = html.fragment_fromstring(rendered)
    for item in parsed.xpath(".//*[@data-edition='true']"):
        item.drop_tree()
    expected_text = normalized("\n".join(expected))
    if normalized(parsed.text_content()) != expected_text:
        raise ValueError(f'{issue["id"]}: écart de texte après conversion éditoriale')
    markdown = '<div markdown="1" class="transcription" data-pagefind-body>\n\n' + "\n\n".join(
        markdown_blocks.get(i, part) for i, part in enumerate(output)
    ) + "\n\n</div>"
    if annotations.get("scan_order"):
        printed.sort()
    return markdown, toc, printed, expected_text


def write(path, content, check, previous=None):
    existing = path.read_text(encoding="utf-8") if path.exists() else None
    if existing != content:
        if check:
            raise SystemExit(f"Génération à mettre à jour : {path.relative_to(ROOT)}")
        if previous is not None and existing is not None and key(existing) != previous:
            raise SystemExit(f"Édition manuelle à conserver : {path.relative_to(ROOT)}")
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(content, encoding="utf-8", newline="\n")


def main(check):
    issues = json_file(ROOT / "sources/pilotes.json")
    bibliography = html.fromstring((CACHE / "bibliographie.html").read_bytes(),
                                  parser=html.HTMLParser(encoding="utf-8"))
    catalogue = []
    generated_file = ROOT / "sources/generated-files.json"
    previous = json_file(generated_file) if generated_file.exists() else {}
    generated = {}

    def write_generated(relative, content):
        write(ROOT / relative, content, check, previous.get(relative, "") if previous else None)
        generated[relative] = key(content)

    for issue in issues:
        identifier = issue["id"]
        cache = CACHE / identifier
        transcript = issue.get("transcript")
        raw = (cache / "transcription.html").read_bytes() if transcript else None
        annotations = json_file(ROOT / "sources/annotations" / f"{identifier}.json")
        asset_path = ROOT / "data/illustrations" / f"{identifier}.json"
        assets = json_file(asset_path) if asset_path.exists() else []
        edition, toc, markers, text = issue_content(issue, raw, annotations, assets) if raw is not None else ("", [], [], "")
        metadata = {k: v for k, v in issue.items() if k not in {"selector", "heading_xpath", "identity"}}
        metadata.update({k: v for k, v in annotations.get("metadata", {}).items()})
        metadata["bibliography"] = bibliography_entry(issue, bibliography, raw) if raw is not None else {
            "source": issue.get("publication_plan", BIBLIOGRAPHY)
        }
        metadata["reuse"] = {
            "text": "Mention d’usage non commercial sur PBworks."
            if transcript and urlsplit(transcript).hostname == "cosmoglotta.pbworks.com"
            else "Aucune licence relevée dans le dépôt de la transcription." if transcript else None,
            "scan": json_file(cache / "iiif.json").get("rights") if issue.get("iiif")
            else "Aucune licence renseignée dans la notice Internet Archive." if issue.get("pdf") else None,
            "public": "Conditions de republication à clarifier."
        }
        slug = f'{issue["series"].lower()}/{issue["year"]}/{issue["number"]:03}'
        path = f'/numeros/{slug}/'
        title = f'{issue["edition"] if issue["edition"] == "Kosmoglott" else "Cosmoglotta"} {issue["series"]} {issue.get("number_label", issue["number"])}'
        cover = next((a for a in assets if a["role"] == "cover"), None)
        status = {"transcription": annotations.get("transcription_status", "importée" if transcript else "indisponible"),
                  "collation": annotations.get("collation", "à compléter"),
                  "scans": annotations.get("scans", "à vérifier")}
        catalogue.append(dict(metadata, title=title, path=path, status=status, cover=cover,
                              sections=len(toc), page_markers=markers, illustrations=len(assets),
                              source_sha256=hashlib.sha256(raw).hexdigest() if raw is not None else None, text_sha256=key(text),
                              words=len(text.split())))
        front = {"title": title, "layout": "issue", "issue_id": identifier, "toc_entries": toc,
                 "printed_pages": markers, "sections": len(toc)}
        lines = "\n".join(f"{name}: {json.dumps(value, ensure_ascii=False)}" for name, value in front.items())
        document = f"---\n{lines}\n---\n"
        if edition:
            document += f"\n{edition}\n"
        write_generated(f"pages/numeros/{slug}.md", document)
    record = json.dumps(catalogue, ensure_ascii=False, indent=2) + "\n"
    write_generated("CATALOGUE.json", record)
    write_generated("data/catalogue.json", record)
    write(generated_file, json.dumps(generated, indent=2, sort_keys=True) + "\n", check)


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--check", action="store_true")
    main(cli.parse_args().check)
