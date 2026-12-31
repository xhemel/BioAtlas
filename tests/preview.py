"""Test the trusted public preview only. Uses local Chrome or a local Playwright install."""
from contextlib import contextmanager
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
import threading
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
SIZES = [(1360, 900), (820, 1180), (390, 844)]


class Preview(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/":
            blob = (ROOT / "docs/index.html").read_bytes().replace(
                b"</head>", b'<script src="public_preview.js" defer></script></head>', 1)
            mime = "text/html"
        elif path == "/public_preview.js":
            blob = (ROOT / "tests/public_preview.js").read_bytes()
            mime = "application/javascript"
        elif path in ("/preview.js", "/open.js", "/style.css", "/base.css"):
            blob = (ROOT / "docs" / path[1:]).read_bytes()
            mime = "text/css" if path.endswith("css") else "application/javascript"
        else:
            self.send_error(404)
            return
        self.send_response(200)
        self.send_header("Content-Type", mime + "; charset=utf-8")
        self.send_header("Content-Length", str(len(blob)))
        self.end_headers()
        self.wfile.write(blob)


@contextmanager
def server():
    with ThreadingHTTPServer(("127.0.0.1", 0), Preview) as httpd:
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        try:
            yield f"http://127.0.0.1:{httpd.server_port}/"
        finally:
            httpd.shutdown()
            thread.join()


def address(url, width):
    return url + ("?narrow" if width < 741 else "?wide")


def chrome_check(binary, url, width, height):
    with tempfile.TemporaryDirectory() as profile:
        command = [binary, "--headless", "--no-first-run", "--disable-background-networking",
                   "--disable-default-apps", "--disable-dev-shm-usage", "--disable-extensions",
                   f"--user-data-dir={profile}", f"--window-size={width},{height}",
                   "--virtual-time-budget=2500", "--dump-dom", address(url, width)]
        result = subprocess.run(command, capture_output=True, timeout=35)
        marker = re.search(rb'<html[^>]* data-qa="([a-z-]+)"', result.stdout)
        if result.returncode or not marker:
            raise RuntimeError("Chrome could not complete the preview. Check the installed browser.")
        return marker[1].decode()


def report(width, marker):
    if marker != "passed":
        raise RuntimeError(f"The public preview failed at {width}px during {marker}.")
    print(f"PASS {width}px public reader, file controls, sample terms and answer feedback")


def main():
    chrome = shutil.which("google-chrome") or shutil.which("chromium")
    with server() as url:
        if chrome:
            for width, height in SIZES:
                report(width, chrome_check(chrome, url, width, height))
            return
        try:
            from playwright.sync_api import sync_playwright
        except ImportError:
            sys.exit("Use a local installation of Google Chrome, Chromium or Playwright with Chromium.")
        with sync_playwright() as pw:
            browser = pw.chromium.launch()
            for width, height in SIZES:
                page = browser.new_page(viewport={"width": width, "height": height})
                page.goto(address(url, width))
                report(width, page.locator("html").get_attribute("data-qa"))
                page.close()
            browser.close()


if __name__ == "__main__":
    main()
