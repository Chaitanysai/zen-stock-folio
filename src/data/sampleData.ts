import { isClosedPosition, isOpenPosition, parseCanonicalDate } from "@/lib/portfolio/transactionContract";
import { isCostKnown } from "@/lib/portfolio/valuation";

export interface PortfolioStock {
  ticker: string;
  stockName: string;
  sector?: string;
  /** Absent or empty when the source did not state a purchase date. Never defaulted to import date. */
  entryDate?: string;
  entryPrice: number;
  cmp: number;
  /** Absent until a quote refresh supplies it; `cmp` is the documented sentinel. */
  weekHigh52?: number;
  weekLow52?: number;
  dailyChange?: number;
  quantity: number;
  exitPrice?: number;
  exitDate?: string;
  /** `"Sold"` represents a closed lot whose profit/loss cannot be derived (unknown cost or flat). */
  status: "Active" | "Sold Profit" | "Sold Loss" | "Sold";
  notes?: TradeJournalEntry;
  /** Listing market. Absent on legacy rows; `parseSnapshot` defaults it to NSE. */
  market?: string; // Original listing, including legacy US and unsupported venues.
  /** Native trading currency. Absent on legacy rows; defaults to INR. */
  currency?: "INR" | "USD";
  /** USD→INR rate when the lot was opened. Absent means FX P&L is unavailable. */
  fxAtCost?: number;
  /** Who owns the row for sync. Manual rows are never modified by a sync. */
  source?: "manual" | "indmoney" | "groww" | "zerodha" | "upstox";
  isin?: string;
  /** Broker symbol/exchange as returned, e.g. "NSE:RELIANCE". */
  brokerRef?: string;
  /** Stable execution/fill identifier from a broker statement import. */
  tradeId?: string;
  executionId?: string;
  transactionId?: string;
  /** Stable order identifier from a broker statement import. */
  orderId?: string;
  /** Optional statement identifier grouping rows from one import batch. */
  statementId?: string;
  /** Optional lot identifier used to link partial sale slices explicitly. */
  lotId?: string;
  /** Optional link from a closed slice back to its originating open `lotId`. */
  parentLotId?: string;
  /** Explicit flag when acquisition cost is known (true allows confirmed zero) or unknown (false). */
  costKnown?: boolean;
  /** Explicit provenance flag when the acquisition date came from a verified source vs missing. */
  acquisitionDateKnown?: boolean;
  /** Separate import timestamp (ISO); never substitutes for `entryDate`. */
  importedAt?: string;
  /** Original raw status preserved when an unsupported value is quarantined on load. */
  rawStatus?: string;
  /** Broker-stated realised P&L retained for reconciliation without overwriting computed P&L. */
  statementPnl?: number;
  statementUnrealizedPnl?: number;
  statementRow?: number;
  reconciliationReason?: string;
  /** Conflicting source observations, retained outside the confirmed ledger. */
  statementEvidence?: Array<{
    sheet: string; row: number; quantity: number; cost: number | null;
    unitCost: number | null; value: number | null; mark: number | null;
    buyDate: string | null; asOf: string | null; unrealized: number | null;
  }>;
  statementBasis?: "summary-open-unresolved" | "aggregate-sale" | "open-balance" | "historical-unmapped" | "trade";
  statementCost?: number;
  statementValue?: number;
  statementAsOf?: string;
  statementSection?: string;
  /** Same-instrument reconciliation controls, never an execution identity. */
  statementControl?: string;
  statementRemark?: string;
  /** Deterministic content fingerprint retained for historical compatibility. */
  statementFingerprint?: string;
  /** Public holding provenance only. Credentials stay in the server store. */
  broker?: import("../lib/brokers/contracts").BrokerStockProvenance;
}

export interface TradeJournalEntry {
  tradeReason?: string;
  marketCondition?: string;
  strategyUsed?: string;
  mistakesLearned?: string;
}

export interface TradeStrategy {
  ticker: string;
  entryPrice: number;
  livePrice: number;
  target1: number;
  target2: number;
  target3: number;
  stopLoss: number;
  trailingStopLoss: number;
}

export interface WatchlistStock {
  stockName: string;
  sector?: string;
  cmp: number;
  entryZoneLow: number;
  entryZoneHigh: number;
  stopLoss: number;
  target1: number;
  target2: number;
  target3: number;
  rsi: number | null;
  sma50: number;
  ema10: number;
  ema21: number;
}

