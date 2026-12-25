# Financial authority and provenance

The workbook is source evidence. The application stores a mutable PortfolioSnapshot, primarily PortfolioStock rows for equity, and derives a counted ledger on demand. There is no single durable, immutable transaction and evidence ledger. The current authoritative calculation for included quantities is reconcileLots. It can only evaluate what survived admission.

| Concept | Representation and authority |
|---|---|
| Broker and account | statementImport detects broker. PortfolioStock.source identifies a file source. For connected rows positions.ts:137 scopes by provider, connectionId, instrumentId and key. File broker alone does not establish account identity. The user snapshot is a separate ownership boundary. |
| Instrument and security | Listing resolver uses exchange, ISIN and symbol evidence. Unmapped history can retain ISIN. Lot scope adds canonical ticker and market to source. valuation.positionKey uses market and ticker for quotes. pnlCharts.sourceOf collapses to provider/source. These keys cannot substitute for one another. |
| Trade, execution, order | A statement lot is a transient parse result. Stored stock carries optional executionId, tradeId, transactionId, brokerRef, orderId and statementId. Fill priority is execution, trade, transaction. Order is not fill identity. Snapshot executions, trades and F&O are separate arrays, not automatic equity closures. |
| Purchase and sale | Active-shaped row represents potential inventory. Closed status, numeric exit and quantity represent a disposal slice with basis. A single closed row can describe both sides. Missing direction may collapse into Active. |
| Opening and snapshot | open-balance is a corroborated balance, not necessarily a fill. statementAsOf, statementCost, statementValue, statementUnrealizedPnl and statementControl capture selected facts. They do not reproduce the source workbook. |
| Unresolved | summary-open-unresolved has unknown acquisition and no reliable fill. Zero placeholders do not establish economic zero. statementEvidence and reconciliationReason support review. Active status alone is unsafe. |
| Acquisition lot and closure | lotId and parentLotId support direct links. Fill and compatible batch logic provide alternatives. Allocations, effective quantities, eligibility and issues are recalculated. They are not independent stored transactions. |
| Corporate action | Historical unmapped sales can retain reported economics and remarks. Zero-economics rights are excluded. No general split or bonus reconstruction established in this path. |
| Charges | Statement report has charges, adjustments and net where available. These are not automatic per-lot costs or deductions from Dashboard gross. |
| Price | Stored cmp and report value are evidence at a point in time. Index overlays available quote data. Cached or stale marks and FX can change display without changing quantity. This audit uses fixture marks exclusively. |
| P&L | Reported statementPnl and valuation.realisedPnlInr are distinct. Active cost and value come from portfolioTotals. ExportPortfolio separately computes row differences and converted amounts. |

## Mutability and duplication

Index.tsx imports by appending accepted rows. It can ignore stronger incoming evidence without rewriting existing rows. Snapshot loading normalizes optional dates. The inspector and history consume live rows and exclusion maps. Exports run reconciliation again and derive original versus effective amounts. Charts and analytics regroup counted rows. View calculations are memoized or transient. No permanent immutable source lineage was demonstrated. Only external protected inputs and pre-existing audit evidence were held fixed in this investigation.

At identical fixture marks, the 32 serialized exports match the eight selector results on effective quantity, open value and gross. Original quantity and row-level review flags are not additive exposure. Exit-only analytics have a narrower denominator than open-position risk. No fresh remote, quote-cache or production behavior was tested.
