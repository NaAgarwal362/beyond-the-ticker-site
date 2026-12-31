# v0.26 verification

- All 11 baseline portfolios match the archived Python benchmark; regression tests passed.
- Engine tests passed for mixed direct-stock/ETF exposure, direct country, unavailable direct-stock sector and covariance, scaling, invalid inputs and frozen GTO notional.
- UI DOM tests passed: model selection, editing, reset, rescale, create custom portfolio, add ETF and stock, apply, restore custom after switching and reset.
- CSP enforces connect-src 'none'. Source scripts contain no financial network request methods. SEC filing/connector hyperlinks were removed from the dashboard; references remain archival.
- Browser smoke test updated for custom build, actual export contents, mobile layout, SEC-link absence and external request monitoring. Local Chromium launcher exists but its executable is missing, so automated browser testing could not launch in this environment. Hosted validation is separate.