export interface PriceAlert {
  id: string;
  ticker: string;
  type: "target_hit" | "sl_hit" | "entry_zone";
  targetPrice: number;
  direction: "above" | "below" | "between";
  triggered: boolean;
  createdAt: string;
  /** Set the first time the threshold is crossed while the app is open. */
  triggeredAt?: string;
  /** User acknowledged a triggered alert; it stays terminal and hidden. */
  dismissedAt?: string;
  /**
   * Upper bound for a `between` alert. Optional and additive so every alert
   * saved before ranges existed still parses; a `between` alert without it is
   * reported as invalid rather than evaluated against a guessed bound.
   */
  targetPriceUpper?: number;
  /** Whether evaluation is active. Absent means enabled (legacy default). */
  enabled?: boolean;
}

export const SECTOR_MAP: Record<string, string> = {
  ASTERDM: "Healthcare",
  RELIANCE: "Energy",
  TCS: "IT",
  HDFCBANK: "Banking",
  INFY: "IT",
  TATAMOTORS: "Automobile",
  WIPRO: "IT",
  SBIN: "Banking",
  GENUSPOWER: "Power",
  IRCTC: "Travel",
  POLYCAB: "Cables",
  DEEPAKNTR: "Chemicals",
  SILVERBEES: "ETF",
  SARDAEN: "Metals",
};

export const portfolioData: PortfolioStock[] = [
  { ticker: "ASTERDM", stockName: "Aster DM Health Care", sector: "Healthcare", entryDate: "16-Feb-2026", entryPrice: 608.8, cmp: 673.95, weekHigh52: 732.2, weekLow52: 380.5, quantity: 38, exitPrice: 674.25, exitDate: "6-Mar-2026", status: "Sold Profit", notes: { tradeReason: "Breakout above resistance with volume", strategyUsed: "Swing trade", marketCondition: "Bullish", mistakesLearned: "Could have held longer" } },
  { ticker: "RELIANCE", stockName: "Reliance Industries", sector: "Energy", entryDate: "10-Jan-2026", entryPrice: 2450.0, cmp: 2612.35, weekHigh52: 2856.15, weekLow52: 2220.0, quantity: 15, status: "Active" },
  { ticker: "TCS", stockName: "Tata Consultancy Services", sector: "IT", entryDate: "22-Jan-2026", entryPrice: 3920.5, cmp: 3845.2, weekHigh52: 4256.8, weekLow52: 3310.0, quantity: 8, status: "Active" },
  { ticker: "HDFCBANK", stockName: "HDFC Bank", sector: "Banking", entryDate: "5-Feb-2026", entryPrice: 1685.0, cmp: 1742.8, weekHigh52: 1880.0, weekLow52: 1430.0, quantity: 25, status: "Active" },
  { ticker: "INFY", stockName: "Infosys", sector: "IT", entryDate: "12-Dec-2025", entryPrice: 1890.0, cmp: 1756.4, weekHigh52: 2012.0, weekLow52: 1358.0, quantity: 20, exitPrice: 1756.4, exitDate: "28-Feb-2026", status: "Sold Loss", notes: { tradeReason: "EMA crossover setup", strategyUsed: "Momentum", marketCondition: "Sideways", mistakesLearned: "IT sector was weak, should have waited" } },
  { ticker: "TATAMOTORS", stockName: "Tata Motors", sector: "Automobile", entryDate: "18-Feb-2026", entryPrice: 745.6, cmp: 812.3, weekHigh52: 890.5, weekLow52: 580.0, quantity: 45, status: "Active" },
  { ticker: "WIPRO", stockName: "Wipro", sector: "IT", entryDate: "1-Mar-2026", entryPrice: 542.0, cmp: 558.75, weekHigh52: 612.0, weekLow52: 390.0, quantity: 60, status: "Active" },
  { ticker: "SBIN", stockName: "State Bank of India", sector: "Banking", entryDate: "25-Jan-2026", entryPrice: 782.0, cmp: 805.5, weekHigh52: 912.0, weekLow52: 600.0, quantity: 30, exitPrice: 805.5, exitDate: "5-Mar-2026", status: "Sold Profit", notes: { tradeReason: "Support bounce near 200-DMA", strategyUsed: "Support/Resistance", marketCondition: "Bullish" } },
];

