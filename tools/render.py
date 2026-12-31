"""Assemble the public entry page from verified runtime assets and a branded gate."""
import argparse
import hashlib
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
RUNTIME = ("study.js", "base.css", "card-frame.html", "assets/pdf.mjs", "assets/worker.mjs",
           "assets/pdfjs.LICENSE")
ARCHIVE = ("archived.js", "startup.js")


def local_bytes(name):
    return (ROOT / name).read_bytes()


def fingerprint(data):
    return {"bytes": len(data), "sha256": hashlib.sha256(data).hexdigest()}


def pinned(load):
    lock = json.loads(load("framework.lock.json"))
    if (set(lock) != {"repository", "commit", "version", "assets", "compatibility"}
            or lock["repository"] != "xhemel/LearnAltas"
            or not re.fullmatch(r"[0-9a-f]{40}", lock["commit"])
            or not re.fullmatch(r"3\.\d+\.\d+", lock["version"])):
        raise ValueError("Invalid framework version lock")
    for group, paths in (("assets", RUNTIME), ("compatibility", ARCHIVE)):
        if set(lock[group]) != set(paths):
            raise ValueError("Unexpected assets")
        for name in paths:
            data = load("docs/" + name)
            if fingerprint(data) != lock[group][name]:
                raise ValueError("Refresh the public web runtime from the reviewed commit")
            yield name, data


def outputs(load=local_bytes):
    """Use only checkout bytes or a read-only mapping of the candidate tree."""
    def read(name):
        return load(name).decode("utf-8")

    yield from pinned(load)
    edition = json.loads(read("portal/edition.json"))
    legacy = json.loads(read("portal/legacy.json"))
    gate = read("portal/gate.html")
    for tag in ("LOGO", "PLANT"):
        if gate.count(f"<!--{tag}-->") != 1:
            raise ValueError("Missing brand artwork")
        gate = gate.replace(f"<!--{tag}-->", read("portal/" + tag.lower() + ".html").rstrip())
    html = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'self' 'EDITION-CSP'; style-src 'self' 'unsafe-inline'; frame-src 'self'; connect-src 'self'; img-src 'self' blob: data:; font-src 'self' blob: data:; worker-src 'self' blob:">
<meta name="description" content="Explore AP Biology through bilingual lessons, interactive models, vocabulary and practice.">
<title>BioAtlas · AP Biology</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="base.css">
<link rel="stylesheet" href="style.css">
<script src="preview.js" defer></script>
<script src="open.js" defer></script>
</head>
<body class="locked">
""" + read("portal/icons.html") + gate + "</body></html>\n"
    yield "index.html", html.replace("EDITION-CSP", legacy["diagramCsp"]).encode()
    yield "style.css", load("portal/gate.css")
    yield "reader.js", load("portal/reader.js")
    yield "preview.js", load("portal/preview.js")
    config = json.dumps([edition, legacy], separators=(",", ":"))
    yield "open.js", read("portal/open.js").replace("/*EDITIONS*/null", config).encode()
    yield ".nojekyll", b""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Detect stale generated assets")
    args = parser.parse_args()
    try:
        result = dict(outputs())
    except (ValueError, TypeError, OSError, KeyError):
        raise SystemExit("Check framework.lock.json, runtime assets and portal sources.") from None
    for name, data in result.items():
        dest = DOCS / name
        if dest.is_symlink() or not dest.resolve().is_relative_to(ROOT / "docs"):
            raise SystemExit(f"Unsafe output path {name}")
        if args.check:
            if not dest.is_file() or dest.read_bytes() != data:
                raise SystemExit(f"Rebuild {name} with python3 -I -B tools/render.py")
        elif dest.is_file() and dest.read_bytes() != data or not dest.exists():
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
    print("BioAtlas public reader is up to date.")


if __name__ == "__main__":
    main()
