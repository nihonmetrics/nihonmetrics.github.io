"""Required site-checks entry point. Dependency-free Python + Node built-ins."""
import json
import hashlib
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
from urllib.parse import urlsplit, urljoin

repo = Path(__file__).resolve().parents[1]
root = repo / "public"
paths = {"", "datasets/", "datasets/population/", "reports/", "methods/", "about/"}
approved_sources = {
    "https://www.e-stat.go.jp/dbview?sid=0003410380",
    "https://www.e-stat.go.jp/dbview?sid=0003411561",
    "https://www.e-stat.go.jp/dbview?sid=0003109558",
    "https://www.stat.go.jp/english/data/jinsui/1.html",
    "https://www.stat.go.jp/data/jinsui/2.html#2",
    "https://www.stat.go.jp/data/jinsui/1.html",
    "https://www.e-stat.go.jp/stat-search/files?page=1&layout=dataset&toukei=00200524&tstat=000000090001&cycle=7&tclass1=000001011679&stat_infid=000032191042&toukei_kind=6&tclass2val=0",
}
core = "https://github.com/nihonmetrics/nihonmetrics"
domain = "https://github.com/nihonmetrics/demographics"
publisher = "https://github.com/nihonmetrics/nihonmetrics.github.io"
core_evidence = core + "/blob/8b9ebf9af324cb9aa489cdd215e83df9825c6b21/docs/"
publisher_evidence = publisher + "/blob/5db83c97f8176d140b12e4be9263a60a826e1841/"
project_links = {
    core, domain, publisher, core + "/issues", core + "/blob/main/CONTRIBUTING.md",
    *(core + f"/issues/{n}" for n in (3,9,11,12,23,30,33)),
    publisher + "/blob/main/LICENSE", publisher + "/pull/5",
    publisher_evidence + ".github/workflows/ci.yml", publisher_evidence + ".github/workflows/pages.yml",
    publisher_evidence + "tests/check_release.py",
    publisher + "/actions/runs/53299135530/job/165061101621",
    *(core_evidence + name for name in ("FEDERATION.md", "PUBLIC-AGGREGATE.md", "RIGHTS.md",
      "SEMANTIC-REGISTRY.md", "SEMANTIC-REGISTRY.md#localization-and-review", "COMPARABILITY.md",
      "PUBLICATION-CALENDAR.md", "PUBLICATION-TRANSPORT.md", "POPULATION-METRIC-PACK.md")),
    *(core + f"/pull/{n}" for n in (50,51,52)),
    *(domain + "/releases/tag/" + tag for tag in (
      "population-history-ja-corrected-v1", "population-censusbase-2025-v1", "population-precensus-1872-v1")),
    domain + "/actions/runs/53064465575/job/164317326281",
    domain + "/pull/3", domain + "/releases/tag/population-totals-v1",
    domain + "/actions/runs/53064979024/job/164319080209",
    "https://github.com/orgs/nihonmetrics/projects/1/views/1",
}


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.html = (root / path / "index.html").read_text(encoding="utf-8")
        self.elements = []
        self.feed(self.html)

    def handle_starttag(self, tag, attrs):
        self.elements.append((tag, dict(attrs)))

    def named(self, tag):
        return [a for t, a in self.elements if t == tag]

    @property
    def ids(self):
        return [a["id"] for _, a in self.elements if "id" in a]


pages = {p: Page(p) for p in paths}
population = pages["datasets/population/"]
catalog = pages["datasets/"]