export const tradeStrategies: TradeStrategy[] = [
  { ticker: "RELIANCE", entryPrice: 2450.0, livePrice: 2612.35, target1: 2580, target2: 2700, target3: 2850, stopLoss: 2380, trailingStopLoss: 2520 },
  { ticker: "TCS", entryPrice: 3920.5, livePrice: 3845.2, target1: 4050, target2: 4180, target3: 4350, stopLoss: 3800, trailingStopLoss: 3800 },
  { ticker: "HDFCBANK", entryPrice: 1685.0, livePrice: 1742.8, target1: 1750, target2: 1820, target3: 1900, stopLoss: 1640, trailingStopLoss: 1700 },
  { ticker: "TATAMOTORS", entryPrice: 745.6, livePrice: 812.3, target1: 790, target2: 840, target3: 890, stopLoss: 710, trailingStopLoss: 770 },
  { ticker: "WIPRO", entryPrice: 542.0, livePrice: 558.75, target1: 570, target2: 595, target3: 620, stopLoss: 520, trailingStopLoss: 540 },
];

export const watchlistData: WatchlistStock[] = [
  { stockName: "GENUSPOWER", cmp: 257, entryZoneLow: 362, entryZoneHigh: 365, stopLoss: 348, target1: 374, target2: 390, target3: 432, rsi: 42.5, sma50: 359.27, ema10: 361.42, ema21: 363.89 },
  { stockName: "IRCTC", cmp: 845, entryZoneLow: 830, entryZoneHigh: 850, stopLoss: 810, target1: 880, target2: 920, target3: 980, rsi: 55.2, sma50: 842.15, ema10: 838.6, ema21: 840.2 },
  { stockName: "POLYCAB", cmp: 5420, entryZoneLow: 5350, entryZoneHigh: 5450, stopLoss: 5200, target1: 5600, target2: 5800, target3: 6100, rsi: 61.8, sma50: 5380.5, ema10: 5410.0, ema21: 5395.0 },
  { stockName: "DEEPAKNTR", cmp: 2180, entryZoneLow: 2150, entryZoneHigh: 2200, stopLoss: 2080, target1: 2300, target2: 2450, target3: 2600, rsi: 48.3, sma50: 2165.0, ema10: 2175.5, ema21: 2170.0 },
];

// Calculation helpers
export function calcInvestedValue(stock: PortfolioStock): number {
  return isCostKnown(stock) ? stock.entryPrice * stock.quantity : NaN;
}

export function calcProfitLoss(stock: PortfolioStock): number {
  if (!isCostKnown(stock)) return NaN;
  if (isClosedPosition(stock) && Number.isFinite(stock.exitPrice) && stock.exitPrice! > 0) {
    return (stock.exitPrice! - stock.entryPrice) * stock.quantity;
  }
  if (!isOpenPosition(stock)) return NaN;
  return (stock.cmp - stock.entryPrice) * stock.quantity;
}

export function calcFinalValue(stock: PortfolioStock): number {
  if (isClosedPosition(stock) && Number.isFinite(stock.exitPrice) && stock.exitPrice! > 0) {
    return stock.exitPrice! * stock.quantity;
  }
  if (!isOpenPosition(stock)) return NaN;
  return stock.cmp * stock.quantity;
}

export function calcWeeklyGainLoss(stock: PortfolioStock): number {
  if (!isCostKnown(stock) || stock.entryPrice <= 0) return NaN;
  const price = isClosedPosition(stock) && Number.isFinite(stock.exitPrice) && stock.exitPrice! > 0
    ? stock.exitPrice!
    : isOpenPosition(stock) ? stock.cmp : NaN;
  return Number.isFinite(price) ? ((price - stock.entryPrice) / stock.entryPrice) * 100 : NaN;
}

export function calcPercentChange(entry: number, live: number): number {
  return ((live - entry) / entry) * 100;
}

export function getTargetStatus(strategy: TradeStrategy): string {
  if (strategy.livePrice >= strategy.target3) return "Reached T3";
  if (strategy.livePrice >= strategy.target2) return "Reached T2";
  if (strategy.livePrice >= strategy.target1) return "Reached T1";
  return "Below T1";
}

