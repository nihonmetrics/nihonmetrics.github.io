# Engineering & Methods showcase — #31, bounded follow-on

The existing `/methods/` route is the entry point. This increment keeps the
site shell, localized introduction and `#methodology` deep link, all other
routes and all public release mirrors unchanged. Technical descriptions are
explicitly English (`lang="en"`); the existing EN/JA scientific display
and draft interface/English fallback policies are unchanged.

## Layout and interaction

Desktop uses a restrained editorial split: dark verified-publication
overview and a section-link index. Each subsequent section is readable
without a browser script; native HTML lists and figure captions convey
the architecture and manifest/format diagrams in reading order. The
case study uses a three-stage blocked/corrected/verified sequence and a
native keyboard-operable disclosure for the exact public hashes. The same
flows stack vertically on narrow screens, including 320 CSS pixels;
text, not color, distinguishes all statuses. Each heading is a stable
fragment destination so the section can be linked, reloaded or navigated
with a keyboard. No new scripts, external fonts, images, network calls or
data controls.

```text
desktop:                       mobile:
[existing title / intro]       [existing title / intro]
[verified overview | index]    [verified overview]
[ source > core > domain >     [section links]
  publisher ]                 [source]
[manifest -> 3 encodings]      [core]
[edition links]                [domain]
[ A | B ]                     [publisher]
[ C | D ]                     [manifest / encodings]
[blocked | fix | verified]     [edition links]
[expand exact digests]         [A / B / C / D]
[protected delivery]           [case steps / digests]
[manual | synthetic | planned] [delivery / status]
[existing methods summary]     [existing methods summary]
```

Stable anchors: `architecture`, `release-contract`, `quality-gates`,
`publication-case`, `deployment`, `change-detection`, and original
`methodology`. The top-of-page overview and links distinguish editorial
coverage facts (four releases, 74 distinct period IDs; no concatenated
series) from statistical observations. No official values or derived
metrics are introduced into static HTML.

## Evidence snapshot

Verified 2027-01-02 JST against core main
`8b9ebf9af324cb9aa489cdd215e83df9825c6b21` and publisher base
`5db83c97f8176d140b12e4be9263a60a826e1841`.
Links in the page use pinned documentation revisions and exact public PRs,
release tags and run/job IDs rather than an asserted live status widget.

- Public GitHub release metadata confirmed all four release tags immutable
  and their four asset digests each unchanged. The local exact mirrors
  confirm 74 distinct period IDs across editions; overlapping years
  counted only once for coverage, no data comparison or splicing.
- The initial domain run
  [failed publication job](https://github.com/nihonmetrics/demographics/actions/runs/53064465575/job/164317326281)
  actually failed on mismatched release asset metadata; the merged
  [PR #3](https://github.com/nihonmetrics/demographics/pull/3) documents
  the temporary draft URL mismatch and exact-identity-only recovery.
  The [successful job](https://github.com/nihonmetrics/demographics/actions/runs/53064979024/job/164319080209)
  checked the draft twice and the final public assets. Four literal
  checksum strings are validated against the immutable v1 manifest and
  public asset metadata; no private review receipt or draft ID is exposed.
- Publisher [PR #5](https://github.com/nihonmetrics/nihonmetrics.github.io/pull/5)
  delivered the first dashboard. The dated
  [PR #10 deployment verification](https://github.com/nihonmetrics/nihonmetrics.github.io/actions/runs/53299135530/job/165061101621)
  provides actual live-test evidence, not a promise of availability.
- Core [PR #51](https://github.com/nihonmetrics/nihonmetrics/pull/51)
  is a manual rendered-metadata calendar pilot. Core
  [PR #52](https://github.com/nihonmetrics/nihonmetrics/pull/52)
  is a local synthetic HTTP/watch pilot; official origin mode and a live
  schedule remain disabled. No retry of the unresolved robots/access
  limitation was made for these technical notes.
- Core [PR #50](https://github.com/nihonmetrics/nihonmetrics/pull/50)
  is a private metric availability contract, not an admitted public
  metric release. Comparison rules remain default-deny.

## Verification

Run `python build_pages.py --check`, `python tests/check_site.py` and
`python tests/check_browser.py` (with a working locally installed
Chromium). The static regression checks the route, exact link allowlist,
fragment destinations, release metadata count/checksums and explicit
pilot states. Real browser checks cover all six deep links/reloads,
keyboard native disclosures, status evidence, locale/English fallback,
320px overflow and no-script navigation. Existing tests still exercise
all four public editions, dashboard filters, parity and isolated failure
of corrupt mirrors. Required CI/Pages use the existing pinned core
verification, release asset readback and live file/browser checks. The
existing hosted screenshot artifact includes `methods-desktop.png` and
`methods-320px.png` for independent review; no binary screenshot is
added to the site or Git history.

#31 remains open for genuine reviewed report detail pages, remaining
domain/site features, and any subsequent localization/review—not
academic publication or new analyses in this increment.
