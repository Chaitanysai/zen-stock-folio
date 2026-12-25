/**
 * Broker P&L statement import engine.
 *
 * Broker exports (Groww, Zerodha, Upstox, Dhan, INDmoney) share one shape: a
 * metadata banner of arbitrary height, a header row anywhere in the sheet, then
 * one row per buy→sell lot — open lots simply have empty sell columns. This
 * module finds the header row by alias matching plus numeric evidence, maps
 * columns through a combined alias dictionary, and normalises Indian number
 * grouping and broker date formats into `PortfolioStock` rows.
 *
 * Pure logic only: the dialog supplies sheet matrices and identity resolution.
 */

import type { PortfolioStock } from "@/data/sampleData";
import { saleEconomics } from "./portfolio/valuation";
import {
  classifyTransactionStatus,
  isChronologyValid,
  parseCanonicalDate,
  resolveClosedStatus,
} from "./portfolio/transactionContract";

// ── Canonical model ──────────────────────────────────────────────────────────

import { fieldFor, inspectHeaders, normalizeHeaderCell, type CanonicalField } from "./portfolio/headerSchema";
export { aliasDictionary, normalizeHeaderCell, type CanonicalField } from "./portfolio/headerSchema";

const IDENTITY_FIELDS: CanonicalField[] = ["symbol", "name", "isin"];
const NUMERIC_FIELDS: CanonicalField[] = [
  "quantity", "buyQuantity", "sellQuantity",
  "buyPrice",
  "buyValue",
  "sellPrice",
  "sellValue",
  "marketValue",
  "realizedPnl",
  "cmp",
];

export interface StatementLot {
  exchange: string;
  currency: string;
  ticker: string | null;
  stockName: string | null;
  isin: string | null;
  rowNumber?: number;
  executionId?: string;
  transactionId?: string;
  brokerRef?: string;
  unresolved?: string;
  evidence?: PortfolioStock["statementEvidence"];
  tradeId: string | null;
  orderId: string | null;
  quantity: number;
  buyDate: string | null;
  buyPrice: number | null;
  buyValue: number | null;
  sellDate: string | null;
  sellPrice: number | null;
  sellValue: number | null;
  /** Broker's current holding value, not sale proceeds. */
  marketValue: number | null;
  realizedPnl: number | null;
  unrealizedPnl?: number | null;
  asOf?: string | null;
  balance?: boolean;
  aggregate?: boolean;
  cmp: number | null;
  status: string | null;
  remark: string | null;
  closed: boolean;
}

/** Brokers whose statements can be imported as a replaceable source. */
export type StatementBroker = "groww" | "zerodha";
export type DetectedBroker = StatementBroker | "unknown";

export interface StatementExclusion {
  rowNumber: number;
  reason: "invalid-quantity" | "missing-price" | "invalid-row";
  detail: string;
}

export type BlockSection = "realised" | "unrealised" | "mixed";

/** One independent header + data table inside a worksheet. */
export interface SheetBlockReport {
  /** Original labels and positions for tracing header decisions in the preview. */
  sourceColumns: ReturnType<typeof inspectHeaders>["columns"];
  headerRowNumber: number;
  /** First row after the block's data (exclusive); null when the block runs to the end. */
  endRowNumber: number | null;
  fields: CanonicalField[];
  section: BlockSection;
  lots: StatementLot[];
  exclusions: StatementExclusion[];
  warnings: string[];
}

export interface SheetReport {
  sheetName: string;
  sheetIndex: number;
  /** First detected header row, kept for summary display. */
  headerRowNumber: number | null;
  /** Union of every block's fields. */
  fields: CanonicalField[];
  blocks: SheetBlockReport[];
  lots: StatementLot[];
  exclusions: StatementExclusion[];
  warnings: string[];
}

export interface StatementParseResult {
  sourceSheets?: SheetReport[];
  sheets: SheetReport[];
  lots: StatementLot[];
  exclusions: StatementExclusion[];
  broker: DetectedBroker;
  brokerEvidence: string[];
  charges?: number;
  adjustments?: number;
  matchedIsins?: number;
  /** Errors confined to excluded evidence can be reviewed without blocking unrelated rows. */
  quarantinedErrors?: string[];
  grossRealizedPnl?: number;
  netRealizedPnl?: number;
  warnings: string[];
  errors: string[];
}

// ── Alias dictionary ─────────────────────────────────────────────────────────
// Keys are header cells after `normalizeHeaderCell`. Vocabularies of Groww,
// Zerodha Console/backoffice, Upstox, Dhan and INDmoney exports (broker-format
// coverage beyond Groww/Zerodha is unverified against real samples so far).

const NUM_NOISE = /[\u00a0\u200b\s]|₹|rs\.?|inr|per share/gi;

/** Indian-grouped ("1,23,456.75"), parenthesised negative, currency-suffixed. */
export function parseStatementNumber(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) ? raw : null;
  let text = String(raw ?? "").trim();
  if (!text) return null;
  text = text.replace(NUM_NOISE, "");
  const negative = /^\(.*\)$/.test(text) || text.startsWith("-");
  text = text.replace(/[()]/g, "").replace(/^\+/, "").replace(/−/g, "-");
  if (text.includes(",") && !/^-?(?:\d{1,3}(,\d{3})+|\d{1,2}(,\d{2})*,\d{3})(\.\d+)?$/.test(text)) return null;
  text = text.replace(/,/g, "").trim();
  if (!/^-?\d+(\.\d+)?$/.test(text)) return null;
  const value = Number(text);
  if (!Number.isFinite(value)) return null;
  return negative && value > 0 ? -value : value;
}