export function getSLRiskIndicator(strategy: TradeStrategy): { label: string; emoji: string; level: "safe" | "risk" | "hit" } {
  const slDistance = ((strategy.livePrice - strategy.stopLoss) / strategy.stopLoss) * 100;
  if (strategy.livePrice < strategy.stopLoss) return { label: "Stop Loss Hit", emoji: "❌", level: "hit" };
  if (slDistance < 2) return { label: "Risk", emoji: "⚠️", level: "risk" };
  return { label: "Safe (Above SL)", emoji: "✅", level: "safe" };
}

export function getProgressPercent(strategy: TradeStrategy): number {
  const range = strategy.target3 - strategy.entryPrice;
  const current = strategy.livePrice - strategy.entryPrice;
  return Math.max(0, Math.min(100, (current / range) * 100));
}

export function getWatchlistStatus(stock: WatchlistStock, current?: number): { label: string; emoji: string; level: "entry" | "target" | "sl" | "neutral" } {
  const {entryZoneLow:low,entryZoneHigh:high,stopLoss,target1} = stock;
  if (!current || ![current,low,high,stopLoss,target1].every(v=>Number.isFinite(v)&&v>0) || low>high)
    return {label:"No verified signal",emoji:"",level:"neutral"};
  if (current < stopLoss) return {label:"SL Hit",emoji:"❌",level:"sl"};
  if (current >= low && current <= high) return {label:"Entry Opportunity",emoji:"🟢",level:"entry"};
  if (current > target1) return {label:"Target Hit",emoji:"🎯",level:"target"};
  return {label:"Watching",emoji:"👀",level:"neutral"};
}

export function calcHoldingDays(entryDate?: string, exitDate?: string): number | null {
  const entryIso = parseCanonicalDate(entryDate);
  if (!entryIso) return null;
  const exitIso = exitDate ? parseCanonicalDate(exitDate) : null;
  if (!exitIso) return null;
  if (exitIso < entryIso) return null;
  return Math.round((Date.parse(exitIso) - Date.parse(entryIso)) / (1000 * 60 * 60 * 24));
}

export function getTradeAnalytics(stocks: PortfolioStock[]) {
  const closedTrades = stocks.filter(
    s => isClosedPosition(s) && isCostKnown(s) && Number.isFinite(s.exitPrice) && s.exitPrice! > 0,
  );
  const winners = closedTrades.filter(s => calcProfitLoss(s) > 0);
  const losers = closedTrades.filter(s => calcProfitLoss(s) < 0);

  const winRate = closedTrades.length > 0 ? (winners.length / closedTrades.length) * 100 : 0;
  const avgProfit = winners.length > 0 ? winners.reduce((s, w) => s + calcProfitLoss(w), 0) / winners.length : 0;
  const avgLoss = losers.length > 0 ? Math.abs(losers.reduce((s, l) => s + calcProfitLoss(l), 0) / losers.length) : 0;
  const riskRewardRatio = avgLoss > 0 ? avgProfit / avgLoss : 0;
  const totalTrades = stocks.length;
  const holdingDays = closedTrades
    .map(t => calcHoldingDays(t.entryDate, t.exitDate))
    .filter((days): days is number => days !== null);
  const avgHoldingDays = holdingDays.length > 0 ? holdingDays.reduce((s, d) => s + d, 0) / holdingDays.length : null;
  const largestWin = winners.length > 0 ? Math.max(...winners.map(w => calcProfitLoss(w))) : 0;
  const largestLoss = losers.length > 0 ? Math.min(...losers.map(l => calcProfitLoss(l))) : 0;

  return { winRate, avgProfit, avgLoss, riskRewardRatio, totalTrades, closedTrades: closedTrades.length, avgHoldingDays, largestWin, largestLoss };
}

export function getSectorAllocation(stocks: PortfolioStock[]): { sector: string; value: number; percentage: number }[] {
  const sectorMap = new Map<string, number>();
  const activeStocks = stocks.filter(s => isOpenPosition(s) && isCostKnown(s));

  activeStocks.forEach(s => {
    const sector = s.sector || SECTOR_MAP[s.ticker] || "Other";
    sectorMap.set(sector, (sectorMap.get(sector) || 0) + calcInvestedValue(s));
  });

  const total = activeStocks.reduce((s, st) => s + calcInvestedValue(st), 0);
  return Array.from(sectorMap.entries()).map(([sector, value]) => ({
    sector,
    value,
    percentage: total > 0 ? (value / total) * 100 : 0,
  })).sort((a, b) => b.value - a.value);
}

