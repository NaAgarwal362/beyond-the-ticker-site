# v0.27 verification (2026-12-31)

## Passed locally
- Deterministic offline catalog generation from 27 existing holdings captures and an archived risk response.
- All 11 original Invesco model regression results compared with the prior Python benchmark: original capital allocation, look-through, sectors, countries, bond types, duration, risk and derivative values retained.
- All 1,543 selectable individual assets computed successfully with finite named equity, valid capital and explicit unverified direct-stock classifications.
- Expanded covariance coverage selection; two-source overlap lower bound; exact issuer contribution reconciliation; nested RSSB/RSST trace and country aggregation; CSV validation.
- DOM-stub event wiring: model selection, edits, custom portfolio restoration, resize/reset, search/filter, issuer details, reference comparison and CSV import (including rejection without changing previous portfolio).

## Browser testing
Local Playwright launcher is installed, but Chromium's binary is missing (`/usr/lib/chromium/chromium: not found`). Browser test script was updated to cover expanded controls; full local desktop/mobile test cannot run in this environment. Published-site checks are recorded separately in the versioned project archive. No claim of full browser automation or mobile validation until performed.

## Data limits
42 ETFs and 1,500 direct equity identifiers, including 30 legacy named identities and 1,470 new archived ticker-level entries with unknown issuer names/countries/sectors/listing status. 27 archived input capture files plus risk; 24 added ETF snapshots. Source provider connector failed; browser returned service error. Frozen data only, no live financial requests or fabricated holdings. Target 75/200 ETFs not reached. Existing SEC archival examples unchanged.
