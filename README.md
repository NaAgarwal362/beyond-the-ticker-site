# Beyond the Ticker v0.29 — stress-tested release

200 ETFs / 1,500 stock identifiers / cash remain frozen in the v0.28 data catalog. Application version v0.29 adds strict CSV validation, exact integer-cent capital and proportional resizes, cache-accelerated overlap, searchable/scrollable large allocation editing, truthful coverage comparisons, and explicit browser-storage/pending-edit warnings. The original data and 11 Invesco benchmarks are unchanged.

Run `node tests/engine.test.cjs`, `node tests/ui-logic.test.cjs`, and `node tests/stress.test.cjs`. The stress suite imports all 1,701 assets, verifies 11,175 pair calculations, validates an exact $1 billion maximum, and exercises randomized portfolios and resizes from $0.01 to $1 billion. See TEST_STATUS.md for results and limitations. Full interactive browser test: `node tests/browser-smoke.cjs` with Playwright Chromium available.

---

# Beyond the Ticker v0.28 — 200-ETF frozen portfolio explorer

**200 ETFs, 1,500 selectable stock identifiers, one cash asset (1,701 total).** The prior 42 ETFs and 1,500 stock identifiers remain intact; 158 actual additional ETF filing snapshots are present.

## SEC bulk-data expansion

After TickerInside remained unavailable, the research workflow retrieved the SEC's [Form N-PORT Q3 2026 bulk dataset](https://www.sec.gov/data-research/sec-markets-data/form-n-port-data-sets) (440.95 MB on the SEC download page) and [investment company series/class reference](https://www.sec.gov/data-research/sec-markets-data/investment-company-series-class-information) (June 1, 2026 CSV). These are public, as-filed SEC data; not produced by the custom SEC MCP. No API or SEC access is required by the website.

The offline importer links an explicitly identified ETF class ticker to its unique SEC series and registrant CIK, selects the most recent valid positive-NAV report within the frozen quarter dataset (excluding last filings), and screens for positive long common-equity or physical debt weights. The Q3 filing dataset contains selected **May 31–July 31, 2026 holdings report dates**, not September or live holdings. Series NAV is not ETF share-class AUM. Each added fund has a filing accession, report and filing dates, source URL, series and class ID, selected raw row counts and coverage in `assets/sec-manifest.json`.

The 158 added ETF snapshots are selected for research breadth: 82 U.S. equity issuer-country group, 30 international equity, 12 global equity and 34 fixed income. The screened per-fund positive direct common-equity or physical debt sleeve is at least 75% NAV. Geography: >=90% of attributed common equity issuer-organization country weight is US → US; <=10% US → international; otherwise global. These analytical groupings are not the funds' marketing labels or recommendations. Asset and issuer categories are from Form N-PORT. The fund portfolio includes all classes, not necessarily an ETF-only NAV number.

- Up to 500 positive long common-equity identifiers by weight per new ETF; country totals derive from all qualifying positive common-equity rows, not only the displayed rows. SEC C.5 country is issuer organization, not listing venue or revenue exposure.
- Tickers are used for US positions only if the mapping to the security CUSIP is unambiguous in the selected filings. Other rows are preserved as ISIN/CUSIP identifiers rather than guessed ticker aliases. Name labels are as filed, not independent confirmation. Holdings across sources may use different identifiers, underestimating overlap. No sector, direct stock identity verification, duration or covariance is inferred from this SEC extraction.
- Positive long debt types/issuer countries derive from all qualifying rows, with debt category and issuer-type codes. Gross long percentages may exceed 100% of NAV; not normalized. Registered/private fund equity, derivative and short exposures are excluded from new ETF look-through (counts and warnings shown). Original RSSB/RSST explicit nested trace retained. Existing historical subset covariance is unchanged; no new risk history.
- Exact output can be rebuilt offline from the archived selected input subset (included in the versioned research ZIP) using:
  ```bash
  python -m zipfile -e sec-2026q3-selected-inputs.zip /tmp/btt-sec-selected
  python tools/ingest_sec_nport.py --stage render --output /tmp/btt-sec-selected
  node tests/engine.test.cjs
  node tests/ui-logic.test.cjs
  ```
  Or download the two original source files from the SEC links listed in the manifest, verify SHA-256, and run `python tools/ingest_sec_nport.py --nport /path/2026q3_nport.zip --series /path/series-2026.csv --output /tmp/btt-sec-all`. Source selection, transformation and sharding are deterministic; the source subset lies in the research archive rather than GitHub because the original bulk data exceeds ordinary file sizes. The manifest preserves entire-source digests and selected-subset digests. Original TickerInside source ZIP and legacy data remain intact.

