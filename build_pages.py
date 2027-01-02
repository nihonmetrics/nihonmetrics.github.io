"""Render six static routes from reusable, reviewable templates; no dependencies."""
from pathlib import Path
import argparse

ROOT = Path(__file__).resolve().parent
TEMPLATES = ROOT / "templates"
PUBLIC = ROOT / "public"
ROUTES = {
    "/": ("NihonMetrics — Japan, in data.", "Discover Japan's official aggregate statistics, with exact sources and verified releases.", ("home",)),
    "/datasets/": ("Explore Data | NihonMetrics", "Search official Japanese aggregate statistics and distinguish published datasets from candidates.", ("catalog_intro", "catalog", "roadmap")),
    "/datasets/population/": ("Population Research Dashboard | NihonMetrics", "Explore the verified national October 1 population totals: separate 2000–2024 historical, 2021–2024 annual and 2025 Census-base editions, source archive and downloads.", ("population_intro", "population", "history")),
    "/reports/": ("Insights & Reports | NihonMetrics", "Evidence-backed research and report publication status.", ("reports",)),
    "/methods/": ("Engineering & Methods | NihonMetrics", "Trace source rights, validation, immutable release and protected website deployment.", ("engineering", "methodology")),
    "/about/": ("About & Contribute | NihonMetrics", "About the independent public-interest Japanese statistics project and how to contribute.", ("about",)),
}


def current(route, target):
    return ' aria-current="page"' if route == target else ""


def header(route):
    return f'''  <a class="skip-link" href="#main" data-i18n="skip">Skip to content</a>
  <header class="masthead">
    <div class="shell header-inner">
      <a class="brand" href="/" aria-label="NihonMetrics home"{current(route, "/")}><img src="/logo.svg" width="48" height="48" alt=""><span>NihonMetrics<span class="brand-period">.</span></span></a>
      <button type="button" id="menu-toggle" class="menu-toggle" aria-expanded="false" aria-controls="site-navigation" data-i18n="menu" hidden>Menu</button>
      <nav id="site-navigation" class="main-nav" aria-label="Main navigation" data-i18n-aria="mainNav">
        <details class="dataset-menu" id="dataset-menu"><summary data-i18n="navCatalog">Datasets</summary>
          <div class="dropdown-panel">
            <a href="/datasets/"{current(route, "/datasets/")} class="dropdown-all" data-i18n="exploreData">Explore Data</a>
            <p class="dropdown-label" data-i18n="populationSociety">Population &amp; society</p>
            <a href="/datasets/population/"{current(route, "/datasets/population/")} data-i18n="populationDashboard">Population Research Dashboard</a>
            <a href="/datasets/#catalog" data-i18n="sourceCatalog">Source catalog</a>
            <p class="dropdown-label" data-i18n="plannedAreas">Planned areas</p>
            <a href="/datasets/#planned" data-i18n="healthTopic">Healthcare &amp; social security</a>
            <a href="/datasets/#planned" data-i18n="economyTopic">Cost of living &amp; wages</a>
          </div>
        </details>
        <a href="/reports/"{current(route, "/reports/")} data-i18n="navReports">Insights &amp; Reports</a>
        <a href="/methods/"{current(route, "/methods/")} data-i18n="navEngineering">Engineering &amp; Methods</a>
        <a href="/about/"{current(route, "/about/")} data-i18n="navAbout">About &amp; Contribute</a>
      </nav>
      <div class="languages" role="group" aria-label="Language" data-i18n-aria="language" id="languages" hidden>
        <button type="button" data-language="en" lang="en" aria-pressed="true" aria-label="English">EN</button>
        <button type="button" data-language="ja" lang="ja" aria-pressed="false" aria-label="日本語" title="Japanese">JA</button>
        <button type="button" data-language="zh" lang="zh" aria-pressed="false" aria-label="中文" title="Chinese">ZH</button>
        <button type="button" data-language="ko" lang="ko" aria-pressed="false" aria-label="한국어" title="Korean">KO</button>
      </div>
    </div>
  </header>'''


FOOTER = '''  <footer class="footer"><div class="shell footer-inner">
    <div><a class="brand small" href="/"><img src="/logo.svg" width="36" height="36" alt=""><span>NihonMetrics<span class="brand-period">.</span></span></a><p data-i18n="independent">Independent public-interest project. No government affiliation or endorsement.</p></div>
    <div class="footer-links"><a href="/datasets/" data-i18n="exploreData">Explore Data</a><a href="/methods/" data-i18n="navEngineering">Engineering &amp; Methods</a><a href="https://github.com/nihonmetrics/nihonmetrics" data-i18n="projectRepo">Open-source project</a><a href="https://github.com/nihonmetrics/nihonmetrics/issues/12" data-i18n="publicationRoadmap">Publication roadmap</a><a href="https://github.com/nihonmetrics/nihonmetrics.github.io/blob/main/LICENSE" data-i18n="softwareLicense">Software license</a></div>
    <p class="footer-note" data-i18n="licenseNote">Original software: Apache-2.0. Data remains subject to source-specific terms and attribution.</p>
  </div></footer>'''


def render(route, title, description, parts):
    body = "\n".join((TEMPLATES / (p + ".html")).read_text().strip() for p in parts)
    if route == "/datasets/":
        body = body.replace('<section class="roadmap"', '<section id="planned" class="roadmap"')
    breadcrumb = "" if route == "/" else '<div class="breadcrumbs"><a href="/" data-i18n="home">Home</a><span aria-hidden="true">/</span>' + (
        '<a href="/datasets/" data-i18n="exploreData">Explore Data</a><span aria-hidden="true">/</span><span data-i18n="populationDashboard">Population Research Dashboard</span>' if route == "/datasets/population/" else
        {'/datasets/':'<span data-i18n="exploreData">Explore Data</span>', '/reports/':'<span data-i18n="navReports">Insights &amp; Reports</span>', '/methods/':'<span data-i18n="navEngineering">Engineering &amp; Methods</span>', '/about/':'<span data-i18n="navAbout">About &amp; Contribute</span>'}[route]) + '</div>'
    return f'''<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="{description}">
  <meta name="theme-color" content="#faf8f3">
  <title>{title.replace("&", "&amp;")}</title>
  <link rel="canonical" href="https://nihonmetrics.github.io{route}">
  <link rel="icon" href="/logo.svg" type="image/svg+xml">
  <link rel="stylesheet" href="/style.css">
  <script type="module" src="/app.mjs"></script>
</head>
<body data-page="{route}">
{header(route)}
  <main class="shell" id="main" tabindex="-1">
    <div class="translation-note" id="translation-note" hidden role="status" data-i18n="translationNote">Draft interface translation — not human-reviewed. Source definitions remain authoritative.</div>
    <p class="translation-note" id="editorial-note" hidden lang="en">Interface translation is a draft. English editorial and source-methodology content may remain in English. Verified dataset labels are available only in EN/JA.</p>
    <noscript><p class="notice">JavaScript is disabled. Navigation and English source links remain available; language selection and search require JavaScript. Charts and download controls require JavaScript to verify the exact release.</p></noscript>
{breadcrumb}
{body}
  </main>
{FOOTER}
</body>
</html>
'''


def run(check=False):
    for route, (title, description, parts) in ROUTES.items():
        path = PUBLIC / route.strip("/") / "index.html"
        expected = render(route, title, description, parts)
        if check:
            if not path.is_file() or path.read_text() != expected:
                raise SystemExit(f"Generated route out of date: {path.relative_to(ROOT)}")
        else:
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_text(expected)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    run(parser.parse_args().check)
