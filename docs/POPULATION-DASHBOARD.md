# Population research dashboard — first #23 slice

[Issue #23](https://github.com/nihonmetrics/nihonmetrics/issues/23) builds
on the existing standalone page (#31), archive (#33), release gate
(#12/#13) and [metric availability policy](https://github.com/nihonmetrics/nihonmetrics/blob/e383eac456b7dcc244ae76eb88767d056e34f6c2/docs/POPULATION-METRIC-PACK.md).
The latter admits literal observations and per-edition coverage metadata
for inspection, not a derived metric. This page displays only the
previously public source observations; it does not publish that private
metric catalog or its unreviewed translations.

## Wireframe and interaction design

```text
 Existing masthead, nav, breadcrumb and source title/definition
 [2000–24] [2021–24] [2025] [1872–1919]  one edition only

 ┌ Selected source observation ────┬─ Edition coverage ──────────┐
 │ exact value · persons           │ admitted reference bounds  │
 │ reference date / precision      │ admitted rows / shown rows  │
 │ source edition & locator        │ gaps / boundary disclosure  │
 └─────────────────────────────────┴─────────────────────────────┘
 ┌ Explore the series ───────────────────┬─ Dataset details ────┐
 │ From [year] To [year] Select [year]    │ existing source,     │
 │ Reset  · Chart / Table                │ scope, rights,       │
 │ reference-year coverage strip         │ precision, edition   │
 │ ●  □  ○    individual source points   │ and exact citations   │
 │ [literal hover/focus readout]         │                      │
 │ Chart OR exact filtered source rows   │                      │
 │ Whole immutable-release downloads     │                      │
 └───────────────────────────────────────┴──────────────────────┘
 [Explore further ▸ availability and pathways to evidence]
 Existing full edition timeline and version archive
```

At narrow widths the overview and metadata stack, controls wrap, and the
plot and table scroll within their own labeled regions. Shape plus text
distinguishes boundary types; keyboard focus and pressed selection are
distinct. The table and plot share the same row references, never a
separate aggregation. Only selection, counts of admitted rows, visual
axis positioning and formatting are performed: no line, change, peak,
index, comparison, interpolation or age/sex/geography breakdown.
The singleton has no interval. Historical Japanese-national scope is
not the modern all-person scope. Original native year/date and method
flags remain visible. No claim of complete historical coverage.

## State and integrity

* Source admission stays in the four unchanged release-state modules:
  invalid, corrupt, missing or inaccessible data cannot render. Every
  lookup is by exact edition + admitted period, not label or nearest year.
* Default is the historical edition, full admitted range, last admitted
  reference year (not a new estimate or maximum value), chart view.
  Query keys: `edition`, `from`, `to`, `year`, `view`. The range is
  inclusive and endpoints are admitted reference years; the selection
  must be in the range. Duplicate, unsupported or malformed parameters
  block the filtered view with explicit recovery; unknown edition never
  silently selects an alternative. Reset is explicit. Changing edition
  clears range and selected year; language toggling leaves state intact.
  User actions push shareable URLs and Back/Forward restores state.
* A filtered display never changes full-edition downloads, source metadata
  or the full archive. No new filtered-download artifact is claimed.
  Recorded coverage gaps and method boundaries are edition metadata.
  Missing observations are not zero. No joining overlapping editions.
* Existing approved EN/JA source title, definition and period label are
  byte-identical; new neutral UI instructions are marked English; no
  claim of translated scientific or metric review. ZH/KO fallback remains.
* Deeper analyses are explicitly unavailable, with reasons and links to
  existing source/method evidence. The public metrics, comparisons,
  additional dimensions, filtered-download artifact and remaining
  #23 enhancements require separate admission/review; keep #23 open.

Test the state resolver with synthetic rows (including gaps, malformed,
missing and suppressed values); test the actual HTTP and deployed browser
entry points with the already published mirrors. Preserve exact original
release bytes and previous navigation, locale, timeline, attribution,
download and corruption-isolation regression tests.