// ── Date normalisation ───────────────────────────────────────────────────────

/** Return a calendar day in ISO order without local timezone conversion. */
export function parseStatementDate(raw: unknown): string | null {
  return parseCanonicalDate(raw);
}

// ── Header detection ─────────────────────────────────────────────────────────

export interface HeaderMatch {
  rowIndex: number;
  mapping: Map<number, CanonicalField>;
  fields: Set<CanonicalField>;
}

/**
 * Every row that looks like a table header: ≥1 identity column, ≥2 numeric
 * columns, and a following row whose mapped numeric cells parse as numbers.
 * One worksheet may contain several independent tables (realised and
 * unrealised sections, or a repeated header after a page break).
 */
export function detectHeaderRows(matrix: unknown[][]): HeaderMatch[] {
  const rows: HeaderMatch[] = [];

  for (let r = 0; r < matrix.length; r++) {
    const row = matrix[r] ?? [];
    const mapping = new Map<number, CanonicalField>();
    for (let c = 0; c < row.length; c++) {
      const field = fieldFor(row[c]);
      if (field && ![...mapping.values()].includes(field)) mapping.set(c, field);
    }
    const fields = new Set(mapping.values());
    const identity = IDENTITY_FIELDS.filter((f) => fields.has(f)).length;
    const numeric = NUMERIC_FIELDS.filter((f) => fields.has(f)).length;
    if (identity < 1 || numeric < 2) continue;
    if (!hasNumericEvidence(matrix, r, mapping)) continue;

    const match: HeaderMatch = { rowIndex: r, mapping, fields };
    const previous = rows[rows.length - 1];
    // A two-row banner can satisfy the test twice; keep the richer adjacent row
    // as the single header instead of creating an empty block before the data.
    if (previous && r - previous.rowIndex <= 1) {
      if (fields.size > previous.fields.size) rows[rows.length - 1] = match;
      continue;
    }
    rows.push(match);
  }
  return rows;
}

/** Richest detected header row, retained for single-table callers and tests. */
export function detectHeaderRow(matrix: unknown[][]): HeaderMatch | null {
  const rows = detectHeaderRows(matrix);
  if (rows.length === 0) return null;
  return rows.reduce((best, row) => (row.fields.size > best.fields.size ? row : best));
}

function hasNumericEvidence(
  matrix: unknown[][],
  headerRow: number,
  mapping: Map<number, CanonicalField>,
): boolean {
  const numericCols = [...mapping.entries()]
    .filter(([, field]) => NUMERIC_FIELDS.includes(field))
    .map(([col]) => col);
  const identityCols = [...mapping.entries()]
    .filter(([, field]) => IDENTITY_FIELDS.includes(field))
    .map(([col]) => col);
  if (numericCols.length === 0) return false;

  for (let r = headerRow + 1; r <= Math.min(headerRow + 3, matrix.length - 1); r++) {
    const row = matrix[r] ?? [];
    if (row.length === 0 || row.every((cell) => String(cell ?? "").trim() === "")) continue;
    // The evidence row must carry an identity value; otherwise a later table's
    // data can validate a legend row that has no data under it.
    const hasIdentity = identityCols.some((col) => String(row[col] ?? "").trim() !== "");
    if (!hasIdentity) continue;
    for (const col of numericCols) {
      if (parseStatementNumber(row[col]) !== null) return true;
    }
  }
  return false;
}

// ── Sheet → lots ─────────────────────────────────────────────────────────────

const TOTAL_ROW = /^(grand\s+)?(net\s+)?total\b|^summary\b|^closing balance\b/;

export interface LotExtractionOptions {
  /** First row after this block's data (exclusive). */
  endRow?: number;
  /** Collects data rows that were rejected, for the import preview. */
  exclusions?: StatementExclusion[];
  summary?: boolean;
  errors?: string[];
}

// Compare gross INR legs before formatting. The tiny guard only absorbs
// binary representation error at the inclusive boundary.
export function withinStatementTolerance(a:number,b:number,limit:0.011|0.005) {
  const noise = Math.min(1e-10, 4*Number.EPSILON*Math.max(1,Math.abs(a),Math.abs(b)));
  return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a-b)<=limit+noise;
}

