# NihonMetrics website

Independent public-interest Japanese statistics portal, not a government
service. First published cohort: national all-age, both-sex October 1
Population Estimates, 2021–2024, selected original annual editions only.

## Preview and checks

    python3 -m http.server 8000 --directory public
    python3 tests/check_site.py
    CHROMIUM_BIN=/path/to/chrome python3 tests/check_browser.py

Python 3.10+, Node 20+, Playwright 1.62.0 for browser tests; no runtime
framework or external scripting. Hosted mandatory site-checks and Pages
validation run the same integrity checks plus `VERIFY_UPSTREAM=1`; this
redownloads the exact immutable manifest, JSON, CSV.gz and Parquet, verifies
source release identity, tag, immutability, checksums, sizes and mirror
parity. Browser tests exercise catalog search, locale fallback, keyboard,
responsive 320/390px, actual official chart/table values and download URLs,
missing/corrupt manifest/JSON/index and no-JavaScript failure modes.

## Publication boundary — Refs nihonmetrics/nihonmetrics#12

The [immutable population-totals-v1 release](https://github.com/nihonmetrics/demographics/releases/tag/population-totals-v1)
is independently admitted by the shared production verifier (core #13, #16).
The registry is an exact copy of the admitted version 1 registry; the
publisher mirrors only the exact small public manifest and facts.json bytes,
not raw workbooks or new dataset copies. Build-time verification ties the
mirrors and all three downloadable fact assets to the immutable release and
its tag. At runtime the browser verifies SHA-256 and byte lengths for the
registry, manifest and facts using Web Crypto, then verifies the exact scope,
source identity, editions, precision, coverage and reviewed label targets.
All chart/table values derive from those facts; downloads link only to the
versioned release; any failure hides data and downloads. No mutable latest
alias or fallback values. Manifest SHA-256:
`89a4ba80bd3db5cbb3780109971a1a16b2de1e7f3fcd5317390d5b62b79646a4`.

The EN/JA labels and definitions are the exact reviewed display projections
from the immutable manifest and separate human attestation. The immutable
semantic record retains its original candidate flags; do not infer ZH/KO
approval or rewrite them. In ZH/KO interface mode the dataset area falls back
to English, while the existing draft interface translations remain marked
unreviewed. Source links include exact catalogue IDs and edition dates;
source precision 1,000 persons retained, no extrapolation or historical
claims beyond this cohort. Dataset rights are source-specific; original
software is Apache-2.0 (LICENSE). No government affiliation or endorsement.
