# F&O direction and costs • owner approved 22 December 2026 (Phase 6A.1)

The existing snapshot stores positive lots and unit prices, instrument type, optional exit, dates, notes and an outcome. It does not identify the opening side. Equity execution BUY/SELL records carry no derivative contract linkage. No trade-level F&O charges were found. The old form described premium paid, allowed a manually chosen outcome and offered no short entry. A free-text note, delta, CE/PE or outcome cannot establish a broker-confirmed side. No production records were inspected.

Propose optional side (long or short), chargesInr (actual total recorded charges including taxes, zero only if explicitly confirmed), and settlementKind (trade, expiry or exercise) on FnOTrade. Use the existing exitPrice for a confirmed cash settlement. Add a flat closed outcome instead of encoding breakeven as loss. Require a side for new trades. Keep old rows readable with unknown side and costs. No inferred defaults, silent historical edits or bulk migration. Permit owner confirmation per row with an explicit edit and confirmation. Physical settlement needs separate handling.

Update src/data/sampleData.ts, src/components/FnOTable.tsx, src/lib/data/parseSnapshot.ts, snapshot validation and round-trip tests, src/pages/Index.tsx, TradeHistory.tsx, TradeAnalytics.tsx and ExportPortfolio.tsx. Validate positive units, explicit side, finite nonnegative fees, and settlement. Gross is signed unit movement times lots times lot size. Mark open P&L only with a supported and verified quote. Net is gross less recorded fees exactly once, otherwise unavailable. Show gross and net separately in rows, totals, analytics and both exports with the basis and coverage. Unknown side remains unavailable for verified results.

Keep owner-only Firestore access and limit reads and writes to the same user scope. Verify allowlists, broker round-trips and cross-account denial in emulators. No new provider, rules or public API changes proposed.

Requested authorization covers these optional snapshot fields and flat outcome, UI capture and per-row historical confirmation, validation, calculations, exports and tests. Any bulk migration, security rule, broker API or production write needs separate approval. No implementation under Phase 6A.

Owner brief sections 1, 4 and 17 supersede the prior hold. Limit settlement to ordinary closes and confirmed cash expiry. No physical delivery, exercise, migration or deployment.
