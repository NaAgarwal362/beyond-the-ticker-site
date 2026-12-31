# Verification record

- All eleven model baselines matched the archived Python benchmark: capital, asset-class allocations, identified equity dollars/count, top-ten concentration, sector and country amounts, bond type/country amounts, duration, reported derivative overlay percentages and historical covariance subset.
- Engine tests: capital scaling, GTO SEC notional scaling, cash-only case, zeroing a holding, rejection of unknown tickers, invalid amounts and zero capital.
- UI logic tests (DOM stub, not a browser): selection of all models, zero-equity/equity-only display, custom allocation changes, reset, resize, invalid input handling, mobile editor toggle.
- Static checks: referenced element IDs and assets exist, no financial-service fetch/XHR/WebSocket/EventSource/sendBeacon or public Worker URL in browser scripts, CSP `connect-src 'none'`.
- Browser smoke test script included; local Chromium executable absent, so the full visual/functional browser test could not run. Test the published GitHub Pages URL on desktop and mobile before marking publication verified.
- Initial GitHub write attempts were denied. After the owner granted repository access, branch creation succeeded; this source is prepared for GitHub Pages. Deployment and browser validation are separate checks. No public SEC endpoint or prior live website modified during this step.
