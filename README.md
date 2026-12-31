# NihonMetrics website

Independent public-statistics portal for Japan. This is the launch interface,
not an official dataset release. The production page contains no synthetic
observations, official observation values, charts with fabricated data, raw
datasets or active download URLs. Candidate titles and agency links are
metadata only. The first planned release is national all-age Population
Estimates, not a claim of approved historical coverage.

## Preview and checks

Requires Python 3.10+ and Node 20+ for the required checks; no application
package installation, external font, analytics or service credentials.

    python3 -m http.server 8000 --directory public
    python3 tests/check_site.py

The existing protected site-checks job runs the same entry point and a
browser integration suite. To run browser checks locally with Playwright
1.62.0 and a locally installed Chrome/Chromium:

    python3 -m pip install playwright==1.62.0
    CHROMIUM_BIN=/path/to/chrome python3 tests/check_browser.py

Tests serve public/ over a local HTTP server (the Pages boundary), test search,
all four languages, keyboard focus/skip navigation, chart/table empty states,
320/390 px responsive widths, malformed/missing/claiming-approved release
indexes, no-JavaScript content, no data/download artifacts or runtime external
requests. The optional NIHONMETRICS_SCREENSHOTS environment variable accepts an existing local directory
to capture desktop/mobile preview screenshots. Static checks validate every
internal link, pin external catalog/source links to core candidate records,
verify HTTP asset bytes/MIME types, contrast palette, production allowlist and
locale parity. Live external statistical pages are linked, not fetched by
the app or tests. The browser runner checks use the hosted runner's existing
Chrome, failing closed when missing.

The site supports EN/JA/ZH/KO interface copy. English is original editorial
copy; Japanese, Simplified Chinese and Korean are explicitly unreviewed
draft translations with a language-visible notice. Original agency labels
remain in Japanese. These strings are not canonical, human-reviewed semantic
records. Candidate cards use stable dataset IDs from core #4
(demographics.estimates, demographics.census, demographics.vital,
demographics.life), not public release IDs or copies of candidate data.

## Publication boundary — Refs nihonmetrics/nihonmetrics#12

This design increment preserves the future federated contract in core
[ADR 007](https://github.com/nihonmetrics/nihonmetrics/blob/main/docs/FEDERATION.md)
and [multi-source staging contract](https://github.com/nihonmetrics/nihonmetrics/blob/main/docs/MULTISOURCE.md).
The small release-index.json is an explicit **empty sentinel**, not a new
manifest/registry schema, review mechanism or publication authority. Its only
accepted state is an exact two-key envelope with the sentinel schema and zero
releases. Every nonempty, unknown, corrupt, missing or self-approved index
fails closed. No browser function accepts a release, renders a data value,
fetches official source payloads or builds a download URL. No change to core
rights/review gates, semantic versions or domain data.

#16 must complete source-specific rights, exact historical grain and revisions,
quality and canonical semantics, with named human reviews; the v2 staging
contract expressly does not allow publication. Then #13 must add protected
build-time release admission/registry resolution and integrity verification
before #12 enables real chart/table/downloads. Required handoff:

- A protected, explicitly authorized publication registry entry selects exact
  dataset/indicator/semantic versions, manifest SHA-256 and independent
  versioned domain release URI; never latest aliases. Reject staging-only,
  synthetic, unauthorized, stale-review or schema-incompatible records.
- Resolve the exact manifest and selected partition artifacts (CSV.gz and
  Parquet); verify checksums, sizes, schema, source-rights and semantic review
  inventories and coverage, missingness, revisions and comparability. Reject
  mismatches or missing sources. Human rights approval is not a software merge.
- Build one deterministic chart/table projection from the verified released
  observations; CI proves projection/download row parity and records the
  precise manifest and artifact digests. Show source date/edition, original
  labels, units/denominator, geographic boundaries, coverage and explicit gaps,
  revision history, transformations, data-specific terms/citation and language
  review status. Only reviewed semantics may back public charts.
- Use the same pinned manifest for chart, accessible table and explicit
  versioned CSV.gz/Parquet links (no separately edited data). Preserve source
  revision lineage and disallow unapproved comparisons. Fail closed on missing
  or corrupt registry/artifact; no latest fallback. Keep small verified chart
  projections and metadata in Pages (100 MiB project budget) and large assets
  in domain releases; no hard-coded domain repository paths or paid hosting.
- Replace the sentinel and the restrictive allowlist **only** through the
  protected #13 verification design, with positive/negative release cases and
  exact deployed build/data-version evidence. Do not close #12 until actual
  validated charts/downloads satisfy its acceptance criteria.

See the [core project](https://github.com/nihonmetrics/nihonmetrics).
Original website software: Apache-2.0 (LICENSE); branding, external content
and datasets are excluded from blanket grant. No government affiliation or
endorsement.
