import type { PortfolioStock } from "../../data/sampleData.ts";
import { buildManualPosition } from "./manual.ts";
import {
  classifyTransactionStatus,
  isChronologyValid,
  parseCanonicalDate,
  resolveClosedStatus,
} from "./transactionContract.ts";

export const REQUIRED_FIELDS = ["ticker", "stockName", "entryPrice", "cmp", "quantity"];

/** Refuse oversized files before buffering: an XLSX is a zip, so a small file
 * can inflate to arbitrary size in memory and on the main thread. */
export const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
export const MAX_IMPORT_ROWS = 5000;
/** Bound on persisted free-text fields, so a hostile row cannot store a
 * megabyte-long name that later bloats the snapshot and the export. */
export const MAX_FIELD_CHARS = 200;

export const formatBytes = (bytes: number): string =>
  bytes >= 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.ceil(bytes / 1024)} KB`;

const clampText = (value: string): string => value.slice(0, MAX_FIELD_CHARS);

import { inspectHeaders } from "./headerSchema.ts";

export function classifyLayout(header: unknown[], sheetCount: number) {
  const {columns, ambiguous} = inspectHeaders(header);
  const fields = new Set(columns.map(c=>c.template));
  const template = REQUIRED_FIELDS.every(field=>fields.has(field)) &&
    columns.some(c=>/^entry ?price$/.test(c.key));
  if (template && (ambiguous.length || sheetCount !== 1)) return "ambiguous";
  return template ? "template" : "statement";
}

const US_MARKETS = new Set(["US", "NASDAQ", "NYSE", "NYSEARCA"]);
const NSE_MARKETS = new Set(["NSE", "NSEEQ"]);

/**
 * Blank defaults to NSE, a recognized exchange maps to its market, and any
 * other non-empty value is an error: silently re-labelling an LSE row as NSE
 * would persist rupee prices that were never rupees.
 */
function parseMarket(val: string): "NSE" | "US" | null {
  const v = val.toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (!v) return "NSE";
  if (US_MARKETS.has(v)) return "US";
  if (NSE_MARKETS.has(v)) return "NSE";
  return null;
}

export interface CsvRowIssue {
  rowNumber: number;
  ticker: string;
  rawStatus?: string;
  reason: string;
}

export interface CsvParseOptions {
  /** Separate import timestamp (ISO); never substituted for `entryDate`. */
  importedAt?: string;
}

export interface CsvParseResult {
  sourceRows?: Map<number,PortfolioStock>;
  parsed: PortfolioStock[];
  errors: string[];
  rowIssues: CsvRowIssue[];
  /** Uppercase tickers that have at least one failed row and must not be partially imported. */
  blockedTickers: string[];
  /** Valid rows whose tickers have zero failed rows (eligible only with explicit partial-import confirmation). */
  eligibleIsolated: PortfolioStock[];
}

interface NormalizedEntry {
  rowNumber: number;
  cells: Record<string, string>;
}

const cellText = (value: unknown): string => {
  if (value == null) return "";
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return parseCanonicalDate(value) ?? "";
  }
  return String(value).trim();
};

const canonicalScopeTicker = (ticker: string): string =>
  ticker.trim().toUpperCase().replace(/\.(NS|BO)$/, "");

function parseEntries(
  rawHeaders: string[],
  entries: NormalizedEntry[],
  options: CsvParseOptions,
): CsvParseResult {
  const parsed: PortfolioStock[] = [];
  const errors: string[] = [];
  const rowIssues: CsvRowIssue[] = [];
  const blocked = new Set<string>();

  const recordError = (rowNumber: number, ticker: string, reason: string, rawStatus?: string) => {
    const label = ticker.trim().toUpperCase();
    if (label) blocked.add(canonicalScopeTicker(label));
    const message = `Row ${rowNumber}: ${reason}`;
    errors.push(message);
    rowIssues.push({
      rowNumber,
      ticker: label || "(unknown)",
      ...(rawStatus !== undefined ? { rawStatus } : {}),
      reason,
    });
  };

  if (entries.length === 0) {
    const msg = "No data rows found in file";
    errors.push(msg);
    rowIssues.push({ rowNumber: 0, ticker: "(file)", reason: msg });
    return { parsed, errors, rowIssues, blockedTickers: [], eligibleIsolated: [] };
  }

  const schema = inspectHeaders(rawHeaders);
  const columnToField = schema.columns.flatMap(({header,template}) =>
    template && template !== "remark" ? [{header,field:template}] : []);
  const mappedFields = new Set(columnToField.map(c=>c.field));
  errors.push(...schema.collisions);
  if (schema.ambiguous.length) errors.push("Ambiguous template fields: "+schema.ambiguous.join(", "));
  if (errors.length) return {parsed:[], errors, rowIssues:errors.map(reason=>({rowNumber:1,ticker:"(header)",reason})),blockedTickers:[],eligibleIsolated:[]};
  const missing = REQUIRED_FIELDS.filter((f) => !mappedFields.has(f));
  if (missing.length > 0) {
    const msg = `Missing required columns: ${missing.join(", ")}. Found: ${rawHeaders.join(", ")}`;
    errors.push(msg);
    rowIssues.push({ rowNumber: 1, ticker: "(header)", reason: msg });
    return { parsed, errors, rowIssues, blockedTickers: [], eligibleIsolated: [] };
  }

  const hasStatusColumn = mappedFields.has("status");
  const sourceRows=new Map<number,PortfolioStock>();

  for (const entry of entries) {
    const { rowNumber, cells: rawCells } = entry;
    const mapped: Record<string, string> = Object.create(null);
    for (const {header,field} of columnToField) mapped[field] = rawCells[header] ?? "";
    const tickerRaw = mapped.ticker ?? "";
    if (!tickerRaw || !mapped.entryPrice || !mapped.quantity) {
      recordError(rowNumber, tickerRaw, "Missing ticker, entry price, or quantity");
      continue;
    }

    const market = parseMarket(mapped.market ?? "");
    if (market === null) {
      recordError(rowNumber, tickerRaw, `Unknown market "${mapped.market}" for ${tickerRaw}. Use NSE or US.`);
      continue;
    }

    // The market decides the currency. A Currency cell can confirm it, but a
    // contradiction (INR on a US row) is a data error, not something to
    // silently override or preserve.
    const expectedCurrency = market === "US" ? "USD" : "INR";
    const declaredCurrency = (mapped.currency ?? "").toUpperCase();
    if (declaredCurrency && declaredCurrency !== expectedCurrency) {
      recordError(
        rowNumber,
        tickerRaw,
        `Currency ${mapped.currency} contradicts market ${market} for ${tickerRaw}. Leave it blank or use ${expectedCurrency}.`,
      );
      continue;
    }

    // Number, not parseFloat/parseInt: "10abc" and "1.5" must reach the same
    // guards as manual entry instead of being truncated to a plausible number.
    const entryPrice = Number(mapped.entryPrice);
    const quantity = Number(mapped.quantity);

    // isFinite, not isNaN: "Infinity" parses and would poison every KPI.
    if (!Number.isFinite(entryPrice) || entryPrice <= 0 || !Number.isFinite(quantity) || quantity <= 0) {
      recordError(rowNumber, tickerRaw, `Invalid price or quantity for ${tickerRaw}`);
      continue;
    }

    const exitPriceRaw = mapped.exitPrice ?? "";
    const exitPrice = exitPriceRaw ? Number(exitPriceRaw) : NaN;
    const hasExitPrice = Number.isFinite(exitPrice) && exitPrice > 0;
    if (exitPriceRaw && !hasExitPrice) {
      recordError(rowNumber, tickerRaw, `Invalid exit price "${exitPriceRaw}" for ${tickerRaw}`);
      continue;
    }

    const rawEntryDate = mapped.entryDate ?? "";
    const entryDate = rawEntryDate ? parseCanonicalDate(rawEntryDate) : null;
    if (rawEntryDate && !entryDate) {
      recordError(rowNumber, tickerRaw, `Invalid entry date "${rawEntryDate}" for ${tickerRaw}`);
      continue;
    }

    const rawExitDate = mapped.exitDate ?? "";
    const exitDate = rawExitDate ? parseCanonicalDate(rawExitDate) : null;
    if (rawExitDate && !exitDate) {
      recordError(rowNumber, tickerRaw, `Invalid exit date "${rawExitDate}" for ${tickerRaw}`);
      continue;
    }

    let status: PortfolioStock["status"];
    if (!hasStatusColumn) {
      if (hasExitPrice || exitDate) {
        recordError(rowNumber, tickerRaw, `Exit details supplied for ${tickerRaw} without a Status column`);
        continue;
      }
      status = "Active";
    } else {
      const classified = classifyTransactionStatus(mapped.status ?? "");
      if (!classified.ok) {
        recordError(rowNumber, tickerRaw, `${classified.reason} (${tickerRaw})`, classified.raw);
        continue;
      }
      status = classified.status;
    }

    if (status === "Active" && (hasExitPrice || exitDate)) {
      recordError(rowNumber, tickerRaw, `Status "Active" contradicts exit details for ${tickerRaw}`);
      continue;
    }
    if (status !== "Active" && !hasExitPrice) {
      recordError(rowNumber, tickerRaw, `Missing exit price for closed trade ${tickerRaw}`);
      continue;
    }
    status = resolveClosedStatus(status, entryPrice, hasExitPrice ? exitPrice : undefined);

    if (status !== "Active" && !isChronologyValid(entryDate, exitDate)) {
      recordError(
        rowNumber,
        tickerRaw,
        `Exit date ${exitDate} precedes entry date ${entryDate} for ${tickerRaw}`,
      );
      continue;
    }

    const cmpRaw = mapped.cmp ?? "";
    const cmpVal = cmpRaw ? Number(cmpRaw) : NaN;
    const weekHighRaw = mapped.weekHigh52 ?? "";
    const weekHighVal = weekHighRaw ? Number(weekHighRaw) : NaN;
    const fxRaw = mapped.fxAtCost ?? "";
    const fxAtCost = fxRaw ? Number(fxRaw) : NaN;

    const stock = buildManualPosition({
      market,
      ticker: clampText(tickerRaw.toUpperCase()),
      stockName: clampText(mapped.stockName || tickerRaw.toUpperCase()),
      ...(entryDate ? { entryDate } : {}),
      entryPrice,
      quantity,
      ...(Number.isFinite(cmpVal) && cmpVal > 0 ? { cmp: cmpVal } : {}),
      ...(Number.isFinite(weekHighVal) && weekHighVal > 0 ? { weekHigh52: weekHighVal } : {}),
      status,
      ...(hasExitPrice ? { exitPrice } : {}),
      ...(status !== "Active" && exitDate ? { exitDate } : {}),
      ...(Number.isFinite(fxAtCost) && fxAtCost > 0 ? { fxAtCost } : {}),
      ...(options.importedAt ? { importedAt: options.importedAt } : {}),
    });

    if (!stock) {
      recordError(rowNumber, tickerRaw, `Invalid trade for ${tickerRaw}`);
      continue;
    }

    const references = ["tradeId","executionId","orderId","transactionId","brokerRef","lotId","parentLotId","statementId"] as const;
    if (references.some(key=>mapped[key]?.length>MAX_FIELD_CHARS)) {
      recordError(rowNumber,tickerRaw,"Identifier too long to preserve safely");
      continue;
    }
    for (const key of references) if (mapped[key]) stock[key] = mapped[key];
    if (mapped.isin) stock.isin = clampText(mapped.isin.toUpperCase().replace(/\s+/g, ""));

    parsed.push(stock);
    sourceRows.set(rowNumber,stock);
  }

  const blockedTickers = [...blocked].sort();
  const eligibleIsolated = errors.length === 0
    ? parsed
    : parsed.filter((row) => !blocked.has(canonicalScopeTicker(row.ticker)));

  return { parsed, errors, rowIssues, blockedTickers, eligibleIsolated,sourceRows };
}

/**
 * Parse a complete worksheet matrix (`header: 1, defval: ""`). Reads column
 * headers strictly from the first non-empty header row, independent of which
 * cells later transaction rows populate.
 */
export function parseMatrix(
  matrix: unknown[][],
  options: CsvParseOptions = {},
): CsvParseResult {
  const headerIndex = matrix.findIndex((row) => row.some((cell) => cellText(cell) !== ""));
  if (headerIndex < 0) {
    return parseEntries([], [], options);
  }

  const rawHeaders = (matrix[headerIndex] ?? []).map((cell) => cellText(cell));
  const entries: NormalizedEntry[] = [];
  for (let r = headerIndex + 1; r < matrix.length; r += 1) {
    const row = matrix[r] ?? [];
    if (row.every((cell) => cellText(cell) === "")) continue;
    const cells: Record<string, string> = Object.create(null);
    rawHeaders.forEach((header, col) => {
      if (!header) return;
      cells[header] = cellText(row[col]);
    });
    entries.push({ rowNumber: r + 1, cells });
  }

  return parseEntries(rawHeaders, entries, options);
}

/**
 * Parse row objects safely without relying on `Object.keys(data[0])`:
 * headers are gathered across ALL rows so sparse first rows can never hide
 * columns populated only by later rows.
 */
export function parseRows(
  data: Record<string, unknown>[],
  options: CsvParseOptions = {},
): CsvParseResult {
  if (data.length === 0) {
    return parseEntries([], [], options);
  }

  const headerSet = new Set<string>();
  for (const row of data) {
    for (const key of Object.keys(row)) {
      headerSet.add(key);
    }
  }
  const rawHeaders = [...headerSet];
  const entries: NormalizedEntry[] = data.map((row, index) => {
    const cells: Record<string, string> = Object.create(null);
    for (const header of rawHeaders) {
      cells[header] = cellText(row[header]);
    }
    return { rowNumber: index + 2, cells };
  });

  return parseEntries(rawHeaders, entries, options);
}

export const SAMPLE_CSV = `Ticker,Stock Name,Market,Currency,FX at cost,Entry Date,Entry Price,CMP,52W High,Quantity,Exit Price,Exit Date,Status
RELIANCE,Reliance Industries,NSE,INR,,10-Jan-2026,2450,2612.35,2856.15,15,,,Active
AAPL,Apple Inc,US,USD,80,02-Jan-2026,100,120,130,10,,,Active
INFY,Infosys,NSE,INR,,12-Dec-2025,1890,1756.4,2012,20,1756.4,28-Feb-2026,Sold Loss`;