export function lotsFromSheet(
  matrix: unknown[][],
  header: HeaderMatch,
  warnings: string[],
  options: LotExtractionOptions = {},
): StatementLot[] {
  const lots: StatementLot[] = [];
  const endRow = Math.min(options.endRow ?? matrix.length, matrix.length);
  const exclusions = options.exclusions;
  const quantities = [...header.mapping].filter(([,key])=>
    key==="quantity" || key==="buyQuantity" || key==="sellQuantity");
  for (let r = header.rowIndex + 1; r < endRow; r++) {
    const row = matrix[r] ?? [];
    if (!row.length) continue;

    const firstText = String(row.find((cell) => String(cell ?? "").trim() !== "") ?? "").trim();
    if (TOTAL_ROW.test(firstText.toLowerCase())) break;

    const cell = (field: CanonicalField): unknown => {
      for (const [col, mapped] of header.mapping) {
        if (mapped === field) return row[col];
      }
      return undefined;
    };
    const text = (field: CanonicalField): string => String(cell(field) ?? "").trim();

    const isinRaw = text("isin").toUpperCase().replace(/\s/g, "");
    const isin = isinRaw || null;
    const symbol = text("symbol").toUpperCase().replace(/\s+/g, "") || null;
    const name = text("name") || null;
    if (!isin && !symbol && !name) continue;

    const quantity = parseStatementNumber(cell("quantity") ?? cell("buyQuantity") ?? cell("sellQuantity"));
    const soldLeg = header.fields.has("sellQuantity");
    const direction=text("direction").toLowerCase();
    if (header.fields.has("direction") && !["buy","sell"].includes(direction)) {
      exclusions?.push({rowNumber:r+1,reason:"invalid-row",detail:"Missing or unsupported transaction direction."});
      continue;
    }
    const aggregate = header.fields.has("openQuantity") && header.fields.has("previousClose") && header.fields.has("openValue");
    const unrealizedPnl = parseStatementNumber(cell("unrealizedPnl"));
    const asOf = parseStatementDate(cell("closingDate"));
    if (aggregate) {
      const units = parseStatementNumber(cell("openQuantity"));
      const cost = parseStatementNumber(cell("openValue"));
      const close = parseStatementNumber(cell("previousClose"));
      if (units && Number.isSafeInteger(units) && units > 0 && cost && cost > 0 && close && close > 0 &&
          unrealizedPnl !== null && Math.abs(close*units-cost-unrealizedPnl)<.011 && symbol && isin &&
          !text("tradeId") && !text("executionId") && !text("transactionId") && !text("brokerRef") && !text("orderId") && !text("status")) {
        lots.push({exchange:text("exchange").toUpperCase(),currency:text("currency").toUpperCase(),
          ticker:symbol,stockName:name,isin,tradeId:null,orderId:null,quantity:units,
          rowNumber:r+1,buyDate:null,buyPrice:cost/units,buyValue:cost,sellDate:null,sellPrice:null,sellValue:null,
          marketValue:round4(close*units),realizedPnl:null,unrealizedPnl,cmp:close,status:null,
          remark:null,closed:false,balance:true});
      } else if (units !== 0 || cost || unrealizedPnl) {
        exclusions?.push({rowNumber:r+1,reason:"invalid-row",detail:"Unverified open balance. Check units, cost, closing price and P&L."});
      }
      if (quantity===0 && !parseStatementNumber(cell("buyValue")) && !parseStatementNumber(cell("sellValue"))) continue;
    }
    if (quantity === null || quantity <= 0 || quantities.some(([i, key]) =>
      !(direction === "buy" && key === "sellQuantity" && String(row[i] ?? "").trim() === "") &&
      parseStatementNumber(row[i]) !== quantity)) {
      exclusions?.push({
        rowNumber: r + 1,
        reason: "invalid-quantity",
        detail: `Quantity "${text("quantity")}" is missing, nonpositive or differs between columns. Split partial sales into separate lots.`,
      });
      continue;
    }

    const buyPrice = parseStatementNumber(cell("buyPrice"));
    const buyValue = parseStatementNumber(cell("buyValue"));
    const sellPrice = parseStatementNumber(cell("sellPrice"));
    const sellValue = parseStatementNumber(cell("sellValue"));
    const marketValue = parseStatementNumber(cell("marketValue"));
    const realizedPnl = parseStatementNumber(cell("realizedPnl"));
    const cmp = parseStatementNumber(cell("cmp"));

    const buyDate = parseStatementDate(cell("buyDate"));
    const sellDate = parseStatementDate(cell("sellDate"));

    if ((text("closingDate") && !asOf) || (text("buyDate") && !buyDate) || (text("sellDate") && !sellDate) ||
        ["buyPrice","buyValue","sellValue","sellPrice","marketValue","cmp","unrealizedPnl","realizedPnl"].some(key => text(key as CanonicalField) && parseStatementNumber(cell(key as CanonicalField)) === null)) {
      exclusions?.push({rowNumber:r+1, reason:"invalid-row", detail:"Invalid date or INR amount."});
      continue;
    }
    if (text("currency") && text("currency").toUpperCase()!=="INR") {
      exclusions?.push({rowNumber:r+1,reason:"invalid-row",detail:"Currency must be INR."});
      continue;
    }
    // Scrip prices are aggregate averages. Only compare the independently
    // corroborated open average below, never multiply rounded sale averages.
    if (!options.summary) {
      const differences:string[]=[];
      const check=(leg:string,calculated:number,reported:number|null)=>{
        if (reported!==null && !withinStatementTolerance(calculated,reported,0.011)) {
          differences.push(leg+" calculated "+calculated+", reported "+reported+", difference "+Math.abs(calculated-reported));
        }
      };
      if (buyPrice!==null) check("gross buy",buyPrice*quantity,buyValue);
      if (sellPrice!==null) check("gross sale",sellPrice*quantity,sellValue);
      if (cmp!==null) check("market value",cmp*quantity,marketValue);
      if (buyValue!==null && sellValue!==null) check("gross realised P&L",sellValue-buyValue,realizedPnl);
      if (buyValue!==null && marketValue!==null) check("unrealised P&L",marketValue-buyValue,unrealizedPnl);
      if (differences.length) {
        const detail="Row "+(r+1)+" "+(isin??symbol??"")+": "+differences.join(". ");
        options.errors?.push(detail);
        exclusions?.push({rowNumber:r+1,reason:"invalid-row",detail});
        continue;
      }
    }
    const derivedBuyPrice = buyPrice ?? (buyValue !== null ? buyValue / quantity : null);
    const derivedBuyValue = buyValue ?? (derivedBuyPrice !== null ? round4(derivedBuyPrice * quantity) : null);
    const derivedSellPrice = sellPrice ?? (sellValue !== null ? sellValue / quantity : null);
    const derivedSellValue =
      sellValue ?? (derivedSellPrice !== null ? round4(derivedSellPrice * quantity) : null);
    // Holding exports report a total current value rather than a unit price.
    const derivedCmp = cmp ?? (marketValue !== null ? marketValue / quantity : null);

    const rawStatus = text("status");
    const hasStatusCol = [...header.mapping.values()].includes("status");
    let closedFromStatus: boolean | null = null;
    if (hasStatusCol) {
      const classified = classifyTransactionStatus(rawStatus);
      if (!classified.ok) {
        exclusions?.push({
          rowNumber: r + 1,
          reason: "invalid-row",
          detail: classified.reason ?? "Invalid transaction status.",
        });
        continue;
      }
      closedFromStatus = classified.lifecycle === "CLOSED";
    }

    // Closure keys off sale columns (and validated status when supplied).
    // A "Current value" column on an open holding export must never read as a sale.
    const hasSaleEvidence = !!text("sellDate") || (derivedSellPrice ?? 0) !== 0 || (sellValue ?? 0) !== 0;
    const hasSaleCells = !!(text("sellDate") || text("sellValue") || text("sellPrice") || text("sellQuantity")) || realizedPnl !== null;
    const explicitPurchase = direction === "buy" && !hasSaleCells && !closedFromStatus;
    // Mixed trade tables also contain dated purchases with both sale cells blank.
    const purchaseOnly = explicitPurchase || (header.fields.has("sellDate") && buyDate && buyValue !== null &&
      buyValue > 0 && !text("sellDate") && !text("sellValue") && !text("sellPrice") &&
      !soldLeg && direction !== "sell" && !closedFromStatus && realizedPnl === null);
    if ((header.fields.has("sellValue") || header.fields.has("sellPrice")) && !purchaseOnly && !hasSaleEvidence &&
        !(sellValue === 0 && realizedPnl !== null)) {
      exclusions?.push({rowNumber:r+1,reason:"invalid-row",detail:"Sale proceeds missing or unsupported. Verify the sale before importing."});
      continue;
    }
    if (sellValue === 0 && realizedPnl !== null && realizedPnl !== 0) {
      const detail = `Row ${r + 1} ${isin ?? symbol ?? name ?? ""}: Zero sale proceeds with reported realised P&L ${realizedPnl} requires write-off review. Saved as quarantine evidence.`;
      options.errors?.push(detail);
      exclusions?.push({rowNumber:r+1,reason:"invalid-row",detail});
      continue;
    }
    if ((!explicitPurchase && (soldLeg || direction==="sell") && !hasSaleEvidence) ||
        (direction==="buy" && (hasSaleCells || hasSaleEvidence || closedFromStatus))) {
      exclusions?.push({rowNumber:r+1,reason:"invalid-row",detail:"Sale leg or direction conflicts with available proceeds."});
      continue;
    }
    if (closedFromStatus === false && hasSaleEvidence) {
      exclusions?.push({
        rowNumber: r + 1,
        reason: "invalid-row",
        detail: `Status "${rawStatus}" contradicts sale details.`,
      });
      continue;
    }
    const closed = closedFromStatus === true || hasSaleEvidence ||
      (header.fields.has("sellValue") && sellValue === 0 && realizedPnl !== null);

    if (!options.summary && derivedBuyPrice === null && derivedCmp === null && derivedSellPrice === null) {
      exclusions?.push({
        rowNumber: r + 1,
        reason: "missing-price",
        detail: "No buy price, current price, or sale value on this row.",
      });
      warnings.push(`Row ${r + 1}: no buy price or current price — skipped`);
      continue;
    }

    lots.push({
      exchange: text("exchange").toUpperCase(),
      currency: text("currency").toUpperCase(),
      ticker: symbol,
      stockName: name,
      isin,
      rowNumber:r+1,
      tradeId:text("tradeId") || null,
      orderId:text("orderId") || null,
      executionId:text("executionId"),
      transactionId:text("transactionId"),
      brokerRef:text("brokerRef"),
      quantity,
      buyDate,
      buyPrice: options.summary ? buyPrice : derivedBuyPrice,
      buyValue: options.summary ? buyValue : derivedBuyValue,
      sellDate,
      sellPrice: derivedSellPrice,
      sellValue: derivedSellValue,
      marketValue,
      realizedPnl: closed ? realizedPnl : null,
      unrealizedPnl: closed ? null : unrealizedPnl,
      asOf, aggregate,
      cmp: options.summary ? cmp : derivedCmp,
      status: rawStatus || null,
      remark: text("remark") || null,
      closed,
    });
  }
  return lots;
}

