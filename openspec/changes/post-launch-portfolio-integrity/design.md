## Context

Remote main 04deda0b1b8e0250dee6b44bda556fa4b4a05042 matches Cloudflare production d811925f-696b-41cb-9a4c-1281d0e12518 and has the same tree as release 993d79d. The release checkout has untracked .wrangler/ data. Work is isolated on feat/post-launch-phase-1. The Phase 10.9H Stage 2.3 verification report records a pass at d884a58. Reverify on this branch.

## JPL evidence and limits

In docs/audits/phase10.9h-stage2/main2-{ZCIC,ZDCI,ZICD,ZICI,ZII}-{Raw,Reconciled}.csv each export has one matching Groww NSE JPL row (INE0BJO01010). These are repeated scenarios for one lot. The trade records entry on 2026-10-28 for 8 × ₹1,391 = ₹11,128 and exit on 2026-11-09 for 8 × ₹1,410.50 = ₹11,284. Recorded realised gain is ₹156. The reconciled ZII row at line 408 shows 8 original, 0 effective, 8 closed, 0 unresolved. The reported −₹232.80 equals 8 × (₹1,361.90 − ₹1,391). That arithmetic cannot establish ownership.

The initial sandbox lookup missed the three protected statement109d fixtures. The Windows user temporary directory contained all three, and their recorded hashes matched. The replay passed. The affected account snapshot was unavailable. The exports establish expected history for this lot, without proving the live snapshot contains the same evidence or excludes subsequent purchases. No production Firebase access. Compare a sanitized affected snapshot and matching broker evidence using local replay. Record first divergence or leave cause unresolved. Never synthesize a sale or apply a ticker exception.

## Decisions

1. Follow statement classification, signs, identity, replays, supersession, immutable ledger and snapshot round trips through positions.reconcileLots and effectiveQuantity into canonicalProjection.project. Compare its active and closed rows with Index, exports and assistant. Preserve ambiguous matches in quarantine. Avoid subtracting sales twice from reported open balances.
2. Index currently aggregates eligible moves plus today's exits. financialIntegrity.dayMoveQuote checks closed status before stale age. Five closed exclusions alone establish neither stale data nor outage. Preserve uncached realtime (30 seconds) and delayed (30 minutes) checks and validate the provider reference behind change. Use existing Upstox/Yahoo routing and exchange calendars. Separate session status from refresh failure, missing timestamps and missing reference data.
3. Resolve the latest completed session per exchange, respecting timezone, special sessions, holidays and unknown calendar coverage. Require verified closing and preceding reference prices, relevant historical quantities, activity and applicable FX. Use existing valuation and realised rules with explicit scope and dates. Avoid double counting exits or applying current holdings retrospectively. Withhold unsupported totals, disclose partial coverage and avoid mixing different dates.
4. Index renders the overview holdings grid. dashboard.css and index.css currently use body, mono and UI aliases with a Segoe UI default. Check Manrope licensing, delivery and tabular figures before adoption. Use shared dashboard tokens, accessible fallback and scoped grid adjustments. Preserve layout and density.

## Risks and rollback

An incomplete import or missing snapshot evidence may require additional owner evidence. Historical coverage may be insufficient. Explain gaps without data repair or invented prices. Keep changes independently reversible on the branch. Use isolated staging and a dedicated preview account. Stop before any production promotion.