class StaticSiteTests(unittest.TestCase):
    def test_generated_routes_exact(self):
        subprocess.run([sys.executable, str(repo / "build_pages.py"), "--check"], check=True, cwd=repo)

    def test_headings_and_landmarks(self):
        for route, page in pages.items():
            with self.subTest(route=route):
                self.assertEqual(len(page.named("h1")), 1)
                for tag in ("header", "nav", "main", "footer"):
                    self.assertEqual(len(page.named(tag)), 1)
                self.assertEqual(page.named("html")[0]["lang"], "en")
                self.assertEqual([a["href"] for a in page.named("link") if a["rel"]=="canonical"],
                                 ["https://nihonmetrics.github.io/"+route])
                self.assertEqual(len([a for a in page.named("a") if a.get("aria-current")=="page"]),1)
                self.assertEqual(page.named("a")[0]["href"], "#main")

    def test_fragment_and_local_file_links(self):
        for route, page in pages.items():
            self.assertEqual(len(page.ids), len(set(page.ids)), route)
            for _, a in page.elements:
                for key in ("href", "src"):
                    if key not in a:
                        continue
                    link = urlsplit(a[key])
                    if link.scheme or link.netloc:
                        continue
                    resolved = urlsplit(urljoin("/"+route,a[key]))
                    path = resolved.path.strip("/")
                    target = (root / path).resolve()
                    self.assertTrue(target.is_relative_to(root))
                    if target.is_dir():
                        self.assertTrue((target/"index.html").is_file(),a[key])
                        if resolved.fragment:
                            destination = (path+"/") if path else ""
                            self.assertIn(resolved.fragment, pages[destination].ids,a[key])
                    else:
                        self.assertTrue(target.is_file(),a[key])

    def test_exact_external_links(self):
        observed = {a["href"] for page in pages.values() for a in page.named("a") if urlsplit(a["href"]).scheme}
        self.assertEqual(observed, approved_sources | project_links)

    def test_no_external_execution_or_embeds(self):
        for page in pages.values():
            self.assertEqual(page.named("script"), [{"type":"module","src":"/app.mjs"}])
            for tag in ("iframe","object","embed","canvas","meter","progress","table"):
                self.assertFalse(page.named(tag),f"Unexpected data or external embed: {tag}")
            self.assertTrue(all(a.get("src")=="/logo.svg" and "alt" in a for a in page.named("img")))
        self.assertIn("<svg",(root/"logo.svg").read_text())

    def test_no_static_downloads_and_exact_public_inventory(self):
        for page in pages.values():
            for tag,a in page.elements:
                self.assertNotIn("download",a)
                if tag=="a":
                    self.assertNotRegex(a.get("href",""),r"(?i)\.(csv(?:\.gz)?|parquet|xlsx|zip)(?:$|[?#])")
            for fabricated in ("SYNTHETIC DEMO","Demo A","Demo B","125,502,000","124,947,000","124,352,000","123,802,000","122,973,000","122,973 thousand"):
                self.assertNotIn(fabricated,page.html)
            self.assertIn("JavaScript is disabled.",page.html)
        self.assertEqual({p.relative_to(root).as_posix() for p in root.rglob("*") if p.is_file()}, {
            *(p+"index.html" for p in paths),
            "style.css","logo.svg","app.mjs","messages.mjs","explore-state.mjs","release-state.mjs","release-index.json",
            "history-state.mjs","history-index.json","releases/population-history-ja-corrected-v1/manifest.json","releases/population-history-ja-corrected-v1/facts.json",
            "releases/population-totals-v1/manifest.json","releases/population-totals-v1/facts.json",
            "censusbase2025-state.mjs","censusbase2025-index.json","releases/population-censusbase-2025-v1/manifest.json","releases/population-censusbase-2025-v1/facts.json",
            "precensus1872-state.mjs","precensus1872-index.json","releases/population-precensus-1872-v1/manifest.json","releases/population-precensus-1872-v1/facts.json"
        })
        self.assertIn("Release not verified. Chart, table and downloads remain unavailable.",population.html)
        self.assertIn("Charts and download controls require JavaScript",population.html)
        self.assertEqual(json.loads((root/"release-index.json").read_text())["dataset_id"],"demographics.estimates.total")

    def test_candidate_ids_nonaffiliation_and_history(self):
        self.assertEqual({a["data-dataset"] for a in catalog.named("article") if "data-dataset" in a},{
            "demographics.estimates","demographics.census","demographics.vital","demographics.life"
        })
        for page in pages.values():
            self.assertIn("No government affiliation or endorsement.",page.html)
            self.assertIn("Data remains subject to source-specific terms",page.html)
        self.assertIn("Candidate metadata",population.html)
        self.assertIn("Pending review",population.html)
        self.assertIn("Edition history unavailable until release integrity is verified.",population.html)
        self.assertIn("1920–1999 remains held; years before 1872 and annual observations from 2026 onward are not admitted",population.html)
        self.assertEqual({a["data-edition"] for a in population.named("button") if "data-edition" in a},{"historical","annual","censusbase2025","precensus1872"})
        self.assertIn("edition-selector",population.ids)
        self.assertNotIn("chart-data",pages[""].ids)
        self.assertNotIn("edition-timeline",pages[""].ids)

    def test_engineering_provenance_and_coverage(self):
        page=pages["methods/"]
        required={"architecture","release-contract","quality-gates","publication-case","deployment","change-detection","methodology"}
        self.assertTrue(required <= set(page.ids))
        jumps={a["href"][1:] for a in page.named("a") if a["href"].startswith("#")}
        self.assertTrue(required-{"methodology"} <= jumps)
        self.assertTrue(any(a.get("class")=="engineering-hub" and a.get("lang")=="en" for a in page.named("div")))
        self.assertEqual(len(page.named("figure")),2)
        for tag in ("4","74"):
            self.assertIn(f"<dd>{tag}</dd>",page.html)
        releases=list((root/"releases").glob("*/facts.json"))
        self.assertEqual(len(releases),4)
        years={row["period_id"] for path in releases for row in json.loads(path.read_text())}
        self.assertEqual(len(years),74)
        self.assertTrue(all(domain+"/releases/tag/"+path.parent.name in page.html for path in releases))
        manifest=root/"releases/population-totals-v1/manifest.json"
        self.assertIn(hashlib.sha256(manifest.read_bytes()).hexdigest(),page.html)
        for asset in json.loads(manifest.read_text())["artifacts"].values():
            self.assertIn(asset["sha256"],page.html)
        for label in ("Manual pilot","Synthetic only","Not activated","official transport is disabled",
                      "No live origin scheduler","default-deny","not a claim of independent peer review"):
            self.assertIn(label,page.html)
        self.assertNotIn("private_staging_evidence",page.html)
        self.assertNotIn("Sentinel_",page.html)
        self.assertIn("Failed publication job",page.html)
        self.assertIn("Successful publication job",page.html)

    def test_http_entry_points_assets_and_mime_types(self):
        class QuietHandler(SimpleHTTPRequestHandler):
            def log_message(self,*args):
                pass
        server=ThreadingHTTPServer(("127.0.0.1",0),partial(QuietHandler,directory=str(root)))
        thread=Thread(target=server.serve_forever,daemon=True)
        thread.start()
        try:
            base=f"http://127.0.0.1:{server.server_port}/"
            for path,mime in (
                *((p,"text/html") for p in paths),("style.css","text/css"),("app.mjs","javascript"),
                ("messages.mjs","javascript"),("explore-state.mjs","javascript"),("release-state.mjs","javascript"),
                ("release-index.json","application/json"),("logo.svg","image/svg+xml"),
                ("history-state.mjs","javascript"),("history-index.json","application/json"),
                ("censusbase2025-state.mjs","javascript"),("censusbase2025-index.json","application/json"),
                ("releases/population-censusbase-2025-v1/manifest.json","application/json"),
                ("releases/population-censusbase-2025-v1/facts.json","application/json"),
                ("precensus1872-state.mjs","javascript"),("precensus1872-index.json","application/json"),
                ("releases/population-precensus-1872-v1/manifest.json","application/json"),
                ("releases/population-precensus-1872-v1/facts.json","application/json"),
                ("releases/population-history-ja-corrected-v1/manifest.json","application/json"),
                ("releases/population-history-ja-corrected-v1/facts.json","application/json"),
                ("releases/population-totals-v1/manifest.json","application/json"),
                ("releases/population-totals-v1/facts.json","application/json")
            ):
                with urlopen(base+path,timeout=5) as response:
                    self.assertEqual(response.status,200)
                    self.assertIn(mime,response.headers["Content-Type"])
                    self.assertEqual(response.read(),(root/(path+"index.html" if path in paths else path)).read_bytes())
        finally:
            server.shutdown()
            server.server_close()
            thread.join()

    def test_text_palette_contrast(self):
        css=(root/"style.css").read_text()
        palette=dict(re.findall(r"--([a-z-]+):\s*(#[0-9a-fA-F]{6});",css))
        def luminance(color):
            srgb=[int(color[n:n+2],16)/255 for n in (1,3,5)]
            linear=[x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in srgb]
            return sum(a*b for a,b in zip(linear,(.2126,.7152,.0722)))
        for fg,bg in (("navy","paper"),("navy","canvas"),("ink","canvas"),("muted","paper"),("muted","canvas"),("red","paper"),("red-ink","soft-red")):
            a,b=sorted((luminance(palette[fg]),luminance(palette[bg])))
            self.assertGreaterEqual((b+.05)/(a+.05),4.5,(fg,bg))

    def test_controls_and_language_markers(self):
        for page in pages.values():
            lang=[a for a in page.named("button") if "data-language" in a]
            self.assertEqual({a["data-language"] for a in lang},{"en","ja","zh","ko"})
            self.assertTrue(all(a["type"]=="button" and a["lang"]==a["data-language"] and "aria-label" in a for a in lang))
            self.assertEqual([a["data-language"] for a in lang if a["aria-pressed"]=="true"],["en"])
            self.assertIn("Draft interface translation — not human-reviewed.",page.html)
            self.assertIn("dataset-menu",page.ids)
        self.assertEqual({a["data-view"] for a in population.named("button") if "data-view" in a},{"chart","table"})
        self.assertTrue(any(a.get("for")=="catalog-query" for a in catalog.named("label")))
        self.assertIn("prefers-reduced-motion",(root/"style.css").read_text())
        self.assertIn(":focus-visible",(root/"style.css").read_text())


if __name__=="__main__":
    result=unittest.main(exit=False,verbosity=2).result
    if not result.wasSuccessful():
        sys.exit(1)
    subprocess.run(["node","--test",str(repo/"tests"/"site.test.mjs")],check=True,cwd=repo)
    subprocess.run([sys.executable,str(repo/"tests"/"check_release.py"),*(["--remote"] if os.environ.get("VERIFY_UPSTREAM")=="1" else [])],check=True,cwd=repo)