const round4 = (value: number): number => Math.round(value * 10000) / 10000;

const sectionOf = (lots: StatementLot[]): BlockSection => {
  const closed = lots.filter((lot) => lot.closed).length;
  if (closed === 0) return "unrealised";
  if (closed === lots.length) return "realised";
  return "mixed";
};

const TRADE_LEVEL_SHEET = /^trade\s*level$/i;
const SCRIP_LEVEL_SHEET = /^scrip\s*level$/i;

const instrumentKey = (lot: StatementLot): string | null => {
  if (lot.isin) return `isin:${lot.isin}`;
  if (lot.ticker) return `ticker:${lot.ticker}`;
  const name = lot.stockName ? lot.stockName.trim().toUpperCase() : "";
  return name ? `name:${name}` : null;
};

/**
 * Groww exports the same portfolio twice: "Trade Level" has one row per lot,
 * "Scrip Level" aggregates those rows per scrip. Importing both duplicates
 * every open holding and double-counts every realised result, so the summary
 * yields to the detail whenever it adds no instrument of its own.
 */
function summarisedBy(report: SheetReport, reports: SheetReport[]): string | null {
  if (!SCRIP_LEVEL_SHEET.test(report.sheetName.trim())) return null;
  const detail = reports.find(
    (other) =>
      other !== report &&
      TRADE_LEVEL_SHEET.test(other.sheetName.trim()) &&
      other.lots.length > 0,
  );
  if (!detail) return null;
  const known = new Set(
    detail.lots.map(instrumentKey).filter((key): key is string => key !== null),
  );
  const addsInstrument = report.lots.some((lot) => {
    // Open summaries undergo a separate symmetric comparison by ISIN.
    if (!lot.closed && report.fields.includes("unrealizedPnl")) return false;
    const key = instrumentKey(lot);
    return key === null || !known.has(key);
  });
  return addsInstrument ? null : detail.sheetName;
}

