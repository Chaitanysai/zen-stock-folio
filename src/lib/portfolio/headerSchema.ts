export type CanonicalField =
  | "exchange"
  | "currency"
  | "symbol"
  | "name"
  | "isin"
  | "executionId"
  | "transactionId"
  | "brokerRef"
  | "direction"
  | "buyQuantity"
  | "sellQuantity"
  | "fxAtCost"
  | "weekHigh52"
  | "lotId"
  | "parentLotId"
  | "statementId"
  | "tradeId"
  | "orderId"
  | "quantity"
  | "buyDate"
  | "buyPrice"
  | "buyValue"
  | "sellDate"
  | "sellPrice"
  | "sellValue"
  | "marketValue"
  | "unrealizedPnl"
  | "openQuantity"
  | "openValue"
  | "previousClose"
  | "closingDate"
  | "realizedPnl"
  | "cmp"
  | "status"
  | "remark";

const ALIASES: Record<string, CanonicalField> = Object.create(null);
const addAliases = (field: CanonicalField, values: string[]): void => {
  for (const value of values) {
    const key = normalizeHeaderCell(value);
    if (key && !(key in ALIASES)) ALIASES[key] = field;
  }
};

addAliases("exchange", ["market", "exchange", "stock exchange"]);
addAliases("currency", ["currency"]);
addAliases("symbol", [
  "symbol", "ticker", "trading symbol", "trading symbol", "scrip", "scrip code",
  "security", "instrument",
  "nse code", "bse code", "stock symbol", "stock code",
  "stock ticker", "ticker symbol",
]);
addAliases("name", [
  "stock name", "stock/etf name", "scrip name", "script name", "security name", "company", "company name", "security full name", "stock",
  "stock description", "issuer", "fund name", "asset name",
]);
addAliases("isin", ["isin", "isin number", "isin code"]);
addAliases("tradeId", [
  "trade id", "trade no", "trade number", "tradeid",
]);
addAliases("orderId", ["order id", "orderid", "order no", "order number"]);
addAliases("quantity", [
  "quantity", "qty", "no of shares", "number of shares", "shares", "units",
  "no of units", "filled quantity", "traded quantity",
  "total qty", "net qty",
]);
addAliases("buyDate", [
  "entry date", "buy date", "purchase date", "acquisition date", "buy date time",
  "trade date", "transaction date", "date of purchase", "investment date",
  "purchase date time",
]);
addAliases("buyPrice", [
  "entry price", "buy price", "buy average", "average buy price", "avg buy price",
  "avg price", "average price", "purchase price", "buy rate", "cost price",
  "weighted avg price", "weighted average price", "average cost",
  "buy avg", "avg cost", "average cost price",
]);
addAliases("buyValue", [
  "buy value", "purchase value", "invested amount", "invested value",
  "investment value", "cost value", "amount invested", "buy amount",
]);
addAliases("sellDate", [
  "sell date", "exit date", "sale date", "date of sale", "sell date time",
  "redemption date", "date of exit", "sold date",
]);
addAliases("sellPrice", [
  "sell price", "sell average", "average sell price", "avg sell price",
  "sell rate", "sale price", "exit price", "selling price", "sold price",
  "sell avg",
]);
addAliases("sellValue", [
  "sell value", "sales value", "sale value", "exit value", "sell amount", "sold value",
  "sellvalue", "salesvalue", "salevalue", "soldvalue",
  "sale amount", "sales amount", "sold amount", "amount sold",
  "saleamount", "salesamount", "soldamount", "sellamount", "amountsold",
  "realised value", "realized value", "redemption value",
]);
addAliases("openQuantity", ["open quantity"]);
addAliases("openValue", ["open value"]);
addAliases("previousClose", ["previous closing price"]);
addAliases("closingDate", ["closing date"]);
addAliases("unrealizedPnl", ["unrealised p&l","unrealized p&l","unrealised pnl","unrealized pnl","current p&l"]);
addAliases("marketValue", ["closing value","market value", "current value", "current market value", "present value"]);
addAliases("realizedPnl", [
  "realised p&l", "realized p&l", "realised pnl", "realized pnl",
  "realised profit", "realized profit", "realised profit and loss",
  "p&l", "pnl", "profit", "profit and loss",
  "gain loss", "gain/loss", "profit loss", "returns",
  "total p&l", "total pnl", "total returns",
]);
addAliases("cmp", [
  "cmp", "current price", "market price", "ltp", "last traded price",
  "current value per unit", "market value per unit", "present price",
  "current market price", "closing price", "close price",
  "last price", "last close price",
]);
addAliases("status", ["status", "trade status", "order status", "execution status"]);
addAliases("remark", [
  "remark", "remarks", "note", "notes", "comment", "comments",
]);

/** Alias keys that resolve differently per context must not exist; assert in tests. */
export const aliasDictionary = (): Record<string, CanonicalField> => ({ ...ALIASES });

