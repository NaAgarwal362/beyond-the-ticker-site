# v0.29 stress test and reliability — December 31, 2026 Eastern

**Dataset unchanged:** 200 ETFs, 1,500 selectable stock identifiers and cash; v0.28 source and holdings shards byte-identical. v0.29 application version, v0.28 data catalog. No runtime financial network requests; unchanged CSP connect-src none.

## Test results
- All 11 archived Invesco models and all 1,701 individual assets pass prior engine tests, including SEC source-manifest checks and cross-source attribution.
- Full 1,701-position CSV import (22,013-byte varied-cent sample), 11,175 ETF pairs, 8,107 identified equity IDs; 220 deterministic randomized holdings portfolios, 220 exact proportional resizes, 88 model/capital boundary combinations ($0.01 to $1B), 93 independently calculated overlap pairs, all pass. Full-universe $1B computation and resizes also pass. Confirmed total capital and allocation conservation, exposure/traces, top-ten, finite risk and overlap.
- Same integer-dollar 1,701-position full portfolio produces **exactly identical** result object vs v0.28, including complete overlap, issuer and risk data. Paired local timing: 1,590 ms v0.28, 517 ms v0.29 cold, 68 ms cached repeat. Timing varies by load and device; not a guaranteed browser latency. 
- DOM stub: 1,701-position CSV, edit-position filter, penny updates, $1B resize, cancellation, storage failure, prior model/custom/reset/export wiring, search and reference comparison pass. Valid quoted headers/cells and CR/CRLF/LF accepted; malformed quotes, duplicates, unknown ticker, out-of-range/precision values and formula-like input rejected. Physical CSV line number preserved. 
- Real browser automation script enhanced for large import, export, mobile bounds and network isolation; local Chromium runner still missing actual binary, so full automated browser test could not run. Published-browser verification separately in project archive. 

## Fixes
- Cache immutable canonical ETF weights and pairwise results; no cached user holdings. All pair results retained in analysis/export. Reference saving no longer recomputes; CSV import computes once; all zero positions removed on apply.
- Integer-cent validation and BigInt proportional allocation preserve exact target cents even for large portfolios. Inherited keys cannot enter computation. 
- Strict, properly paired CSV quotes, normal spreadsheet-exported headers, original line accounting, race guard and explicit replacement warning.
- Search/filter active positions (all values still read); bounded scrolling for large holdings/coverage; exact capital and sub-dollar display; mobile legibility; block duplicate adding.
- Pending export/reference confirmation; browser storage warning; explicitly distinguish classified technology change from sector coverage; trim exceptionally long on-screen risk exclusion list, full list retained in JSON.
- Do not infer new sectors, durations or derivative notionals. No new source data, valuation assumptions or investment advice.