/** Parses every independent header block in every sheet. */
export function parseStatementSheets(
  sheets: Array<{ name: string; matrix: unknown[][] }>,
  options: { fileName?: string; consolidateSnapshots?: boolean } = {},
): StatementParseResult {
  const reports: SheetReport[] = [];
  const errors: string[] = [];
  let headersFound = 0;

  sheets.forEach((sheet, sheetIndex) => {
    const headers = detectHeaderRows(sheet.matrix);
    headersFound += headers.length;
    const blocks: SheetBlockReport[] = [];

    headers.forEach((header, index) => {
      const labels = sheet.matrix[header.rowIndex];
      const schema=inspectHeaders(labels);
      errors.push(...schema.collisions);
      const unsupported=schema.columns.filter(c=>!c.field && schema.ambiguous.includes(c.header));
      if (unsupported.length) errors.push("Ambiguous sale fields: "+unsupported.map(c=>c.header+" ("+c.meaning+")").join(", ")+". Verify gross proceeds before import.");
      const next = headers[index + 1];
      const endRow = next ? next.rowIndex : undefined;
      const warnings: string[] = [];
      const exclusions: StatementExclusion[] = [];
      const lots = lotsFromSheet(sheet.matrix, header, warnings, {
        endRow, errors, summary:SCRIP_LEVEL_SHEET.test(sheet.name.trim()),
        exclusions,
      });
      if (lots.length === 0 && exclusions.length === 0) return;
      blocks.push({
        sourceColumns: schema.columns,
        headerRowNumber: header.rowIndex + 1,
        endRowNumber: next ? next.rowIndex : null,
        fields: [...header.fields],
        section: sectionOf(lots),
        lots,
        exclusions,
        warnings,
      });
    });

    if (blocks.length === 0) return;
    reports.push({
      sheetName: sheet.name,
      sheetIndex,
      headerRowNumber: blocks[0].headerRowNumber,
      fields: [...new Set(blocks.flatMap((block) => block.fields))],
      blocks,
      lots: blocks.flatMap((block) => block.lots),
      exclusions: blocks.flatMap((block) => block.exclusions),
      warnings: blocks.flatMap((block) => block.warnings),
    });
  });

  const summaryWarnings: string[] = [];
  for (const sheet of sheets) {
    sheet.matrix.forEach((row,index)=>{
      for (const cell of row) {
        if (/^#(?:NUM!|DIV\/0!|VALUE!|REF!|N\/A|ERROR!)/.test(String(cell))) {
          summaryWarnings.push(`${sheet.name} row ${index+1}: ${cell} is not a usable financial value.`);
        }
      }
    });
  }
  const kept = reports.filter((report) => {
    const detail = summarisedBy(report, reports);
    if (detail === null) return true;
    summaryWarnings.push(
      `${report.sheetName} checked against ${detail}. Summary balances require matching trade detail to be confirmed.`,
    );
    return false;
  });

  if (kept.length === 0) {
    errors.push(
      headersFound > 0
        ? "Statement header found but no usable data rows — check that rows contain quantity and price values."
        : "No statement header found in any sheet. Expected broker P&L columns such as Symbol/Stock name, ISIN, Quantity, Buy price, Sell price.",
    );
  }

  const lots = kept.flatMap((report) => report.lots);
  const exclusions = kept.flatMap((report) => report.exclusions);
  const warnings = kept.flatMap((report) =>
    report.warnings.map((warning) => `${report.sheetName}: ${warning}`),
  );
  warnings.push(...summaryWarnings);


  const banners = sheets.flatMap(({name,matrix}) => [name, ...matrix.slice(0, detectHeaderRow(matrix)?.rowIndex ?? 0).flat()]).join(" ");
  const identify = (label: string) => [
    /(?:^|[^a-z])groww(?:[^a-z]|$)/i.test(label) && "groww",
    /(?:^|[^a-z])(?:zerodha|kite)(?:[^a-z]|$)/i.test(label) && "zerodha",
  ].filter(Boolean) as StatementBroker[];
  const brands = new Set(identify(banners));
  const equity = reports.find(s=>/^equity$/i.test(s.sheetName.trim()) &&
    (["symbol","isin","quantity","buyValue","sellValue","realizedPnl","openQuantity","openValue","previousClose","unrealizedPnl"] as CanonicalField[])
      .every(field=>s.fields.includes(field)));
  const structuredZ = equity && sheets.some(s=>/^other debits and credits$/i.test(s.name.trim()));
  const detail=reports.find(s=>TRADE_LEVEL_SHEET.test(s.sheetName.trim()));
  const summary=reports.find(s=>SCRIP_LEVEL_SHEET.test(s.sheetName.trim()));
  const structuredG=detail && summary && detail.fields.includes("isin") && detail.fields.includes("quantity") && detail.fields.includes("buyValue");
  if (structuredZ) brands.add("zerodha");
  if (structuredG || (detail && identify(options.fileName??"").includes("groww") &&
      (["isin","name","quantity","buyDate","buyValue","sellDate","sellValue","realizedPnl"] as CanonicalField[])
        .every(key=>detail.fields.includes(key)))) brands.add("groww");
  if (brands.size && identify(options.fileName??"").some(name=>!brands.has(name))) errors.push("Conflicting filename and report. Confirm the source.");
  if (brands.size>1) errors.push("Ambiguous broker evidence. Separate the statements.");
  if (detail && summary && kept.includes(summary)) errors.push("Trade and scrip sheets disagree. Import the trade detail separately.");
  const broker:DetectedBroker=brands.size===1?[...brands][0]:"unknown";
  const brokerEvidence=structuredZ?["Equity open and closed fields with Other Debits and Credits"]:
    structuredG?["Trade Level and Scrip Level with ISIN and cost"]:brands.size?["Report banner"]:[];

  let matchedIsins=0;
  if (structuredG && summary.fields.includes("realizedPnl")) {
    const totals=new Map<string,number[]>();
    for (const lot of detail.lots) {
      if (!lot.closed || !lot.isin) continue;
      const values=totals.get(lot.isin)??[0,0,0,0];
      [lot.quantity,lot.buyValue,lot.sellValue,lot.realizedPnl].forEach((v,i)=>values[i]+=v??NaN);
      totals.set(lot.isin,values);
    }
    for (const lot of summary.lots.filter(l=>l.closed)) {
      const values=totals.get(lot.isin??"");
      if (values && [lot.quantity,lot.buyValue,lot.sellValue,lot.realizedPnl].every((v,i)=>v!==null && Math.abs(v-values[i])<.005)) {
        matchedIsins++;
        totals.delete(lot.isin!);
      } else errors.push("Scrip and trade amounts disagree.");
    }
    if (totals.size) errors.push("Scrip summary is incomplete.");
  }
  const quarantinedErrors:string[]=[];
  if (structuredG && (summary.fields.includes("unrealizedPnl") || detail.fields.includes("unrealizedPnl"))) {
    const openDetail=detail.lots.filter(l=>!l.closed);
    const openSummary=summary.lots.filter(l=>!l.closed);
    const keys=new Set([...openSummary,...openDetail].map(instrumentKey));
    for(const key of keys){
      const observationsForKey=openSummary.filter(l=>instrumentKey(l)===key);
      // Physical diagnostics retain multiplicity. At admission only identical
      // summary observations may share a control. Never collapse trade fills.
      const controls=options.consolidateSnapshots ? [...new Map(observationsForKey.map(c=>
        [JSON.stringify({...c,rowNumber:undefined}),c])).values()] : observationsForKey;
      const trades=openDetail.filter(l=>instrumentKey(l)===key);
      const control=controls[0],lot=trades[0];
      if(!control){
        errors.push("Missing open Scrip Level control for "+key);
        continue;
      }
      const same=(a:number|null|undefined,b:number|null|undefined)=>
        a!=null && b!=null && withinStatementTolerance(a,b,0.011);
      const agrees=controls.length===1 && trades.length===1 && lot.isin && lot.isin===control.isin &&
        lot.asOf && lot.buyDate && !lot.tradeId && !lot.orderId && !lot.executionId &&
        lot.quantity===control.quantity && lot.buyPrice!=null && lot.buyPrice>0 && control.buyPrice!=null &&
        withinStatementTolerance(lot.buyPrice,control.buyPrice,0.005) &&
        lot.cmp!=null && lot.cmp>0 && lot.marketValue!=null && lot.buyValue!=null && lot.buyValue>0 &&
        same(lot.marketValue, control.marketValue) && same(lot.buyValue,control.buyValue) &&
        same(lot.unrealizedPnl,control.unrealizedPnl) && lot.cmp===control.cmp &&
        same(lot.quantity*lot.cmp,lot.marketValue) && same(lot.marketValue-lot.buyValue,lot.unrealizedPnl);
      if(agrees){
        lot.balance=true;
        continue;
      }
      const why=!trades.length?"missing or invalid trade detail":
        controls.length!==1 || trades.length!==1?"duplicate opening evidence":"inconsistent or incomplete opening evidence";
      const reason="Needs reconciliation: "+key+" — "+why+". Summary quantity only. Reported values excluded.";
      if(trades.length) quarantinedErrors.push(reason);
      warnings.unshift(reason);
      for(const t of trades) lots.splice(lots.indexOf(t),1);
      const observations=(items:StatementLot[],sheet:string)=>items.map(item=>({
        sheet,row:item.rowNumber!,quantity:item.quantity,cost:item.buyValue,unitCost:item.buyPrice,
        value:item.marketValue,mark:item.cmp,buyDate:item.buyDate,asOf:item.asOf??null,unrealized:item.unrealizedPnl??null,
      }));
      const evidence=[...observations(observationsForKey,summary.sheetName),...observations(trades,detail.sheetName)];
      // Identical summaries describe one snapshot. Distinct observations stay
      // available for review and are never added into the confirmed ledger.
      const unique=new Map(controls.map(c=>[JSON.stringify([c.quantity,c.buyValue,c.marketValue,c.cmp,c.buyPrice,c.unrealizedPnl,c.asOf]),c]));
      for(const c of unique.values()) lots.push({...c,unresolved:reason,evidence});
    }
  }
  const primary=equity??detail;
  const prefix=primary && primary.headerRowNumber ? sheets[primary.sheetIndex].matrix.slice(0,primary.headerRowNumber-1):[];
  const amount=(label:string)=>{
    const row=prefix.find(r=>r.some(v=>normalizeHeaderCell(v)===label) && r.some(v=>parseStatementNumber(v)!==null));
    return row?.map(parseStatementNumber).find(v=>v!==null);
  };
  const charges=structuredZ?amount("charges"):structuredG && prefix.some(r=>r.some(v=>normalizeHeaderCell(v)==="charges"))?amount("total"):undefined;
  const adjustments=structuredZ?amount("other credit & debit"):undefined;
  const closed=lots.filter(l=>l.closed);
  const grossRealizedPnl=!errors.length && closed.length && closed.every(l=>l.buyValue!==null&&l.sellValue!==null)
    ? round4(closed.reduce((sum,l)=>sum+l.sellValue!-l.buyValue!,0)) : undefined;
  const netRealizedPnl=grossRealizedPnl!==undefined && charges!==undefined
    ? round4(grossRealizedPnl-charges) : undefined;
  return { sheets: kept, sourceSheets:reports, lots, exclusions, broker, brokerEvidence, warnings,
    errors:[...errors,...quarantinedErrors],quarantinedErrors,
    charges,adjustments,matchedIsins,grossRealizedPnl,netRealizedPnl };
}