## Verification

All eleven original Invesco regressions and the prior 55-position example numeric outputs pass unchanged. All 1,701 individual assets compute, including 158 SEC ETFs with source IDs, positive long data, NAV reconciliation, issuer country, no inferred sectors/duration/covariance, and cross-source overlap. Local UI logic tests pass. Full live test evidence is archived separately. This is independent research, not a full risk model or investment recommendation.

---

# Beyond the Ticker — Invesco portfolio research showcase

Human-directed, AI-assisted financial education and portfolio transparency research by Navin Agarwal. This static website displays 11 publicly published Invesco model allocations and supports a separate saved custom portfolio and local, hypothetical editing of **42 archived ETFs, 1,500 direct equity identifiers, and cash** (1,543 selectable assets). It is not a trading system or live market service.

## Open and test

Open `index.html` directly or run `python -m http.server 8000` in the repository root and navigate to http://localhost:8000. No build step, packages, keys, financial APIs or MCP requests are required. Run `node tests/engine.test.cjs` for regression checks against the offline Python benchmark, and `node tests/ui-logic.test.cjs` for UI event-wiring tests. See TEST_STATUS.md for the verification record. The 11 published baselines are retained unchanged.

To publish through GitHub Pages, select **Settings → Pages → Deploy from a branch → main → / (root)**. Publication is a separate step from source development and review.

## Research and data provenance

