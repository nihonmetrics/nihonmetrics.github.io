# NihonMetrics website

Static concept site; synthetic-only sample, no official statistics. For the core roadmap, validation and source license register see https://github.com/nihonmetrics/nihonmetrics. Local preview: `python3 -m http.server 8000 --directory public`. Test: `python3 tests/check_site.py`. Original website software is Apache-2.0 (see LICENSE); branding, external content and datasets are excluded from blanket grant. No official dataset published and no government affiliation. 


## Future federated release consumption

See the core [ADR 007](https://github.com/nihonmetrics/nihonmetrics/blob/main/docs/FEDERATION.md).
The protected core registry selects exact canonical dataset and version IDs,
manifest SHA-256 and a location-independent domain release URI. The site must
derive charts and table rows from the very same verified partitions used for
CSV.gz/Parquet downloads, and show their dataset/version, checksums, coverage,
gaps, source revisions and credits. Reject missing/stale rights, mismatched
manifests/artifacts, unreviewed translations and incompatible comparisons.
Never substitute a latest release or silently omit historical years.

Keep small verified chart projections in Pages (100 MiB project budget);
serve large immutable compressed assets from the selected domain release.
No hard-coded domain repository path, data mirror or paid infrastructure.
This is the consumption boundary only. #13 owns live resolution, integrity
and Pages automation, #12 owns verified charts and downloads, #16 owns
deferred first-domain acquisition after authorization. The current demo
remains synthetic and unchanged.