// ----------------------------------------
// F&O DATA TYPES + SAMPLE DATA
// ----------------------------------------

export type FnOInstrumentType = "FUT" | "CE" | "PE";
export type FnOStatus = "Open" | "Closed" | "Closed Profit" | "Closed Loss" | "Closed Flat" | "Expired";
export type FnOSide = "long" | "short";
export type SettlementKind = "trade" | "expiry";

export interface FnOTrade {
  id:              string;
  symbol:          string;       // e.g. "RELIANCE", "TCS"
  instrumentType:  FnOInstrumentType;
  strike?:         number;       // null for futures
  expiry:          string;       // "27-Mar-2025" format
  lotSize:         number;       // NSE standard lot size
  lots:            number;       // number of lots traded
  entryPrice:      number;       // premium per unit (options) or futures price
  exitPrice?:      number;       // filled when closed
  entryDate:       string;
  exitDate?:       string;
  status:          FnOStatus;
  side?:           FnOSide;
  chargesInr?:     number; // Actual total, omitted when unknown
  settlementKind?: SettlementKind;
  ltp?:            number;       // live last traded price (from API)
  dayChange?:      number;       // absolute day move per unit (ltp - previous close)
  iv?:             number;       // implied volatility % (options only)
  delta?:          number;       // delta (options only)
  notes?:          string;
}

// NSE standard lot sizes (as of 2025)
export const LOT_SIZES: Record<string, number> = {
  // Nifty 50 & large-cap F&O stocks (NSE lot sizes as of 2025-26)
  RELIANCE:      250,
  TCS:           150,
  INFY:          300,
  HDFCBANK:      550,
  ICICIBANK:     700,
  SBIN:          1500,
  TATAMOTORS:    1500,
  WIPRO:         1500,
  BAJFINANCE:    125,
  MARUTI:        100,
  AXISBANK:      1200,
  HCLTECH:       700,
  LT:            375,
  SUNPHARMA:     700,
  TATASTEEL:     3000,
  ADANIENT:      250,
  KOTAKBANK:     400,
  ASIANPAINT:    200,
  ULTRACEMCO:    200,
  ONGC:          3850,
  // IT & Midcap tech
  OFSS:          75,       // Oracle Financial Services
  MPHASIS:       275,
  LTTS:          150,
  PERSISTENT:    150,
  COFORGE:       150,
  TECHM:         600,
  // Banking & Finance
  FEDERALBNK:    5000,
  INDUSINDBK:    500,
  BANDHANBNK:    2500,
  PNB:           8000,
  BANKBARODA:    3850,
  CANBK:         4500,
  CHOLAFIN:      500,
  MUTHOOTFIN:    375,
  BAJAJFINSV:    125,
  HDFCLIFE:      1100,
  SBILIFE:       750,
  ICICIGI:       375,
  // Auto & EV
  HEROMOTOCO:    300,
  BAJAJAUTO:     250,
  EICHERMOT:     175,
  MM:            700,
  TVSMOTOR:      700,
  // Energy & Infra
  POWERGRID:     3850,
  NTPC:          3000,
  COALINDIA:     4200,
  BPCL:          3850,
  IOC:           5500,
  GAIL:          5850,
  ADANIPORTS:    1250,
  ADANIGREEN:    500,
  ADANITRANS:    500,
  TORNTPOWER:    500,
  // Pharma & Healthcare
  DRREDDY:       125,
  CIPLA:         650,
  DIVISLAB:      300,
  BIOCON:        2500,
  APOLLOHOSP:    250,
  // FMCG & Consumer
  HINDUNILVR:    300,
  NESTLEIND:     40,
  BRITANNIA:     200,
  ITC:           3200,
  DABUR:         2750,
  MARICO:        2000,
  GODREJCP:      1000,
  // Metals & Materials
  HINDALCO:      1700,
  JSWSTEEL:      1350,
  VEDL:          4000,
  NMDC:          7500,
  SAIL:          7500,
  // Telecom & Media
  BHARTIARTL:    475,
  // Index derivatives (unit = 1 per lot)
  NIFTY:         50,
  BANKNIFTY:     15,
  FINNIFTY:      40,
  MIDCPNIFTY:    75,
  SENSEX:        10,
};