- Invesco [model allocations, September 30, 2026](https://www.invesco.com/us-rest/contentdetail?contentId=96e14a6af1302610VgnVCM1000006e36b50aRCRD). Numerical allocations only; original PDF not republished. Simulated capital defaults to $100,000 per model. Not actual client holdings.
- TickerInside [holdings and fund data](https://tickerinside.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); 42 dated archived ETF snapshots (July–December 2026), plus overlap and historical covariance from the original and expanded archived captures. Adapted to a compact dataset retaining attribution, dates, category/coverage, source links and the necessary reported numbers. Website computation is a JavaScript port of the Python benchmark; baseline regression expectations included under tests. Not a fully aligned point-in-time reconstruction. Returned rows and identifiers are limited; no inferred missing positions, no full-portfolio risk. Only explicitly reviewed RSSB/RSST child ETF positions are traced; mixed snapshot dates and unmeasured overlays are disclosed.
- **Custom SEC MCP**: [source repository](https://github.com/NaAgarwal362/beyond-the-ticker-sec). An authenticated research-session request using `sec_nport_summary` retrieved Invesco Total Return Bond ETF (GTO), CIK 0001418144, accession 0001418144-26-000526, series S000060784, report date July 31, 2026, [filing](https://www.sec.gov/Archives/edgar/data/1418144/000141814426000526/primary_doc.xml). NAV $2,442,109,304.22; 1,799 positions including 7 derivatives; gross disclosed USD futures notional $676,531,847.17, ~27.70% of NAV. The site scales this by GTO allocation; this is not owned assets or effective leverage. Other derivatives/foreign currency not aggregated. The selected report matches the TickerInside GTO snapshot date and rounded NAV. QQQM and WTMF direct N-PORT requests encountered the shared gateway cooldown and were not retried or used. The archived Apple FY2025 MCP annual financials provide a selected company example, not attributed portfolio earnings. Analysis is multi-source; GTO and Apple data specifically come from the custom SEC MCP.
- No credentials, backend endpoint, live refresh or network data requests (Content Security Policy `connect-src 'none'`). All calculations use local script snapshots. Export JSON is generated locally. The dashboard contains no clickable SEC or MCP endpoints. External source references for Invesco and TickerInside are citations only, not runtime data calls. Source URLs are preserved in exports and this documentation. The separate SEC research connector and earlier live proof of concept are unchanged and are not part of this website.
- Direct stock identities and issuer-country labels come from the archived v0.25 project synthetic portfolio (TickerInside SPY, IJR and VXUS constituent captures, October and December 2026). The original 30 named direct stock identities retain their country labels. The additional 1,470 ticker-level identifiers are drawn from reviewed archived conventional equity fund constituent rows and have no independently confirmed issuer name, country, sector or current listing status; they are displayed as unclassified equity when selected directly. A direct stock contributes its full hypothetical amount to named equity; known country only is assigned. No direct-stock sector or covariance is inferred. Foreign stock identifiers are not cross-mapped to unverified ADR/share classes.
- The custom starting balance is $100,000 cash for educational editing, not a recommendation. A saved custom mix resides locally in the browser, and resetting clears that save. The user may delete a position by setting its amount to zero.

## v0.27 expansion and reproducibility

- Search and filter the catalog by ticker, recorded name, asset type or capital classification. The selector shows up to 80 matches; refine the query to choose any supported holding.
- Import a local CSV with `ticker,amount` (USD) header. The importer rejects unknown identifiers, duplicate positions, invalid amounts and invalid totals without replacing the saved portfolio. Example: `VOO,5000`.
- Trace an identified equity ticker to direct and individual ETF contributions. Compare an applied portfolio against a locally saved reference (session only), and export all calculations/coverage to JSON.
- The additional fund snapshots include broad US, international and global equity, bond funds, and five capital-efficient/overlay strategies (NTSX, NTSI, GDE, RSSB, RSST). These strategies are classified by the equity sleeve; overlay exposure is not measured. RSSB and RSST have explicit known child ETF weights and are traced with separate dates. Ambiguous ticker collisions with known fund identifiers are omitted from direct stock rows, not guessed.
- New pairwise overlap is calculated as sum of minimum known equity weights in both snapshots, after the same original canonical identifier mapping. It is a returned-row lower bound, not necessarily equivalent to the original archived overlap. Nested funds excluded from new pair calculations.
- Risk selects the single archived covariance matrix covering the most allocated capital (original eight funds or expanded 18 funds, prices as of December 29, 2026); ties retain original. Matrices are never stitched; direct equities and other unmeasured assets are excluded. Coverage is reported, not inferred.
- Original 11 model allocations, original holdings, coverage assumptions and baseline outputs remain untouched.

### Offline data build

```bash
python -m zipfile -e tools/frozen-inputs.zip /tmp/btt-frozen
python tools/build_catalog.py /tmp/btt-frozen
node tests/engine.test.cjs
node tests/ui-logic.test.cjs
```

`tools/frozen-inputs.zip` contains the exact previously captured public-source inputs used by the deterministic generator, not new live data. The manifest `assets/catalog-manifest.json` records raw filenames, SHA-256 digests, source URLs and dates. The legacy base datasets remain in the original JS shards. To expand, place additional reviewed compatible TickerInside holdings snapshots into the input directory, one per fund; reject duplicates until the intended date is explicitly selected, review fund classifications, nested holdings and derivative coverage, then rebuild and rerun the tests. `--stock-limit 0` selects all eligible archived identifiers; defaults to 1,500. This pipeline has no credentials and does not fetch live data. The intended 75/200 ETF milestones remain pending: provider connector failed and browser returned a service error; no holdings were fabricated. Independent names/countries/sectors require additional identity data.

## Limitations and rights

Public sources are attributed, third-party documents are linked rather than republished, and the compact TickerInside-derived data retains CC BY 4.0 attribution. Numerical model weights are reproduced as factual data for independent analysis without branding or endorsement. The code, source and research assets have distinct licensing considerations; do not assume a blanket license for documents or third-party data.

Educational illustration, no investment recommendation or forecasts. The research paper and other case studies are not included in this limited first build.
