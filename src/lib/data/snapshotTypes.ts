import type {
  PortfolioStock,
  TradeStrategy,
  WatchlistStock,
  PriceAlert,
  FnOTrade,
} from "../../data/sampleData.ts";

/**
 * One broker fill. Added deliberately rather than derived from `stocks`,
 * because a position row cannot represent partial exits or multiple lots.
 * Relative import keeps this file usable from Pages Functions (no `@` alias).
 */
export type Execution = {
  /** "indmoney:<tradeId>" or "indmoney:hash:<sha256>". */
  id: string;
  source: "indmoney";
  market: "NSE" | "US";
  ticker: string;
  side: "BUY" | "SELL";
  quantity: number;
  price: number;
  /** ISO-8601 execution time. */
  executedAt: string;
  currency: "INR" | "USD";
};

/**
 * The whole-portfolio snapshot stored in Firestore
 * (`portfolios/{uid}.snapshot`) and used by the historical import tooling.
 */
export type PortfolioSnapshot = {
  ledger?: EvidenceLedger;
  stocks: PortfolioStock[];
  trades: TradeStrategy[];
  watchlist: WatchlistStock[];
  alerts: PriceAlert[];
  fnoTrades: FnOTrade[];
  /** Broker fills. Optional so pre-existing documents remain valid. */
  executions?: Execution[];
};

// The payload is a JSON array of observation blocks. Encoding once per file
// avoids Firestore's nested-array restriction and repeating headers per fill.
export type StatementEvidence = Readonly<{
  id: string;
  broker: string;
  venue: string;
  route: "template" | "statement" | "quarantine";
  payload: string;
  charges?: number;
  adjustments?: number;
}>;
export type EvidenceLedger = { readonly version: 1; readonly statements: readonly StatementEvidence[] };

type ParsedLedgerColumn = { raw?: unknown; key?: unknown; field?: unknown; meaning?: unknown };
type ParsedLedgerRow = { number?: unknown; links?: unknown; reported?: unknown; values?: unknown; kind?: unknown; errors?: unknown };
type ParsedLedgerBlock = { sheet?: unknown; header?: unknown; columns?: unknown; rows?: unknown };

export function validLedger(value: unknown): value is EvidenceLedger {
  const ledger = value as Partial<EvidenceLedger> | null;
  if (ledger?.version !== 1 || !Array.isArray(ledger.statements)) return false;
  const ids = new Set<string>();
  try {
    return ledger.statements.every((s: StatementEvidence) => {
      if (!s || typeof s.id !== "string" || !s.id || ids.has(s.id) ||
          typeof s.broker !== "string" || typeof s.venue !== "string" ||
          !["template","statement","quarantine"].includes(s.route) ||
          typeof s.payload !== "string" || ![s.charges,s.adjustments].every(n=>n===undefined||Number.isFinite(n))) return false;
      ids.add(s.id);
      const blocks = JSON.parse(s.payload);
      return Array.isArray(blocks) && blocks.length > 0 && blocks.every((b: ParsedLedgerBlock | null) => {
        if (!b || typeof b.sheet !== "string" || !Number.isSafeInteger(b.header) || (b.header as number) < 1) return false;
        if (!Array.isArray(b.columns) || b.columns.length === 0) return false;
        if (!b.columns.every((c: ParsedLedgerColumn | null) => c && typeof c.raw === "string" && typeof c.key === "string" &&
              (c.field === null || typeof c.field === "string") &&
              typeof c.meaning === "string" && c.meaning.length > 0)) return false;
        if (!Array.isArray(b.rows) || b.rows.length === 0) return false;
        const columns = b.columns;
        const rowNumbers = new Set<number>();
        return b.rows.every((r: ParsedLedgerRow | null) => {
          if (!r || !Number.isSafeInteger(r.number) || (r.number as number) < 1 || rowNumbers.has(r.number as number)) return false;
          rowNumbers.add(r.number as number);
          return (r.links === undefined || Array.isArray(r.links) && r.links.every((l: unknown) => typeof l === "string")) &&
            (r.reported === undefined || Number.isFinite(r.reported)) &&
            Array.isArray(r.values) && r.values.length === columns.length &&
            r.values.every((v: unknown) => v === null || typeof v === "string" || typeof v === "boolean" || Number.isFinite(v)) &&
            typeof r.kind === "string" && Array.isArray(r.errors) && r.errors.every((e: unknown) => typeof e === "string");
        });
      });
    });
  } catch { return false; }
}

export function ledgerSaveError(snapshot: PortfolioSnapshot): string | null {
  if (snapshot.ledger === undefined) return null;
  if (!validLedger(snapshot.ledger)) return "Unsupported or damaged evidence ledger. Nothing was replaced.";
  // Leave room below the document limit for keys, metadata and numeric fields.
  if (snapshot.stocks.length > 1000 || new TextEncoder().encode(JSON.stringify(snapshot)).length > 900000)
    return "Portfolio evidence exceeds storage capacity. Nothing was replaced.";
  return null;
}

export function preservesLedger(previous: unknown, next?: EvidenceLedger): boolean {
  if (previous === undefined) return true;
  if (!validLedger(previous) || !next || !validLedger(next)) return false;
  const byId = new Map(next.statements.map(s=>[s.id,s]));
  return previous.statements.every(old=>{
    const item=byId.get(old.id);
    if (!item) return false;
    const keys = new Set([...Object.keys(old), ...Object.keys(item)]);
    for (const key of keys) {
      if ((old as Record<string, unknown>)[key] !== (item as Record<string, unknown>)[key]) return false;
    }
    return true;
  });
}
