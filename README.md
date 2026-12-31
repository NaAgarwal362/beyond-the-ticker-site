# Beyond the Ticker — Invesco portfolio research showcase

Human-directed, AI-assisted financial education and portfolio transparency research by Navin Agarwal. This static website displays 11 publicly published Invesco model allocations and allows local, hypothetical editing of the archived 18 ETFs and cash. It is not a trading system or live market service.

## Open and test

Open `index.html` directly or run `python -m http.server 8000` in the repository root and navigate to http://localhost:8000. No build step, packages, keys, financial APIs or MCP requests are required. Run `node tests/engine.test.cjs` for regression checks against the offline Python benchmark, and `node tests/ui-logic.test.cjs` for UI event-wiring tests. See TEST_STATUS.md for the verification record; a full browser smoke test is pending.

To publish through GitHub Pages, select **Settings → Pages → Deploy from a branch → main → / (root)**. Publication is a separate step from source development and review.

## Research and data provenance

- Invesco [model allocations, September 30, 2026](https://www.invesco.com/us-rest/contentdetail?contentId=96e14a6af1302610VgnVCM1000006e36b50aRCRD). Numerical allocations only; original PDF not republished. Simulated capital defaults to $100,000 per model. Not actual client holdings.
- TickerInside [holdings and fund data](https://tickerinside.com/), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); 18 dated archived snapshots (July–December 2026), plus overlap and historical covariance from the previously captured benchmark. Adapted to a compact dataset retaining attribution, dates, category/coverage, source links and the necessary reported numbers. Website computation is a JavaScript port of the Python benchmark; baseline regression expectations included under tests. Not a fully aligned point-in-time reconstruction. Returned rows and identifiers are limited; no inferred missing or nested positions, no full-portfolio risk.
- **Custom SEC MCP**: [source repository](https://github.com/NaAgarwal362/beyond-the-ticker-sec). An authenticated research-session request using `sec_nport_summary` retrieved Invesco Total Return Bond ETF (GTO), CIK 0001418144, accession 0001418144-26-000526, series S000060784, report date July 31, 2026, [filing](https://www.sec.gov/Archives/edgar/data/1418144/000141814426000526/primary_doc.xml). NAV $2,442,109,304.22; 1,799 positions including 7 derivatives; gross disclosed USD futures notional $676,531,847.17, ~27.70% of NAV. The site scales this by GTO allocation; this is not owned assets or effective leverage. Other derivatives/foreign currency not aggregated. The selected report matches the TickerInside GTO snapshot date and rounded NAV. QQQM and WTMF direct N-PORT requests encountered the shared gateway cooldown and were not retried or used. The archived Apple FY2025 MCP annual financials provide a selected company example, not attributed portfolio earnings. Analysis is multi-source; GTO and Apple data specifically come from the custom SEC MCP.
- No credentials, backend endpoint, live refresh or network data requests (Content Security Policy `connect-src 'none'`). All calculations use local script snapshots. Export JSON is generated locally. Links to public source pages are ordinary external navigation. The existing separate live demonstration and public SEC route were not changed.

## Limitations and rights

Public sources are attributed, third-party documents are linked rather than republished, and the compact TickerInside-derived data retains CC BY 4.0 attribution. Numerical model weights are reproduced as factual data for independent analysis without branding or endorsement. The code, source and research assets have distinct licensing considerations; do not assume a blanket license for documents or third-party data.

Educational illustration, no investment recommendation or forecasts. The research paper and other case studies are not included in this limited first build.
