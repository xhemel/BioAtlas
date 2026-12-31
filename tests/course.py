"""Local, opt-in browser checks with a separately supplied BioAtlas edition."""
import argparse
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / "docs"
ORIGIN = "https://reader.example.invalid/BioAtlas/"
EDITION = "BIOATLAS_TEST_EDITION"
SUITES = ("reader",)
STATIC = {
    "index.html": "text/html; charset=utf-8",
    "style.css": "text/css; charset=utf-8",
    "base.css": "text/css; charset=utf-8",
    "card-frame.html": "text/html; charset=utf-8",
    **{name: "text/javascript; charset=utf-8" for name in (
        "preview.js", "open.js", "study.js", "reader.js", "archived.js", "startup.js", "assets/pdf.mjs", "assets/worker.mjs",
    )},
}


def verified_path(candidate):
    """Verify the edition before giving a file to the trusted local test browser."""
    if os.environ.get("GITHUB_ACTIONS"):
        raise ValueError("Run private course checks locally, outside GitHub Actions.")
    path = Path(candidate).expanduser().resolve()
    if path.is_relative_to(ROOT):
        raise ValueError("Keep the personal edition outside the repository.")
    versions = [json.loads((ROOT / f"portal/{name}.json").read_bytes()) for name in ("edition", "legacy")]
    if path.is_file():
        size = path.stat().st_size
        for key in ("html", "zip"):
            for metadata in versions:
                entry = metadata[key]
                if size == entry["bytes"] and hashlib.sha256(path.read_bytes()).hexdigest() == entry["sha256"]:
                    return path
    raise ValueError("Choose the original course ZIP or its BioAtlas.html file.")


def open_reader(page, errors, remember=False):
    """Use a fresh offline context. Only known, local static assets are served."""
    if EDITION not in os.environ:
        page.on("request", lambda r: errors.append("External request") if r.url.startswith("http") else None)
        page.goto((ROOT / "release/BioAtlas.html").as_uri())
    else:
        def local_only(route):
            req = route.request
            name = (req.url[len(ORIGIN):] or "index.html") if req.url.startswith(ORIGIN) else None
            if name == "?choose=1":
                name = "index.html"
            if name not in STATIC or req.method != "GET" or req.post_data is not None:
                errors.append("Unexpected request")
                return route.abort()
            return route.fulfill(path=DOCS / name, content_type=STATIC[name])

        page.context.route("**/*", local_only)
        page.goto(ORIGIN)
        if remember:
            page.locator("#remember").check()
    after_navigation(page)


def after_navigation(page):
    if EDITION in os.environ:
        page.locator("#filePicker").set_input_files(verified_path(os.environ[EDITION]))
    page.wait_for_selector("body[data-ready=true]", timeout=15000)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("edition", type=Path, help="Original ZIP or HTML file outside the checkout")
    parser.add_argument("--suite", choices=SUITES, help="Choose a local reader test")
    parser.add_argument("--browser", choices=("chromium", "webkit", "firefox"), default="chromium")
    args = parser.parse_args()
    try:
        edition = verified_path(args.edition)
    except (OSError, ValueError) as exc:
        parser.error(str(exc) if isinstance(exc, ValueError) else "Cannot open the requested edition.")
    try:
        import playwright.sync_api
    except ImportError:
        parser.error("Run from a local Python environment with Playwright and your chosen browser installed.")
    # The browser has no network. Screen captures, downloads and synthetic
    # progress belong to this temporary directory or the temporary profile.
    with TemporaryDirectory(prefix="bioatlas-tests-") as home:
        out = Path(home) / "evidence"
        out.mkdir()
        for suite in (args.suite,) if args.suite else SUITES:
            print(f"Checking {suite} locally...", flush=True)
            result = subprocess.run(
                [sys.executable, "-I", "-B", str(ROOT / "tests" / f"{suite}.py"), suite],
                cwd=home, env={**os.environ, EDITION: str(edition), "BIOATLAS_TEST_BROWSER": args.browser},
            )
            if result.returncode:
                return result.returncode
    print("Local course checks passed. Temporary test data was discarded.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
