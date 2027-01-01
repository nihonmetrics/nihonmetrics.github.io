"""Required site-checks entry point. Dependency-free Python + Node built-ins."""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from urllib.request import urlopen
import re
import subprocess
import sys
import unittest
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

repo = Path(__file__).resolve().parents[1]
root = repo / "public"
html = (root / "index.html").read_text(encoding="utf-8")
approved_sources = {
    "https://www.e-stat.go.jp/dbview?sid=0003410380",
    "https://www.e-stat.go.jp/dbview?sid=0003411561",
    "https://www.e-stat.go.jp/dbview?sid=0003109558",
    "https://www.stat.go.jp/english/data/jinsui/1.html",
    "https://www.stat.go.jp/data/jinsui/2.html#2",
    "https://www.stat.go.jp/data/jinsui/1.html",
}
project_links = {
    "https://github.com/nihonmetrics/nihonmetrics",
    "https://github.com/nihonmetrics/nihonmetrics/issues/12",
    "https://github.com/nihonmetrics/nihonmetrics.github.io/blob/main/LICENSE",
}


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.elements = []
        self.feed(html)

    def handle_starttag(self, tag, attrs):
        self.elements.append((tag, dict(attrs)))

    def named(self, tag):
        return [a for t, a in self.elements if t == tag]


page = Page()


class StaticSiteTests(unittest.TestCase):
    def test_headings_and_landmarks(self):
        self.assertEqual(len(page.named("h1")), 1)
        for tag in ("header", "nav", "main", "footer"):
            self.assertEqual(len(page.named(tag)), 1)
        self.assertEqual(page.named("html")[0]["lang"], "en")

    def test_fragment_and_local_file_links(self):
        ids = [a["id"] for _, a in page.elements if "id" in a]
        self.assertEqual(len(ids), len(set(ids)))
        for tag, a in page.elements:
            for key in ("href", "src"):
                if key not in a:
                    continue
                link = urlsplit(a[key])
                if not link.scheme and not link.netloc:
                    if link.path:
                        target = (root / link.path).resolve()
                        self.assertTrue(target.is_relative_to(root))
                        self.assertTrue(target.is_file(), a[key])
                    elif link.fragment:
                        self.assertIn(link.fragment, ids)
        self.assertEqual(page.named("a")[0]["href"], "#main")

    def test_exact_external_links(self):
        observed = {a["href"] for a in page.named("a") if urlsplit(a["href"]).scheme}
        self.assertEqual(observed, approved_sources | project_links)

    def test_no_external_execution_or_embeds(self):
        self.assertEqual(page.named("script"), [{"type": "module", "src": "app.mjs"}])
        for tag in ("iframe", "object", "embed", "canvas", "meter", "progress", "table"):
            self.assertFalse(page.named(tag), f"Unexpected data or external embed: {tag}")
        self.assertTrue(all(a.get("src") == "logo.svg" and "alt" in a for a in page.named("img")))
        self.assertIn("<svg", (root / "logo.svg").read_text())

    def test_no_static_download_controls_and_exact_public_file_inventory(self):
        for tag, a in page.elements:
            self.assertNotIn("download", a)
            if tag == "a":
                self.assertNotRegex(a.get("href", ""), r"(?i)\.(csv(?:\.gz)?|parquet|xlsx|zip)(?:$|[?#])")
        self.assertEqual({p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()}, {
            "index.html", "style.css", "logo.svg", "app.mjs", "messages.mjs", "release-state.mjs", "release-index.json",
            "releases/population-totals-v1/manifest.json", "releases/population-totals-v1/facts.json"
        })
        self.assertNotIn("SYNTHETIC DEMO", html)
        self.assertNotIn("Demo A", html)
        self.assertNotIn("Demo B", html)
        self.assertIn("Release not verified. Chart, table and downloads remain unavailable.", html)
        self.assertIn("JavaScript is disabled.", html)
        self.assertIn("Charts and download controls require JavaScript", html)
        self.assertEqual(json.loads((root / "release-index.json").read_text())["dataset_id"],
                         "demographics.estimates.total")

    def test_candidate_ids_and_nonaffiliation(self):
        self.assertEqual({a["data-dataset"] for a in page.named("article") if "data-dataset" in a}, {
            "demographics.estimates", "demographics.census", "demographics.vital", "demographics.life"
        })
        self.assertIn("No government affiliation or endorsement.", html)
        self.assertIn("Candidate metadata", html)
        self.assertIn("Data remains subject to source-specific terms", html)
        self.assertIn("Pending review", html)

    def test_http_entry_point_assets_and_mime_types(self):
        class QuietHandler(SimpleHTTPRequestHandler):
            def log_message(self, *args):
                pass
        server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(root)))
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            base = f"http://127.0.0.1:{server.server_port}/"
            for path, mime in (
                ("", "text/html"), ("style.css", "text/css"), ("app.mjs", "javascript"),
                ("messages.mjs", "javascript"), ("release-state.mjs", "javascript"),
                ("release-index.json", "application/json"), ("logo.svg", "image/svg+xml"),
                ("releases/population-totals-v1/manifest.json", "application/json"),
                ("releases/population-totals-v1/facts.json", "application/json")
            ):
                with urlopen(base + path, timeout=5) as response:
                    self.assertEqual(response.status, 200)
                    self.assertIn(mime, response.headers["Content-Type"])
                    self.assertEqual(response.read(), (root / (path or "index.html")).read_bytes())
        finally:
            server.shutdown()
            server.server_close()
            thread.join()

    def test_text_palette_contrast(self):
        css = (root / "style.css").read_text()
        palette = dict(re.findall(r"--([a-z-]+):\s*(#[0-9a-fA-F]{6});", css))
        def luminance(color):
            srgb = [int(color[n:n+2],16)/255 for n in (1,3,5)]
            linear = [x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in srgb]
            return sum(a*b for a,b in zip(linear,(.2126,.7152,.0722)))
        for fg, bg in (("navy","paper"),("navy","canvas"),("ink","canvas"),("muted","paper"),
                      ("muted","canvas"),("red","paper"),("red-ink","soft-red")):
            a,b = sorted((luminance(palette[fg]),luminance(palette[bg])))
            self.assertGreaterEqual((b+.05)/(a+.05),4.5,(fg,bg))

    def test_controls_and_language_markers(self):
        buttons = page.named("button")
        lang = [a for a in buttons if "data-language" in a]
        self.assertEqual({a["data-language"] for a in lang}, {"en", "ja", "zh", "ko"})
        self.assertTrue(all(a["type"] == "button" and a["lang"] == a["data-language"] and "aria-label" in a for a in lang))
        self.assertEqual([a["data-language"] for a in lang if a["aria-pressed"] == "true"], ["en"])
        self.assertEqual({a["data-view"] for a in buttons if "data-view" in a}, {"chart", "table"})
        self.assertIn("Draft interface translation — not human-reviewed.", html)
        self.assertTrue(any(a.get("for") == "catalog-query" for a in page.named("label")))
        self.assertIn("prefers-reduced-motion", (root / "style.css").read_text())
        self.assertIn(":focus-visible", (root / "style.css").read_text())


if __name__ == "__main__":
    result = unittest.main(exit=False, verbosity=2).result
    if not result.wasSuccessful():
        sys.exit(1)
    subprocess.run(["node", "--test", str(repo / "tests" / "site.test.mjs")], check=True, cwd=repo)
    subprocess.run([sys.executable, str(repo / "tests" / "check_release.py"), *(["--remote"] if os.environ.get("VERIFY_UPSTREAM") == "1" else [])], check=True, cwd=repo)
