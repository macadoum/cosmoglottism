"""Merge reviewed chapters only. Run after export_jonathan.cjs WORKDIR.
python scripts/sync_jonathan.py WORKDIR [--approve NNN-PP ...] [--final]
"""
import argparse
import hashlib
import json
from pathlib import Path
from PIL import Image

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("work", type=Path)
parser.add_argument("--approve", nargs="+", default=[])
parser.add_argument("--final", action="store_true")
args = parser.parse_args()
manifest = args.work / "manifest.json"
mapping = root / "data/jonathan_drawings.json"

def read(file):
    return json.loads(file.read_bytes())

def write(file, value):
    tmp = file.with_suffix(".tmp")
    tmp.write_bytes((json.dumps(value, ensure_ascii=False, indent=2) + "\n").encode())
    tmp.replace(file)

records = read(manifest)
book = read(root / "data/jonathan.json")
drawings = read(mapping)
assert [c["n"] for c in book] == list(range(1, 101))
assert len(records) == sum(len(c["pictures"]) for c in book) == 429
assert len(drawings["1"]) == len(book[0]["pictures"]) == 6
for k in args.approve:
    assert records[k]["status"] == "review", k
    records[k]["status"] = "verified"

complete = 0
for c in book:
    n = c["n"]
    entries = []
    for i, p in enumerate(c["pictures"], 1):
        key = f"{n:03}-{i:02}"
        item = records[key]
        assert item["source"] == p["name"] and item["sourceSha"] == p["sha256"], key
        if n == 1:
            assert item["status"] == "protected"
            assert all(item[f] == drawings["1"][i-1][f] for f in ("path", "sha256"))
        elif item["status"] != "verified":
            assert not args.final, key
            continue
        else:
            assert not item["anomalies"] and len(item["alt"].strip()) > 4, key
            assert "<" not in item["alt"] and item["alt"] != item["source"], key
            expected = f"/jonathan/dessins/{n:03}/{i:02}.webp"
            if p["name"] == "Speech_bubble.svg":
                expected = "/jonathan/dessins/comun/di.webp"
            if item.get("reuse"):
                model = records[item["reuse"]]
                assert model["status"] == "verified" and model["source"] == item["source"]
                assert model["sha256"] == item["sha256"] and item["reuse"] < key
                expected = model["path"]
            assert item["path"] == expected, key
        image = root / "static" / item["path"].lstrip("/")
        assert hashlib.sha256(image.read_bytes()).hexdigest() == item["sha256"], key
        license_text = image.with_name("CC0.txt").read_text(encoding="utf8")
        assert "SPDX-License-Identifier: CC0-1.0" in license_text
        assert "https://creativecommons.org/publicdomain/zero/1.0/" in license_text
        with Image.open(image) as im:
            assert im.format == "WEBP"
            if n > 1:
                assert im.size == (item["width"], item["height"]), key
                row = {f: item[f] for f in ("path", "alt", "sha256")}
                row["height"] = round(p["w"] * im.height / im.width)
                entries.append(row)
            im.verify()
    if n > 1 and entries and len(entries) == len(c["pictures"]):
        drawings[str(n)] = entries
        complete += len(entries)
    elif n > 1:
        assert str(n) not in drawings, f"Review incomplete chapter {n} before rebuilding"
if args.final:
    assert complete == 423
if args.approve:
    write(manifest, records)
if drawings != read(mapping):
    write(mapping, dict(sorted(drawings.items(), key=lambda pair: int(pair[0]))))
print(f"{complete}/423 replacements, {len(drawings)} illustrated chapters including chapter 1")