// Helper: get lot size with fallback
export function getLotSize(symbol: string): number {
  return LOT_SIZES[symbol.toUpperCase()] ?? 500;
}

// Helper: calc F&O P&L
/** Whole-array replacement removes cleared fields. Quotes are session data. */
// NSE contract amounts are in INR. Reject unrepresentable fractions of a paise.
export function isFnOAmount(value: unknown): value is number {
  return typeof value === "number" && value >= 0 &&
    Number.isSafeInteger(Math.round(value * 100)) && Math.round(value * 100) / 100 === value;
}

export function serializeFnO(rows: FnOTrade[]): FnOTrade[] {
  for (const {side, chargesInr, settlementKind} of rows) {
    if ((side !== undefined && side !== "long" && side !== "short") ||
        (chargesInr !== undefined && !isFnOAmount(chargesInr)) ||
        (settlementKind !== undefined && settlementKind !== "trade" && settlementKind !== "expiry")) {
      throw new Error("Invalid F&O direction, charges or settlement");
    }
  }
  return rows.map(row => Object.fromEntries(Object.entries(row).filter(([key,value]) =>
    value !== undefined && !["ltp","dayChange","iv","delta"].includes(key)
  )) as unknown as FnOTrade);
}

export function grossPnL(entry:number, exit:number, lots:number, size:number, side:"long"|"short"): number {
  if ((side !== "long" && side !== "short") || !isFnOAmount(entry) || entry === 0 || !isFnOAmount(exit) ||
      !Number.isSafeInteger(lots) || !Number.isSafeInteger(size) || lots <= 0 || size <= 0 ||
      !Number.isSafeInteger(lots * size)) return NaN;
  const paise = (Math.round(exit * 100) - Math.round(entry * 100)) * (lots * size);
  if (!Number.isSafeInteger(paise)) return NaN;
  return (side === "short" && paise ? -paise : paise) / 100;
}

// Only a confirmed cash exit can realise a result. The LTP endpoint can
// include underlying spot prices without an exchange timestamp.
export function fnoResult(t: FnOTrade) {
  const open = t.status === "Open";
  const side = t.side === "long" ? "Long" : t.side === "short" ? "Short" : "Unknown";
  const settled = t.settlementKind === "expiry" || (t.settlementKind === "trade" && t.status !== "Expired");
  const gross = !open && side !== "Unknown" && settled && t.exitPrice != null &&
    ["CE","PE","FUT"].includes(t.instrumentType)
    ? grossPnL(t.entryPrice, t.exitPrice, t.lots, t.lotSize, t.side!) : NaN;
  const paise = isFnOAmount(t.chargesInr) ? Math.round(gross * 100) - Math.round(t.chargesInr * 100) : NaN;
  const net = Number.isSafeInteger(paise) ? paise / 100 : NaN;
  const status: FnOStatus = open ? "Open" : !Number.isFinite(net) ? "Closed" :
    net > 0 ? "Closed Profit" : net < 0 ? "Closed Loss" : "Closed Flat";
  const discrepancy = Number.isFinite(net) && t.status.startsWith("Closed ") && t.status !== status;
  const availability = side === "Unknown" ? "Confirm direction" : open ? "No verified contract quote" :
    !settled ? "Confirm settlement" : !Number.isFinite(gross) ? "Check prices and units" :
    !Number.isFinite(net) ? "Gross only - check charges" : discrepancy ? "Recorded outcome differs" : "Complete";
  return { gross, net, side, status, discrepancy, availability };
}

export function calcFnOPnL(trade: FnOTrade): number {
  return fnoResult(trade).gross;
}

export function fnoMoney(value: number) {
  return Number.isFinite(value) ? value.toLocaleString("en-IN", {
    style:"currency", currency:"INR", minimumFractionDigits:0, maximumFractionDigits:2
  }).replace("-", "\u2212") : "Unavailable";
}