import listings from "./market-data/equityListings.json";

type Venue = "NSE" | "BSE";
type Listing = { market: Venue; ticker: string; isin: string; code: string };
const byIdentifier = new Map<string, Listing[]>();
for (const market of ["NSE", "BSE"] as const) {
  for (const [isin, ticker, code] of listings[market]) {
    const item = {market, ticker, isin, code};
    for (const id of new Set([isin,ticker,code].filter(Boolean))) {
      const matches = byIdentifier.get(id) ?? [];
      matches.push(item);
      byIdentifier.set(id, matches);
    }
  }
}

export function resolveListing(isin: string | null, ticker: string | null, exchange: string, fallback = "") {
  const suffix = ticker?.endsWith(".BO") ? "BSE" : ticker?.endsWith(".NS") ? "NSE" : "";
  if (suffix && exchange && suffix !== exchange) return null;
  const symbol = ticker?.replace(/\.(BO|NS)$/, "");
  const venue = exchange || suffix;
  let candidates = (byIdentifier.get(isin || symbol || "") ?? []).filter(item =>
    (!venue || item.market === venue) && (!isin || item.isin === isin) &&
    (!symbol || item.ticker === symbol || item.code === symbol));
  if (candidates.length > 1 && !venue && fallback) candidates = candidates.filter(item => item.market === fallback);
  return candidates.length === 1 ? candidates[0] : null;
}

