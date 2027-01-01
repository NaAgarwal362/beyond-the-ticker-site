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