export function fnoSummary(trades: FnOTrade[]) {
  const results = trades.filter(t => t.status !== "Open").map(fnoResult);
  const gross = results.map(r => r.gross).filter(Number.isFinite);
  const net = results.map(r => r.net).filter(Number.isFinite);
  const sum = (values: number[]) => {
    const paise = values.reduce((total, v) => total + Math.round(v * 100), 0);
    return values.length && Number.isSafeInteger(paise) ? paise / 100 : NaN;
  };
  const wins = net.filter(v => v > 0).length;
  return { closed:results.length, gross:sum(gross), net:sum(net), grossCount:gross.length, netCount:net.length,
    wins, flat:net.filter(v => v === 0).length, winRate:net.length ? Math.round(100 * wins / net.length)+"%" : "\u2014" };
}

// Helper: calc F&O invested (margin approximation)
export function calcFnOInvested(trade: FnOTrade): number {
  // Options: premium paid = entry × lots × lotSize
  // Futures: margin ≈ 15% of notional (approximate)
  if (trade.instrumentType === "FUT") {
    return trade.entryPrice * trade.lots * trade.lotSize * 0.15;
  }
  return trade.entryPrice * trade.lots * trade.lotSize;
}

// Helper: format expiry to display
export function fmtExpiry(expiry: string): string {
  try {
    const parts = expiry.trim().split(/[-/\s]+/).filter(Boolean);
    if (parts.length !== 3) return expiry;

    // "YYYY-MM-DD"
    if (parts[0].length === 4) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      const months = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
      if (!months[month] || !Number.isFinite(day)) return expiry;
      return `${day} ${months[month]} '${String(year).slice(-2)}`;
    }

    const months = ["jan","feb","mar","apr","may","jun","jul","aug","sep","oct","nov","dec"];
    const day = parseInt(parts[0], 10);
    // Accept a numeric month (02) or a month name (Feb / February).
    const monthName = parts[1].toLowerCase().slice(0, 3);
    const month = /^\d+$/.test(parts[1]) ? parseInt(parts[1], 10) - 1 : months.indexOf(monthName);
    const year = Number(parts[2]);
    // An unparseable part is echoed rather than rendered as "undefined".
    if (!months[month] || !Number.isFinite(day) || !Number.isFinite(year)) return expiry;
    return `${day} ${months[month][0].toUpperCase()}${months[month].slice(1)} '${String(year).slice(-2)}`;
  } catch { return expiry; }
}

// Sample F&O trades data
export const fnOTradesData: FnOTrade[] = [
  {
    id: "fno-1",
    symbol: "RELIANCE",
    instrumentType: "FUT",
    expiry: "27-03-2025",
    lotSize: 250,
    lots: 1,
    entryPrice: 2510.0,
    exitPrice: 2590.0,
    entryDate: "10-Mar-2025",
    exitDate: "20-Mar-2025",
    status: "Closed Profit",
    notes: "Positional long on breakout",
  },
  {
    id: "fno-2",
    symbol: "TCS",
    instrumentType: "CE",
    strike: 4000,
    expiry: "27-03-2025",
    lotSize: 150,
    lots: 2,
    entryPrice: 85.0,
    exitPrice: 42.0,
    entryDate: "15-Mar-2025",
    exitDate: "25-Mar-2025",
    status: "Closed Loss",
    notes: "Earnings play — went against",
  },
  {
    id: "fno-3",
    symbol: "HDFCBANK",
    instrumentType: "PE",
    strike: 1700,
    expiry: "24-04-2025",
    lotSize: 550,
    lots: 1,
    entryPrice: 32.5,
    entryDate: "01-Apr-2025",
    status: "Open",
    ltp: 48.0,
    iv: 18.5,
    delta: -0.38,
    notes: "Hedge against banking sector weakness",
  },
  {
    id: "fno-4",
    symbol: "RELIANCE",
    instrumentType: "FUT",
    expiry: "24-04-2025",
    lotSize: 250,
    lots: 2,
    entryPrice: 2465.0,
    entryDate: "05-Apr-2025",
    status: "Open",
    ltp: 2490.0,
    notes: "Swing trade — Q4 results play",
  },
  {
    id: "fno-5",
    symbol: "INFY",
    instrumentType: "CE",
    strike: 1800,
    expiry: "24-04-2025",
    lotSize: 300,
    lots: 3,
    entryPrice: 28.0,
    entryDate: "08-Apr-2025",
    status: "Open",
    ltp: 35.5,
    iv: 22.1,
    delta: 0.45,
    notes: "IT sector momentum",
  },
];
