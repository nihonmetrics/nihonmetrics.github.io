"""Optional local browser integration tests against the actual static HTTP entry.
Requires Python Playwright and Chromium. No account, paid service, source data,
or external request is needed. The protected site-checks entry is check_site.py.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
import json
from pathlib import Path
import shutil
import threading
import unittest
from playwright.sync_api import sync_playwright, expect

public = Path(__file__).resolve().parents[1] / "public"
browser_bin = os.environ.get("CHROMIUM_BIN") or shutil.which("google-chrome") or shutil.which("chromium") or shutil.which("chromium-browser")
screenshot_dir = os.environ.get("NIHONMETRICS_SCREENSHOTS")


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


class BrowserTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(public)))
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.url = os.environ.get("NIHONMETRICS_LIVE_URL") or f"http://127.0.0.1:{cls.server.server_address[1]}/"
        cls.pw = sync_playwright().start()
        cls.browser = cls.pw.chromium.launch(executable_path=browser_bin, headless=True, args=["--no-sandbox"])

    @classmethod
    def tearDownClass(cls):
        cls.browser.close()
        cls.pw.stop()
        cls.server.shutdown()
        cls.server.server_close()
        cls.thread.join()

    def setUp(self):
        self.context = self.browser.new_context(viewport={"width": 1440, "height": 1000}, reduced_motion="reduce")
        self.page = self.context.new_page()
        self.errors = []
        self.requests = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.on("request", lambda request: self.requests.append(request.url))

    def tearDown(self):
        self.context.close()

    def open(self, path="datasets/population/"):
        self.page.goto(self.url + path, wait_until="networkidle")
        expect(self.page.locator("#languages")).to_be_visible()

    def assert_verified(self):
        self.page.locator('[data-edition="annual"]').click()
        expect(self.page.locator("#release-status")).to_contain_text("v1")
        expect(self.page.locator("#chart-data .population-bars li")).to_have_count(4)
        expect(self.page.locator("#table-data tbody tr")).to_have_count(4)
        self.assertEqual(self.page.locator("#table-data tbody td").all_text_contents(),
                         ["125,502,000","124,947,000","124,352,000","123,802,000"])
        self.assertEqual(self.page.locator("#chart-data li strong").all_text_contents(),
                         ["125,502,000","124,947,000","124,352,000","123,802,000"])
        for name in ("facts.csv.gz","facts.parquet","facts.json","manifest.json"):
            expect(self.page.locator(f'#download-formats a[href$="/{name}"]')).to_have_attribute(
                "href","https://github.com/nihonmetrics/demographics/releases/download/population-totals-v1/"+name)
        expect(self.page.locator("#verified-details")).to_contain_text("2021–2024 only")
        expect(self.page.locator("#verified-details")).to_contain_text("1,000 persons")
        expect(self.page.locator("#verified-details")).to_contain_text("000032191042")
        expect(self.page.locator("#edition-timeline li")).to_have_count(4)
        self.assertEqual(self.page.locator("#edition-timeline summary strong").all_text_contents(),["2021","2022","2023","2024"])
        self.assertEqual(self.page.locator("#edition-timeline summary span").all_text_contents(),[
            "Original annual edition · 2022-04-15","Original annual edition · 2023-04-12",
            "Original annual edition · 2024-04-12","Original annual edition · 2025-04-14"])
        expect(self.page.locator("#edition-archive a[href$='/manifest.json']")).to_have_count(4)
        self.assertEqual(self.errors, [])
        self.assertTrue(all(url.startswith(self.url) for url in self.requests), self.requests)

    def assert_no_data(self):
        expect(self.page.locator("[download], canvas, meter, table")).to_have_count(0)
        expect(self.page.locator(".download-formats a, .download-formats button")).to_have_count(0)
        expect(self.page.locator("#edition-timeline li, #edition-archive a")).to_have_count(0)
        expect(self.page.locator("#history-unavailable")).to_be_visible()
        self.assertEqual(self.errors, [])
        self.assertTrue(all(url.startswith(self.url) for url in self.requests), self.requests)

    def assert_no_overflow(self):
        self.assertTrue(self.page.evaluate("document.documentElement.scrollWidth <= window.innerWidth"),
                        f"viewport overflow: {self.page.viewport_size}")

    def shot(self, name):
        if screenshot_dir:
            self.page.evaluate("window.scrollTo(0,0)")
            self.page.screenshot(path=str(Path(screenshot_dir) / name), full_page=True)

    def test_home_routes_search_and_source_workspace(self):
        self.open("")
        self.assert_no_overflow()
        expect(self.page.get_by_role("heading", name="Japan, in data.")).to_be_visible()
        expect(self.page.locator("[data-release-status]")).to_contain_text("Published")
        expect(self.page.locator("#chart-data")).to_have_count(0)
        self.shot("home-desktop.png")
        self.page.locator(".hero-actions a").first.click()
        expect(self.page).to_have_url(self.url+"datasets/")
        expect(self.page.locator("[data-dataset]:visible")).to_have_count(4)
        self.page.get_by_role("searchbox", name="Find a dataset").fill("household structure")
        expect(self.page.locator("[data-dataset]:visible")).to_have_count(1)
        self.page.get_by_role("searchbox").fill("zzz-no-dataset")
        expect(self.page.locator("#no-results")).to_be_visible()
        self.page.get_by_role("searchbox").fill("人口推計")
        expect(self.page.locator("[data-dataset]:visible")).to_have_count(1)
        self.page.get_by_role("searchbox").fill("")
        self.page.get_by_role("link", name="Explore dataset", exact=True).click()
        expect(self.page).to_have_url(self.url+"datasets/population/")
        expect(self.page.locator("#chart-panel")).to_be_visible()
        self.page.get_by_role("button", name="Table", exact=True).click()
        expect(self.page.locator("#table-panel")).to_be_visible()
        expect(self.page.locator("#chart-panel")).to_be_hidden()
        self.page.get_by_role("button", name="Chart", exact=True).click()
        expect(self.page.locator("#table-panel")).to_be_hidden()
        self.assert_verified()
        self.assert_no_overflow()
        self.shot("population-desktop.png")

    def test_four_languages_and_mobile_layout(self):
        self.page.set_viewport_size({"width":390,"height":844})
        self.open("")
        for lang, title in (("ja","データで知る、日本。"),("zh","用数据认识日本。"),("ko","데이터로 보는 일본."),("en","Japan, in data.")):
            self.page.locator(f'[data-language="{lang}"]').click()
            expect(self.page.locator("html")).to_have_attribute("lang",lang)
            expect(self.page.get_by_role("heading",name=title)).to_be_visible()
            expect(self.page.locator(f'[data-language="{lang}"]')).to_have_attribute("aria-pressed","true")
            if lang == "en":
                expect(self.page.locator("#translation-note")).to_be_hidden()
            else:
                expect(self.page.locator("#translation-note")).to_be_visible()
                expect(self.page.locator("#editorial-note")).to_be_visible()
            self.assert_no_overflow()
            self.open()
            expect(self.page.locator("html")).to_have_attribute("lang",lang)
            if lang in ("zh","ko"):
                expect(self.page.locator("#population")).to_have_attribute("lang","en")
                expect(self.page.locator("#population-title")).to_have_text("Total population — 2024 historical table")
            if lang == "ja":
                expect(self.page.locator("#population-title")).to_have_text("総人口（2024年人口推計の時系列表）")
                self.shot("population-ja-mobile.png")
            self.assert_no_overflow()
            self.page.set_viewport_size({"width":320,"height":750})
            self.assert_no_overflow()
            self.page.set_viewport_size({"width":390,"height":844})
            self.open("")
        self.shot("home-mobile.png")
        self.open()
        self.assert_verified()
        self.shot("population-mobile.png")

    def test_keyboard_navigation_menu_and_edition_history(self):
        self.open("")
        self.page.keyboard.press("Tab")
        expect(self.page.locator(".skip-link")).to_be_focused()
        self.page.keyboard.press("Enter")
        expect(self.page.locator("#main")).to_be_focused()
        summary=self.page.locator("#dataset-menu summary")
        summary.focus()
        self.page.keyboard.press("Enter")
        expect(self.page.locator("#dataset-menu")).to_have_attribute("open","")
        self.page.keyboard.press("Tab")
        expect(self.page.locator(".dropdown-all")).to_be_focused()
        self.page.keyboard.press("Escape")
        expect(summary).to_be_focused()
        expect(self.page.locator(".dropdown-panel")).to_be_hidden()
        self.page.keyboard.press("Space")
        self.page.locator(".dropdown-all").click()
        self.page.get_by_role("searchbox").focus()
        self.page.keyboard.type("life")
        expect(self.page.locator("[data-dataset]:visible")).to_have_count(1)
        self.open()
        lang=self.page.locator('[data-language="ja"]')
        lang.focus()
        self.page.keyboard.press("Space")
        expect(self.page.locator("html")).to_have_attribute("lang","ja")
        tab=self.page.locator('[data-view="table"]')
        tab.focus()
        self.page.keyboard.press("Enter")
        expect(self.page.locator("#table-panel")).to_be_visible()
        expect(tab).to_be_focused()
        self.assert_verified()
        edition=self.page.locator("#edition-timeline summary").first
        edition.focus()
        self.page.keyboard.press("Enter")
        expect(self.page.locator("#edition-timeline details").first).to_have_attribute("open","")
        expect(self.page.get_by_role("link",name="Official source 000032191042")).to_be_visible()
        self.assert_no_overflow()

    def test_direct_reload_legacy_links_and_mobile_menu(self):
        for path in ("","datasets/","datasets/population/","reports/","methods/","about/"):
            self.open(path)
            self.assert_no_overflow()
            self.page.reload(wait_until="networkidle")
            expect(self.page.locator("h1")).to_be_visible()
            self.assertEqual(self.page.locator('a[aria-current="page"]').count(),1)
            if path in ("reports/","methods/","about/"):
                expect(self.page.locator("#chart-data")).to_have_count(0)
        for old,new in (("#population","datasets/population/"),("#catalog","datasets/#catalog"),
                        ("#methodology","methods/#methodology"),("#metadata","datasets/population/#metadata")):
            self.page.goto(self.url+old,wait_until="networkidle")
            expect(self.page).to_have_url(self.url+new)
        self.page.set_viewport_size({"width":320,"height":750})
        self.open("")
        toggle=self.page.locator("#menu-toggle")
        expect(toggle).to_be_visible()
        expect(self.page.locator("#site-navigation")).to_be_hidden()
        toggle.focus()
        self.page.keyboard.press("Enter")
        expect(self.page.locator("#site-navigation")).to_be_visible()
        summary=self.page.locator("#dataset-menu summary")
        summary.focus()
        self.page.keyboard.press("Enter")
        self.assert_no_overflow()
        self.page.keyboard.press("Escape")
        expect(summary).to_be_focused()
        self.page.keyboard.press("Escape")
        expect(toggle).to_be_focused()
        expect(self.page.locator("#site-navigation")).to_be_hidden()
        toggle.click()
        self.page.locator("#dataset-menu summary").click()
        self.page.locator(".dropdown-panel a[href='/datasets/population/']").click()
        expect(self.page).to_have_url(self.url+"datasets/population/")
        self.assert_verified()
        self.assert_no_overflow()

    def test_nonempty_index_is_denied_even_if_claiming_approval(self):
        self.page.route("**/release-index.json", lambda route: route.fulfill(
            json={"schema":"nihonmetrics.publisher-awaiting-release.v1","releases":[{"publication_enabled":True,"classification":"official","path":"sample.csv.gz"}]}))
        self.open()
        self.page.locator('[data-edition="annual"]').click()
        expect(self.page.locator("#release-status")).to_have_text("Release status unavailable")
        expect(self.page.locator("#availability-note")).to_contain_text("could not be verified")
        self.page.locator('[data-language="ko"]').click()
        expect(self.page.locator("#release-status")).to_have_text("Release status unavailable")
        self.assert_no_data()

    def test_missing_and_malformed_state_fail_closed(self):
        for body, status in (("not json",200),("not found",404)):
            self.page.route("**/release-index.json",lambda route: route.fulfill(body=body,status=status,content_type="application/json"))
            self.open()
            self.page.locator('[data-edition="annual"]').click()
            expect(self.page.locator("#release-status")).to_have_text("Release status unavailable")
            self.assert_no_data()
            self.page.unroute("**/release-index.json")

    def test_missing_or_tampered_fact_manifest_denies_all(self):
        for name in ("manifest.json","facts.json"):
            for status in (200,404):
                pattern=f"**/releases/population-totals-v1/{name}"
                self.page.route(pattern,lambda route:route.fulfill(
                    status=status,body="corrupt",content_type="application/json"))
                self.open()
                self.page.locator('[data-edition="annual"]').click()
                expect(self.page.locator("#release-status")).to_have_text("Release status unavailable")
                expect(self.page.locator("#availability-note")).to_contain_text("could not be verified")
                self.assert_no_data()
                self.page.unroute(pattern)

    def assert_historical(self):
        self.page.locator('[data-edition="historical"]').click()
        expect(self.page.locator("#release-status")).to_contain_text("v1")
        expect(self.page.locator("#chart-data .point-list button")).to_have_count(25)
        expect(self.page.locator("#table-data tbody tr")).to_have_count(25)
        facts=json.loads((public/"releases/population-history-ja-corrected-v1/facts.json").read_text())
        rows=self.page.locator("#table-data tbody tr")
        self.assertEqual(rows.locator("th").all_text_contents(),[f["reference_date"] for f in facts])
        self.assertEqual(rows.locator("td[data-value]").all_text_contents(),[f'{f["value"]:,}' for f in facts])
        points=self.page.locator("#chart-data .point-list button")
        self.assertEqual(points.evaluate_all("(items)=>items.map(x=>[x.dataset.period,Number(x.dataset.value),x.dataset.boundary])"),
            [[f["period_id"],f["value"],f["methodology_boundary"]] for f in facts])
        expect(self.page.locator("#chart-data .point-mark.census_benchmark[data-value]")).to_have_count(5)
        expect(self.page.locator("#chart-data .point-mark.estimate_transition[data-value]")).to_have_count(5)
        expect(self.page.locator("#edition-timeline li")).to_have_count(10)
        expect(self.page.locator("#verified-details")).to_contain_text("2025-04-14")
        expect(self.page.locator("#verified-details")).to_contain_text("1,000 persons")
        expect(self.page.locator("#verified-details")).to_contain_text("No automatic comparisons")
        expect(self.page.locator("#history")).to_contain_text("1920–1999 remains held; years before 1872 and annual observations from 2026 onward")
        for name in ("facts.csv.gz","facts.parquet","facts.json","manifest.json"):
            expect(self.page.locator(f'#download-formats a[href$="/{name}"]')).to_have_attribute(
                "href","https://github.com/nihonmetrics/demographics/releases/download/population-history-ja-corrected-v1/"+name)
        expect(self.page.locator("#edition-archive a[href$='/manifest.json']")).to_have_count(4)
        self.assert_no_overflow()

    def test_historical_default_switch_roundtrip_and_mobile_keyboard(self):
        self.open()
        expect(self.page.locator('[data-edition="historical"]')).to_have_attribute("aria-pressed","true")
        self.assert_historical()
        self.shot("historical-desktop.png")
        self.assert_verified()
        self.assert_historical()
        self.page.set_viewport_size({"width":390,"height":844})
        self.assert_no_overflow()
        first=self.page.locator("#chart-data .point-list button").first
        first.focus()
        expect(first).to_be_focused()
        expect(self.page.locator(".point-readout")).to_contain_text("2000")
        self.page.keyboard.press("Enter")
        expect(self.page.locator(".point-readout")).to_contain_text("Census benchmark")
        table=self.page.locator('[data-view="table"]')
        table.focus();self.page.keyboard.press("Enter")
        expect(self.page.locator("#table-panel")).to_be_visible()
        self.assert_no_overflow()
        summary=self.page.locator("#edition-timeline summary").first
        summary.focus();self.page.keyboard.press("Enter")
        expect(self.page.locator("#edition-timeline details").first).to_have_attribute("open","")
        expect(self.page.get_by_role("link",name="Official Table 2",exact=True)).to_be_visible()
        original=self.page.locator('[data-edition="annual"]')
        original.focus();self.page.keyboard.press("Space")
        self.assert_verified()
        self.assert_historical()
        self.page.locator('[data-view="chart"]').click()
        self.shot("historical-mobile.png")
        self.page.set_viewport_size({"width":320,"height":750})
        self.assert_no_overflow()
        self.assertEqual(self.errors,[])

    def test_historical_corruption_fails_closed_without_hiding_annual(self):
        for path in ("history-index.json","releases/population-history-ja-corrected-v1/manifest.json",
                     "releases/population-history-ja-corrected-v1/facts.json"):
            pattern="**/"+path
            self.page.route(pattern,lambda route:route.fulfill(status=200,body="corrupt",content_type="application/json"))
            self.open()
            expect(self.page.locator("#release-status")).to_have_text("Release status unavailable")
            self.assert_no_data()
            self.page.locator('[data-edition="annual"]').click()
            expect(self.page.locator("#chart-data .population-bars li")).to_have_count(4)
            expect(self.page.locator("#edition-archive a[href$='/manifest.json']")).to_have_count(3)
            self.page.locator('[data-edition="historical"]').click()
            self.assert_no_data()
            self.page.unroute(pattern)

    def assert_censusbase2025(self):
        expect(self.page.locator('[data-edition="censusbase2025"]')).to_have_attribute("aria-pressed","true")
        expect(self.page.locator("#release-status")).to_contain_text("v1")
        point=self.page.locator("#chart-data .point-list button")
        expect(point).to_have_count(1)
        expect(point).to_have_attribute("data-value","122973000")
        expect(point).to_have_attribute("data-thousand-persons","122973")
        expect(point).to_have_attribute("data-boundary","new_census_base")
        expect(self.page.locator(".point-readout")).to_contain_text("122,973 thousand persons")
        expect(self.page.locator("#chart-data .population-bars, #chart-data canvas, #chart-data svg")).to_have_count(0)
        expect(self.page.locator("#chart-data")).to_contain_text("no line, trend or growth rate")
        expect(self.page.locator("#table-data tbody tr")).to_have_count(1)
        expect(self.page.locator("#table-data tbody th")).to_have_text("2025-10-01")
        expect(self.page.locator("#table-data tbody td[data-value]")).to_have_attribute("data-value","122973000")
        expect(self.page.locator("#table-data tbody td[data-value]")).to_have_text("122,973,000")
        expect(self.page.locator("#table-data tbody td").last).to_have_text("New final Census-base benchmark")
        expect(self.page.locator("#verified-details")).to_contain_text("2025 only")
        expect(self.page.locator("#verified-details")).to_contain_text("2026-11-20")
        expect(self.page.locator("#verified-details")).to_contain_text("1,000 persons")
        expect(self.page.locator("#verified-details")).to_contain_text("000040526742")
        expect(self.page.locator("#verified-details")).to_contain_text("第１表!J19")
        expect(self.page.locator("#verified-details")).to_contain_text("November 2020–September 2025")
        expect(self.page.locator("#verified-details")).to_contain_text("No correction release date is specified")
        expect(self.page.locator("#verified-details a[href='https://www.stat.go.jp/data/jinsui/pdf/202612.pdf#page=2']")).to_have_count(1)
        expect(self.page.locator("#edition-timeline li")).to_have_count(1)
        expect(self.page.locator("#edition-timeline summary span")).to_have_text("New final Census-base benchmark · 2026-11-20")
        expect(self.page.locator("#edition-archive a[href$='/manifest.json']")).to_have_count(4)
        tag="population-censusbase-2025-v1"
        for name in ("facts.csv.gz","facts.parquet","facts.json","manifest.json"):
            expect(self.page.locator(f'#download-formats a[href$="/{name}"]')).to_have_attribute(
                "href","https://github.com/nihonmetrics/demographics/releases/download/"+tag+"/"+name)
        manifest=json.loads((public/"releases"/tag/"manifest.json").read_text())
        lang=self.page.locator("html").get_attribute("lang")
        locale="ja" if lang=="ja" else "en"
        expect(self.page.locator("#population")).to_have_attribute("lang",locale)
        expect(self.page.locator("#population-title")).to_have_text(manifest["semantic"]["localized"][locale]["label"])
        expect(self.page.locator('[data-i18n="populationDescription"]')).to_have_text(manifest["semantic"]["localized"][locale]["definition"])
        if lang in ("zh","ko"):
            expect(self.page.locator("#availability-note")).to_contain_text("English dataset metadata; Chinese/Korean display review pending.")
        self.assert_no_overflow()

    def test_2025_singleton_reviewed_locales_keyboard_mobile_archive(self):
        self.open()
        self.assert_historical()
        self.assert_verified()
        button=self.page.locator('[data-edition="censusbase2025"]')
        button.focus()
        self.page.keyboard.press("Enter")
        expect(button).to_be_focused()
        self.assert_censusbase2025()
        self.shot("censusbase2025-desktop.png")
        self.page.set_viewport_size({"width":390,"height":844})
        self.assert_censusbase2025()
        point=self.page.locator("#chart-data .point-list button")
        point.focus()
        expect(point).to_be_focused()
        self.page.keyboard.press("Space")
        expect(self.page.locator(".point-readout")).to_contain_text("2025-10-01")
        self.shot("censusbase2025-mobile.png")
        table=self.page.locator('[data-view="table"]')
        table.focus()
        self.page.keyboard.press("Enter")
        expect(self.page.locator("#table-panel")).to_be_visible()
        self.assert_no_overflow()
        summary=self.page.locator("#edition-timeline summary")
        summary.focus()
        self.page.keyboard.press("Enter")
        expect(self.page.get_by_role("link",name="Official source 000040526742")).to_be_visible()
        self.page.locator('[data-view="chart"]').click()
        for lang in ("ja","zh","ko","en"):
            self.page.locator(f'[data-language="{lang}"]').click()
            self.assert_censusbase2025()
            if lang=="ja":
                self.shot("censusbase2025-ja-mobile.png")
        self.page.set_viewport_size({"width":320,"height":750})
        self.assert_censusbase2025()
        self.assert_verified()
        self.assert_historical()
        button.focus();self.page.keyboard.press("Space")
        self.assert_censusbase2025()
        self.assertEqual(self.errors,[])
        self.assertTrue(all(url.startswith(self.url) for url in self.requests),self.requests)

    def test_2025_corruption_fails_closed_without_splicing_other_editions(self):
        for path in ("censusbase2025-index.json","releases/population-censusbase-2025-v1/manifest.json",
                     "releases/population-censusbase-2025-v1/facts.json"):
            pattern="**/"+path
            self.page.route(pattern,lambda route:route.fulfill(status=200,body="corrupt",content_type="application/json"))
            self.open()
            self.page.locator('[data-edition="censusbase2025"]').click()
            expect(self.page.locator("#release-status")).to_have_text("Release status unavailable")
            self.assert_no_data()
            self.page.locator('[data-edition="historical"]').click()
            expect(self.page.locator("#chart-data .point-list button")).to_have_count(25)
            expect(self.page.locator("#edition-archive a[href$='/manifest.json']")).to_have_count(3)
            expect(self.page.locator("#edition-archive a[href*='population-censusbase-2025-v1']")).to_have_count(0)
            self.page.locator('[data-edition="annual"]').click()
            expect(self.page.locator("#chart-data .population-bars li")).to_have_count(4)
            self.page.locator('[data-edition="censusbase2025"]').click()
            self.assert_no_data()
            self.page.unroute(pattern)

    def assert_precensus1872(self):
        tag="population-precensus-1872-v1"
        facts=json.loads((public/"releases"/tag/"facts.json").read_text())
        manifest=json.loads((public/"releases"/tag/"manifest.json").read_text())
        expect(self.page.locator('[data-edition="precensus1872"]')).to_have_attribute("aria-pressed","true")
        expect(self.page.locator("#release-status")).to_contain_text("v1")
        points=self.page.locator("#chart-data .point-list button")
        expect(points).to_have_count(48)
        self.assertEqual(points.evaluate_all("(items)=>items.map(x=>[x.dataset.period,+x.dataset.value,+x.dataset.thousandPersons,x.dataset.referenceDate,x.dataset.nativeYear,x.dataset.boundary])"),
            [[f["period_id"],f["value"],f["value"]//1000,f["reference_date"],f["original_year_token"],f["methodology_boundary"]] for f in facts])
        rows=self.page.locator("#table-data tbody tr")
        expect(rows).to_have_count(48)
        self.assertEqual(rows.locator("td[data-value]").all_text_contents(),[f'{f["value"]:,}' for f in facts])
        self.assertEqual(rows.locator("th").evaluate_all("(items)=>items.map(x=>x.dataset.referenceDate)"),[f["reference_date"] for f in facts])
        self.assertEqual(rows.locator(".native-year").all_text_contents(),[f["original_year_token"] for f in facts])
        timeline=self.page.locator("#edition-timeline li")
        expect(timeline).to_have_count(48)
        self.assertEqual(timeline.evaluate_all("(items)=>items.map(x=>[x.dataset.period,+x.dataset.value,x.dataset.nativeYear,x.dataset.boundary])"),
            [[f["period_id"],f["value"],f["original_year_token"],f["methodology_boundary"]] for f in facts])
        for marker,year in (("lunar-date","1872"),("solar-date","1873"),("method-change","1899")):
            expect(self.page.locator(f"#chart-data button.{marker}")).to_have_count(1)
            expect(self.page.locator(f'#chart-data button.{marker}')).to_have_attribute("data-period",year)
            expect(self.page.locator(f'#edition-timeline li[data-kind="{marker}"]')).to_have_count(1)
        expect(self.page.locator("#chart-data .precensus-boundaries li")).to_have_count(3)
        expect(self.page.locator("#chart-data")).to_contain_text("territorial equivalence is not established")
        expect(self.page.locator("#chart-data")).to_contain_text("no line, inferred growth or comparison")
        expect(self.page.locator("#chart-data svg, #chart-data canvas, #chart-data .population-bars")).to_have_count(0)
        expect(self.page.locator("#verified-details")).to_contain_text("2026-11-20")
        expect(self.page.locator("#verified-details")).to_contain_text("C77 (January 1, 1920) and sex columns excluded")
        expect(self.page.locator("#history")).to_contain_text("1920–1999 remains held")
        expect(self.page.locator("#edition-archive a[href$='/manifest.json']")).to_have_count(4)
        for name in ("facts.csv.gz","facts.parquet","facts.json","manifest.json"):
            a=self.page.locator(f'#download-formats a[href$="/{name}"]')
            expect(a).to_have_attribute("href","https://github.com/nihonmetrics/demographics/releases/download/"+tag+"/"+name)
            digest=manifest["artifacts"][name]["sha256"] if name!="manifest.json" else "4e3eedbe572e79a36562380f56df69922ef11034a5e09a2a2f75fe0ae5fe6d30"
            expect(a).to_have_attribute("title","SHA-256 "+digest)
        lang=self.page.locator("html").get_attribute("lang")
        locale="ja" if lang=="ja" else "en"
        expect(self.page.locator("#population-title")).to_have_text(manifest["semantic"]["localized"][locale]["label"])
        expect(self.page.locator('[data-i18n="populationDescription"]')).to_have_text(manifest["semantic"]["localized"][locale]["definition"])
        if lang in ("zh","ko"):
            expect(self.page.locator("#availability-note")).to_contain_text("English dataset metadata; Chinese/Korean display review pending.")
        self.assert_no_overflow()

    def test_precensus_selection_exact_points_table_timeline_locales_keyboard_mobile(self):
        self.open()
        expect(self.page.locator('[data-edition="historical"]')).to_have_attribute("aria-pressed","true")
        button=self.page.locator('[data-edition="precensus1872"]')
        button.focus();self.page.keyboard.press("Enter")
        expect(button).to_be_focused()
        self.assert_precensus1872()
        self.shot("precensus1872-desktop.png")
        self.page.set_viewport_size({"width":390,"height":844})
        self.assert_precensus1872()
        last=self.page.locator("#chart-data .point-list button").last
        last.focus();self.page.keyboard.press("Space")
        expect(last).to_be_focused()
        expect(self.page.locator(".point-readout")).to_contain_text("1919-01-01")
        first=self.page.locator("#chart-data .point-list button").first
        first.focus();self.page.keyboard.press("Enter")
        expect(self.page.locator(".point-readout")).to_contain_text("1872-03-08")
        self.shot("precensus1872-mobile.png")
        table=self.page.locator('[data-view="table"]')
        table.focus();self.page.keyboard.press("Enter")
        expect(self.page.locator("#table-panel")).to_be_visible()
        summary=self.page.locator('#edition-timeline li[data-period="1899"] summary')
        summary.focus();self.page.keyboard.press("Enter")
        expect(self.page.locator('#edition-timeline li[data-period="1899"] details')).to_have_attribute("open","")
        expect(self.page.locator('#edition-timeline li[data-period="1899"] a')).to_have_attribute("href","https://www.stat.go.jp/data/nenkan/76nenkan/zuhyou/y760201a00.xlsx")
        self.page.locator('[data-view="chart"]').click()
        for lang in ("ja","zh","ko","en"):
            self.page.locator(f'[data-language="{lang}"]').click()
            self.assert_precensus1872()
        self.page.set_viewport_size({"width":320,"height":750})
        self.assert_precensus1872()
        self.assert_verified();self.assert_historical()
        self.page.locator('[data-edition="censusbase2025"]').click();self.assert_censusbase2025()
        button.focus();self.page.keyboard.press("Space");self.assert_precensus1872()
        self.assertEqual(self.errors,[])

    def test_precensus_corruption_isolated(self):
        for path in ("precensus1872-index.json","releases/population-precensus-1872-v1/manifest.json","releases/population-precensus-1872-v1/facts.json"):
            pattern="**/"+path
            self.page.route(pattern,lambda route:route.fulfill(status=200,body="corrupt",content_type="application/json"))
            self.open()
            self.page.locator('[data-edition="precensus1872"]').click()
            expect(self.page.locator("#release-status")).to_have_text("Release status unavailable")
            self.assert_no_data()
            self.page.locator('[data-edition="historical"]').click()
            expect(self.page.locator("#chart-data .point-list button")).to_have_count(25)
            expect(self.page.locator("#edition-archive a[href$='/manifest.json']")).to_have_count(3)
            expect(self.page.locator("#edition-archive a[href*='population-precensus-1872-v1']")).to_have_count(0)
            self.page.locator('[data-edition="annual"]').click()
            expect(self.page.locator("#chart-data .population-bars li")).to_have_count(4)
            self.page.locator('[data-edition="censusbase2025"]').click()
            expect(self.page.locator("#chart-data .point-list button")).to_have_count(1)
            self.page.locator('[data-edition="precensus1872"]').click()
            self.assert_no_data()
            self.page.unroute(pattern)

    def test_no_javascript_preserves_honest_content(self):
        context = self.browser.new_context(java_script_enabled=False)
        page = context.new_page()
        page.goto(self.url+"#population")
        expect(page.get_by_role("heading",name="Japan, in data.")).to_be_visible()
        expect(page.locator("#languages")).to_be_hidden()
        page.locator(".feature-link").click()
        expect(page).to_have_url(self.url+"datasets/population/")
        expect(page.locator("#chart-panel")).to_be_visible()
        expect(page.locator(".download-formats a")).to_have_count(0)
        expect(page.locator("#availability-note")).to_be_visible()
        expect(page.locator("#availability-note")).to_contain_text("Release not verified.")
        expect(page.locator(".download-formats")).to_contain_text("Not available")
        expect(page.locator("noscript")).to_have_count(1)
        context.close()


if __name__ == "__main__":
    unittest.main(verbosity=2)