export function normalizeHeaderCell(value: unknown): string {
  return String(value ?? "")
    .replace(/[\u00a0\u200b]/g, " ")
    .trim()
    .toLowerCase()
    .replace(/%/g," pct ").replace(/\b(inr|rs)\b/g, "").replace(/[._/:-]+/g, " ")
    .replace(/[^a-z0-9& ]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

addAliases("executionId", ["execution id","executionid","fill id","fillid"]);
addAliases("transactionId", ["transaction id","transactionid"]);
addAliases("brokerRef", ["broker reference","broker ref","brokerref"]);
addAliases("buyQuantity", ["buy quantity","purchase quantity","buy qty"]);
addAliases("sellQuantity", [
  "sell quantity","sold quantity","sale quantity","quantity sold","quantity sell","sell qty","sold qty","sale qty",
  "sellquantity","soldquantity","salequantity","quantitysold","quantitysell",
]);
addAliases("direction", ["direction","trade type","transaction type","side","buy sell","action","tradetype","transactiontype"]);
addAliases("fxAtCost", ["fxatcost","fx at cost","usd inr","rate at cost"]);
addAliases("weekHigh52", ["weekhigh52","52w high","52 week high"]);
addAliases("lotId", ["lot id","lotid"]);
addAliases("parentLotId", ["parent lot id","parentlotid"]);
addAliases("statementId", ["statement id","statementid"]);
addAliases("name", ["name","stockname"]);
addAliases("buyPrice", ["entryprice","buyprice","purchaseprice"]);
addAliases("buyQuantity",["buyquantity","purchasequantity"]);
addAliases("buyValue",["buyamount","purchaseamount","purchase amount","buyvalue","purchasevalue","purchase value"]);
addAliases("sellValue", ["grosssalevalue","grosssaleproceeds","grosssellvalue","grosssaleamount"]);
addAliases("sellPrice", ["saleprice","sellingprice"]);
addAliases("buyDate", ["entrydate","date"]);
addAliases("sellPrice", ["exitprice","sellprice"]);
addAliases("sellDate", ["exitdate"]);
addAliases("cmp", ["currentprice"]);

// Compact spellings have the same meaning as their registered separated form.
const compact = new Map(Object.entries(ALIASES).map(([k,v])=>[k.replace(/ /g,""),v]));
export function fieldFor(value: unknown): CanonicalField | undefined {
  const key=normalizeHeaderCell(value);
  return ALIASES[key] ?? compact.get(key.replace(/ /g,""));
}

// Closed-world allowlists: only explicitly recognized harmless metadata and
// charge headers bypass ambiguity review. Any unknown column is classified as
// "unsupported" so unknown disposal/settlement/monetary fields never silently
// become open purchases or get stripped from quarantine evidence.
const METADATA_HEADERS = new Set([
  "wholesale",
  "reseller",
  "color",
  "size",
  "sector",
  "industry",
  "category",
  "asset class",
  "series",
  "board",
  "segment",
  "exchange segment",
  "lot size",
  "tag",
  "tags",
  "label",
  "description",
  "account type",
  "sr no",
  "sl no",
  "s no",
  "serial number",
  "serial no",
  "row",
  "index",
  "open quantity type",
  "realised p&l pct",
  "realized p&l pct",
  "unrealised p&l pct",
  "unrealized p&l pct",
  "realised pnl pct",
  "realized pnl pct",
  "unrealised pnl pct",
  "unrealized pnl pct",
]);

const CHARGE_HEADERS = new Set([
  "charges",
  "charge",
  "fees",
  "fee",
  "tax",
  "taxes",
  "brokerage",
  "stt",
  "gst",
  "stamp duty",
  "sebi charges",
  "turnover charges",
  "dp charges",
  "exchange transaction charges",
  "other charges",
  "total charges",
]);

export function financialMeaning(key:string,field?:CanonicalField) {
  const token=key.replace(/ /g,"");
  if (field) return field==="sellValue" ? "gross-proceeds" : field;
  if (METADATA_HEADERS.has(key)) return "metadata";
  if (CHARGE_HEADERS.has(key)) return "charges";
  if (/^net(sale|sales|sell|sold)/.test(token)) return "net-proceeds";
  if (/^total(sale|sales|sell|sold)/.test(token)) return "aggregate-proceeds";
  if (/^(sale|sell|sold|sales)proceeds$/.test(token)) return "unspecified-proceeds";
  return "unsupported";
}

const templateNames: Partial<Record<CanonicalField,string>> = {
  symbol:"ticker", name:"stockName", exchange:"market", buyPrice:"entryPrice",
  buyDate:"entryDate", sellPrice:"exitPrice", sellDate:"exitDate",
};
const statementOnly = new Set<CanonicalField>([
  "buyQuantity","sellQuantity","direction","buyValue","sellValue","marketValue",
  "realizedPnl","unrealizedPnl","closingDate","previousClose","openQuantity","openValue",
]);

export function inspectHeaders(headers: unknown[]) {
  const groups = new Map<CanonicalField,string[]>();
  const ambiguous: string[] = [];
  const columns = headers.map((value,index)=>{
    const header = String(value ?? "");
    const key = normalizeHeaderCell(value);
    const field = fieldFor(key);
    if (field) {
      const labels = groups.get(field) ?? [];
      labels.push(header);
      groups.set(field,labels);
    }
    const meaning = !header.trim() ? "metadata" : financialMeaning(key,field);
    if ((field && statementOnly.has(field)) || (field==="sellPrice" && !/^exit ?price$/.test(key)) ||
        (!field && meaning!=="metadata" && meaning!=="charges")) {
      ambiguous.push(header);
    }
    return {header,index,key,field,meaning,template:field ? templateNames[field] ?? field : undefined};
  });
  const collisions = [...groups].flatMap(([field,labels])=>{
    if (labels.length<2 || (field==="remark" && labels.every(v=>/^notes?$/.test(normalizeHeaderCell(v))))) return [];
    return [`Conflicting values in duplicate columns mapped to ${field}: ${labels.join(" / ")}`];
  });
  return {columns,groups,collisions,ambiguous};
}
