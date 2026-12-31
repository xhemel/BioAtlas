"""Compile the public reader without opening course inputs. Python 3.10+."""
import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
CSS = ["prototype", "words", "diagrams", "lab", "reader"]
SCRIPTS = [
    "core", "progress", "glossary", "words", "materials",
    "challenges", "quiz", "punnett", "reader", "home", "routes",
]


def local_bytes(name):
    return (ROOT / name).read_bytes()


def between(text, start, end):
    at = text.index(start)
    return text[at:text.index(end, at) + len(end)]


def outputs(load=local_bytes):
    """Render from disk or from a read-only mapping of a proposed Git tree."""
    def read(name):
        return load(name).decode("utf-8")


    edition = json.loads(read("portal/edition.json"))
    template = read("app/template.html")
    body = template.split("<body>", 1)[1]
    icons = between(body, "<svg ", "</svg>")
    logo = between(body, '<a class="logo"', "</a>")
    plant = between(body, '<svg class="plant"', "</svg>")
    gate = read("portal/gate.html").replace("<!--LOGO-->", logo).replace("<!--PLANT-->", plant)
    html = """<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="referrer" content="no-referrer">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; base-uri 'none'; form-action 'none'; script-src 'self' 'EDITION-CSP'; style-src 'self' 'unsafe-inline'; connect-src 'self'; img-src 'self' blob: data:; font-src 'self' blob: data:; worker-src 'self' blob:">
<meta name="description" content="Explore AP Biology through bilingual lessons, interactive models, vocabulary and practice.">
<title>BioAtlas · AP Biology</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="style.css">
<script src="preview.js" defer></script>
<script src="open.js" defer></script>
</head>
<body class="locked">
""" + icons + gate + '<template id="studyView">' + body + "</template>\n</body></html>\n"
    yield "index.html", html.replace("EDITION-CSP", edition["diagramCsp"]).encode()
    css = "\n".join(read(f"app/{name}.css") for name in CSS) + "\n" + read("portal/gate.css")
    yield "style.css", css.encode()
    sources = [f"app/{name}.js" for name in SCRIPTS]
    sources.insert(sources.index("app/materials.js"), "portal/reader.js")
    yield "startup.js", read("app/startup.js").encode()
    js = '"use strict";\n' + "\n".join(f"// {name}\n" + read(name) for name in sources)
    yield "study.js", js.encode()
    yield "preview.js", read("portal/preview.js").encode()
    yield "open.js", read("portal/open.js").replace("/*EDITION*/null", json.dumps(edition)).encode()
    for name in ["pdf.mjs", "worker.mjs", "pdfjs.LICENSE"]:
        yield "assets/" + name, load("vendor/" + name)
    yield ".nojekyll", b""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Detect stale generated assets")
    args = parser.parse_args()
    for name, data in outputs():
        dest = DOCS / name
        if dest.is_symlink() or not dest.resolve().is_relative_to(ROOT / "docs"):
            raise SystemExit(f"Unsafe output path: {name}")
        if args.check:
            if not dest.is_file() or dest.read_bytes() != data:
                raise SystemExit(f"Rebuild {name} with python3 -I -B tools/render.py")
        else:
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_bytes(data)
    print("BioAtlas public reader is up to date.")


if __name__ == "__main__":
    main()