export function hasBlockingErrors(report:StatementParseResult) {
  return report.errors.length > (report.quarantinedErrors?.length ?? 0);
}

export function statementPreview(
  report: StatementParseResult,
  broker: DetectedBroker,
  fallback = "",
  importedAt?: string,
) {
  const rows: PortfolioStock[] = [];
  const admitted=new Map<StatementLot,PortfolioStock>();
  const messages = [...report.errors, ...report.warnings];
  if (report.broker !== "unknown" && broker !== report.broker) return {rows, messages:["Broker does not match this statement."]};
  if (hasBlockingErrors(report) || broker === "unknown") return {rows,messages};
  for (const excluded of report.exclusions) messages.push("Row "+excluded.rowNumber+" skipped. "+excluded.detail);
  // Bind an exception to the corroborated balance and the sale economics in
  // that same statement. Unrelated sales must still go through lot matching.
  const controls=new Map<string,string>();
  for (const balance of report.lots.filter(l=>l.balance && l.isin)) {
    const sales=report.lots.filter(l=>l.closed && l.isin===balance.isin);
    const amounts=sales.reduce((a,l)=>[a[0]+l.quantity,a[1]+(l.buyValue??0),a[2]+(l.sellValue??0)],[0,0,0]);
    controls.set(balance.isin!,JSON.stringify([balance.asOf??null,balance.quantity,balance.buyValue,
      balance.marketValue,sales.length,...amounts.map(round4)]));
  }
  for (const lot of report.lots) {
    const label = (lot.ticker || lot.isin || lot.stockName || "Holding").slice(0,60);
    if (lot.closed && lot.buyValue===0 && lot.sellValue===0) {
      messages.push(label+" quarantined. Zero cost and proceeds cannot establish a valued sale or holding.");
      continue;
    }
    const listing = resolveListing(lot.isin,lot.ticker,lot.exchange,fallback);
    if(lot.unresolved){
      rows.push({
        ticker:listing?.ticker ?? lot.isin ?? lot.stockName ?? "Unknown",
        stockName:lot.stockName ?? label, market:listing?.market ?? "UNMAPPED",
        ...(lot.isin?{isin:lot.isin}:{}), currency:"INR",source:broker,
        status:"Active",quantity:lot.quantity,entryPrice:0,cmp:0,costKnown:false,
        acquisitionDateKnown:false,statementBasis:"summary-open-unresolved",
        statementRow:lot.rowNumber,statementSection:"Scrip Level",reconciliationReason:lot.unresolved,
        statementEvidence:lot.evidence,
        ...(lot.buyValue!=null?{statementCost:lot.buyValue}:{}),
        ...(lot.marketValue!=null?{statementValue:lot.marketValue}:{}),
        ...(lot.unrealizedPnl!=null?{statementUnrealizedPnl:lot.unrealizedPnl}:{}),
        ...(lot.asOf?{statementAsOf:lot.asOf}:{}),
        ...(importedAt?{importedAt}:{}),
      });
      continue;
    }
    const historical = !listing && broker==="groww" && report.matchedIsins && lot.closed &&
      !lot.exchange && !lot.ticker && lot.stockName && lot.isin && /^IN[A-Z0-9]{9}\d$/.test(lot.isin) &&
      !byIdentifier.has(lot.isin) && lot.buyDate && lot.sellDate && lot.realizedPnl!==null &&
      lot.buyValue!==null && lot.sellValue!==null && Math.abs(lot.sellValue-lot.buyValue-lot.realizedPnl)<.005;
    if (!listing && !historical) {
      messages.push(label+" skipped. Missing, conflicting or ambiguous exchange listing.");
      continue;
    }
    const {ticker,market,isin} = listing ?? {ticker:lot.isin!,market:"UNMAPPED",isin:lot.isin!};
    if (lot.balance && report.broker!==broker) {
      messages.push(label+" unresolved. Missing corroborating broker structure.");
      continue;
    }
    if (historical) messages.push(label+" preserved as historical ISIN without a current listing.");
    const entryPrice = lot.buyPrice;
    const exit = lot.sellPrice;
    if ((lot.currency && lot.currency !== "INR") || !entryPrice || entryPrice <= 0 ||
        !Number.isSafeInteger(lot.quantity) || (lot.closed && (!exit || exit <= 0)) ||
        (lot.closed && !isChronologyValid(lot.buyDate, lot.sellDate))) {
      messages.push(label+" skipped. Check INR cost, quantity, dates and sale price.");
      continue;
    }
    let status: PortfolioStock["status"] = "Active";
    if (lot.status) {
      const classified = classifyTransactionStatus(lot.status);
      if (!classified.ok || !classified.status) {
        messages.push(label+" skipped. "+(classified.reason ?? "Invalid transaction status."));
        continue;
      }
      if (lot.closed && classified.lifecycle === "ACTIVE") {
        messages.push(label+" skipped. Status \""+classified.raw+"\" contradicts sale details.");
        continue;
      }
      if (!lot.closed && classified.lifecycle === "CLOSED") {
        messages.push(label+" skipped. Status \""+classified.raw+"\" requires sale price/exit details.");
        continue;
      }
      status = classified.status;
    } else if (lot.closed) {
      status = "Sold";
    }
    if (lot.closed) {
      status = resolveClosedStatus(status, entryPrice, exit);
    }
    rows.push({
      ticker, market, isin, currency:"INR", source:broker, stockName:(lot.stockName || ticker).slice(0,200),
      ...(lot.buyDate ? { entryDate: lot.buyDate, acquisitionDateKnown: true } : { entryDate: "", acquisitionDateKnown: false }),
      entryPrice, quantity:lot.quantity,
      statementBasis:lot.balance?"open-balance":historical?"historical-unmapped":lot.aggregate?"aggregate-sale":"trade",
      ...(lot.buyValue!==null?{statementCost:lot.buyValue}:{}),
      ...((lot.closed?lot.sellValue:lot.marketValue)!==null?{statementValue:(lot.closed?lot.sellValue:lot.marketValue)!}:{}),
      ...(isin && controls.has(isin)?{statementControl:controls.get(isin)}:{}),
      ...(lot.asOf?{statementAsOf:lot.asOf}:{}),
      ...(lot.remark?{statementRemark:lot.remark}:{}),
      ...(lot.unrealizedPnl!=null?{statementUnrealizedPnl:lot.unrealizedPnl}:{}),
      ...(report.matchedIsins || lot.aggregate || lot.balance?{statementSection:broker==="groww"?"Trade Level":"Equity"}:{}),
      cmp:lot.cmp && lot.cmp > 0 ? lot.cmp : 0,
      ...(lot.executionId?{executionId:lot.executionId}:{}),
      ...(lot.transactionId?{transactionId:lot.transactionId}:{}),
      ...(lot.brokerRef?{brokerRef:lot.brokerRef}:{}),
      ...(lot.tradeId ? { tradeId: lot.tradeId } : {}),
      ...(lot.orderId ? { orderId: lot.orderId } : {}),
      ...(lot.closed && lot.realizedPnl !== null && Number.isFinite(lot.realizedPnl) ? { statementPnl: lot.realizedPnl } : {}),
      ...(importedAt ? { importedAt } : {}),
      status,
      ...(lot.closed ? {exitPrice:exit!, ...(lot.sellDate ? {exitDate:lot.sellDate} : {})} : {}),
    });
    admitted.set(lot,rows[rows.length-1]);
    const check=saleEconomics(rows[rows.length-1]);
    if(check.pnlValidation==="MATERIAL_DIFFERENCE"){
      messages.unshift(label+" needs review. Reported realised P&L ₹"+check.reported+
        " differs from calculated gross ₹"+check.calculatedPnl!.toFixed(2)+". Only the calculated result is counted.");
    }
  }
  return {rows,messages,admitted};
}
